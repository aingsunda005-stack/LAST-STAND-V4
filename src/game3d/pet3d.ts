import * as THREE from 'three';
import { PetId, PetSkinId } from '../shared/lobbyTypes';

export interface PetRig3D {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tailOrWingL: THREE.Object3D;
  tailOrWingR: THREE.Object3D;
  rotors: THREE.Object3D[];
  petId: PetId;
  primaryMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

const PET_SKIN_PALETTES: Record<PetSkinId, { primary: number; accent: number; metalness: number }> = {
  pet_default: { primary: 0x334155, accent: 0x38bdf8, metalness: 0.45 },
  pet_gold: { primary: 0xd97706, accent: 0xfef08a, metalness: 0.82 },
  pet_crimson: { primary: 0x991b1b, accent: 0xf87171, metalness: 0.52 },
  pet_neon: { primary: 0x0f172a, accent: 0x22d3ee, metalness: 0.7 },
};

export function createPetRig3D(petId: PetId, skinId: PetSkinId = 'pet_default'): PetRig3D {
  const palette = PET_SKIN_PALETTES[skinId] ?? PET_SKIN_PALETTES.pet_default;
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  root.add(body);
  body.add(head);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: petId === 'arctic_fox' && skinId === 'pet_default' ? 0xf1f5f9 : palette.primary,
    roughness: 0.38,
    metalness: palette.metalness,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    roughness: 0.25,
    metalness: 0.65,
    emissive: palette.accent,
    emissiveIntensity: 0.35,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.3 });

  const geos: THREE.BufferGeometry[] = [];
  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
  ) => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    parent.add(m);
    return m;
  };

  let tailOrWingL: THREE.Object3D = new THREE.Group();
  let tailOrWingR: THREE.Object3D = new THREE.Group();
  const rotors: THREE.Object3D[] = [];

  if (petId === 'none') {
    root.visible = false;
  } else if (petId === 'mini_drone') {
    body.position.y = 1.45;
    addMesh(body, new THREE.SphereGeometry(0.24, 14, 10), primaryMat, 0, 0, 0);
    addMesh(body, new THREE.TorusGeometry(0.32, 0.035, 8, 20), accentMat, 0, 0, 0).rotation.x = Math.PI * 0.5;
    head.position.set(0, 0.02, 0.2);
    addMesh(head, new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), accentMat, 0, 0, 0).rotation.x = Math.PI * 0.5;

    const armOffsets = [
      [-0.3, 0.3],
      [0.3, 0.3],
      [-0.3, -0.3],
      [0.3, -0.3],
    ];
    for (const [ax, az] of armOffsets) {
      addMesh(body, new THREE.BoxGeometry(0.22, 0.035, 0.05), darkMat, ax * 0.6, 0.04, az * 0.6).rotation.y =
        Math.atan2(ax, az);
      const rotor = new THREE.Group();
      rotor.position.set(ax, 0.09, az);
      addMesh(rotor, new THREE.BoxGeometry(0.28, 0.012, 0.035), accentMat, 0, 0, 0, false);
      body.add(rotor);
      rotors.push(rotor);
    }
  } else if (petId === 'tactical_falcon') {
    body.position.y = 1.65;
    addMesh(body, new THREE.CapsuleGeometry(0.14, 0.3, 6, 10), primaryMat, 0, 0, 0).rotation.x = 0.65;
    head.position.set(0, 0.2, 0.16);
    addMesh(head, new THREE.SphereGeometry(0.11, 10, 8), primaryMat, 0, 0, 0);
    addMesh(head, new THREE.ConeGeometry(0.045, 0.12, 6), accentMat, 0, -0.02, 0.12).rotation.x = Math.PI * 0.5;
    addMesh(head, new THREE.BoxGeometry(0.14, 0.035, 0.06), accentMat, 0, 0.02, 0.07);

    const wingL = new THREE.Group();
    wingL.position.set(-0.14, 0.06, 0.02);
    addMesh(wingL, new THREE.BoxGeometry(0.54, 0.03, 0.22), primaryMat, -0.27, 0, -0.03);
    addMesh(wingL, new THREE.BoxGeometry(0.42, 0.02, 0.08), accentMat, -0.24, 0.015, 0.05);
    body.add(wingL);

    const wingR = new THREE.Group();
    wingR.position.set(0.14, 0.06, 0.02);
    addMesh(wingR, new THREE.BoxGeometry(0.54, 0.03, 0.22), primaryMat, 0.27, 0, -0.03);
    addMesh(wingR, new THREE.BoxGeometry(0.42, 0.02, 0.08), accentMat, 0.24, 0.015, 0.05);
    body.add(wingR);

    tailOrWingL = wingL;
    tailOrWingR = wingR;
  } else {
    // cyber_hound or arctic_fox (quadruped companion)
    body.position.y = 0.44;
    addMesh(body, new THREE.BoxGeometry(0.32, 0.26, 0.64), primaryMat, 0, 0, 0);
    addMesh(body, new THREE.BoxGeometry(0.35, 0.12, 0.34), accentMat, 0, 0.06, 0.08);
    head.position.set(0, 0.19, 0.34);
    addMesh(head, new THREE.BoxGeometry(0.24, 0.22, 0.28), primaryMat, 0, 0, 0);
    addMesh(head, new THREE.BoxGeometry(0.16, 0.11, 0.16), darkMat, 0, -0.04, 0.18);
    addMesh(head, new THREE.BoxGeometry(0.18, 0.045, 0.05), accentMat, 0, 0.03, 0.14); // visor eyes
    // Ears
    const earGeo = new THREE.ConeGeometry(0.05, 0.14, 4);
    addMesh(head, earGeo, primaryMat, -0.08, 0.16, -0.04);
    addMesh(head, earGeo, primaryMat, 0.08, 0.16, -0.04);

    // 4 Legs
    const legGeo = new THREE.BoxGeometry(0.09, 0.34, 0.09);
    addMesh(body, legGeo, darkMat, -0.11, -0.25, 0.22);
    addMesh(body, legGeo, darkMat, 0.11, -0.25, 0.22);
    addMesh(body, legGeo, darkMat, -0.11, -0.25, -0.22);
    addMesh(body, legGeo, darkMat, 0.11, -0.25, -0.22);

    // Animated Tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.08, -0.32);
    addMesh(
      tailPivot,
      new THREE.CapsuleGeometry(petId === 'arctic_fox' ? 0.09 : 0.04, 0.28, 4, 8),
      petId === 'arctic_fox' ? primaryMat : accentMat,
      0,
      0.12,
      -0.12,
    ).rotation.x = -0.65;
    body.add(tailPivot);
    tailOrWingL = tailPivot;
  }

  return {
    root,
    body,
    head,
    tailOrWingL,
    tailOrWingR,
    rotors,
    petId,
    primaryMat,
    accentMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      primaryMat.dispose();
      accentMat.dispose();
      darkMat.dispose();
    },
  };
}

