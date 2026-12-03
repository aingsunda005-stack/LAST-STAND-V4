import * as THREE from 'three';
import { BattleRoyaleEngine, clamp } from '../game/battleRoyaleEngine';
import { audioFx } from '../game/audioFx';
import { getLocationAt, MAP_SIZE_METERS, MapLocationEngine } from '../map/mapLocationEngine';
import { getTerrainNormalAt, walkableHeightAt } from './terrain3d';
import {
  DangerBlip,
  EquippedWeapon,
  KillFeedItem,
  LootPickup3D,
  PlayerInventory,
  PlayerStance,
  ScopeAttachment,
  TpsHudState,
  VehicleEntity,
  WEAPON_SPECS,
  WeaponId,
  WeaponSlotIndex,
} from './types3d';
import { createInitialVehicles } from './vehiclesAndPlane3d';

export interface BulletTracerEvent {
  start: THREE.Vector3;
  end: THREE.Vector3;
  isPlayer: boolean;
}

export interface LocalTpsInput {
  moveX: number; // -1..1 (A/D or joystick X)
  moveY: number; // -1..1 (W=-1 / S=+1 or joystick Y)
  sprint: boolean;
  firing: boolean;
  aiming: boolean;
}

export class TpsSimulationController {
  public camYaw = 0; // 0 = facing North (-Z)
  public camPitch = 0.24; // radians above horizon
  public camZoomDist = 7.2; // 4.0..14.0
  public stance: PlayerStance = 'STAND';
  public verticalVel = 0;
  public jumpHeightOffset = 0;
  public playerElevation = 0;
  public adrenalineTimer = 0;
  public isGrounded = true;

  public activeSlot: WeaponSlotIndex = 0;
  public weapons!: [EquippedWeapon, EquippedWeapon, EquippedWeapon, EquippedWeapon];
  public inventory!: PlayerInventory;
  public fireCooldown = 0;
  public reloadTimer = 0;
  public isReloading = false;
  public shootPulse = 0;
  public recoilPitchOffset = 0;
  public hitmarkerTimer = 0;
  public medkitCooldown = 0;
  public medkitUseTimer = 0;
  public grenadeCooldown = 0;
  public matchExp = 40;
  public maxMatchExp = 200;
  public damageFlashAlpha = 0;
  public damageDirectionDeg: number | null = null;
  private lastKnownHealth = 100;
  private lastAttackerPos: { x: number; z: number } | null = null;
  private pendingGrenades: Array<{ x: number; y: number; z: number; fuse: number }> = [];
  public dangerBlips: DangerBlip[] = [];

  public vehicles: VehicleEntity[] = [];
  public activeVehicleId: string | null = null;
  public lootPickups: LootPickup3D[] = [];
  public killFeed: KillFeedItem[] = [];
  public pendingTracers: BulletTracerEvent[] = [];

  private botFireTimers: Record<number, number> = {};
  private botTargetIds: Record<number, number> = {};
  private lastBotCombatCheck = 0;

  constructor() {
    this.resetForMatch();
  }

  public resetForMatch(mapEngine?: MapLocationEngine): void {
    this.camYaw = 0;
    this.camPitch = 0.22;
    this.camZoomDist = 7.2;
    this.stance = 'STAND';
    this.verticalVel = 0;
    this.jumpHeightOffset = 0;
    this.playerElevation = mapEngine
      ? mapEngine.getWalkableHeightAt(MAP_SIZE_METERS * 0.5, MAP_SIZE_METERS * 0.5)
      : walkableHeightAt(MAP_SIZE_METERS * 0.5, MAP_SIZE_METERS * 0.5);
    this.adrenalineTimer = 0;
    this.isGrounded = true;

    this.activeSlot = 0;
    this.weapons = [
      {
        spec: WEAPON_SPECS.ar15,
        ammoInMag: WEAPON_SPECS.ar15.magSize,
        reserveAmmo: 120,
        scope: 'red_dot',
        muzzle: 'none',
        mag: 'standard',
      },
      {
        spec: WEAPON_SPECS.mp5k,
        ammoInMag: WEAPON_SPECS.mp5k.magSize,
        reserveAmmo: 105,
        scope: 'iron',
        muzzle: 'none',
        mag: 'standard',
      },
      {
        spec: WEAPON_SPECS.pistol,
        ammoInMag: WEAPON_SPECS.pistol.magSize,
        reserveAmmo: 48,
        scope: 'iron',
        muzzle: 'none',
        mag: 'standard',
      },
      {
        spec: WEAPON_SPECS.melee,
        ammoInMag: 1,
        reserveAmmo: 0,
        scope: 'iron',
        muzzle: 'none',
        mag: 'standard',
      },
    ];
    this.inventory = {
      medkits: 2,
      armorPlates: 2,
      adrenaline: 1,
      grenades: 2,
      helmetLevel: 0,
      backpackLevel: 1,
      respawnTokens: 1,
      scopesOwned: ['iron', 'red_dot'],
      hasCompensator: false,
      hasExtendedMag: false,
    };

    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.isReloading = false;
    this.shootPulse = 0;
    this.recoilPitchOffset = 0;
    this.hitmarkerTimer = 0;
    this.medkitCooldown = 0;
    this.medkitUseTimer = 0;
    this.grenadeCooldown = 0;
    this.matchExp = 40;
    this.maxMatchExp = 200;
    this.damageFlashAlpha = 0;
    this.damageDirectionDeg = null;
    this.lastKnownHealth = 100;
    this.lastAttackerPos = null;
    this.pendingGrenades = [];
    this.dangerBlips = [];
    this.activeVehicleId = null;
    this.killFeed = [];
    this.pendingTracers = [];
    this.botFireTimers = {};
    this.botTargetIds = {};

    this.vehicles = createInitialVehicles(walkableHeightAt);
    this.spawnWorldLoot(mapEngine);
  }

