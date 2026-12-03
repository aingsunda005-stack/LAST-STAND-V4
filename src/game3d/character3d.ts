import * as THREE from 'three';
import {
  AccessoryId,
  CharacterId,
  EmoteId,
  HairId,
  OutfitId,
  PlayerLoadout,
  ShoesId,
  WeaponSkinId,
} from '../shared/lobbyTypes';
import {
  CHARACTER_SKINS,
  CharacterCustomization,
  COSTUME_GEARS,
  MuzzleAttachment,
  PlayerStance,
  ScopeAttachment,
  WeaponId,
} from './types3d';

export type HumanoidAnimPose =
  | 'IDLE'
  | 'WALK'
  | 'RUN'
  | 'SPRINT'
  | 'JUMP'
  | 'CROUCH'
  | 'PRONE'
  | 'SKYDIVE'
  | 'PARACHUTE'
  | 'EMOTE'
  | 'VICTORY';

export interface HumanoidAnimInput {
  pose: HumanoidAnimPose;
  stance: PlayerStance;
  isAiming: boolean;
  shootPulse: number; // 0..1 decays after shot
  reloadProgress: number; // 0..1 while reloading, 0 otherwise
  aimPitch: number;
  walkCycle: number;
  parachuteDeploy: number; // 0..1
  parachuteSway: number;
  emoteId?: EmoteId;
  emoteTime?: number;
}

