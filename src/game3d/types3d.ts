export type GraphicsQuality = 'Low' | 'Medium' | 'High' | 'Ultra';
export type TargetFps = 30 | 60 | 90;

export interface GraphicsSettings {
  quality: GraphicsQuality;
  targetFps: TargetFps;
  lodBias: number; // 0.6 (low) - 1.4 (ultra)
  dynamicResolution: boolean;
  shadowsEnabled: boolean;
  occlusionCulling: boolean;
  textureCompression: boolean;
}

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  quality: 'High',
  targetFps: 60,
  lodBias: 1.0,
  dynamicResolution: true,
  shadowsEnabled: true,
  occlusionCulling: true,
  textureCompression: true,
};

export type PlayerStance = 'STAND' | 'CROUCH' | 'PRONE';

export type CharacterSkinId = 'ranger' | 'ghost' | 'jungle' | 'harbor';
export type CostumeGearId = 'tactical_helmet' | 'recon_hood' | 'beret_ops' | 'heavy_visor';

export interface CharacterCustomization {
  skin: CharacterSkinId;
  costume: CostumeGearId;
}

export const CHARACTER_SKINS: Array<{
  id: CharacterSkinId;
  name: string;
  primary: number;
  secondary: number;
  accent: number;
}> = [
  { id: 'ranger', name: 'Tactical Ranger', primary: 0x2f3e4e, secondary: 0x1e293b, accent: 0x38bdf8 },
  { id: 'ghost', name: 'Urban Ghost', primary: 0x475569, secondary: 0x0f172a, accent: 0xf59e0b },
  { id: 'jungle', name: 'Jungle Recon', primary: 0x2d4a34, secondary: 0x1a2e1f, accent: 0x84cc16 },
  { id: 'harbor', name: 'Harbor Spec-Ops', primary: 0x1e3a5f, secondary: 0x0f172a, accent: 0x22d3ee },
];

export const COSTUME_GEARS: Array<{
  id: CostumeGearId;
  name: string;
  helmetColor: number;
  vestColor: number;
}> = [
  { id: 'tactical_helmet', name: 'Ballistic Helmet + Plate', helmetColor: 0x334155, vestColor: 0x1e293b },
  { id: 'recon_hood', name: 'Stealth Hood + Rig', helmetColor: 0x1f2937, vestColor: 0x374151 },
  { id: 'beret_ops', name: 'Commando Beret + Harness', helmetColor: 0x991b1b, vestColor: 0x292524 },
  { id: 'heavy_visor', name: 'Juggernaut Visor + Armor', helmetColor: 0x475569, vestColor: 0x0f172a },
];

export type WeaponId = 'ar15' | 'ak47' | 'mp5k' | 'm24' | 'm870' | 'pistol' | 'melee';
export type WeaponSlotIndex = 0 | 1 | 2 | 3;
export type ScopeAttachment = 'iron' | 'red_dot' | 'scope_2x' | 'scope_4x';
export type MuzzleAttachment = 'none' | 'compensator';
export type MagAttachment = 'standard' | 'extended';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'Assault Rifle' | 'SMG' | 'Sniper' | 'Shotgun' | 'Pistol' | 'Melee';
  damage: number;
  fireInterval: number; // seconds between shots
  magSize: number;
  reloadDuration: number;
  rangeMeters: number;
  spreadRad: number;
  recoilKick: number;
  pellets: number;
  autoFire: boolean;
  ammoType: '5.56mm' | '9mm' | '7.62mm' | '12G' | '.45 ACP' | 'BLADE';
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  ar15: {
    id: 'ar15',
    name: 'M416 Tactical',
    category: 'Assault Rifle',
    damage: 24,
    fireInterval: 0.11,
    magSize: 30,
    reloadDuration: 1.7,
    rangeMeters: 280,
    spreadRad: 0.018,
    recoilKick: 0.024,
    pellets: 1,
    autoFire: true,
    ammoType: '5.56mm',
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47 Storm',
    category: 'Assault Rifle',
    damage: 31,
    fireInterval: 0.135,
    magSize: 30,
    reloadDuration: 1.9,
    rangeMeters: 300,
    spreadRad: 0.024,
    recoilKick: 0.034,
    pellets: 1,
    autoFire: true,
    ammoType: '7.62mm',
  },
  mp5k: {
    id: 'mp5k',
    name: 'MP5K Vector',
    category: 'SMG',
    damage: 17,
    fireInterval: 0.075,
    magSize: 35,
    reloadDuration: 1.4,
    rangeMeters: 160,
    spreadRad: 0.026,
    recoilKick: 0.016,
    pellets: 1,
    autoFire: true,
    ammoType: '9mm',
  },
  m24: {
    id: 'm24',
    name: 'M24 Marksman',
    category: 'Sniper',
    damage: 78,
    fireInterval: 0.95,
    magSize: 8,
    reloadDuration: 2.2,
    rangeMeters: 420,
    spreadRad: 0.004,
    recoilKick: 0.06,
    pellets: 1,
    autoFire: false,
    ammoType: '7.62mm',
  },
  m870: {
    id: 'm870',
    name: 'M870 Combat',
    category: 'Shotgun',
    damage: 16,
    fireInterval: 0.65,
    magSize: 8,
    reloadDuration: 2.0,
    rangeMeters: 65,
    spreadRad: 0.075,
    recoilKick: 0.05,
    pellets: 6,
    autoFire: false,
    ammoType: '12G',
  },
  pistol: {
    id: 'pistol',
    name: 'P1911 Sidearm',
    category: 'Pistol',
    damage: 22,
    fireInterval: 0.24,
    magSize: 12,
    reloadDuration: 1.2,
    rangeMeters: 110,
    spreadRad: 0.016,
    recoilKick: 0.018,
    pellets: 1,
    autoFire: false,
    ammoType: '.45 ACP',
  },
  melee: {
    id: 'melee',
    name: 'Combat Knife',
    category: 'Melee',
    damage: 48,
    fireInterval: 0.42,
    magSize: 1,
    reloadDuration: 0.1,
    rangeMeters: 3.8,
    spreadRad: 0.01,
    recoilKick: 0.01,
    pellets: 1,
    autoFire: false,
    ammoType: 'BLADE',
  },
};