  public spawnWorldLoot(mapEngine?: MapLocationEngine): void {
    const pickups: LootPickup3D[] = [];
    const weaponPool: WeaponId[] = ['ar15', 'ak47', 'm24', 'mp5k', 'm870'];
    const attachPool: Array<'scope_2x' | 'scope_4x' | 'compensator' | 'extended'> = [
      'scope_2x',
      'scope_4x',
      'compensator',
      'extended',
    ];

    if (mapEngine) {
      mapEngine.lootItems.forEach((item, idx) => {
        const base = {
          id: item.id,
          region: item.locationName || item.region,
          x: item.position.x,
          z: item.position.z,
          floorIndex: item.floorIndex,
          isIndoor: item.isIndoor,
          collected: false,
        };

        if (item.category === 'Weapon') {
          const wid = weaponPool[idx % weaponPool.length];
          pickups.push({
            ...base,
            label: WEAPON_SPECS[wid].name,
            kind: 'weapon',
            weaponId: wid,
            color: 0xf59e0b,
          });
        } else if (item.category === 'Medkit') {
          pickups.push({
            ...base,
            label: 'Medkit (+45 HP)',
            kind: 'medkit',
            color: 0x22c55e,
          });
        } else if (item.category === 'Armor') {
          pickups.push({
            ...base,
            label: 'Armor Vest (+50)',
            kind: 'armor',
            color: 0x38bdf8,
          });
        } else if (item.category === 'Helmet') {
          const tier = (idx % 3) + 1;
          pickups.push({
            ...base,
            label: `Tactical Helmet Lv.${tier}`,
            kind: 'helmet',
            color: 0x60a5fa,
          });
        } else if (item.category === 'Attachment') {
          const att = attachPool[idx % attachPool.length];
          const labelMap = {
            scope_2x: '2x Tactical Scope',
            scope_4x: '4x Marksman Scope',
            compensator: 'Muzzle Compensator',
            extended: 'Extended Magazine',
          };
          pickups.push({
            ...base,
            label: labelMap[att],
            kind: 'attachment',
            attachmentKind: att,
            color: 0xa78bfa,
          });
        } else if (item.category === 'Backpack') {
          const tier = (idx % 2) + 2;
          pickups.push({
            ...base,
            label: `Tactical Backpack Lv.${tier}`,
            kind: 'backpack',
            color: 0xfbbf24,
          });
        } else if (item.category === 'Ammo') {
          pickups.push({
            ...base,
            label: 'Ammo Crate (+60)',
            kind: 'ammo',
            color: 0xfb7185,
          });
        } else if (idx % 16 === 7) {
          pickups.push({
            ...base,
            label: 'Respawn Beacon',
            kind: 'respawn',
            color: 0xfacc15,
          });
        } else {
          pickups.push({
            ...base,
            label: 'Adrenaline Syringe',
            kind: 'adrenaline',
            color: 0x2dd4bf,
          });
        }
      });
    }
    this.lootPickups = pickups;
  }

  public addCameraDelta(
    deltaX: number,
    deltaY: number,
    isAiming: boolean,
    sensMult?: { camera?: number; aim?: number; scope?: number },
  ): void {
    const activeScope = this.weapons[this.activeSlot].scope;
    const isMagnified = isAiming && (activeScope === 'scope_2x' || activeScope === 'scope_4x');
    const userMult = isMagnified
      ? sensMult?.scope ?? 0.55
      : isAiming
        ? sensMult?.aim ?? 0.75
        : sensMult?.camera ?? 1.0;
    const base = isAiming ? 0.0028 : 0.0044;
    const sens = base * userMult;
    this.camYaw += deltaX * sens;
    this.camPitch = clamp(this.camPitch + deltaY * sens, -0.58, 1.05);
  }

  public adjustZoom(delta: number): void {
    this.camZoomDist = clamp(this.camZoomDist + delta * 0.65, 3.8, 14.5);
  }

  public toggleCrouch(): void {
    if (this.activeVehicleId) return;
    this.stance = this.stance === 'CROUCH' ? 'STAND' : 'CROUCH';
  }

  public toggleProne(): void {
    if (this.activeVehicleId) return;
    this.stance = this.stance === 'PRONE' ? 'STAND' : 'PRONE';
  }

  public tryJump(): boolean {
    if (this.activeVehicleId || !this.isGrounded) return false;
    if (this.stance !== 'STAND') {
      this.stance = 'STAND';
      return true;
    }
    this.verticalVel = 9.4;
    this.isGrounded = false;
    audioFx.playJump();
    return true;
  }

  public switchWeapon(slot: WeaponSlotIndex): void {
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.isReloading = false;
    this.reloadTimer = 0;
    audioFx.playClick();
  }

  public cycleWeapon(): WeaponSlotIndex {
    const next = ((this.activeSlot + 1) % 4) as WeaponSlotIndex;
    this.switchWeapon(next);
    return next;
  }

  public startReload(): boolean {
    const w = this.weapons[this.activeSlot];
    if (w.spec.id === 'melee') return false;
    const maxMag = w.spec.magSize + (w.mag === 'extended' ? 10 : 0);
    if (this.isReloading || w.ammoInMag >= maxMag || w.reserveAmmo <= 0) return false;
    this.isReloading = true;
    this.reloadTimer = w.spec.reloadDuration;
    audioFx.playReload();
    return true;
  }