export interface HumanoidRig3D {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  helmetMesh: THREE.Mesh;
  visorMesh: THREE.Mesh;
  vestMesh: THREE.Mesh;
  packMesh: THREE.Mesh;
  hairGroup: THREE.Group;
  hairStyles: Record<HairId, THREE.Object3D>;
  accessoryModels: Record<Exclude<AccessoryId, 'none'>, THREE.Object3D>;
  cloakMesh: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  weaponSocket: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  parachuteGroup: THREE.Group;
  canopyGroup: THREE.Group;
  primaryMat: THREE.MeshStandardMaterial;
  secondaryMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshStandardMaterial;
  vestMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

const CHARACTER_PALETTES: Record<CharacterId, { primary: number; secondary: number; accent: number; skinTone: number }> = {
  ranger: { primary: 0x2f3e4e, secondary: 0x1e293b, accent: 0x38bdf8, skinTone: 0xd9a882 },
  ghost: { primary: 0x475569, secondary: 0x0f172a, accent: 0xf59e0b, skinTone: 0xd4a17a },
  jungle: { primary: 0x2d4a34, secondary: 0x1a2e1f, accent: 0x84cc16, skinTone: 0xc68e68 },
  harbor: { primary: 0x1e3a5f, secondary: 0x0f172a, accent: 0x22d3ee, skinTone: 0xd9a882 },
  valkyrie: { primary: 0x581c87, secondary: 0x1e1b4b, accent: 0xf472b6, skinTone: 0xe2b796 },
  phantom: { primary: 0x450a0a, secondary: 0x18181b, accent: 0xef4444, skinTone: 0xc99672 },
};

const OUTFIT_PALETTES: Record<OutfitId, { helmet: number; vest: number; showHelmet: boolean; showCloak: boolean }> = {
  tactical_helmet: { helmet: 0x334155, vest: 0x1e293b, showHelmet: true, showCloak: false },
  recon_hood: { helmet: 0x1f2937, vest: 0x374151, showHelmet: true, showCloak: false },
  beret_ops: { helmet: 0x991b1b, vest: 0x292524, showHelmet: false, showCloak: false },
  heavy_visor: { helmet: 0x475569, vest: 0x0f172a, showHelmet: true, showCloak: false },
  cyber_exo: { helmet: 0x0f172a, vest: 0x0284c7, showHelmet: false, showCloak: false },
  desert_cloak: { helmet: 0x78350f, vest: 0x92400e, showHelmet: false, showCloak: true },
};

const SHOE_COLORS: Record<ShoesId, { color: number; roughness: number; metalness: number }> = {
  combat_boots: { color: 0x1e293b, roughness: 0.72, metalness: 0.18 },
  stealth_sneakers: { color: 0x18181b, roughness: 0.55, metalness: 0.25 },
  armored_greaves: { color: 0x475569, roughness: 0.28, metalness: 0.78 },
  ranger_treads: { color: 0x4b3621, roughness: 0.8, metalness: 0.1 },
};

const PARACHUTE_COLORS: Record<string, number> = {
  amber_chute: 0xf59e0b,
  sky_wing: 0x0284c7,
  crimson_hawk: 0xb91c1c,
  stealth_black: 0x1e293b,
};

// Shared static human limb geometries so 50 players stay lightweight on GPU
let sharedGeos: Record<string, THREE.BufferGeometry> | null = null;

function getSharedGeos(): Record<string, THREE.BufferGeometry> {
  if (sharedGeos) return sharedGeos;
  sharedGeos = {
    pelvis: new THREE.BoxGeometry(0.54, 0.24, 0.34),
    torso: new THREE.BoxGeometry(0.58, 0.62, 0.36),
    vest: new THREE.BoxGeometry(0.64, 0.52, 0.42),
    cloak: new THREE.BoxGeometry(0.66, 0.78, 0.08),
    pack: new THREE.BoxGeometry(0.38, 0.46, 0.2),
    head: new THREE.SphereGeometry(0.21, 14, 12),
    helmet: new THREE.SphereGeometry(0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    visor: new THREE.BoxGeometry(0.32, 0.1, 0.14),
    upperArm: new THREE.BoxGeometry(0.18, 0.36, 0.18),
    forearm: new THREE.BoxGeometry(0.15, 0.34, 0.15),
    thigh: new THREE.BoxGeometry(0.22, 0.44, 0.22),
    shin: new THREE.BoxGeometry(0.18, 0.44, 0.19),
    boot: new THREE.BoxGeometry(0.2, 0.14, 0.31),
    canopy: new THREE.SphereGeometry(2.6, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    cord: new THREE.CylinderGeometry(0.018, 0.018, 3.3, 4),
    hairBuzz: new THREE.SphereGeometry(0.215, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMohawk: new THREE.BoxGeometry(0.1, 0.16, 0.34),
    hairSlick: new THREE.BoxGeometry(0.36, 0.12, 0.36),
    hairPonytail: new THREE.CapsuleGeometry(0.065, 0.28, 4, 6),
    hairUndercut: new THREE.BoxGeometry(0.34, 0.13, 0.34),
    shades: new THREE.BoxGeometry(0.32, 0.075, 0.1),
    nvgBar: new THREE.BoxGeometry(0.28, 0.06, 0.12),
    nvgTube: new THREE.CylinderGeometry(0.032, 0.032, 0.12, 8),
    headsetBand: new THREE.TorusGeometry(0.22, 0.02, 6, 14, Math.PI),
    dogtag: new THREE.BoxGeometry(0.1, 0.14, 0.02),
  };
  return sharedGeos;
}

export function createHumanoidRig3D(
  isLocalHuman: boolean,
  customization: CharacterCustomization = { skin: 'ranger', costume: 'tactical_helmet' },
): HumanoidRig3D {
  const geos = getSharedGeos();
  const skinDef = CHARACTER_SKINS.find((s) => s.id === customization.skin) ?? CHARACTER_SKINS[0];
  const costDef = COSTUME_GEARS.find((c) => c.id === customization.costume) ?? COSTUME_GEARS[0];

  const primaryMat = new THREE.MeshStandardMaterial({
    color: isLocalHuman ? skinDef.primary : 0x6b2d2d,
    roughness: 0.72,
    metalness: 0.08,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: isLocalHuman ? skinDef.secondary : 0x262626,
    roughness: 0.82,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isLocalHuman ? skinDef.accent : 0xef4444,
    roughness: 0.45,
    metalness: 0.35,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: isLocalHuman ? costDef.helmetColor : 0x3f3f46,
    roughness: 0.52,
    metalness: 0.32,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: isLocalHuman ? costDef.vestColor : 0x18181b,
    roughness: 0.78,
    metalness: 0.15,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.1,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.2,
  });
  const skinToneMat = new THREE.MeshStandardMaterial({
    color: 0xd9a882,
    roughness: 0.75,
    metalness: 0.02,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: isLocalHuman ? 0xf59e0b : 0xe2e8f0,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const cordMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.8,
  });
  const accessoryDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.3,
    metalness: 0.75,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.88,
  });

  const root = new THREE.Group();
  root.scale.setScalar(1.22);

  // Pelvis
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.96, 0);
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(geos.pelvis, secondaryMat);
  pelvisMesh.castShadow = isLocalHuman;
  pelvis.add(pelvisMesh);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.12, 0);
  pelvis.add(torso);

