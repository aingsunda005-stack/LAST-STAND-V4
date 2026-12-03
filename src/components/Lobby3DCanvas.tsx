import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  animateHumanoidRig,
  applyLobbyLoadoutToRig,
  buildWeaponMesh3D,
  createHumanoidRig3D,
  HumanoidAnimPose,
  HumanoidRig3D,
} from '../game3d/character3d';
import { animatePetRig3D, createPetRig3D, PetRig3D } from '../game3d/pet3d';
import { buildAirplane3D, buildVehicleMesh3D } from '../game3d/vehiclesAndPlane3d';
import { AccountSettingsData, EmoteId, PartyMemberState, PlayerLoadout } from '../shared/lobbyTypes';

export type LobbyPoseMode = 'IDLE' | 'WALK' | 'RUN' | 'EMOTE' | 'VICTORY';

interface Lobby3DCanvasProps {
  localLoadout: PlayerLoadout;
  partyMembers: PartyMemberState[];
  settings: AccountSettingsData;
  poseMode: LobbyPoseMode;
  activeEmote: EmoteId;
  zoomTargetRef: React.MutableRefObject<number>;
  previewLoadout?: Partial<PlayerLoadout> | null;
  resetCameraNonce?: number;
}

const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _currPos = new THREE.Vector3(0, 7.5, 12.2);
const _currLook = new THREE.Vector3(0, 1.38, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.RENDERER;
    const gpu = String(param ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createSkyBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#0a2548');
  grad.addColorStop(0.28, '#17569b');
  grad.addColorStop(0.54, '#3897e6');
  grad.addColorStop(0.76, '#8bd3ff');
  grad.addColorStop(0.92, '#c8ecff');
  grad.addColorStop(1.0, '#103b63');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHelipadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#182332';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed radial vignette
  const rad = ctx.createRadialGradient(256, 256, 32, 256, 256, 256);
  rad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  rad.addColorStop(0.62, 'rgba(15, 23, 42, 0.1)');
  rad.addColorStop(1, 'rgba(7, 13, 22, 0.72)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  // Tactical plate grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Outer golden-yellow command ring
  ctx.strokeStyle = '#f5b700';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();

  // Electric cyan holo ring
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 256, 168, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 14]);
  ctx.beginPath();
  ctx.arc(256, 256, 132, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center emblem "LS"
  ctx.fillStyle = 'rgba(248, 250, 252, 0.16)';
  ctx.font = '800 96px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LS', 256, 260);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createApronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#253142';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.1)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Yellow hazard corner markings
  ctx.fillStyle = 'rgba(245, 183, 0, 0.35)';
  ctx.fillRect(18, 244, 90, 12);
  ctx.fillRect(404, 244, 90, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function Lobby3DCanvas({
  localLoadout,
  partyMembers,
  settings,
  poseMode,
  activeEmote,
  zoomTargetRef,
  previewLoadout,
  resetCameraNonce = 0,
}: Lobby3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const localLoadoutRef = useRef(localLoadout);
  localLoadoutRef.current = previewLoadout ? { ...localLoadout, ...previewLoadout } : localLoadout;
  const partyRef = useRef(partyMembers);
  partyRef.current = partyMembers;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const poseModeRef = useRef(poseMode);
  poseModeRef.current = poseMode;
  const activeEmoteRef = useRef(activeEmote);
  activeEmoteRef.current = activeEmote;
  const resetNonceRef = useRef(resetCameraNonce);

  const triggerResetRef = useRef(false);
  useEffect(() => {
    if (resetCameraNonce !== resetNonceRef.current) {
      resetNonceRef.current = resetCameraNonce;
      triggerResetRef.current = true;
    }
  }, [resetCameraNonce]);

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
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl && settingsRef.current.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.8));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'lobby-3d-canvas');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyTex = createSkyBackdropTexture();
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(0x7cc4f0, 0.0046);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      520,
    );

    // Cinematic 3-Point Coastal Daylight + Warm Key + Cyan Rim Lighting
    const hemi = new THREE.HemisphereLight(0xcbeafe, 0x1e3246, 1.05);
    scene.add(hemi);

    const keySun = new THREE.DirectionalLight(0xfff1d6, 2.35);
    keySun.position.set(18, 28, 18);
    keySun.castShadow = !isSoftwareGl;
    keySun.shadow.mapSize.set(1024, 1024);
    keySun.shadow.camera.left = -16;
    keySun.shadow.camera.right = 16;
    keySun.shadow.camera.top = 16;
    keySun.shadow.camera.bottom = -16;
    keySun.shadow.camera.near = 2;
    keySun.shadow.camera.far = 75;
    keySun.shadow.bias = -0.0005;
    keySun.shadow.normalBias = 0.02;
    scene.add(keySun);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
    fillLight.position.set(-14, 10, 12);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.25);
    rimLight.position.set(-10, 11, -18);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [skyTex];

    // 1. Coastal Ocean, Shoreline & Pulau Nawasena Peninsula Skyline
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0b588e,
      roughness: 0.18,
      metalness: 0.62,
    });
    const oceanGeo = new THREE.CircleGeometry(340, 48);
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.rotation.x = -Math.PI * 0.5;
    oceanMesh.position.y = -1.6;
    scene.add(oceanMesh);
    disposables.push(oceanGeo, oceanMat);

    // Sandy Coast & Island Shelf
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xc2a878, roughness: 0.92, metalness: 0.02 });
    const sandGeo = new THREE.CylinderGeometry(44, 58, 1.8, 32);
    const sandMesh = new THREE.Mesh(sandGeo, sandMat);
    sandMesh.position.set(0, -1.5, -2);
    scene.add(sandMesh);
    disposables.push(sandGeo, sandMat);

    const groundMat = new THREE.MeshStandardMaterial({ color: 0x2f533b, roughness: 0.9, metalness: 0.05 });
    const islandGeo = new THREE.CylinderGeometry(34, 42, 2.4, 32);
    const islandMesh = new THREE.Mesh(islandGeo, groundMat);
    islandMesh.position.set(0, -1.25, -2);
    islandMesh.receiveShadow = true;
    scene.add(islandMesh);
    disposables.push(islandGeo, groundMat);

    // Distant Pulau Nawasena Island Peaks & Urban Skyline across the bay
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x2c5641, roughness: 0.88, metalness: 0.05 });
    const cityTowerMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.35 });
    const cityGlassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.2,
      metalness: 0.72,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
    });
    disposables.push(peakMat, cityTowerMat, cityGlassMat);

    const skylineGroup = new THREE.Group();
    skylineGroup.position.set(22, -1.4, -76);
    const distantIslandGeo = new THREE.CylinderGeometry(36, 46, 5.5, 16);
    const distantIsland = new THREE.Mesh(distantIslandGeo, peakMat);
    distantIsland.position.set(0, 2.2, 0);
    skylineGroup.add(distantIsland);
    disposables.push(distantIslandGeo);

    const skylineSpecs = [
      [-16, 12, 4.5, 4.5, 2],
      [-9, 18, 5.2, 5.2, -3],
      [-1, 24, 6.2, 6.2, 1],
      [8, 16, 5.0, 4.5, -2],
      [15, 21, 5.5, 5.5, 4],
      [22, 11, 4.2, 4.2, -4],
      [-22, 9, 4.0, 4.0, -5],
    ];
    for (const [bx, bh, bw, bd, bz] of skylineSpecs) {
      const bGeo = new THREE.BoxGeometry(bw, bh, bd);
      const bMesh = new THREE.Mesh(bGeo, cityTowerMat);
      bMesh.position.set(bx, 4.5 + bh * 0.5, bz);
      const wGeo = new THREE.BoxGeometry(bw * 0.82, bh * 0.78, bd + 0.14);
      const wMesh = new THREE.Mesh(wGeo, cityGlassMat);
      wMesh.position.copy(bMesh.position);
      skylineGroup.add(bMesh, wMesh);
      disposables.push(bGeo, wGeo);
    }
    scene.add(skylineGroup);

    const peakPositions = [
      [-68, -78, 22, 34],
      [84, -95, 26, 40],
      [-98, -28, 17, 28],
      [96, -34, 15, 25],
    ];
    for (const [px, pz, h, r] of peakPositions) {
      const pGeo = new THREE.ConeGeometry(r, h, 7);
      const pMesh = new THREE.Mesh(pGeo, peakMat);
      pMesh.position.set(px, h * 0.42 - 1.7, pz);
      scene.add(pMesh);
      disposables.push(pGeo);
    }

    // 2. Modern Military Command Apron + Illuminated Character Holopad
    const apronTex = createApronTexture();
    apronTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const apronGeo = new THREE.CylinderGeometry(18.5, 19.2, 0.24, 32);
    const apronMat = new THREE.MeshStandardMaterial({
      map: apronTex,
      roughness: 0.78,
      metalness: 0.18,
    });
    const apronMesh = new THREE.Mesh(apronGeo, apronMat);
    apronMesh.position.set(0, -0.08, -2);
    apronMesh.receiveShadow = true;
    scene.add(apronMesh);
    disposables.push(apronTex, apronGeo, apronMat);

    const helipadTex = createHelipadTexture();
    helipadTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const padGeo = new THREE.CylinderGeometry(3.85, 4.15, 0.24, 36);
    const padMat = new THREE.MeshStandardMaterial({
      map: helipadTex,
      roughness: 0.48,
      metalness: 0.36,
    });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(0, 0.04, 0);
    padMesh.receiveShadow = true;
    scene.add(padMesh);
    disposables.push(helipadTex, padGeo, padMat);

    // Glowing Cyan Rotating Holo-Ring around the Operator Dais
    const holoRingGeo = new THREE.TorusGeometry(2.18, 0.045, 8, 48);
    const holoRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const holoRing = new THREE.Mesh(holoRingGeo, holoRingMat);
    holoRing.rotation.x = Math.PI * 0.5;
    holoRing.position.set(0, 0.17, 0);
    scene.add(holoRing);

    const holoGoldGeo = new THREE.TorusGeometry(2.52, 0.032, 8, 48);
    const holoGoldMat = new THREE.MeshBasicMaterial({ color: 0xf5b700 });
    const holoGoldRing = new THREE.Mesh(holoGoldGeo, holoGoldMat);
    holoGoldRing.rotation.x = Math.PI * 0.5;
    holoGoldRing.position.set(0, 0.165, 0);
    scene.add(holoGoldRing);
    disposables.push(holoRingGeo, holoRingMat, holoGoldGeo, holoGoldMat);

    // 3. Military Hangar / Command Bunker, Guardrails & Watchtower
    const bunkerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.32 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.55 });
    const amberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf5b700,
      emissive: 0xf5b700,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.48, metalness: 0.32 });
    const skyGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    disposables.push(bunkerMat, trimMat, amberGlowMat, hazardYellowMat, skyGlowMat);

    const hangarGroup = new THREE.Group();
    hangarGroup.position.set(-8.6, 0, -14.2);
    const hBodyGeo = new THREE.BoxGeometry(11, 5.2, 7.5);
    const hRoofGeo = new THREE.CylinderGeometry(3.9, 3.9, 11.2, 12, 1, false, 0, Math.PI);
    const hDoorGeo = new THREE.BoxGeometry(5.6, 3.8, 0.35);
    const hBody = new THREE.Mesh(hBodyGeo, bunkerMat);
    hBody.position.y = 2.6;
    hBody.castShadow = true;
    hBody.receiveShadow = true;
    const hRoof = new THREE.Mesh(hRoofGeo, trimMat);
    hRoof.rotation.z = Math.PI * 0.5;
    hRoof.position.y = 5.2;
    const hDoor = new THREE.Mesh(hDoorGeo, trimMat);
    hDoor.position.set(0, 1.9, 3.68);
    const hStripGeo = new THREE.BoxGeometry(5.8, 0.22, 0.4);
    const hStrip = new THREE.Mesh(hStripGeo, amberGlowMat);
    hStrip.position.set(0, 4.0, 3.7);
    hangarGroup.add(hBody, hRoof, hDoor, hStrip);
    scene.add(hangarGroup);
    disposables.push(hBodyGeo, hRoofGeo, hDoorGeo, hStripGeo);

    // Watchtower + Spinning Radar Dish (right rear)
    const towerGroup = new THREE.Group();
    towerGroup.position.set(10.4, 0, -13.6);
    const tBaseGeo = new THREE.BoxGeometry(4.4, 7.2, 4.4);
    const tDeckGeo = new THREE.BoxGeometry(5.8, 1.6, 5.8);
    const tGlassGeo = new THREE.BoxGeometry(5.4, 0.9, 5.4);
    const tBase = new THREE.Mesh(tBaseGeo, bunkerMat);
    tBase.position.y = 3.6;
    tBase.castShadow = true;
    const tDeck = new THREE.Mesh(tDeckGeo, trimMat);
    tDeck.position.y = 7.9;
    const tGlass = new THREE.Mesh(tGlassGeo, skyGlowMat);
    tGlass.position.y = 7.9;
    towerGroup.add(tBase, tDeck, tGlass);

    const radarSpinGroup = new THREE.Group();
    radarSpinGroup.position.set(0, 9.6, 0);
    const mastGeo = new THREE.CylinderGeometry(0.18, 0.25, 1.6, 8);
    const dishGeo = new THREE.BoxGeometry(2.8, 0.85, 0.25);
    const mastMesh = new THREE.Mesh(mastGeo, trimMat);
    mastMesh.position.y = -0.3;
    const dishMesh = new THREE.Mesh(dishGeo, bunkerMat);
    dishMesh.position.y = 0.45;
    dishMesh.rotation.x = -0.3;
    radarSpinGroup.add(mastMesh, dishMesh);
    towerGroup.add(radarSpinGroup);
    scene.add(towerGroup);
    disposables.push(tBaseGeo, tDeckGeo, tGlassGeo, mastGeo, dishGeo);

    // Yellow Helipad Guardrails (left and right flank background)
    const railPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8);
    const railBarGeo = new THREE.BoxGeometry(5.2, 0.09, 0.09);
    disposables.push(railPostGeo, railBarGeo);
    for (const [rx, rz, rYaw] of [
      [-6.8, -4.4, 0.22],
      [6.8, -4.4, -0.22],
    ]) {
      const rg = new THREE.Group();
      rg.position.set(rx, 0.04, rz);
      rg.rotation.y = rYaw;
      for (const px of [-2.4, 0, 2.4]) {
        const post = new THREE.Mesh(railPostGeo, hazardYellowMat);
        post.position.set(px, 0.47, 0);
        rg.add(post);
      }
      const topBar = new THREE.Mesh(railBarGeo, hazardYellowMat);
      topBar.position.set(0, 0.9, 0);
      const midBar = new THREE.Mesh(railBarGeo, hazardYellowMat);
      midBar.position.set(0, 0.5, 0);
      rg.add(topBar, midBar);
      scene.add(rg);
    }

    // 4. Parked Military 3D Vehicles + Tactical Supply Crates
    const jeep3D = buildVehicleMesh3D('jeep');
    jeep3D.group.position.set(8.6, 0.04, -5.2);
    jeep3D.group.rotation.y = -0.82;
    scene.add(jeep3D.group);
    disposables.push(jeep3D);

    const moto3D = buildVehicleMesh3D('moto');
    moto3D.group.position.set(-8.2, 0.04, -3.5);
    moto3D.group.rotation.y = 0.65;
    scene.add(moto3D.group);
    disposables.push(moto3D);

    const crateGeo = new THREE.BoxGeometry(1.15, 0.98, 1.15);
    const crateSlateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68, metalness: 0.28 });
    const crateAmberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.58, metalness: 0.25 });
    const crateCoords: Array<[number, number, number, boolean]> = [
      [-5.6, 0.52, -5.6, false],
      [-4.35, 0.52, -5.85, true],
      [5.5, 0.52, -6.1, false],
      [6.7, 0.52, -6.4, true],
    ];
    for (const [cx, cy, cz, isAmber] of crateCoords) {
      const m = new THREE.Mesh(crateGeo, isAmber ? crateAmberMat : crateSlateMat);
      m.position.set(cx, cy, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    }
    disposables.push(crateGeo, crateSlateMat, crateAmberMat);

    // Tropical Palm Trees using THREE.LOD for optimization
    const palmTrunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 4.4, 7);
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.88 });
    const palmFrondGeo = new THREE.BoxGeometry(2.6, 0.1, 0.55);
    const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
    const palmLowCrownGeo = new THREE.ConeGeometry(1.75, 1.8, 6);
    disposables.push(palmTrunkGeo, palmTrunkMat, palmFrondGeo, palmFrondMat, palmLowCrownGeo);

    const palmCoords = [
      [-15.5, -9.0],
      [-18.2, 2.2],
      [15.4, -8.5],
      [17.8, 3.0],
      [-12.2, -16.5],
      [13.4, -16.8],
    ];
    for (const [tx, tz] of palmCoords) {
      const lod = new THREE.LOD();
      lod.position.set(tx, 0, tz);

      // High-detail Palm
      const highGroup = new THREE.Group();
      const trunk = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
      trunk.position.y = 2.2;
      trunk.rotation.z = tx < 0 ? 0.08 : -0.08;
      highGroup.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(palmFrondGeo, palmFrondMat);
        const angle = (f / 6) * Math.PI * 2;
        frond.position.set(Math.cos(angle) * 1.15, 4.4, Math.sin(angle) * 1.15);
        frond.rotation.y = -angle;
        frond.rotation.z = -0.28;
        highGroup.add(frond);
      }

      // Low-detail LOD proxy
      const lowGroup = new THREE.Group();
      const lowTrunk = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
      lowTrunk.position.y = 2.2;
      const lowCrown = new THREE.Mesh(palmLowCrownGeo, palmFrondMat);
      lowCrown.position.y = 4.5;
      lowGroup.add(lowTrunk, lowCrown);

      lod.addLevel(highGroup, 0);
      lod.addLevel(lowGroup, 26);
      scene.add(lod);
    }

    // 5. Animated Bay Aircraft, LAST STAND Airship/Blimp, Clouds & Dust Sparks
    const flyPlane = buildAirplane3D();
    flyPlane.group.scale.setScalar(0.32);
    flyPlane.group.position.set(-28, 16, -42);
    scene.add(flyPlane.group);
    disposables.push(flyPlane);

    const blimpGroup = new THREE.Group();
    const blimpHullGeo = new THREE.CapsuleGeometry(2.2, 7.2, 8, 16);
    const blimpHullMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.35 });
    const blimpStripeGeo = new THREE.BoxGeometry(4.6, 0.75, 5.2);
    const blimpHull = new THREE.Mesh(blimpHullGeo, blimpHullMat);
    blimpHull.rotation.z = Math.PI * 0.5;
    const blimpStripe = new THREE.Mesh(blimpStripeGeo, amberGlowMat);
    const blimpFinGeo = new THREE.BoxGeometry(1.6, 2.8, 0.25);
    const blimpFin = new THREE.Mesh(blimpFinGeo, hazardYellowMat);
    blimpFin.position.set(-4.6, 1.3, 0);
    blimpGroup.add(blimpHull, blimpStripe, blimpFin);
    blimpGroup.position.set(16, 18.5, -54);
    scene.add(blimpGroup);
    disposables.push(blimpHullGeo, blimpHullMat, blimpStripeGeo, blimpFinGeo);

    const cloudGeo = new THREE.BoxGeometry(9.5, 2.2, 5.0);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.75,
    });
    const cloudGroup = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(cloudGeo, cloudMat);
      c.position.set(-90 + i * 24, 24 + (i % 3) * 4.5, -60 - (i % 2) * 24);
      c.scale.set(1 + (i % 3) * 0.42, 1, 1);
      cloudGroup.add(c);
    }
    scene.add(cloudGroup);
    disposables.push(cloudGeo, cloudMat);

    const sparkCount = 42;
    const sparkPositions = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPositions[i * 3] = (Math.random() - 0.5) * 14;
      sparkPositions[i * 3 + 1] = Math.random() * 4.2 + 0.2;
      sparkPositions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({ color: 0xf5b700, size: 0.08, transparent: true, opacity: 0.65 });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparkPoints);
    disposables.push(sparkGeo, sparkMat);

    // 6. Contact Shadows + 4 Squad Character Rigs + Local Pet Rig
    const shadowTexCanvas = document.createElement('canvas');
    shadowTexCanvas.width = 64;
    shadowTexCanvas.height = 64;
    const sCtx = shadowTexCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.58)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 64, 64);
    const contactTex = new THREE.CanvasTexture(shadowTexCanvas);
    const contactGeo = new THREE.PlaneGeometry(1.75, 1.75);
    const contactMat = new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false });
    disposables.push(contactTex, contactGeo, contactMat);

    const squadSlots: Array<{ pos: [number, number, number]; rotY: number }> = [
      { pos: [0, 0.16, 0], rotY: 0 }, // Center Hero
      { pos: [-1.85, 0.16, -1.05], rotY: 0.2 }, // Squad Slot 2
      { pos: [1.85, 0.16, -1.05], rotY: -0.2 }, // Squad Slot 3
      { pos: [-3.35, 0.16, -1.95], rotY: 0.34 }, // Squad Slot 4
    ];

    const slotRigs: HumanoidRig3D[] = [];
    const slotWeapons: Array<{ key: string; bundle: ReturnType<typeof buildWeaponMesh3D> | null }> = [];
    const slotAppliedKeys: string[] = [];

    for (let i = 0; i < 4; i++) {
      const rig = createHumanoidRig3D(true);
      rig.root.position.set(...squadSlots[i].pos);
      rig.root.rotation.y = squadSlots[i].rotY;
      const cs = new THREE.Mesh(contactGeo, contactMat);
      cs.rotation.x = -Math.PI * 0.5;
      cs.position.set(squadSlots[i].pos[0], squadSlots[i].pos[1] + 0.01, squadSlots[i].pos[2]);
      rig.root.userData.contactShadow = cs;
      scene.add(rig.root);
      scene.add(cs);
      slotRigs.push(rig);
      slotWeapons.push({ key: '', bundle: null });
      slotAppliedKeys.push('');
    }

    let petRig: PetRig3D | null = null;
    let lastPetKey = '';

    // 7. 360° Orbit + Entrance Camera + Pointer/Touch Drag
    let orbitYaw = 0;
    let orbitPitch = 0.14;
    let entranceTimer = 0;
    let dragPtrId: number | null = null;
    let lastPtrX = 0;
    let lastPtrY = 0;

    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragPtrId = e.pointerId;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragPtrId !== e.pointerId) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      const sens = settingsRef.current.cameraSensitivity || 1.0;
      orbitYaw -= dx * 0.009 * sens;
      orbitPitch = THREE.MathUtils.clamp(orbitPitch + dy * 0.006 * sens, -0.15, 0.62);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (dragPtrId === e.pointerId) dragPtrId = null;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTargetRef.current = THREE.MathUtils.clamp(zoomTargetRef.current + Math.sign(e.deltaY) * 0.65, 2.8, 9.5);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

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

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();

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
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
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
      const targetFps = settingsRef.current.targetFps || 60;
      const minIntervalMs = targetFps >= 90 ? 0 : 1000 / targetFps - 1.5;
      if (!isSoftwareGl && elapsedMs < minIntervalMs) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, elapsedMs / 1000));
      lastNow = now;
      const tSec = now * 0.001;
      entranceTimer = Math.min(2.0, entranceTimer + dt);

      if (triggerResetRef.current) {
        triggerResetRef.current = false;
        orbitYaw = 0;
        orbitPitch = 0.14;
        zoomTargetRef.current = 5.1;
      }

      // Dynamic Resolution & Shadows from settings
      const s = settingsRef.current;
      if (!isSoftwareGl) {
        const qScale = s.graphicsQuality === 'Low' ? 0.65 : s.graphicsQuality === 'Medium' ? 0.85 : s.graphicsQuality === 'High' ? 1.15 : 1.5;
        const dpr = s.dynamicResolution ? Math.min(window.devicePixelRatio, qScale) : 1;
        if (Math.abs(renderer.getPixelRatio() - dpr) > 0.05) renderer.setPixelRatio(dpr);
        renderer.shadowMap.enabled = s.shadowsEnabled && s.graphicsQuality !== 'Low';
        keySun.castShadow = renderer.shadowMap.enabled;
      }

      // Environmental Animations: Radar, Holo Ring, Bay Plane, Airship, Clouds, Sparks
      radarSpinGroup.rotation.y += dt * 0.85;
      holoRing.scale.setScalar(1 + Math.sin(tSec * 2.2) * 0.02);
      holoGoldRing.scale.setScalar(1 + Math.cos(tSec * 1.8) * 0.015);

      const planeAngle = tSec * 0.14;
      flyPlane.group.position.set(Math.cos(planeAngle) * 52, 16.5 + Math.sin(tSec * 0.7) * 0.6, -42 + Math.sin(planeAngle) * 26);
      flyPlane.group.rotation.y = -planeAngle;
      flyPlane.group.rotation.z = 0.14;
      flyPlane.propellers.forEach((p) => {
        p.rotation.z += dt * 18;
      });

      blimpGroup.position.x = 18 + Math.sin(tSec * 0.08) * 22;
      blimpGroup.position.y = 18.5 + Math.sin(tSec * 0.5) * 0.4;

      cloudGroup.children.forEach((c, idx) => {
        c.position.x += dt * (1.8 + (idx % 3) * 0.5);
        if (c.position.x > 120) c.position.x = -120;
      });
      const attr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        let y = attr.getY(i) + dt * 0.45;
        if (y > 4.6) y = 0.2;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;

      // Sync Main Character & up to 3 Squadmates
      const members = partyRef.current;
      const activeLoadout = localLoadoutRef.current;

      for (let i = 0; i < 4; i++) {
        const rig = slotRigs[i];
        const cs = rig.root.userData.contactShadow as THREE.Mesh;
        const member = i === 0 ? members[0] : members[i];
        const visible = i === 0 || Boolean(member);
        rig.root.visible = visible;
        cs.visible = visible;
        if (!visible) continue;

        const lo: PlayerLoadout = i === 0 ? activeLoadout : member!.loadout;
        const loKey = JSON.stringify(lo);
        if (slotAppliedKeys[i] !== loKey) {
          slotAppliedKeys[i] = loKey;
          applyLobbyLoadoutToRig(rig, lo);
        }

        const wKey = `ar15_${lo.weaponSkin}`;
        if (slotWeapons[i].key !== wKey) {
          slotWeapons[i].key = wKey;
          if (slotWeapons[i].bundle) {
            rig.weaponSocket.remove(slotWeapons[i].bundle!.group);
            slotWeapons[i].bundle!.dispose();
          }
          const b = buildWeaponMesh3D('ar15', 'red_dot', 'compensator', lo.weaponSkin);
          rig.weaponSocket.add(b.group);
          slotWeapons[i].bundle = b;
        }

        const pose: HumanoidAnimPose =
          i === 0
            ? entranceTimer < 0.85
              ? 'WALK'
              : poseModeRef.current
            : 'IDLE';
        const walkSpeed = pose === 'RUN' ? 8 : pose === 'WALK' ? 5.5 : 1.6;
        animateHumanoidRig(
          rig,
          {
            pose,
            stance: 'STAND',
            isAiming: false,
            shootPulse: 0,
            reloadProgress: 0,
            aimPitch: 0,
            walkCycle: tSec * walkSpeed + i * 1.1,
            parachuteDeploy: 1,
            parachuteSway: 0,
            emoteId: activeEmoteRef.current,
            emoteTime: tSec,
          },
          dt,
        );
      }

      // Sync 3D Pet
      const petKey = `${activeLoadout.pet}_${activeLoadout.petSkin}`;
      if (petKey !== lastPetKey) {
        lastPetKey = petKey;
        if (petRig) {
          scene.remove(petRig.root);
          petRig.dispose();
          petRig = null;
        }
        if (activeLoadout.pet !== 'none') {
          petRig = createPetRig3D(activeLoadout.pet, activeLoadout.petSkin);
          petRig.root.position.set(1.08, 0.16, 0.56);
          petRig.root.rotation.y = -0.35;
          scene.add(petRig.root);
        }
      }
      if (petRig) {
        animatePetRig3D(petRig, tSec, dt);
      }

      // Smooth 360° Orbit + Zoom Camera (with Entrance Glide)
      const dist =
        entranceTimer < 1.05
          ? THREE.MathUtils.lerp(10.8, zoomTargetRef.current, entranceTimer / 1.05)
          : zoomTargetRef.current;
      _camTarget.set(0, 1.32, 0);
      _camPos.set(
        Math.sin(orbitYaw) * Math.cos(orbitPitch) * dist,
        1.42 + Math.sin(orbitPitch) * dist,
        Math.cos(orbitYaw) * Math.cos(orbitPitch) * dist,
      );
      _currPos.x = THREE.MathUtils.damp(_currPos.x, _camPos.x, 12, dt);
      _currPos.y = THREE.MathUtils.damp(_currPos.y, _camPos.y, 12, dt);
      _currPos.z = THREE.MathUtils.damp(_currPos.z, _camPos.z, 12, dt);
      _currLook.x = THREE.MathUtils.damp(_currLook.x, _camTarget.x, 14, dt);
      _currLook.y = THREE.MathUtils.damp(_currLook.y, _camTarget.y, 14, dt);
      _currLook.z = THREE.MathUtils.damp(_currLook.z, _camTarget.z, 14, dt);

      camera.position.copy(_currPos);
      camera.lookAt(_currLook);

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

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
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      slotWeapons.forEach((sw) => sw.bundle?.dispose());
      slotRigs.forEach((r) => r.dispose());
      petRig?.dispose();
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [zoomTargetRef]);

  return (
    <div className="relative w-full h-full bg-[#070D16]">
      <div ref={mountRef} className="w-full h-full touch-none select-none cursor-grab active:cursor-grabbing" />
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#070D16]/95 text-slate-200 text-sm">
          Restoring 3D Lobby Graphics...
        </div>
      )}
    </div>
  );
}