export function animatePetRig3D(pet: PetRig3D, timeSec: number, dt: number): void {
  if (pet.petId === 'none') return;
  if (pet.petId === 'mini_drone') {
    pet.body.position.y = 1.45 + Math.sin(timeSec * 3.1) * 0.11;
    pet.body.rotation.z = Math.sin(timeSec * 1.4) * 0.06;
    pet.head.rotation.y = Math.sin(timeSec * 0.9) * 0.28;
    for (const r of pet.rotors) {
      r.rotation.y += dt * 32;
    }
  } else if (pet.petId === 'tactical_falcon') {
    pet.body.position.y = 1.65 + Math.sin(timeSec * 3.8) * 0.12;
    const flap = Math.sin(timeSec * 7.5) * 0.42;
    pet.tailOrWingL.rotation.z = flap;
    pet.tailOrWingR.rotation.z = -flap;
    pet.head.rotation.y = Math.sin(timeSec * 1.3) * 0.22;
  } else {
    pet.body.position.y = 0.44 + Math.abs(Math.sin(timeSec * 2.2)) * 0.025;
    pet.tailOrWingL.rotation.y = Math.sin(timeSec * 7.0) * 0.35;
    pet.head.rotation.y = Math.sin(timeSec * 1.1) * 0.16;
    pet.head.rotation.z = Math.sin(timeSec * 0.7) * 0.05;
  }
}