  const torsoMesh = new THREE.Mesh(geos.torso, primaryMat);
  torsoMesh.position.set(0, 0.31, 0);
  torsoMesh.castShadow = isLocalHuman;
  torso.add(torsoMesh);

  const vestMesh = new THREE.Mesh(geos.vest, vestMat);
  vestMesh.position.set(0, 0.33, 0);
  vestMesh.castShadow = isLocalHuman;
  torso.add(vestMesh);

  const cloakMesh = new THREE.Mesh(geos.cloak, helmetMat);
  cloakMesh.position.set(0, 0.1, -0.24);
  cloakMesh.rotation.x = 0.14;
  cloakMesh.visible = false;
  torso.add(cloakMesh);

  const packMesh = new THREE.Mesh(geos.pack, secondaryMat);
  packMesh.position.set(0, 0.34, -0.26);
  torso.add(packMesh);

  // Head + Helmet + Hair + Facial Accessories
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0);
  torso.add(headGroup);

  const headMesh = new THREE.Mesh(geos.head, skinToneMat);
  headMesh.position.set(0, 0.19, 0);
  headGroup.add(headMesh);

  const helmetMesh = new THREE.Mesh(geos.helmet, helmetMat);
  helmetMesh.position.set(0, 0.21, 0);
  helmetMesh.castShadow = isLocalHuman;
  headGroup.add(helmetMesh);

  const visorMesh = new THREE.Mesh(geos.visor, accentMat);
  visorMesh.position.set(0, 0.22, 0.16);
  headGroup.add(visorMesh);

  // Hair Group (5 distinct 3D silhouettes)
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.2, 0);
  headGroup.add(hairGroup);

  const buzzMesh = new THREE.Mesh(geos.hairBuzz, hairMat);
  buzzMesh.position.set(0, 0.02, 0);
  hairGroup.add(buzzMesh);

  const mohawkMesh = new THREE.Mesh(geos.hairMohawk, hairMat);
  mohawkMesh.position.set(0, 0.2, 0);
  hairGroup.add(mohawkMesh);

  const slickMesh = new THREE.Mesh(geos.hairSlick, hairMat);
  slickMesh.position.set(0, 0.17, -0.02);
  hairGroup.add(slickMesh);

  const ponytailGroup = new THREE.Group();
  const ponyCrown = new THREE.Mesh(geos.hairBuzz, hairMat);
  ponyCrown.position.set(0, 0.02, 0);
  const ponyTail = new THREE.Mesh(geos.hairPonytail, hairMat);
  ponyTail.position.set(0, -0.02, -0.25);
  ponyTail.rotation.x = 0.45;
  ponytailGroup.add(ponyCrown, ponyTail);
  hairGroup.add(ponytailGroup);

  const undercutMesh = new THREE.Mesh(geos.hairUndercut, hairMat);
  undercutMesh.position.set(0, 0.18, 0.02);
  undercutMesh.rotation.z = 0.08;
  hairGroup.add(undercutMesh);

  const hairStyles: Record<HairId, THREE.Object3D> = {
    buzz_cut: buzzMesh,
    tactical_mohawk: mohawkMesh,
    slick_back: slickMesh,
    long_ponytail: ponytailGroup,
    cyber_undercut: undercutMesh,
  };

  // Accessories
  const shadesObj = new THREE.Mesh(geos.shades, accessoryDarkMat);
  shadesObj.position.set(0, 0.22, 0.18);
  headGroup.add(shadesObj);

  const nvgGroup = new THREE.Group();
  nvgGroup.position.set(0, 0.28, 0.21);
  const nvgBar = new THREE.Mesh(geos.nvgBar, accessoryDarkMat);
  nvgGroup.add(nvgBar);
  for (const nx of [-0.09, -0.03, 0.03, 0.09]) {
    const tube = new THREE.Mesh(geos.nvgTube, accentMat);
    tube.rotation.x = Math.PI * 0.5;
    tube.position.set(nx, -0.02, 0.06);
    nvgGroup.add(tube);
  }
  headGroup.add(nvgGroup);

  const headsetGroup = new THREE.Group();
  const headsetBand = new THREE.Mesh(geos.headsetBand, accessoryDarkMat);
  headsetBand.position.set(0, 0.22, 0);
  const micBoom = new THREE.Mesh(geos.shades, accentMat);
  micBoom.scale.set(0.5, 0.4, 0.4);
  micBoom.position.set(-0.14, 0.14, 0.12);
  headsetGroup.add(headsetBand, micBoom);
  headGroup.add(headsetGroup);

  const carbonPackObj = new THREE.Mesh(geos.pack, accessoryDarkMat);
  carbonPackObj.scale.set(1.22, 1.25, 1.35);
  carbonPackObj.position.set(0, 0.36, -0.28);
  torso.add(carbonPackObj);

  const dogtagObj = new THREE.Mesh(geos.dogtag, goldMat);
  dogtagObj.position.set(0, 0.48, 0.225);
  torso.add(dogtagObj);

  const accessoryModels: Record<Exclude<AccessoryId, 'none'>, THREE.Object3D> = {
    tactical_shades: shadesObj,
    nvg_goggles: nvgGroup,
    radio_headset: headsetGroup,
    carbon_backpack: carbonPackObj,
    gold_dogtags: dogtagObj,
  };
  Object.values(accessoryModels).forEach((m) => {
    m.visible = false;
  });

  // Left Arm
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.39, 0.56, 0);
  torso.add(leftShoulder);

  const lUpperArm = new THREE.Mesh(geos.upperArm, primaryMat);
  lUpperArm.position.set(0, -0.18, 0);
  leftShoulder.add(lUpperArm);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.36, 0);
  leftShoulder.add(leftElbow);

  const lForearm = new THREE.Mesh(geos.forearm, secondaryMat);
  lForearm.position.set(0, -0.17, 0);
  leftElbow.add(lForearm);

  // Right Arm + Weapon Socket
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.39, 0.56, 0);
  torso.add(rightShoulder);

  const rUpperArm = new THREE.Mesh(geos.upperArm, primaryMat);
  rUpperArm.position.set(0, -0.18, 0);
  rightShoulder.add(rUpperArm);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.36, 0);
  rightShoulder.add(rightElbow);

  const rForearm = new THREE.Mesh(geos.forearm, secondaryMat);
  rForearm.position.set(0, -0.17, 0);
  rightElbow.add(rForearm);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(-0.06, -0.32, 0.12);
  rightElbow.add(weaponSocket);

  // Left Leg
  const leftHip = new THREE.Group();
  leftHip.position.set(-0.15, -0.08, 0);
  pelvis.add(leftHip);

  const lThigh = new THREE.Mesh(geos.thigh, secondaryMat);
  lThigh.position.set(0, -0.22, 0);
  leftHip.add(lThigh);

  const leftKnee = new THREE.Group();
  leftKnee.position.set(0, -0.44, 0);
  leftHip.add(leftKnee);

  const lShin = new THREE.Mesh(geos.shin, primaryMat);
  lShin.position.set(0, -0.22, 0);
  leftKnee.add(lShin);

  const lBoot = new THREE.Mesh(geos.boot, bootMat);
  lBoot.position.set(0, -0.42, 0.05);
  leftKnee.add(lBoot);

  // Right Leg
  const rightHip = new THREE.Group();
  rightHip.position.set(0.15, -0.08, 0);
  pelvis.add(rightHip);

  const rThigh = new THREE.Mesh(geos.thigh, secondaryMat);
  rThigh.position.set(0, -0.22, 0);
  rightHip.add(rThigh);

  const rightKnee = new THREE.Group();
  rightKnee.position.set(0, -0.44, 0);
  rightHip.add(rightKnee);

  const rShin = new THREE.Mesh(geos.shin, primaryMat);
  rShin.position.set(0, -0.22, 0);
  rightKnee.add(rShin);

  const rBoot = new THREE.Mesh(geos.boot, bootMat);
  rBoot.position.set(0, -0.42, 0.05);
  rightKnee.add(rBoot);

  // 3D Parachute Canopy
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 1.55, 0);
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  const canopyGroup = new THREE.Group();
  parachuteGroup.add(canopyGroup);

  const canopyMesh = new THREE.Mesh(geos.canopy, canopyMat);
  canopyMesh.position.set(0, 2.8, 0);
  canopyMesh.scale.set(1.1, 0.65, 0.85);
  canopyMesh.castShadow = isLocalHuman;
  canopyGroup.add(canopyMesh);

  const cordOffsets = [
    [-1.7, -0.7, -0.45, 0.42],
    [1.7, -0.7, 0.45, 0.42],
    [-1.7, 0.7, -0.45, -0.42],
    [1.7, 0.7, 0.45, -0.42],
  ];
  for (const [cx, cz, sx, sz] of cordOffsets) {
    const cord = new THREE.Mesh(geos.cord, cordMat);
    const midX = (cx + sx) * 0.5;
    const midZ = (cz + sz) * 0.5;
    cord.position.set(midX, 1.4, midZ);
    cord.lookAt(cx, 2.8, cz);
    cord.rotateX(Math.PI * 0.5);
    canopyGroup.add(cord);
  }

  return {
    root,
    pelvis,
    torso,
    headGroup,
    helmetMesh,
    visorMesh,
    vestMesh,
    packMesh,
    hairGroup,
    hairStyles,
    accessoryModels,
    cloakMesh,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    weaponSocket,
    leftHip,
    leftKnee,
    rightHip,
    rightKnee,
    parachuteGroup,
    canopyGroup,
    primaryMat,
    secondaryMat,
    accentMat,
    helmetMat,
    vestMat,
    hairMat,
    bootMat,
    canopyMat,
    dispose: () => {
      primaryMat.dispose();
      secondaryMat.dispose();
      accentMat.dispose();
      helmetMat.dispose();
      vestMat.dispose();
      hairMat.dispose();
      bootMat.dispose();
      skinToneMat.dispose();
      canopyMat.dispose();
      cordMat.dispose();
      accessoryDarkMat.dispose();
      goldMat.dispose();
    },
  };
}

