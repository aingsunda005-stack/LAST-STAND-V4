import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  animateHumanoidRig,
  applyLobbyLoadoutToRig,
  buildWeaponMesh3D,
  createHumanoidRig3D,
} from '../game3d/character3d';
import { animatePetRig3D, createPetRig3D } from '../game3d/pet3d';
import { CatalogItem, EmoteId, PetId, PetSkinId, PlayerLoadout, stripCategoryPrefix, WeaponSkinId } from '../shared/lobbyTypes';

interface ItemPreview3DCanvasProps {
  item: CatalogItem;
  baseLoadout: PlayerLoadout;
}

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

export function ItemPreview3DCanvas({ item, baseLoadout }: ItemPreview3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.8));
    renderer.setSize(container.clientWidth || 300, container.clientHeight || 260);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1926);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, (container.clientWidth || 300) / Math.max(1, container.clientHeight || 260), 0.1, 80);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.9);
    const key = new THREE.DirectionalLight(0xffe6bd, 2.1);
    key.position.set(4, 6, 5);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rim.position.set(-4, 3, -4);
    scene.add(hemi, key, rim);

    // Pedestal ring
    const pedGeo = new THREE.CylinderGeometry(1.15, 1.3, 0.14, 24);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.07;
    scene.add(ped);

    const stage = new THREE.Group();
    scene.add(stage);

    const disposables: Array<{ dispose: () => void }> = [pedGeo, pedMat];
    let tickAnim: ((t: number, dt: number) => void) | null = null;
    let lookAtY = 1.25;
    let camDist = 3.9;

    const stripped = stripCategoryPrefix(item.id);

    if (item.category === 'weapon_skin') {
      const gun = buildWeaponMesh3D('ar15', 'red_dot', 'compensator', stripped as WeaponSkinId);
      gun.group.rotation.set(0, Math.PI * 0.5, 0);
      gun.group.scale.setScalar(2.4);
      gun.group.position.set(0, 1.0, 0);
      stage.add(gun.group);
      disposables.push(gun);
      lookAtY = 1.0;
      camDist = 2.4;
    } else if (item.category === 'pet' || item.category === 'pet_skin') {
      const pid = item.category === 'pet' ? (item.id.replace(/^pet_/, '') as PetId) : baseLoadout.pet === 'none' ? 'cyber_hound' : baseLoadout.pet;
      const pskin = item.category === 'pet_skin' ? (stripped as PetSkinId) : baseLoadout.petSkin;
      const pet = createPetRig3D(pid, pskin);
      pet.root.scale.setScalar(1.35);
      stage.add(pet.root);
      disposables.push(pet);
      lookAtY = 0.85;
      camDist = 2.6;
      tickAnim = (t, dt) => animatePetRig3D(pet, t, dt);
    } else if (item.category === 'parachute') {
      const chuteColors: Record<string, number> = {
        amber_chute: 0xf59e0b,
        sky_wing: 0x0284c7,
        crimson_hawk: 0xb91c1c,
        stealth_black: 0x1e293b,
      };
      const cGeo = new THREE.SphereGeometry(1.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
      const cMat = new THREE.MeshStandardMaterial({
        color: chuteColors[stripped] ?? item.previewColor,
        roughness: 0.5,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(cGeo, cMat);
      mesh.position.y = 0.7;
      mesh.scale.set(1.1, 0.7, 0.85);
      stage.add(mesh);
      disposables.push(cGeo, cMat);
      lookAtY = 1.0;
      camDist = 3.2;
    } else {
      // Character / Outfit / Hair / Shoes / Accessory / Emote / Bundle
      const previewLoadout: PlayerLoadout = { ...baseLoadout };
      const applyId = (gid: string) => {
        const s = stripCategoryPrefix(gid);
        if (gid.startsWith('char_')) previewLoadout.character = s as PlayerLoadout['character'];
        else if (gid.startsWith('outfit_')) previewLoadout.outfit = s as PlayerLoadout['outfit'];
        else if (gid.startsWith('hair_')) previewLoadout.hair = s as PlayerLoadout['hair'];
        else if (gid.startsWith('shoes_')) previewLoadout.shoes = s as PlayerLoadout['shoes'];
        else if (gid.startsWith('acc_')) previewLoadout.accessory = s as PlayerLoadout['accessory'];
        else if (gid.startsWith('wskin_')) previewLoadout.weaponSkin = s as PlayerLoadout['weaponSkin'];
        else if (gid.startsWith('emote_')) previewLoadout.equippedEmote = s as EmoteId;
      };
      if (item.category === 'bundle' && item.bundleItems) {
        item.bundleItems.forEach(applyId);
      } else {
        applyId(item.id);
      }
      const rig = createHumanoidRig3D(true);
      applyLobbyLoadoutToRig(rig, previewLoadout);
      const gun = buildWeaponMesh3D('ar15', 'red_dot', 'none', previewLoadout.weaponSkin);
      rig.weaponSocket.add(gun.group);
      stage.add(rig.root);
      disposables.push(rig, gun);
      lookAtY = 1.25;
      camDist = 3.8;
      const isEmote = item.category === 'emote';
      tickAnim = (t, dt) =>
        animateHumanoidRig(
          rig,
          {
            pose: isEmote ? 'EMOTE' : 'IDLE',
            stance: 'STAND',
            isAiming: false,
            shootPulse: 0,
            reloadProgress: 0,
            aimPitch: 0,
            walkCycle: t * 2,
            parachuteDeploy: 1,
            parachuteSway: 0,
            emoteId: previewLoadout.equippedEmote,
            emoteTime: t,
          },
          dt,
        );
    }

    let yaw = 0.4;
    let dragging = false;
    let lx = 0;
    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lx = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lx) * 0.015;
      lx = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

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
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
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
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      if (!dragging) yaw += dt * 0.65;
      stage.rotation.y = yaw;
      tickAnim?.(now * 0.001, dt);
      camera.position.set(0, lookAtY + 0.35, camDist);
      camera.lookAt(0, lookAtY, 0);
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [baseLoadout, item]);

  return (
    <div
      ref={mountRef}
      className="w-full h-56 rounded-lg overflow-hidden border border-slate-700 cursor-grab active:cursor-grabbing touch-none"
      aria-label={`3D 360-degree preview of ${item.name}`}
    />
  );
}