export interface EquippedWeapon {
  spec: WeaponSpec;
  ammoInMag: number;
  reserveAmmo: number;
  scope: ScopeAttachment;
  muzzle: MuzzleAttachment;
  mag: MagAttachment;
}

export type VehicleType = 'sedan' | 'moto' | 'jeep';

export interface VehicleEntity {
  id: string;
  type: VehicleType;
  label: string;
  x: number;
  z: number;
  heading: number; // radians
  speed: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  health: number;
  maxHealth: number;
  occupantPlayerId: number | null;
  wheelSpin: number;
  steerAngle: number;
}

export interface LootPickup3D {
  id: number;
  label: string;
  kind: 'weapon' | 'medkit' | 'armor' | 'helmet' | 'ammo' | 'attachment' | 'backpack' | 'adrenaline' | 'respawn';
  weaponId?: WeaponId;
  attachmentKind?: 'scope_2x' | 'scope_4x' | 'compensator' | 'extended';
  region: string;
  x: number;
  z: number;
  floorIndex?: number;
  isIndoor: boolean;
  collected: boolean;
  color: number;
}

export interface PlayerInventory {
  medkits: number;
  armorPlates: number;
  adrenaline: number;
  grenades: number;
  helmetLevel: 0 | 1 | 2 | 3;
  backpackLevel: 1 | 2 | 3;
  respawnTokens: number;
  scopesOwned: ScopeAttachment[];
  hasCompensator: boolean;
  hasExtendedMag: boolean;
}

export interface KillFeedItem {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  timestamp: number;
}

export interface DangerBlip {
  x: number;
  z: number;
  expiresAt: number;
}

export interface TpsHudState {
  kills: number;
  armor: number;
  maxArmor: number;
  matchExp: number;
  maxMatchExp: number;
  stance: PlayerStance;
  isAiming: boolean;
  isReloading: boolean;
  reloadProgress: number;
  medkitCooldown: number;
  medkitUseProgress: number;
  grenadeCooldown: number;
  activeSlot: WeaponSlotIndex;
  weapons: [EquippedWeapon, EquippedWeapon, EquippedWeapon, EquippedWeapon];
  inventory: PlayerInventory;
  nearbyLoot: LootPickup3D | null;
  nearbyDoorLabel: string | null;
  nearbyVehicle: VehicleEntity | null;
  currentVehicle: VehicleEntity | null;
  currentRegionName: string;
  insideBuildingName: string | null;
  hitmarkerActive: boolean;
  damageFlashAlpha: number;
  damageDirectionDeg: number | null;
  camYaw: number;
  killFeed: KillFeedItem[];
  dangerBlips: DangerBlip[];
  vehicles: VehicleEntity[];
  fps: number;
  activePin: { x: number; z: number } | null;
}