export function applyHumanoidCustomization(rig: HumanoidRig3D, custom: CharacterCustomization): void {
  const skinDef = CHARACTER_SKINS.find((s) => s.id === custom.skin) ?? CHARACTER_SKINS[0];
  const costDef = COSTUME_GEARS.find((c) => c.id === custom.costume) ?? COSTUME_GEARS[0];
  rig.primaryMat.color.setHex(skinDef.primary);
  rig.secondaryMat.color.setHex(skinDef.secondary);
  rig.accentMat.color.setHex(skinDef.accent);
  rig.helmetMat.color.setHex(costDef.helmetColor);
  rig.vestMat.color.setHex(costDef.vestColor);
  rig.visorMesh.visible = custom.costume !== 'beret_ops';
}

export function applyLobbyLoadoutToRig(rig: HumanoidRig3D, loadout: PlayerLoadout): void {
  const charPal = CHARACTER_PALETTES[loadout.character] ?? CHARACTER_PALETTES.ranger;
  const outPal = OUTFIT_PALETTES[loadout.outfit] ?? OUTFIT_PALETTES.tactical_helmet;
  const shoeStyle = SHOE_COLORS[loadout.shoes] ?? SHOE_COLORS.combat_boots;

  rig.primaryMat.color.setHex(charPal.primary);
  rig.secondaryMat.color.setHex(charPal.secondary);
  rig.accentMat.color.setHex(charPal.accent);

  rig.helmetMat.color.setHex(outPal.helmet);
  rig.vestMat.color.setHex(outPal.vest);
  rig.helmetMesh.visible = outPal.showHelmet;
  rig.visorMesh.visible = loadout.outfit === 'heavy_visor' || loadout.outfit === 'cyber_exo';
  rig.cloakMesh.visible = outPal.showCloak;

  // Hair visibility & tint
  rig.hairGroup.visible = !outPal.showHelmet;
  (Object.keys(rig.hairStyles) as HairId[]).forEach((h) => {
    rig.hairStyles[h].visible = h === loadout.hair;
  });
  rig.hairMat.color.setHex(
    loadout.hair === 'cyber_undercut'
      ? 0x0ea5e9
      : loadout.hair === 'tactical_mohawk'
        ? 0xd97706
        : loadout.hair === 'long_ponytail'
          ? 0x7f1d1d
          : 0x1e293b,
  );

  // Shoes
  rig.bootMat.color.setHex(shoeStyle.color);
  rig.bootMat.roughness = shoeStyle.roughness;
  rig.bootMat.metalness = shoeStyle.metalness;

  // Accessories
  (Object.keys(rig.accessoryModels) as Array<Exclude<AccessoryId, 'none'>>).forEach((accKey) => {
    rig.accessoryModels[accKey].visible = loadout.accessory === accKey;
  });
  rig.packMesh.visible = loadout.accessory !== 'carbon_backpack';

  // Parachute Skin
  rig.canopyMat.color.setHex(PARACHUTE_COLORS[loadout.parachute] ?? 0xf59e0b);
}