  public useMedkit(brEngine: BattleRoyaleEngine | null): boolean {
    if (this.inventory.medkits <= 0 || this.medkitCooldown > 0 || !brEngine) return false;
    const human = brEngine.getLocalHumanPlayer();
    if (!human || human.state !== 'ON_GROUND' || human.health >= human.maxHealth) return false;
    this.inventory.medkits -= 1;
    this.medkitCooldown = 3.2;
    this.medkitUseTimer = 1.4;
    human.health = Math.min(human.maxHealth, human.health + 45);
    this.matchExp = Math.min(this.maxMatchExp, this.matchExp + 15);
    audioFx.playLand();
    return true;
  }

  public useArmorPlate(brEngine: BattleRoyaleEngine | null): boolean {
    if (this.inventory.armorPlates <= 0 || !brEngine) return false;
    const human = brEngine.getLocalHumanPlayer();
    if (!human || human.state !== 'ON_GROUND' || human.armor >= human.maxArmor) return false;
    this.inventory.armorPlates -= 1;
    human.armor = Math.min(human.maxArmor, human.armor + 50);
    this.matchExp = Math.min(this.maxMatchExp, this.matchExp + 10);
    audioFx.playParachuteOpen();
    return true;
  }

  public useAdrenaline(brEngine: BattleRoyaleEngine | null): boolean {
    if (this.inventory.adrenaline <= 0 || !brEngine) return false;
    const human = brEngine.getLocalHumanPlayer();
    if (!human || human.state !== 'ON_GROUND') return false;
    this.inventory.adrenaline -= 1;
    this.adrenalineTimer = 20;
    human.health = Math.min(human.maxHealth, human.health + 15);
    this.matchExp = Math.min(this.maxMatchExp, this.matchExp + 20);
    audioFx.playLand();
    return true;
  }

  public throwGrenade(brEngine: BattleRoyaleEngine | null, mapEngine: MapLocationEngine): boolean {
    if (this.inventory.grenades <= 0 || this.grenadeCooldown > 0 || !brEngine || this.activeVehicleId) return false;
    const human = brEngine.getLocalHumanPlayer();
    if (!human || human.state !== 'ON_GROUND') return false;

    this.inventory.grenades -= 1;
    this.grenadeCooldown = 2.0;
    this.shootPulse = 0.85;

    const throwDist = 26;
    const fwdX = Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const tx = clamp(human.position.x + fwdX * throwDist, 12, MAP_SIZE_METERS - 12);
    const tz = clamp(human.position.y + fwdZ * throwDist, 12, MAP_SIZE_METERS - 12);
    const ty = mapEngine.getWalkableHeightAt(tx, tz) + 0.6;
    const sy = mapEngine.getWalkableHeightAt(human.position.x, human.position.y, this.playerElevation) + 1.7;

    this.pendingTracers.push({
      start: new THREE.Vector3(human.position.x, sy, human.position.y),
      end: new THREE.Vector3(tx, ty, tz),
      isPlayer: true,
    });
    this.pendingGrenades.push({ x: tx, y: ty, z: tz, fuse: 1.05 });
    audioFx.playJump();
    return true;
  }

