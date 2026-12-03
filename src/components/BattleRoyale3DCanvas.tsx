import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BattleRoyaleEngine } from '../game/battleRoyaleEngine';
import { MapLocationEngine, MAP_SIZE_METERS } from '../map/mapLocationEngine';
import {
  animateHumanoidRig,
  applyHumanoidCustomization,
  applyLobbyLoadoutToRig,
  buildWeaponMesh3D,
  createHumanoidRig3D,
  HumanoidAnimPose,
  HumanoidRig3D,
} from '../game3d/character3d';
import { animatePetRig3D, createPetRig3D, PetRig3D } from '../game3d/pet3d';
import {
  buildIslandWorld3D,
  getTerrainNormalAt,
  getTunnelAt,
  groundHeightAt,
  walkableHeightAt,
  WATER_LEVEL_Y,
  World3DContext,
} from '../game3d/terrain3d';
import { LocalTpsInput, TpsSimulationController } from '../game3d/tpsController';
import {
  CharacterCustomization,
  GraphicsSettings,
  MuzzleAttachment,
  ScopeAttachment,
  WeaponId,
} from '../game3d/types3d';
import { buildAirplane3D, buildVehicleMesh3D, VehicleMesh3D } from '../game3d/vehiclesAndPlane3d';
import { PlayerLoadout, WeaponSkinId } from '../shared/lobbyTypes';

export interface Canvas3DModeProps {
  mode: 'battle-royale' | 'map-explorer';
  brEngineRef: React.MutableRefObject<BattleRoyaleEngine>;
  mapEngineRef: React.MutableRefObject<MapLocationEngine>;
  tpsRef: React.MutableRefObject<TpsSimulationController>;
  followPlayerIdRef: React.MutableRefObject<number>;
  inputRef: React.MutableRefObject<LocalTpsInput>;
  graphicsRef: React.MutableRefObject<GraphicsSettings>;
  customizationRef: React.MutableRefObject<CharacterCustomization>;
  loadoutRef?: React.MutableRefObject<PlayerLoadout>;
  pausedRef: React.MutableRefObject<boolean>;
  sensitivityRef?: React.MutableRefObject<{ camera: number; aim: number; scope: number }>;
  onFrameHudSync: (fps: number) => void;
  onRightDragLook?: (dx: number, dy: number) => void;
}

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _camPivot = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _camCurrentPos = new THREE.Vector3(260, 20, 340);
const _camCurrentLook = new THREE.Vector3(260, 4, 315);
const _tracerMid = new THREE.Vector3();
const _tracerDir = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _vehUp = new THREE.Vector3();
const _vehFwd = new THREE.Vector3();
const _vehRight = new THREE.Vector3();
const _vehOrthoFwd = new THREE.Vector3();
const _vehMat4 = new THREE.Matrix4();
const _vehTargetQuat = new THREE.Quaternion();

const _skyDay = new THREE.Color(0x7cb3d8);
const _skySunset = new THREE.Color(0xd97757);
const _skyNight = new THREE.Color(0x132038);
const _skyRain = new THREE.Color(0x4b5c6e);
const _curSky = new THREE.Color();
const _sunDay = new THREE.Color(0xfff1d6);
const _sunSunset = new THREE.Color(0xff9e64);
const _sunNight = new THREE.Color(0x6e95d6);
const _curSun = new THREE.Color();