export function animateHumanoidRig(rig: HumanoidRig3D, anim: HumanoidAnimInput, dt: number): void {
  const damp = (curr: number, target: number, lambda = 14) =>
    THREE.MathUtils.damp(curr, target, lambda, dt);

  let targetPelvisY = 0.96;
  let targetPelvisRotX = 0;
  let targetPelvisRotY = 0;
  let targetTorsoRotX = 0;
  let targetLShoulderX = 0.15;
  let targetLShoulderZ = 0.08;
  let targetRShoulderX = -0.35;
  let targetRShoulderZ = -0.08;
  let targetLElbowX = -0.4;
  let targetRElbowX = -0.95;
  let targetLHipX = 0;
  let targetRHipX = 0;
  let targetLKneeX = 0;
  let targetRKneeX = 0;

  if (anim.pose === 'SKYDIVE') {
    rig.parachuteGroup.visible = false;
    targetPelvisY = 1.1;
    targetPelvisRotX = 1.25;
    targetTorsoRotX = -0.2;
    targetLShoulderX = -2.2;
    targetRShoulderX = -2.2;
    targetLElbowX = -0.5;
    targetRElbowX = -0.5;
    targetLHipX = -0.25 + Math.sin(anim.walkCycle * 2) * 0.15;
    targetRHipX = -0.25 - Math.sin(anim.walkCycle * 2) * 0.15;
    targetLKneeX = 0.55;
    targetRKneeX = 0.55;
  } else if (anim.pose === 'PARACHUTE') {
    rig.parachuteGroup.visible = true;
    const s = Math.max(0.2, anim.parachuteDeploy);
    rig.canopyGroup.scale.set(s, s, s);
    rig.parachuteGroup.rotation.z = Math.sin(anim.parachuteSway) * 0.14;
    targetPelvisY = 0.98;
    targetLShoulderX = -2.5;
    targetRShoulderX = -2.5;
    targetLElbowX = -0.45;
    targetRElbowX = -0.45;
    targetLHipX = -0.35;
    targetRHipX = -0.15;
    targetLKneeX = 0.65;
    targetRKneeX = 0.45;
  } else if (anim.pose === 'VICTORY') {
    rig.parachuteGroup.visible = false;
    const t = anim.walkCycle;
    targetPelvisY = 0.98 + Math.abs(Math.sin(t * 2)) * 0.06;
    targetRShoulderX = -2.65;
    targetRShoulderZ = -0.35;
    targetRElbowX = -0.25;
    targetLShoulderX = -0.5;
    targetLShoulderZ = 0.25;
  } else if (anim.pose === 'EMOTE') {
    rig.parachuteGroup.visible = false;
    const t = anim.emoteTime ?? anim.walkCycle;
    const em = anim.emoteId ?? 'salute';
    if (em === 'salute') {
      targetRShoulderX = -1.9;
      targetRShoulderZ = -0.2;
      targetRElbowX = -1.65;
      targetLShoulderX = 0.15;
    } else if (em === 'victory_dance') {
      targetPelvisY = 0.96 + Math.abs(Math.sin(t * 6)) * 0.1;
      targetPelvisRotY = Math.sin(t * 3) * 0.28;
      targetLShoulderX = -1.2 + Math.sin(t * 6) * 0.7;
      targetRShoulderX = -1.2 - Math.sin(t * 6) * 0.7;
      targetLShoulderZ = 0.45;
      targetRShoulderZ = -0.45;
      targetLHipX = Math.sin(t * 6) * 0.35;
      targetRHipX = -Math.sin(t * 6) * 0.35;
    } else if (em === 'weapon_flex') {
      targetPelvisRotY = 0.35;
      targetRShoulderX = -1.15;
      targetRElbowX = -0.9;
      targetLShoulderX = -0.9;
      targetLElbowX = -1.1;
    } else if (em === 'taunt_wave') {
      targetRShoulderX = -2.4;
      targetRShoulderZ = -0.4 + Math.sin(t * 8) * 0.35;
      targetRElbowX = -0.4;
    } else {
      // champion_pose
      targetLShoulderX = -2.45;
      targetRShoulderX = -2.45;
      targetLShoulderZ = 0.35;
      targetRShoulderZ = -0.35;
      targetLElbowX = -0.35;
      targetRElbowX = -0.35;
      targetPelvisY = 1.02;
    }
  } else {
    rig.parachuteGroup.visible = false;

    if (anim.stance === 'PRONE') {
      targetPelvisY = 0.24;
      targetPelvisRotX = 1.48;
      targetTorsoRotX = -0.35;
      const crawl = anim.pose === 'WALK' || anim.pose === 'RUN' ? Math.sin(anim.walkCycle * 1.1) : 0;
      targetLShoulderX = -1.35 + crawl * 0.35;
      targetRShoulderX = -1.25 - crawl * 0.2;
      targetLElbowX = -1.0;
      targetRElbowX = -1.1;
      targetLHipX = crawl * 0.3;
      targetRHipX = -crawl * 0.3;
    } else if (anim.stance === 'CROUCH') {
      targetPelvisY = 0.66;
      targetTorsoRotX = 0.22;
      const step = anim.pose === 'WALK' || anim.pose === 'RUN' ? Math.sin(anim.walkCycle) : 0;
      targetLHipX = -0.75 + step * 0.42;
      targetRHipX = -0.75 - step * 0.42;
      targetLKneeX = 1.15;
      targetRKneeX = 1.15;
    } else if (anim.pose === 'JUMP') {
      targetPelvisY = 1.1;
      targetLHipX = -0.55;
      targetRHipX = 0.25;
      targetLKneeX = 0.95;
      targetRKneeX = 0.35;
      targetLShoulderX = -0.6;
    } else if (anim.pose === 'WALK' || anim.pose === 'RUN' || anim.pose === 'SPRINT') {
      const amp = anim.pose === 'SPRINT' ? 0.92 : anim.pose === 'RUN' ? 0.72 : 0.44;
      const swing = Math.sin(anim.walkCycle) * amp;
      targetPelvisY = 0.96 + Math.abs(Math.cos(anim.walkCycle)) * 0.05;
      targetTorsoRotX = anim.pose === 'SPRINT' ? 0.22 : 0.08;
      targetLHipX = swing;
      targetRHipX = -swing;
      targetLKneeX = Math.max(0, -swing * 0.85);
      targetRKneeX = Math.max(0, swing * 0.85);
      targetLShoulderX = -swing * 0.55;
    } else {
      targetPelvisY = 0.96 + Math.sin(anim.walkCycle * 0.5) * 0.015;
    }

    if (anim.reloadProgress > 0) {
      const dip = Math.sin(anim.reloadProgress * Math.PI);
      targetRShoulderX = -0.85 + dip * 0.4;
      targetRElbowX = -1.35;
      targetLShoulderX = -1.1 - dip * 0.5;
      targetLElbowX = -1.45;
    } else if (anim.isAiming || anim.shootPulse > 0.05) {
      const recoil = anim.shootPulse * 0.18;
      targetRShoulderX = -1.48 - anim.aimPitch * 0.65 - recoil;
      targetRElbowX = -0.35;
      targetLShoulderX = -1.32 - anim.aimPitch * 0.65 - recoil * 0.7;
      targetLElbowX = -0.85;
    } else if (anim.stance !== 'PRONE') {
      targetRShoulderX = -0.78;
      targetRElbowX = -0.95;
      if (anim.pose === 'IDLE' || anim.pose === 'CROUCH') {
        targetLShoulderX = -0.65;
        targetLElbowX = -1.05;
      }
    }
  }

  rig.pelvis.position.y = damp(rig.pelvis.position.y, targetPelvisY);
  rig.pelvis.rotation.x = damp(rig.pelvis.rotation.x, targetPelvisRotX);
  rig.pelvis.rotation.y = damp(rig.pelvis.rotation.y, targetPelvisRotY);
  rig.torso.rotation.x = damp(rig.torso.rotation.x, targetTorsoRotX);
  rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, anim.isAiming ? -anim.aimPitch * 0.45 : 0);

  rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, targetLShoulderX);
  rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, targetLShoulderZ);
  rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, targetLElbowX);
  rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, targetRShoulderX);
  rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, targetRShoulderZ);
  rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, targetRElbowX);

  rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, targetLHipX);
  rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, targetRHipX);
  rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, targetLKneeX);
  rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, targetRKneeX);
}