  public triggerMeleeAttack(brEngine: BattleRoyaleEngine | null, mapEngine: MapLocationEngine): boolean {
    if (!brEngine || this.activeVehicleId || this.fireCooldown > 0) return false;
    const human = brEngine.getLocalHumanPlayer();
    if (!human || human.state !== 'ON_GROUND') return false;

    this.fireCooldown = WEAPON_SPECS.melee.fireInterval;
    this.shootPulse = 1.0;
    audioFx.playJump();

    const baseY = mapEngine.getWalkableHeightAt(human.position.x, human.position.y, this.playerElevation) + 1.4;
    const fwdX = Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const origin = new THREE.Vector3(human.position.x, baseY, human.position.y);
    const slashEnd = new THREE.Vector3(human.position.x + fwdX * 3.4, baseY, human.position.y + fwdZ * 3.4);
    this.pendingTracers.push({ start: origin, end: slashEnd, isPlayer: true });

    let hitAny = false;
    for (const bot of brEngine.players) {
      if (bot.isLocalHuman || bot.state !== 'ON_GROUND') continue;
      const dx = bot.position.x - human.position.x;
      const dz = bot.position.y - human.position.y;
      const dist = Math.hypot(dx, dz);
      if (dist <= 4.0) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
        if (dot >= 0.15 || dist < 1.8) {
          hitAny = true;
          this.hitmarkerTimer = 0.18;
          audioFx.playHitmarker();
          const res = brEngine.applyDamageToPlayer(bot.id, WEAPON_SPECS.melee.damage, human.id, WEAPON_SPECS.melee.name);
          if (res.eliminated) {
            this.matchExp = Math.min(this.maxMatchExp, this.matchExp + 35);
            this.pushKillFeed(human.callsign, bot.callsign, WEAPON_SPECS.melee.name);
          }
        }
      }
    }
    return hitAny;
  }

  public cycleScope(): ScopeAttachment {
    const w = this.weapons[this.activeSlot];
    const owned = this.inventory.scopesOwned;
    const idx = owned.indexOf(w.scope);
    const next = owned[(idx + 1) % owned.length] ?? 'iron';
    w.scope = next;
    audioFx.playClick();
    return next;
  }

  public cycleMuzzle(): void {
    const w = this.weapons[this.activeSlot];
    if (w.spec.id === 'melee') return;
    w.muzzle = w.muzzle === 'none' && this.inventory.hasCompensator ? 'compensator' : 'none';
    audioFx.playClick();
  }

  public cycleMag(): void {
    const w = this.weapons[this.activeSlot];
    if (w.spec.id === 'melee') return;
    w.mag = w.mag === 'standard' && this.inventory.hasExtendedMag ? 'extended' : 'standard';
    audioFx.playClick();
  }

  public getNearestVehicle(px: number, pz: number): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestDist = 9.5;
    for (const v of this.vehicles) {
      if (v.occupantPlayerId !== null && v.occupantPlayerId !== 1) continue;
      const d = Math.hypot(v.x - px, v.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  public toggleVehicleEntry(px: number, pz: number, playerState: string): boolean {
    if (this.activeVehicleId) {
      const v = this.vehicles.find((x) => x.id === this.activeVehicleId);
      if (v) {
        v.occupantPlayerId = null;
        v.speed = 0;
      }
      this.activeVehicleId = null;
      return true;
    }
    if (playerState !== 'ON_GROUND') return false;
    const near = this.getNearestVehicle(px, pz);
    if (!near) return false;
    near.occupantPlayerId = 1;
    this.activeVehicleId = near.id;
    this.stance = 'STAND';
    return true;
  }

  public getNearestLoot(px: number, pz: number): LootPickup3D | null {
    let best: LootPickup3D | null = null;
    let bestDist = 9.5;
    for (const l of this.lootPickups) {
      if (l.collected) continue;
      const d = Math.hypot(l.x - px, l.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = l;
      }
    }
    return best;
  }

  public pickupNearestLoot(px: number, pz: number, brEngine: BattleRoyaleEngine | null): LootPickup3D | null {
    const item = this.getNearestLoot(px, pz);
    if (!item) return null;
    item.collected = true;

    if (item.kind === 'medkit') {
      this.inventory.medkits += 1;
    } else if (item.kind === 'armor') {
      this.inventory.armorPlates += 1;
      const human = brEngine?.getLocalHumanPlayer();
      if (human && human.armor < human.maxArmor) {
        human.armor = Math.min(human.maxArmor, human.armor + 35);
      }
    } else if (item.kind === 'helmet') {
      this.inventory.helmetLevel = Math.min(3, this.inventory.helmetLevel + 1) as 0 | 1 | 2 | 3;
      const human = brEngine?.getLocalHumanPlayer();
      if (human) {
        human.maxArmor = 100 + this.inventory.helmetLevel * 25;
        human.armor = Math.min(human.maxArmor, human.armor + 30);
      }
    } else if (item.kind === 'backpack') {
      this.inventory.backpackLevel = Math.min(3, this.inventory.backpackLevel + 1) as 1 | 2 | 3;
      this.weapons[0].reserveAmmo += 30 * this.inventory.backpackLevel;
      this.weapons[1].reserveAmmo += 30 * this.inventory.backpackLevel;
    } else if (item.kind === 'adrenaline') {
      this.inventory.adrenaline += 1;
    } else if (item.kind === 'ammo') {
      const capBonus = this.inventory.backpackLevel * 60;
      this.weapons[0].reserveAmmo = Math.min(360 + capBonus, this.weapons[0].reserveAmmo + 60);
      this.weapons[1].reserveAmmo = Math.min(360 + capBonus, this.weapons[1].reserveAmmo + 60);
      this.weapons[2].reserveAmmo = Math.min(120, this.weapons[2].reserveAmmo + 24);
      this.inventory.grenades = Math.min(6, this.inventory.grenades + 1);
    } else if (item.kind === 'respawn') {
      this.inventory.respawnTokens += 1;
    } else if (item.kind === 'weapon' && item.weaponId) {
      const spec = WEAPON_SPECS[item.weaponId];
      const existingIdx = this.weapons.findIndex((w) => w.spec.id === item.weaponId);
      if (existingIdx >= 0) {
        this.weapons[existingIdx].reserveAmmo += spec.magSize * 2;
      } else {
        const targetSlot: WeaponSlotIndex = this.activeSlot <= 1 ? this.activeSlot : 0;
        this.activeSlot = targetSlot;
        this.weapons[targetSlot] = {
          spec,
          ammoInMag: spec.magSize,
          reserveAmmo: spec.magSize * 3,
          scope: this.inventory.scopesOwned.includes('scope_2x') ? 'scope_2x' : 'red_dot',
          muzzle: this.inventory.hasCompensator ? 'compensator' : 'none',
          mag: this.inventory.hasExtendedMag ? 'extended' : 'standard',
        };
      }
    } else if (item.kind === 'attachment' && item.attachmentKind) {
      const targetSlot: WeaponSlotIndex = this.activeSlot <= 1 ? this.activeSlot : 0;
      if (item.attachmentKind === 'scope_2x' || item.attachmentKind === 'scope_4x') {
        if (!this.inventory.scopesOwned.includes(item.attachmentKind)) {
          this.inventory.scopesOwned.push(item.attachmentKind);
        }
        this.weapons[targetSlot].scope = item.attachmentKind;
      } else if (item.attachmentKind === 'compensator') {
        this.inventory.hasCompensator = true;
        this.weapons[targetSlot].muzzle = 'compensator';
      } else if (item.attachmentKind === 'extended') {
        this.inventory.hasExtendedMag = true;
        this.weapons[targetSlot].mag = 'extended';
      }
    }

    this.matchExp = Math.min(this.maxMatchExp, this.matchExp + 8);
    audioFx.playLand();
    return item;
  }

  /**
   * Computes world-space movement vector from camera-relative local input.
   * When camYaw = 0, forward (moveY = -1) is North (-Z).
   */
  public computeCameraRelativeMove(moveX: number, moveY: number): { vx: number; vz: number } {
    const forward = -moveY; // W gives moveY = -1 -> forward = +1
    const right = moveX;
    const fwdX = Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = Math.sin(this.camYaw);

    let vx = fwdX * forward + rightX * right;
    let vz = fwdZ * forward + rightZ * right;
    const len = Math.hypot(vx, vz);
    if (len > 1) {
      vx /= len;
      vz /= len;
    }
    return { vx, vz };
  }

  public stepBattleRoyale3D(
    dt: number,
    input: LocalTpsInput,
    brEngine: BattleRoyaleEngine,
    mapEngine: MapLocationEngine,
    resolveCollision: (x: number, z: number, radius: number) => { x: number; z: number },
  ): void {
    const clampedDt = clamp(dt, 0, 0.05);
    this.fireCooldown = Math.max(0, this.fireCooldown - clampedDt);
    this.shootPulse = Math.max(0, this.shootPulse - clampedDt * 6.5);
    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 12, clampedDt);
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - clampedDt);
    this.medkitCooldown = Math.max(0, this.medkitCooldown - clampedDt);
    this.medkitUseTimer = Math.max(0, this.medkitUseTimer - clampedDt);
    this.grenadeCooldown = Math.max(0, this.grenadeCooldown - clampedDt);
    this.damageFlashAlpha = Math.max(0, this.damageFlashAlpha - clampedDt * 1.4);
    if (this.damageFlashAlpha <= 0.02) this.damageDirectionDeg = null;

    // Expire danger blips
    const nowMs = performance.now();
    if (this.dangerBlips.length > 0) {
      this.dangerBlips = this.dangerBlips.filter((b) => b.expiresAt > nowMs);
    }

    // Step active grenades
    if (this.pendingGrenades.length > 0) {
      const humanForG = brEngine.getLocalHumanPlayer();
      for (let gi = this.pendingGrenades.length - 1; gi >= 0; gi--) {
        const g = this.pendingGrenades[gi];
        g.fuse -= clampedDt;
        if (g.fuse <= 0) {
          this.pendingGrenades.splice(gi, 1);
          audioFx.playGunshot(true);
          const center = new THREE.Vector3(g.x, g.y + 0.4, g.z);
          for (let ray = 0; ray < 8; ray++) {
            const ang = (ray / 8) * Math.PI * 2;
            this.pendingTracers.push({
              start: center.clone(),
              end: new THREE.Vector3(g.x + Math.cos(ang) * 9, g.y + 2.4, g.z + Math.sin(ang) * 9),
              isPlayer: true,
            });
          }
          if (humanForG) {
            for (const bot of brEngine.players) {
              if (bot.isLocalHuman || bot.state !== 'ON_GROUND') continue;
              const dist = Math.hypot(bot.position.x - g.x, bot.position.y - g.z);
              if (dist <= 13) {
                const dmg = Math.round(80 * (1 - dist / 15));
                this.hitmarkerTimer = 0.22;
                audioFx.playHitmarker();
                const res = brEngine.applyDamageToPlayer(bot.id, dmg, humanForG.id, 'Frag Grenade');
                if (res.eliminated) {
                  this.matchExp = Math.min(this.maxMatchExp, this.matchExp + 40);
                  this.pushKillFeed(humanForG.callsign, bot.callsign, 'Frag Grenade');
                }
              }
            }
          }
        }
      }
    }

    // Reload progress
    if (this.isReloading) {
      this.reloadTimer -= clampedDt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const w = this.weapons[this.activeSlot];
        const maxMag = w.spec.magSize + (w.mag === 'extended' ? 10 : 0);
        const needed = maxMag - w.ammoInMag;
        const take = Math.min(needed, w.reserveAmmo);
        w.ammoInMag += take;
        w.reserveAmmo -= take;
      }
    }

    const human = brEngine.getLocalHumanPlayer();
    const moveWorld = this.computeCameraRelativeMove(input.moveX, input.moveY);

    // Determine what input goes into BattleRoyaleEngine.tick
    // When ON_GROUND and not in plane/sky, we handle 3D TPS physics + vehicle driving + building collisions cleanly!
    const wasOnGround = human?.state === 'ON_GROUND';
    brEngine.tick(clampedDt, { x: moveWorld.vx, y: moveWorld.vz });

    // Doors animation sync
    for (const b of mapEngine.buildings) {
      const target = b.door.isOpen ? 1 : 0;
      b.door.openProgress += (target - b.door.openProgress) * Math.min(1, clampedDt * 10);
    }

    if (human && human.state === 'ON_GROUND') {
      if (this.adrenalineTimer > 0) {
        this.adrenalineTimer = Math.max(0, this.adrenalineTimer - clampedDt);
        human.health = Math.min(human.maxHealth, human.health + 2.5 * clampedDt);
      }

      if (this.activeVehicleId) {
        // Drive active 3D vehicle with slope torque & tunnel roadbed tracking
        const veh = this.vehicles.find((v) => v.id === this.activeVehicleId);
        if (veh) {
          const prevY = walkableHeightAt(veh.x, veh.z, this.playerElevation);
          const normal = getTerrainNormalAt(veh.x, veh.z);
          const fwdX = -Math.sin(veh.heading);
          const fwdZ = -Math.cos(veh.heading);
          // Positive slopeAlongForward means climbing uphill (normal leans backward)
          const climbGrade = -(fwdX * normal.x + fwdZ * normal.z);

          const throttle = -input.moveY; // W = +1 forward, S = -1 reverse
          const steer = -input.moveX;
          if (Math.abs(throttle) > 0.05) {
            // Mountain-capable torque with mild realistic grade resistance
            const gradeAssist = clamp(1 - climbGrade * 0.28, 0.72, 1.18);
            veh.speed = clamp(
              veh.speed + throttle * veh.accel * gradeAssist * clampedDt,
              -veh.maxSpeed * 0.45,
              veh.maxSpeed,
            );
          } else {
            veh.speed *= Math.max(0, 1 - clampedDt * 2.8);
          }
          const steerFactor = Math.abs(veh.speed) > 1.0 ? Math.sign(veh.speed) : 0;
          veh.heading += steer * veh.turnRate * steerFactor * clampedDt;
          veh.steerAngle = steer * 0.35;
          veh.wheelSpin += veh.speed * clampedDt * 1.4;

          const nx = veh.x - Math.sin(veh.heading) * veh.speed * clampedDt;
          const nz = veh.z - Math.cos(veh.heading) * veh.speed * clampedDt;
          const col = resolveCollision(nx, nz, 2.2);
          veh.x = col.x;
          veh.z = col.z;

          human.position.x = veh.x;
          human.position.y = veh.z;
          human.headingRadians = Math.atan2(-Math.cos(veh.heading), -Math.sin(veh.heading));
          this.playerElevation = walkableHeightAt(human.position.x, human.position.y, prevY);
        } else {
          this.playerElevation = walkableHeightAt(human.position.x, human.position.y, this.playerElevation);
        }
      } else {
        // On-foot 3D TPS movement with stance speed, adrenaline boost, stairs & jump physics
        if (!wasOnGround) {
          this.jumpHeightOffset = 0;
          this.verticalVel = 0;
          this.isGrounded = true;
          this.playerElevation = mapEngine.getWalkableHeightAt(human.position.x, human.position.y);
        }

        const boostMult = this.adrenalineTimer > 0 ? 1.18 : 1.0;
        const baseSpeed =
          (this.stance === 'PRONE'
            ? 8.5
            : this.stance === 'CROUCH'
              ? 13.5
              : input.sprint && !input.aiming
                ? 28.0
                : input.aiming
                  ? 14.0
                  : 20.5) * boostMult;

        // Replace BattleRoyaleEngine's fixed ground step with 3D TPS stance speed + building collision
        const len = Math.hypot(moveWorld.vx, moveWorld.vz);
        if (len > 0.01) {
          const prevX = human.position.x - moveWorld.vx * brEngine.config.groundMoveSpeed * clampedDt;
          const prevZ = human.position.y - moveWorld.vz * brEngine.config.groundMoveSpeed * clampedDt;
          const nextX = prevX + moveWorld.vx * baseSpeed * clampedDt;
          const nextZ = prevZ + moveWorld.vz * baseSpeed * clampedDt;
          const resolved = resolveCollision(nextX, nextZ, 1.3);
          human.position.x = resolved.x;
          human.position.y = resolved.z;
          human.velocity = { x: moveWorld.vx * baseSpeed, y: moveWorld.vz * baseSpeed };
        } else {
          const resolved = resolveCollision(human.position.x, human.position.y, 1.3);
          human.position.x = resolved.x;
          human.position.y = resolved.z;
        }

        this.playerElevation = mapEngine.getWalkableHeightAt(
          human.position.x,
          human.position.y,
          this.playerElevation,
        );

        // Aiming or firing faces camera look direction
        if (input.aiming || input.firing) {
          human.headingRadians = Math.atan2(-Math.cos(this.camYaw), Math.sin(this.camYaw));
        }

        // Vertical jump gravity
        if (!this.isGrounded) {
          this.verticalVel -= 24.0 * clampedDt;
          this.jumpHeightOffset += this.verticalVel * clampedDt;
          if (this.jumpHeightOffset <= 0) {
            this.jumpHeightOffset = 0;
            this.verticalVel = 0;
            this.isGrounded = true;
          }
        }
      }

      // Sync mapEngine player position for door / indoor roof cutaway checks
      mapEngine.playerPos = { x: human.position.x, z: human.position.y };
      mapEngine.playerElevation = this.playerElevation;
      mapEngine.tick(0, { x: 0, z: 0 });

      // Firing weapon
      if (input.firing && !this.activeVehicleId && !this.isReloading && this.fireCooldown <= 0) {
        this.fireLocalPlayerWeapon(brEngine, mapEngine);
      }
    }

    // Resolve bot building collisions & AI tactical combat
    for (const p of brEngine.players) {
      if (p.isLocalHuman || p.state !== 'ON_GROUND') continue;
      const col = resolveCollision(p.position.x, p.position.y, 1.2);
      p.position.x = col.x;
      p.position.y = col.z;
    }
    this.updateBotCombat(clampedDt, brEngine);

    // Track incoming damage & directional indicator for local human
    if (human && human.state === 'ON_GROUND') {
      if (human.health < this.lastKnownHealth - 0.4) {
        this.damageFlashAlpha = 1.0;
        if (this.lastAttackerPos) {
          const dx = this.lastAttackerPos.x - human.position.x;
          const dz = this.lastAttackerPos.z - human.position.y;
          const worldAngle = Math.atan2(dx, -dz);
          const relDeg = ((worldAngle - this.camYaw) * 180) / Math.PI;
          this.damageDirectionDeg = relDeg;
        } else {
          this.damageDirectionDeg = 180;
        }
      }
      this.lastKnownHealth = human.health;
    } else if (human) {
      this.lastKnownHealth = human.health;
    }
  }

  private fireLocalPlayerWeapon(brEngine: BattleRoyaleEngine, mapEngine: MapLocationEngine): void {
    const human = brEngine.getLocalHumanPlayer();
    if (!human) return;

    const w = this.weapons[this.activeSlot];
    if (w.spec.id === 'melee') {
      this.triggerMeleeAttack(brEngine, mapEngine);
      return;
    }
    if (w.ammoInMag <= 0) {
      this.startReload();
      return;
    }

    w.ammoInMag -= 1;
    this.fireCooldown = w.spec.fireInterval;
    this.shootPulse = 1.0;

    const recoilMult = w.muzzle === 'compensator' ? 0.62 : 1.0;
    this.recoilPitchOffset = Math.min(0.24, this.recoilPitchOffset + w.spec.recoilKick * recoilMult);

    audioFx.playGunshot(w.spec.id === 'm24' || w.spec.id === 'm870');

    const baseFloorY = mapEngine.getWalkableHeightAt(human.position.x, human.position.y, this.playerElevation);
    const startY =
      baseFloorY +
      this.jumpHeightOffset +
      (this.stance === 'PRONE' ? 0.6 : this.stance === 'CROUCH' ? 1.35 : 1.85);
    const origin = new THREE.Vector3(human.position.x, startY, human.position.y);

    // Direction from camera yaw + pitch
    const cosP = Math.cos(this.camPitch);
    const baseDir = new THREE.Vector3(
      Math.sin(this.camYaw) * cosP,
      -Math.sin(this.camPitch),
      -Math.cos(this.camYaw) * cosP,
    ).normalize();

    for (let pellet = 0; pellet < w.spec.pellets; pellet++) {
      const spread = w.spec.spreadRad * (this.stance === 'PRONE' ? 0.55 : this.stance === 'CROUCH' ? 0.78 : 1.0);
      const dir = baseDir.clone();
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 2;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();

      let bestDist = w.spec.rangeMeters;
      let hitBotId: number | null = null;

      // Test ray against grounded / parachuting bots
      for (const bot of brEngine.players) {
        if (bot.isLocalHuman || bot.state === 'ELIMINATED' || bot.state === 'IN_AIRPLANE') continue;
        const botY = mapEngine.getWalkableHeightAt(bot.position.x, bot.position.y) + bot.altitude + 1.2;
        const toBotX = bot.position.x - origin.x;
        const toBotY = botY - origin.y;
        const toBotZ = bot.position.y - origin.z;
        const proj = toBotX * dir.x + toBotY * dir.y + toBotZ * dir.z;
        if (proj <= 0 || proj > bestDist) continue;

        const closestX = origin.x + dir.x * proj;
        const closestY = origin.y + dir.y * proj;
        const closestZ = origin.z + dir.z * proj;
        const perpDist = Math.hypot(bot.position.x - closestX, (botY - closestY) * 0.7, bot.position.y - closestZ);
        if (perpDist <= 1.35) {
          bestDist = proj;
          hitBotId = bot.id;
        }
      }

      // Rough building wall occlusion check
      for (const b of mapEngine.buildings) {
        const dB = Math.hypot(b.cx - origin.x, b.cz - origin.z);
        if (dB > bestDist + b.width) continue;
        for (const wall of b.walls) {
          const toWX = wall.cx - origin.x;
          const toWZ = wall.cz - origin.z;
          const proj = toWX * dir.x + toWZ * dir.z;
          if (proj > 0 && proj < bestDist) {
            const cx = origin.x + dir.x * proj;
            const cz = origin.z + dir.z * proj;
            if (Math.abs(cx - wall.cx) <= wall.halfW && Math.abs(cz - wall.cz) <= wall.halfD) {
              bestDist = proj;
              hitBotId = null;
            }
          }
        }
      }

      const endPoint = origin.clone().addScaledVector(dir, bestDist);
      this.pendingTracers.push({ start: origin.clone(), end: endPoint, isPlayer: true });

      if (hitBotId !== null) {
        this.hitmarkerTimer = 0.16;
        audioFx.playHitmarker();
        const res = brEngine.applyDamageToPlayer(hitBotId, w.spec.damage, human.id, w.spec.name);
        if (res.eliminated) {
          this.matchExp = Math.min(this.maxMatchExp, this.matchExp + 35);
          const victim = brEngine.players.find((p) => p.id === hitBotId);
          this.pushKillFeed(human.callsign, victim?.callsign ?? 'UNIT', w.spec.name);
        }
      }
    }

    if (w.ammoInMag === 0 && w.reserveAmmo > 0) {
      this.startReload();
    }
  }

  private updateBotCombat(dt: number, brEngine: BattleRoyaleEngine): void {
    if (brEngine.matchPhase !== 'AIRBORNE_DROP' && brEngine.matchPhase !== 'COMBAT_SURVIVAL') return;

    this.lastBotCombatCheck += dt;
    if (this.lastBotCombatCheck < 0.25) return;
    const stepDt = this.lastBotCombatCheck;
    this.lastBotCombatCheck = 0;

    const groundPlayers = brEngine.players.filter((p) => p.state === 'ON_GROUND');
    if (groundPlayers.length < 2) return;

    const nowMs = performance.now();
    for (const bot of groundPlayers) {
      if (bot.isLocalHuman) continue;
      this.botFireTimers[bot.id] = (this.botFireTimers[bot.id] ?? Math.random() * 1.2) - stepDt;
      if (this.botFireTimers[bot.id] > 0) continue;

      this.botFireTimers[bot.id] = 0.9 + Math.random() * 1.4;

      // Find nearest opponent within 85m
      let nearest: (typeof groundPlayers)[0] | null = null;
      let bestDist = 85;
      for (const other of groundPlayers) {
        if (other.id === bot.id) continue;
        const d = Math.hypot(other.position.x - bot.position.x, other.position.y - bot.position.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = other;
        }
      }

      if (!nearest) continue;
      this.botTargetIds[bot.id] = nearest.id;

      // Bot fires tracer & deals balanced damage (lower accuracy against moving local player)
      const hitChance = nearest.isLocalHuman ? 0.34 : 0.56;
      const bY = walkableHeightAt(bot.position.x, bot.position.y) + 1.7;
      const tY = walkableHeightAt(nearest.position.x, nearest.position.y) + 1.5;

      if (bestDist < 90) {
        this.pendingTracers.push({
          start: new THREE.Vector3(bot.position.x, bY, bot.position.y),
          end: new THREE.Vector3(nearest.position.x, tY, nearest.position.y),
          isPlayer: false,
        });
        if (this.dangerBlips.length < 12) {
          this.dangerBlips.push({ x: bot.position.x, z: bot.position.y, expiresAt: nowMs + 2200 });
        }
      }

      if (Math.random() < hitChance) {
        if (nearest.isLocalHuman) {
          this.lastAttackerPos = { x: bot.position.x, z: bot.position.y };
        }
        const dmg = nearest.isLocalHuman ? 9 + Math.random() * 6 : 18 + Math.random() * 14;
        const res = brEngine.applyDamageToPlayer(nearest.id, dmg, bot.id, 'M416 Tactical');
        if (res.eliminated) {
          this.pushKillFeed(bot.callsign, nearest.callsign, 'M416 Tactical');
        }
      }
    }
  }

  private pushKillFeed(killer: string, victim: string, weapon: string): void {
    this.killFeed.unshift({
      id: `${Date.now()}_${Math.random()}`,
      killer,
      victim,
      weapon,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  public buildHudState(
    brEngine: BattleRoyaleEngine | null,
    mapEngine: MapLocationEngine,
    isAiming: boolean,
    fps: number,
  ): TpsHudState {
    const human = brEngine?.getLocalHumanPlayer() ?? null;
    const px = human ? human.position.x : mapEngine.playerPos.x;
    const pz = human ? human.position.y : mapEngine.playerPos.z;
    const playerState = human ? human.state : 'ON_GROUND';

    const location = getLocationAt({ x: px, z: pz });
    const nearbyLoot = playerState === 'ON_GROUND' && !this.activeVehicleId ? this.getNearestLoot(px, pz) : null;
    const nearbyVehicle = playerState === 'ON_GROUND' && !this.activeVehicleId ? this.getNearestVehicle(px, pz) : null;
    const currentVehicle = this.activeVehicleId
      ? this.vehicles.find((v) => v.id === this.activeVehicleId) ?? null
      : null;

    const nearbyDoorLabel =
      playerState === 'ON_GROUND' && !this.activeVehicleId && mapEngine.nearestDoor
        ? mapEngine.nearestDoor.isOpen
          ? 'Close Door [E]'
          : 'Open Door [E]'
        : null;

    const activeWeapon = this.weapons[this.activeSlot];
    const reloadProgress = this.isReloading
      ? clamp(1 - this.reloadTimer / Math.max(0.1, activeWeapon.spec.reloadDuration), 0, 1)
      : 0;
    const medkitUseProgress = this.medkitUseTimer > 0 ? clamp(1 - this.medkitUseTimer / 1.4, 0, 1) : 0;

    return {
      kills: human?.kills ?? 0,
      armor: Math.round(human?.armor ?? 0),
      maxArmor: human?.maxArmor ?? 100,
      matchExp: this.matchExp,
      maxMatchExp: this.maxMatchExp,
      stance: this.stance,
      isAiming,
      isReloading: this.isReloading,
      reloadProgress,
      medkitCooldown: this.medkitCooldown,
      medkitUseProgress,
      grenadeCooldown: this.grenadeCooldown,
      activeSlot: this.activeSlot,
      weapons: [
        { ...this.weapons[0] },
        { ...this.weapons[1] },
        { ...this.weapons[2] },
        { ...this.weapons[3] },
      ],
      inventory: {
        ...this.inventory,
        scopesOwned: [...this.inventory.scopesOwned],
      },
      nearbyLoot,
      nearbyDoorLabel,
      nearbyVehicle,
      currentVehicle,
      currentRegionName: location.name,
      insideBuildingName: mapEngine.currentInsideBuilding?.name ?? null,
      hitmarkerActive: this.hitmarkerTimer > 0,
      damageFlashAlpha: this.damageFlashAlpha,
      damageDirectionDeg: this.damageDirectionDeg,
      camYaw: this.camYaw,
      killFeed: [...this.killFeed],
      dangerBlips: [...this.dangerBlips],
      vehicles: [...this.vehicles],
      fps,
      activePin: mapEngine.activePin ? { x: mapEngine.activePin.x, z: mapEngine.activePin.z } : null,
    };
  }
}