const TRACER_POOL_SIZE = 32;
const RAIN_DROP_COUNT = 900;

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function BattleRoyale3DCanvas({
  mode,
  brEngineRef,
  mapEngineRef,
  tpsRef,
  followPlayerIdRef,
  inputRef,
  graphicsRef,
  customizationRef,
  loadoutRef,
  pausedRef,
  sensitivityRef,
  onFrameHudSync,
}: Canvas3DModeProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const hudSyncRef = useRef(onFrameHudSync);
  hudSyncRef.current = onFrameHudSync;

  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl && graphicsRef.current.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.8));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', modeRef.current === 'map-explorer' ? 'map-explorer-canvas' : 'arena-canvas');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7cb3d8);
    scene.fog = new THREE.FogExp2(0x8bb9d9, 0.00056);

    // Mandatory studio/sky IBL for metallic weapons, vehicles & water reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.25,
      2600,
    );

    // 3-Point Outdoor Daylight Rig: Warm Sun Key + Cool Sky/Ground Hemisphere + Soft Rim
    const hemiLight = new THREE.HemisphereLight(0xaad8ff, 0x3b4d36, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.95);
    sunLight.position.set(650, 260, 350);
    sunLight.castShadow = !isSoftwareGl && graphicsRef.current.shadowsEnabled;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 650;
    sunLight.shadow.camera.left = -130;
    sunLight.shadow.camera.right = 130;
    sunLight.shadow.camera.top = 130;
    sunLight.shadow.camera.bottom = -130;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Build full 3D Island World
    const worldCtx: World3DContext = buildIslandWorld3D(mapEngineRef.current, renderer);
    scene.add(worldCtx.worldGroup);

    // Dynamic 3D Rain Particle System (around camera, hidden on Low graphics preset)
    const rainPositions = new Float32Array(RAIN_DROP_COUNT * 3);
    for (let i = 0; i < RAIN_DROP_COUNT; i++) {
      rainPositions[i * 3] = (((i * 73) % 1000) / 1000 - 0.5) * 90;
      rainPositions[i * 3 + 1] = ((i * 137) % 1000) / 1000 * 44;
      rainPositions[i * 3 + 2] = (((i * 199) % 1000) / 1000 - 0.5) * 90;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbe7ff,
      size: 0.34,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    rainPoints.frustumCulled = false;
    scene.add(rainPoints);

    // 3D Transport Airplane
    const airplane3D = buildAirplane3D();
    scene.add(airplane3D.group);

    // 3D Safe Zone Energy Barrier + Target Ring (sized for 4000m Pulau Nawasena + 135m Frost Peak)
    const zoneWallGeo = new THREE.CylinderGeometry(1, 1, 560, 48, 1, true);
    const zoneWallMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const zoneWallMesh = new THREE.Mesh(zoneWallGeo, zoneWallMat);
    scene.add(zoneWallMesh);

    const nextZoneRingGeo = new THREE.RingGeometry(0.985, 1.0, 64);
    nextZoneRingGeo.rotateX(-Math.PI / 2);
    const nextZoneRingMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nextZoneRing = new THREE.Mesh(nextZoneRingGeo, nextZoneRingMat);
    scene.add(nextZoneRing);

    // 3D World Location Pin Skybeam
    const pinBeaconGeo = new THREE.CylinderGeometry(0.9, 2.2, 420, 10, 1, true);
    const pinBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pinBeacon = new THREE.Mesh(pinBeaconGeo, pinBeaconMat);
    pinBeacon.visible = false;
    scene.add(pinBeacon);

    // 3D Vehicles Pool
    const vehicleMeshes = new Map<string, VehicleMesh3D>();
    for (const v of tpsRef.current.vehicles) {
      const vm = buildVehicleMesh3D(v.type);
      vm.group.position.set(v.x, walkableHeightAt(v.x, v.z), v.z);
      vm.group.rotation.y = v.heading;
      scene.add(vm.group);
      vehicleMeshes.set(v.id, vm);
    }

    // 3D Loot Pickup Meshes
    const lootGroup = new THREE.Group();
    scene.add(lootGroup);
    const lootBoxGeo = new THREE.BoxGeometry(1.15, 0.72, 0.85);
    const lootMeshes = new Map<number, THREE.Mesh>();
    const lootMats: THREE.Material[] = [];

    const rebuildLootMeshes = () => {
      for (const m of lootMeshes.values()) lootGroup.remove(m);
      lootMeshes.clear();
      lootMats.forEach((m) => m.dispose());
      lootMats.length = 0;

      for (const item of tpsRef.current.lootPickups) {
        const mat = new THREE.MeshStandardMaterial({
          color: item.color,
          emissive: item.color,
          emissiveIntensity: 0.35,
          roughness: 0.35,
          metalness: 0.3,
        });
        lootMats.push(mat);
        const mesh = new THREE.Mesh(lootBoxGeo, mat);
        const bldg = mapEngineRef.current.findBuildingAt(item.x, item.z, 1.0);
        const baseY = bldg
          ? walkableHeightAt(bldg.cx, bldg.cz) + 0.25 + (item.floorIndex ?? 0) * bldg.floorHeight
          : walkableHeightAt(item.x, item.z);
        mesh.position.set(item.x, baseY + 0.65, item.z);
        mesh.castShadow = !isSoftwareGl;
        lootGroup.add(mesh);
        lootMeshes.set(item.id, mesh);
      }
    };
    rebuildLootMeshes();

    // Object-Pooled Bullet Tracers
    const tracerGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 6);
    tracerGeo.rotateX(Math.PI * 0.5);
    const tracerPlayerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const tracerBotMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
    const tracerPool: Array<{ mesh: THREE.Mesh; life: number }> = [];
    for (let i = 0; i < TRACER_POOL_SIZE; i++) {
      const m = new THREE.Mesh(tracerGeo, tracerPlayerMat);
      m.visible = false;
      scene.add(m);
      tracerPool.push({ mesh: m, life: 0 });
    }
    let tracerCursor = 0;

    // 50 Articulated 3D Humanoid Rigs
    const playerRigs = new Map<number, HumanoidRig3D>();
    const playerWalkPhases = new Map<number, number>();
    let lastLocalWeaponKey = '';
    let localWeaponBundle: ReturnType<typeof buildWeaponMesh3D> | null = null;
    let lastSkinKey = '';
    let brPetRig: PetRig3D | null = null;
    let lastBrPetKey = '';

    const getOrCreateRig = (id: number, isLocal: boolean): HumanoidRig3D => {
      let rig = playerRigs.get(id);
      if (!rig) {
        rig = createHumanoidRig3D(isLocal, customizationRef.current);
        scene.add(rig.root);
        playerRigs.set(id, rig);
        if (!isLocal) {
          const botGun = buildWeaponMesh3D('ar15', 'iron', 'none');
          rig.weaponSocket.add(botGun.group);
          botGun.group.userData._autoDispose = botGun.dispose;
        }
      }
      return rig;
    };

    const syncLocalWeaponMesh = (
      rig: HumanoidRig3D,
      weaponId: WeaponId,
      scope: ScopeAttachment,
      muzzle: MuzzleAttachment,
      weaponSkin: WeaponSkinId = 'std_matte',
    ) => {
      const key = `${weaponId}_${scope}_${muzzle}_${weaponSkin}`;
      if (key === lastLocalWeaponKey) return;
      lastLocalWeaponKey = key;
      if (localWeaponBundle) {
        rig.weaponSocket.remove(localWeaponBundle.group);
        localWeaponBundle.dispose();
      }
      localWeaponBundle = buildWeaponMesh3D(weaponId, scope, muzzle, weaponSkin);
      rig.weaponSocket.add(localWeaponBundle.group);
    };

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer & Touch Camera Look Handlers (Right side of viewport or mouse drag / wheel zoom)
    let lookPointerId: number | null = null;
    let lastPointerX = 0;
    let lastPointerY = 0;
    const dom = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) {
        inputRef.current.aiming = true;
      } else if (e.button === 0 && modeRef.current === 'battle-royale') {
        inputRef.current.firing = true;
      }
      if (lookPointerId === null) {
        lookPointerId = e.pointerId;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === dom) {
        tpsRef.current.addCameraDelta(e.movementX, e.movementY, inputRef.current.aiming, sensitivityRef?.current);
        return;
      }
      if (lookPointerId === e.pointerId) {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        tpsRef.current.addCameraDelta(dx, dy, inputRef.current.aiming, sensitivityRef?.current);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        inputRef.current.aiming = false;
      } else if (e.button === 0) {
        inputRef.current.firing = false;
      }
      if (lookPointerId === e.pointerId) {
        lookPointerId = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      tpsRef.current.adjustZoom(Math.sign(e.deltaY));
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', onContextMenu);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // Main Render & Physics Frame Loop
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let fpsAccumulator = 0;
    let fpsFrames = 0;
    let measuredFps = 60;
    let hudSyncAccum = 0;
    let lastLootCount = tpsRef.current.lootPickups.length;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const elapsedMs = now - lastNow;

      // Respect FPS cap on hardware GPUs (30 / 60 / 90)
      const targetFps = graphicsRef.current.targetFps;
      const minIntervalMs = targetFps >= 90 ? 0 : 1000 / targetFps - 1.5;
      if (!isSoftwareGl && elapsedMs < minIntervalMs) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, elapsedMs / 1000));
      lastNow = now;

      fpsAccumulator += dt;
      fpsFrames += 1;
      if (fpsAccumulator >= 0.5) {
        measuredFps = Math.round(fpsFrames / fpsAccumulator);
        fpsAccumulator = 0;
        fpsFrames = 0;
      }

      const gfx = graphicsRef.current;
      const tps = tpsRef.current;
      const br = brEngineRef.current;
      const mapEng = mapEngineRef.current;

      // Apply Graphics & Optimization Settings dynamically
      if (!isSoftwareGl) {
        const qualityScale =
          gfx.quality === 'Low' ? 0.65 : gfx.quality === 'Medium' ? 0.85 : gfx.quality === 'High' ? 1.1 : 1.5;
        const targetDpr = gfx.dynamicResolution ? Math.min(window.devicePixelRatio, qualityScale) : 1;
        if (Math.abs(renderer.getPixelRatio() - targetDpr) > 0.05) {
          renderer.setPixelRatio(targetDpr);
        }
        renderer.shadowMap.enabled = gfx.shadowsEnabled && gfx.quality !== 'Low';
        sunLight.castShadow = renderer.shadowMap.enabled;
      }
      camera.far = gfx.quality === 'Low' ? 1150 : gfx.quality === 'Medium' ? 1650 : gfx.quality === 'High' ? 2400 : 3400;
      camera.updateProjectionMatrix();

      // Rebuild loot meshes if match restarted
      if (tps.lootPickups.length !== lastLootCount) {
        lastLootCount = tps.lootPickups.length;
        rebuildLootMeshes();
      }

      // Step simulation if not paused
      if (!pausedRef.current) {
        if (modeRef.current === 'battle-royale') {
          tps.stepBattleRoyale3D(dt, inputRef.current, br, mapEng, worldCtx.resolveHorizontalCollision);
        } else {
          // 3D Map Explorer mode
          const mv = tps.computeCameraRelativeMove(inputRef.current.moveX, inputRef.current.moveY);
          mapEng.tick(dt, { x: mv.vx, z: mv.vz });
          tps.fireCooldown = Math.max(0, tps.fireCooldown - dt);
          tps.shootPulse = Math.max(0, tps.shootPulse - dt * 6);
        }
      }

      // Animate water ripple, waterfall rush & mist, drifting clouds, and comms beacons
      worldCtx.waterMesh.position.y = WATER_LEVEL_Y + Math.sin(now * 0.0014) * 0.16;
      worldCtx.waterfallTex.offset.y -= dt * 1.45;
      worldCtx.waterfallMist.children.forEach((puff, idx) => {
        puff.position.y = WATER_LEVEL_Y + 1.6 + ((idx % 3) * 1.2) + Math.sin(now * 0.003 + idx) * 0.7;
      });
      worldCtx.cloudGroup.children.forEach((c, idx) => {
        c.position.x += dt * (2.6 + (idx % 4) * 0.8);
        if (c.position.x > 4400) c.position.x = -400;
      });
      const blinkOn = Math.sin(now * 0.006) > 0;
      worldCtx.beaconLights.forEach((b, idx) => {
        b.visible = ((idx % 2 === 0) ? blinkOn : !blinkOn);
      });

      const activeActor =
        modeRef.current === 'map-explorer'
          ? null
          : br.players.find((p) => p.id === followPlayerIdRef.current && p.state !== 'ELIMINATED') ??
            br.getLocalHumanPlayer();

      const camFocusX = modeRef.current === 'map-explorer' ? mapEng.playerPos.x : activeActor?.position.x ?? MAP_SIZE_METERS * 0.5;
      const camFocusZ = modeRef.current === 'map-explorer' ? mapEng.playerPos.z : activeActor?.position.y ?? MAP_SIZE_METERS * 0.5;
      const focusGroundY = walkableHeightAt(camFocusX, camFocusZ, tps.playerElevation);

      // Dynamic Day/Night Cycle + Tropical Rain & Mountain Mist Atmosphere
      // Starts in crisp bright daylight and glides gradually through sunset -> tactical night -> dawn
      const cycleSec = (now * 0.001 + 32) % 180;
      const dayPhase = cycleSec / 180; // 0..1
      const sunAngle = dayPhase * Math.PI * 2;
      const dayElevation = Math.sin(sunAngle); // +1 noon, 0 horizon, -1 midnight
      const daylight = THREE.MathUtils.clamp((dayElevation + 0.25) / 1.25, 0, 1);
      const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(dayElevation) * 3.4, 0, 1);

      // Periodic rain shower window around afternoon/evening transition
      const rainRaw = Math.sin(dayPhase * Math.PI * 2 - 2.3);
      const rainIntensity = gfx.quality === 'Low' ? 0 : THREE.MathUtils.clamp((rainRaw - 0.58) / 0.35, 0, 1);

      _curSky.copy(_skyNight).lerp(_skyDay, daylight).lerp(_skySunset, sunsetFactor * 0.55).lerp(_skyRain, rainIntensity * 0.68);
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(_curSky);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_curSky);
        const mountainMistBoost = focusGroundY > 38 ? THREE.MathUtils.clamp((focusGroundY - 38) / 90, 0, 0.00032) : 0;
        const rainFogBoost = rainIntensity * 0.00055;
        scene.fog.density = 0.00048 + mountainMistBoost + rainFogBoost;
      }

      _curSun.copy(_sunNight).lerp(_sunDay, daylight).lerp(_sunSunset, sunsetFactor * 0.65);
      sunLight.color.copy(_curSun);
      sunLight.intensity = THREE.MathUtils.lerp(0.55, 2.05, daylight) * (1 - rainIntensity * 0.38);
      hemiLight.intensity = THREE.MathUtils.lerp(0.42, 0.78, daylight);
      worldCtx.cloudMat.color.copy(_curSky).lerp(_sunDay, 0.55);
      worldCtx.terrainMat.roughness = THREE.MathUtils.lerp(0.9, 0.58, rainIntensity);
      worldCtx.puddleMat.opacity = THREE.MathUtils.lerp(0.45, 0.85, rainIntensity);

      if (rainIntensity > 0.04) {
        rainPoints.visible = true;
        rainMat.opacity = rainIntensity * 0.62;
        rainPoints.position.set(camFocusX, focusGroundY, camFocusZ);
        const rAttr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < RAIN_DROP_COUNT; i++) {
          let ry = rAttr.getY(i) - dt * (36 + (i % 7) * 2.5);
          if (ry < -4) ry = 40;
          rAttr.setY(i, ry);
        }
        rAttr.needsUpdate = true;
      } else {
        rainPoints.visible = false;
      }

      // Chunk & Occlusion Streaming
      worldCtx.updateWorldStreaming(camFocusX, camFocusZ, camera, gfx);

      // Update building swinging doors, roof cutaway when inside, & occlusion culling
      const cullDist = gfx.occlusionCulling
        ? gfx.quality === 'Low'
          ? 420
          : gfx.quality === 'Medium'
            ? 680
            : gfx.quality === 'High'
              ? 1050
              : 1550
        : 2600;
      for (const bundle of worldCtx.buildingBundles) {
        const b = bundle.building;
        bundle.doorPivot.rotation.y = b.door.openProgress * (Math.PI * 0.48);
        const insideThis = mapEng.currentInsideBuilding?.id === b.id;
        bundle.roofMat.opacity = THREE.MathUtils.damp(bundle.roofMat.opacity, insideThis ? 0.14 : 1.0, 10, dt);
        const dSq = (b.cx - camFocusX) ** 2 + (b.cz - camFocusZ) ** 2;
        bundle.group.visible = dSq <= cullDist * cullDist;
      }

      // Update LOD trees (only for nearby LOD nodes within render radius)
      const lodCullSq = cullDist * cullDist * 1.4;
      for (const lod of worldCtx.lodNodes) {
        const dSq = (lod.position.x - camFocusX) ** 2 + (lod.position.z - camFocusZ) ** 2;
        if (dSq <= lodCullSq) {
          lod.visible = true;
          lod.update(camera);
        } else if (gfx.occlusionCulling) {
          lod.visible = false;
        }
      }

      // Update 3D Vehicles with genuine terrain slope pitch/roll alignment & tunnel support
      for (const v of tps.vehicles) {
        const vm = vehicleMeshes.get(v.id);
        if (!vm) continue;
        const dSq = (v.x - camFocusX) ** 2 + (v.z - camFocusZ) ** 2;
        vm.group.visible = !gfx.occlusionCulling || dSq <= cullDist * cullDist;
        if (!vm.group.visible) continue;

        const isActive = v.id === tps.activeVehicleId;
        const refElev = isActive ? tps.playerElevation : undefined;
        const vy = walkableHeightAt(v.x, v.z, refElev);
        vm.group.position.set(v.x, vy, v.z);

        const inTun = Boolean(getTunnelAt(v.x, v.z));
        const onBridge = !inTun && vy > groundHeightAt(v.x, v.z) + 0.5;
        if (inTun || onBridge) {
          _vehUp.set(0, 1, 0);
        } else {
          const n = getTerrainNormalAt(v.x, v.z, 2.4);
          _vehUp.set(n.x, n.y, n.z).normalize();
        }
        _vehFwd.set(Math.sin(v.heading), 0, Math.cos(v.heading));
        _vehRight.crossVectors(_vehUp, _vehFwd).normalize();
        _vehOrthoFwd.crossVectors(_vehRight, _vehUp).normalize();
        _vehMat4.makeBasis(_vehRight, _vehUp, _vehOrthoFwd);
        _vehTargetQuat.setFromRotationMatrix(_vehMat4);
        vm.group.quaternion.slerp(_vehTargetQuat, Math.min(1, dt * 12));

        for (const w of vm.wheels) {
          w.rotation.x = v.wheelSpin;
        }
      }

      // Update 3D Loot Pickups (bob + spin + distance cull)
      for (const item of tps.lootPickups) {
        const mesh = lootMeshes.get(item.id);
        if (!mesh) continue;
        const dSq = (item.x - camFocusX) ** 2 + (item.z - camFocusZ) ** 2;
        mesh.visible = !item.collected && dSq <= 160 * 160;
        if (mesh.visible) {
          mesh.rotation.y += dt * 1.6;
        }
      }

      // Update Location Pin Skybeam
      if (mapEng.activePin) {
        pinBeacon.visible = true;
        const py = walkableHeightAt(mapEng.activePin.x, mapEng.activePin.z);
        pinBeacon.position.set(mapEng.activePin.x, py + 210, mapEng.activePin.z);
      } else {
        pinBeacon.visible = false;
      }

      // Spawn & Update Pooled Bullet Tracers
      while (tps.pendingTracers.length > 0) {
        const ev = tps.pendingTracers.shift()!;
        const slot = tracerPool[tracerCursor];
        tracerCursor = (tracerCursor + 1) % TRACER_POOL_SIZE;
        slot.life = 0.09;
        slot.mesh.visible = true;
        slot.mesh.material = ev.isPlayer ? tracerPlayerMat : tracerBotMat;
        const dist = Math.max(0.5, ev.start.distanceTo(ev.end));
        _tracerMid.addVectors(ev.start, ev.end).multiplyScalar(0.5);
        _tracerDir.subVectors(ev.end, ev.start).normalize();
        slot.mesh.position.copy(_tracerMid);
        slot.mesh.scale.set(1, 1, dist);
        slot.mesh.lookAt(ev.end);
      }
      for (const slot of tracerPool) {
        if (!slot.mesh.visible) continue;
        slot.life -= dt;
        if (slot.life <= 0) slot.mesh.visible = false;
      }

      // Update Airplane + Safe Zone + 50 Players in Battle Royale Mode
      const planeAltScale = 0.42; // 1400 * 0.42 = 588m above Frost Peak (+135m)
      if (modeRef.current === 'battle-royale') {
        const planeVisible = br.airplane.isActive || br.matchPhase === 'PREPARATION';
        airplane3D.group.visible = planeVisible;
        if (planeVisible) {
          airplane3D.group.position.set(
            br.airplane.currentPosition.x,
            br.config.planeAltitudeMeters * planeAltScale,
            br.airplane.currentPosition.y,
          );
          airplane3D.group.rotation.y = Math.atan2(
            br.airplane.endPosition.x - br.airplane.startPosition.x,
            br.airplane.endPosition.y - br.airplane.startPosition.y,
          );
          airplane3D.propellers.forEach((p) => (p.rotation.z += dt * 36));
          airplane3D.strobeMesh.visible = Math.sin(now * 0.015) > 0;
        }

        // Safe Zone Dome & Next Ring
        zoneWallMesh.visible = true;
        zoneWallMesh.position.set(br.safeZone.currentCenter.x, 220, br.safeZone.currentCenter.y);
        const r = Math.max(2, br.safeZone.currentRadius);
        zoneWallMesh.scale.set(r, 1, r);
        zoneWallMat.color.setHex(br.safeZone.stage === 'SHRINKING' ? 0xf59e0b : 0x38bdf8);

        nextZoneRing.visible = br.safeZone.stage !== 'FINALIZED';
        const targetGroundY = Math.max(
          WATER_LEVEL_Y + 0.5,
          walkableHeightAt(br.safeZone.targetCenter.x, br.safeZone.targetCenter.y),
        );
        nextZoneRing.position.set(br.safeZone.targetCenter.x, targetGroundY + 1.5, br.safeZone.targetCenter.y);
        const nr = Math.max(2, br.safeZone.targetRadius);
        nextZoneRing.scale.set(nr, nr, 1);

        // Sync 50 Humanoid Rigs
        const lo = loadoutRef?.current;
        const skinKey = lo
          ? JSON.stringify(lo)
          : `${customizationRef.current.skin}_${customizationRef.current.costume}`;
        for (const p of br.players) {
          const rig = getOrCreateRig(p.id, p.isLocalHuman);
          const visible = p.state !== 'ELIMINATED' && p.state !== 'IN_AIRPLANE' && p.state !== 'IN_PREPARATION' && !(p.isLocalHuman && tps.activeVehicleId !== null);
          rig.root.visible = visible;
          if (!visible) continue;

          if (p.isLocalHuman) {
            if (skinKey !== lastSkinKey) {
              lastSkinKey = skinKey;
              if (lo) applyLobbyLoadoutToRig(rig, lo);
              else applyHumanoidCustomization(rig, customizationRef.current);
            }
            const activeW = tps.weapons[tps.activeSlot];
            const meshId: WeaponId = activeW.spec.id === 'pistol' || activeW.spec.id === 'melee' ? 'mp5k' : activeW.spec.id;
            syncLocalWeaponMesh(rig, meshId, activeW.scope, activeW.muzzle, lo?.weaponSkin ?? 'std_matte');
            if (localWeaponBundle) {
              localWeaponBundle.group.visible = activeW.spec.id !== 'melee';
              const s = activeW.spec.id === 'pistol' ? 0.52 : 1.0;
              localWeaponBundle.group.scale.set(s, s, s);
            }
          }

          const groundY = p.isLocalHuman
            ? mapEng.getWalkableHeightAt(p.position.x, p.position.y, tps.playerElevation)
            : walkableHeightAt(p.position.x, p.position.y);
          const visualAlt = (p.altitude / br.config.planeAltitudeMeters) * (br.config.planeAltitudeMeters * planeAltScale);
          const extraJump = p.isLocalHuman ? tps.jumpHeightOffset : 0;
          rig.root.position.set(p.position.x, groundY + visualAlt + extraJump, p.position.y);
          rig.root.rotation.y = Math.atan2(Math.cos(p.headingRadians), Math.sin(p.headingRadians));

          // Distance culling / animation skip for distant bots
          const distToCamSq = (p.position.x - camFocusX) ** 2 + (p.position.y - camFocusZ) ** 2;
          if (!p.isLocalHuman && distToCamSq > 320 * 320) continue;

          const speed = Math.hypot(p.velocity.x, p.velocity.y);
          let walkPhase = playerWalkPhases.get(p.id) ?? 0;
          walkPhase += dt * (speed > 22 ? 12 : speed > 2 ? 7.5 : 1.5);
          playerWalkPhases.set(p.id, walkPhase);

          let pose: HumanoidAnimPose = 'IDLE';
          if (p.state === 'SKYDIVING') pose = 'SKYDIVE';
          else if (p.state === 'PARACHUTING') pose = 'PARACHUTE';
          else if (p.isLocalHuman && !tps.isGrounded) pose = 'JUMP';
          else if (speed > 22) pose = 'SPRINT';
          else if (speed > 12) pose = 'RUN';
          else if (speed > 1.5) pose = 'WALK';

          animateHumanoidRig(
            rig,
            {
              pose,
              stance: p.isLocalHuman ? tps.stance : 'STAND',
              isAiming: p.isLocalHuman ? inputRef.current.aiming || inputRef.current.firing : false,
              shootPulse: p.isLocalHuman ? tps.shootPulse : 0,
              reloadProgress:
                p.isLocalHuman && tps.isReloading
                  ? 1 - tps.reloadTimer / Math.max(0.1, tps.weapons[tps.activeSlot].spec.reloadDuration)
                  : 0,
              aimPitch: p.isLocalHuman ? tps.camPitch : 0,
              walkCycle: walkPhase,
              parachuteDeploy: p.parachuteDeployProgress,
              parachuteSway: p.parachuteSwayPhase,
            },
            dt,
          );
        }
      } else {
        // Map Explorer Mode
        airplane3D.group.visible = false;
        zoneWallMesh.visible = false;
        nextZoneRing.visible = false;
        for (const [id, rig] of playerRigs) {
          rig.root.visible = id === 1;
        }
        const rig = getOrCreateRig(1, true);
        rig.root.visible = true;
        const lo = loadoutRef?.current;
        if (lo) applyLobbyLoadoutToRig(rig, lo);
        const activeW = tps.weapons[tps.activeSlot];
        const meshId: WeaponId = activeW.spec.id === 'pistol' || activeW.spec.id === 'melee' ? 'mp5k' : activeW.spec.id;
        syncLocalWeaponMesh(rig, meshId, activeW.scope, activeW.muzzle, lo?.weaponSkin ?? 'std_matte');
        if (localWeaponBundle) {
          localWeaponBundle.group.visible = activeW.spec.id !== 'melee';
          const s = activeW.spec.id === 'pistol' ? 0.52 : 1.0;
          localWeaponBundle.group.scale.set(s, s, s);
        }
        const py = mapEng.playerElevation;
        rig.root.position.set(mapEng.playerPos.x, py, mapEng.playerPos.z);
        rig.root.rotation.y = Math.atan2(Math.cos(mapEng.playerHeading), Math.sin(mapEng.playerHeading));
        const moving = Math.hypot(inputRef.current.moveX, inputRef.current.moveY) > 0.1;
        const wp = (playerWalkPhases.get(1) ?? 0) + dt * (moving ? 9 : 1.5);
        playerWalkPhases.set(1, wp);
        animateHumanoidRig(
          rig,
          {
            pose: moving ? 'RUN' : 'IDLE',
            stance: tps.stance,
            isAiming: inputRef.current.aiming,
            shootPulse: tps.shootPulse,
            reloadProgress: 0,
            aimPitch: tps.camPitch,
            walkCycle: wp,
            parachuteDeploy: 1,
            parachuteSway: 0,
          },
          dt,
        );
      }

      // Sync Following 3D Pet when player is on the ground (both BR & Map Explorer)
      const loPet = loadoutRef?.current;
      const desiredPetKey = loPet ? `${loPet.pet}_${loPet.petSkin}` : 'none_pet_default';
      if (desiredPetKey !== lastBrPetKey) {
        lastBrPetKey = desiredPetKey;
        if (brPetRig) {
          scene.remove(brPetRig.root);
          brPetRig.dispose();
          brPetRig = null;
        }
        if (loPet && loPet.pet !== 'none') {
          brPetRig = createPetRig3D(loPet.pet, loPet.petSkin);
          scene.add(brPetRig.root);
        }
      }
      if (brPetRig) {
        const showPet =
          modeRef.current === 'map-explorer' ||
          (activeActor?.isLocalHuman && activeActor.state === 'ON_GROUND' && !tps.activeVehicleId);
        brPetRig.root.visible = Boolean(showPet);
        if (showPet) {
          const targetPx = camFocusX + 1.35;
          const targetPz = camFocusZ + 0.95;
          const pY = walkableHeightAt(targetPx, targetPz);
          brPetRig.root.position.x = THREE.MathUtils.damp(brPetRig.root.position.x, targetPx, 6, dt);
          brPetRig.root.position.z = THREE.MathUtils.damp(brPetRig.root.position.z, targetPz, 6, dt);
          brPetRig.root.position.y = THREE.MathUtils.damp(brPetRig.root.position.y, pY, 10, dt);
          animatePetRig3D(brPetRig, now * 0.001, dt);
        }
      }

      // Third-Person Shooter Camera Choreography + Wall Collision Clamping + ADS FOV
      const activeScope = tps.weapons[tps.activeSlot].scope;
      const isAiming = inputRef.current.aiming && modeRef.current === 'battle-royale' && activeActor?.state === 'ON_GROUND';
      const targetFov = isAiming
        ? activeScope === 'scope_4x'
          ? 24
          : activeScope === 'scope_2x'
            ? 34
            : 44
        : tps.activeVehicleId
          ? 70
          : activeActor?.state === 'SKYDIVING'
            ? 74
            : 62;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 12, dt);
        camera.updateProjectionMatrix();
      }

      const effPitch = tps.camPitch - tps.recoilPitchOffset;
      const fwdX = Math.sin(tps.camYaw);
      const fwdZ = -Math.cos(tps.camYaw);
      const rightX = Math.cos(tps.camYaw);
      const rightZ = Math.sin(tps.camYaw);

      if (modeRef.current === 'battle-royale' && activeActor && (activeActor.state === 'IN_AIRPLANE' || activeActor.state === 'IN_PREPARATION')) {
        // Cinematic Follow Cam behind 3D Transport Airplane
        const ax = br.airplane.currentPosition.x;
        const az = br.airplane.currentPosition.y;
        const ay = br.config.planeAltitudeMeters * planeAltScale;
        _camPivot.set(ax, ay + 6, az);
        _camDesired.set(
          ax - fwdX * 48,
          ay + 20 + Math.sin(effPitch) * 18,
          az - fwdZ * 48,
        );
        _camLookAt.set(ax, ay, az);
      } else if (modeRef.current === 'battle-royale' && activeActor && (activeActor.state === 'SKYDIVING' || activeActor.state === 'PARACHUTING')) {
        // Dynamic Skydiving / Parachute Chase Cam
        const gy = walkableHeightAt(activeActor.position.x, activeActor.position.y);
        const ay = gy + (activeActor.altitude / br.config.planeAltitudeMeters) * (br.config.planeAltitudeMeters * planeAltScale);
        _camPivot.set(activeActor.position.x, ay + 2, activeActor.position.y);
        const dist = activeActor.state === 'PARACHUTING' ? 12.5 : 10.5;
        _camDesired.set(
          activeActor.position.x - fwdX * dist * Math.cos(effPitch),
          ay + 3.2 + Math.sin(effPitch) * dist,
          activeActor.position.y - fwdZ * dist * Math.cos(effPitch),
        );
        _camLookAt.set(activeActor.position.x, ay + 1.8, activeActor.position.y);
      } else {
        // On-Foot TPS Over-Shoulder Camera (or Vehicle Chase Camera)
        const baseY =
          (modeRef.current === 'battle-royale'
            ? mapEng.getWalkableHeightAt(camFocusX, camFocusZ, tps.playerElevation) + tps.jumpHeightOffset
            : mapEng.playerElevation);
        const pivotH = tps.activeVehicleId ? 2.5 : tps.stance === 'PRONE' ? 0.95 : tps.stance === 'CROUCH' ? 1.55 : 2.15;
        const shoulderSide = tps.activeVehicleId ? 0 : isAiming ? 0.85 : 0.68;
        const dist = tps.activeVehicleId ? 10.5 : isAiming ? 2.6 : tps.camZoomDist;

        _camPivot.set(camFocusX + rightX * shoulderSide, baseY + pivotH, camFocusZ + rightZ * shoulderSide);
        _camDesired.set(
          _camPivot.x - fwdX * dist * Math.cos(effPitch),
          _camPivot.y + Math.sin(effPitch) * dist + 0.55,
          _camPivot.z - fwdZ * dist * Math.cos(effPitch),
        );
        const clampedCam = worldCtx.clampCameraAgainstWorld(_camPivot, _camDesired);
        _camDesired.copy(clampedCam);
        _camLookAt.set(
          _camPivot.x + fwdX * 18,
          _camPivot.y - Math.sin(effPitch) * 14,
          _camPivot.z + fwdZ * 18,
        );
      }

      _camCurrentPos.x = THREE.MathUtils.damp(_camCurrentPos.x, _camDesired.x, 16, dt);
      _camCurrentPos.y = THREE.MathUtils.damp(_camCurrentPos.y, _camDesired.y, 16, dt);
      _camCurrentPos.z = THREE.MathUtils.damp(_camCurrentPos.z, _camDesired.z, 16, dt);
      _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _camLookAt.x, 18, dt);
      _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _camLookAt.y, 18, dt);
      _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _camLookAt.z, 18, dt);

      camera.position.copy(_camCurrentPos);
      camera.lookAt(_camCurrentLook);
      camera.up.copy(_upVec);

      // Keep sun shadow frustum centered near player for sharp local shadows across all mountain elevations
      const focusY = walkableHeightAt(camFocusX, camFocusZ);
      sunLight.position.set(camFocusX + 120, focusY + 210, camFocusZ - 90);
      sunLight.target.position.set(camFocusX, focusY, camFocusZ);
      sunLight.target.updateMatrixWorld();

      renderer.render(scene, camera);

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.085) {
        hudSyncAccum = 0;
        hudSyncRef.current(measuredFps);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Snap camera near starting focus
    const initX = modeRef.current === 'map-explorer' ? mapEngineRef.current.playerPos.x : MAP_SIZE_METERS * 0.5;
    const initZ = modeRef.current === 'map-explorer' ? mapEngineRef.current.playerPos.z : MAP_SIZE_METERS * 0.5;
    _camCurrentPos.set(initX, groundHeightAt(initX, initZ) + 14, initZ + 18);
    _camCurrentLook.set(initX, groundHeightAt(initX, initZ) + 2, initZ);

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();

      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      if (localWeaponBundle) localWeaponBundle.dispose();
      brPetRig?.dispose();
      playerRigs.forEach((rig) => rig.dispose());
      vehicleMeshes.forEach((vm) => vm.dispose());
      airplane3D.dispose();
      zoneWallGeo.dispose();
      zoneWallMat.dispose();
      nextZoneRingGeo.dispose();
      nextZoneRingMat.dispose();
      pinBeaconGeo.dispose();
      pinBeaconMat.dispose();
      lootBoxGeo.dispose();
      lootMats.forEach((m) => m.dispose());
      tracerGeo.dispose();
      tracerPlayerMat.dispose();
      tracerBotMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      worldCtx.disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [brEngineRef, customizationRef, followPlayerIdRef, graphicsRef, inputRef, mapEngineRef, pausedRef, tpsRef]);

  return (
    <div className="relative w-full h-full bg-[#0B1117]">
      <div ref={mountRef} className="w-full h-full touch-none select-none" />
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0B1117]/95 text-slate-200 text-sm">
          Restoring 3D graphics context...
        </div>
      )}
    </div>
  );
}