const WEAPON_SKIN_COLORS: Record<WeaponSkinId, { body: number; accent: number; emissive: number }> = {
  std_matte: { body: 0x334155, accent: 0x94a3b8, emissive: 0x000000 },
  amber_strike: { body: 0xd97706, accent: 0xfbbf24, emissive: 0x78350f },
  arctic_frost: { body: 0xe2e8f0, accent: 0x38bdf8, emissive: 0x0284c7 },
  cyber_neon: { body: 0x0f172a, accent: 0x22d3ee, emissive: 0x06b6d4 },
  crimson_dragon: { body: 0x7f1d1d, accent: 0xf59e0b, emissive: 0x991b1b },
};

/**
 * Multi-part 3D Weapon Mesh Builder (AR15, MP5K, M24 Sniper, M870 Shotgun + Attachments + Skins).
 */
export function buildWeaponMesh3D(
  weaponId: WeaponId,
  scope: ScopeAttachment = 'iron',
  muzzle: MuzzleAttachment = 'none',
  weaponSkin: WeaponSkinId = 'std_matte',
): { group: THREE.Group; muzzleTip: THREE.Object3D; dispose: () => void } {
  const skinCol = WEAPON_SKIN_COLORS[weaponSkin] ?? WEAPON_SKIN_COLORS.std_matte;
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: weaponSkin === 'std_matte'
      ? weaponId === 'm24'
        ? 0x3f4a3c
        : weaponId === 'm870'
          ? 0x5c3a21
          : weaponId === 'ak47'
            ? 0x78350f
            : skinCol.body
      : skinCol.body,
    roughness: 0.45,
    metalness: 0.48,
    emissive: skinCol.emissive,
    emissiveIntensity: weaponSkin === 'std_matte' ? 0 : 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skinCol.accent,
    roughness: 0.25,
    metalness: 0.85,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.4,
  });

  const geos: THREE.BufferGeometry[] = [];
  const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  const recLen = weaponId === 'mp5k' ? 0.38 : weaponId === 'm24' ? 0.55 : 0.46;
  addPart(new THREE.BoxGeometry(0.08, 0.12, recLen), bodyMat, 0, 0, 0);

  const barrelLen = weaponId === 'm24' ? 0.65 : weaponId === 'mp5k' ? 0.22 : 0.42;
  const barrelMesh = addPart(
    new THREE.CylinderGeometry(0.022, 0.024, barrelLen, 8),
    metalMat,
    0,
    0.02,
    recLen * 0.5 + barrelLen * 0.5,
  );
  barrelMesh.rotation.x = Math.PI * 0.5;

  addPart(new THREE.BoxGeometry(0.065, 0.11, weaponId === 'mp5k' ? 0.18 : 0.28), bodyMat, 0, -0.01, -recLen * 0.5 - 0.12);

  const grip = addPart(new THREE.BoxGeometry(0.055, 0.14, 0.065), metalMat, 0, -0.1, -0.05);
  grip.rotation.x = 0.24;

  if (weaponId !== 'm870') {
    const mag = addPart(
      new THREE.BoxGeometry(0.05, weaponId === 'm24' ? 0.12 : 0.2, 0.08),
      accentMat,
      0,
      -0.13,
      0.08,
    );
    mag.rotation.x = weaponId === 'mp5k' ? -0.18 : -0.08;
  }

  if (scope !== 'iron') {
    const opticLen = scope === 'scope_4x' ? 0.22 : scope === 'scope_2x' ? 0.16 : 0.1;
    const opticR = scope === 'red_dot' ? 0.028 : 0.036;
    const tube = addPart(new THREE.CylinderGeometry(opticR, opticR, opticLen, 10), metalMat, 0, 0.095, 0.02);
    tube.rotation.x = Math.PI * 0.5;
    addPart(new THREE.CylinderGeometry(opticR * 0.8, opticR * 0.8, 0.01, 10), lensMat, 0, 0.095, 0.02 + opticLen * 0.5).rotation.x =
      Math.PI * 0.5;
  }

  const muzzleZ = recLen * 0.5 + barrelLen;
  if (muzzle === 'compensator') {
    const comp = addPart(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 8), accentMat, 0, 0.02, muzzleZ + 0.05);
    comp.rotation.x = Math.PI * 0.5;
  }

  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0, 0.02, muzzleZ + (muzzle === 'compensator' ? 0.12 : 0.02));
  group.add(muzzleTip);

  group.rotation.x = Math.PI * 0.5;

  return {
    group,
    muzzleTip,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      metalMat.dispose();
      bodyMat.dispose();
      accentMat.dispose();
      lensMat.dispose();
    },
  };
}
