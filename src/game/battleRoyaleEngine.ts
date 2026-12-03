export type MatchPhase = 'PREPARATION' | 'AIRBORNE_DROP' | 'COMBAT_SURVIVAL' | 'COMPLETED';

export type PlayerLifecycleState =
  | 'IN_PREPARATION'
  | 'IN_AIRPLANE'
  | 'SKYDIVING'
  | 'PARACHUTING'
  | 'ON_GROUND'
  | 'ELIMINATED';

export type ParachuteAnimState =
  | 'NONE'
  | 'FREEFALL_TUCK'
  | 'DEPLOYING_CANOPY'
  | 'GLIDING_OPEN'
  | 'LANDING_FLARE'
  | 'DETACHED';

export type SafeZoneStage = 'WAITING' | 'WARNING' | 'SHRINKING' | 'FINALIZED';

export interface Vec2 {
  x: number;
  y: number;
}

export interface SafeZonePhaseConfig {
  phaseNumber: number;
  waitDuration: number;
  warningLead: number;
  shrinkDuration: number;
  targetRadius: number;
  damagePerSecond: number;
}

export interface BattleRoyaleConfig {
  maxPlayers: number;
  arenaSizeMeters: number;
  preparationDuration: number;
  planeAltitudeMeters: number;
  planeSpeed: number;
  jumpAllowedStartProgress: number;
  forceEjectEndProgress: number;
  skydiveFallSpeed: number;
  skydiveHorizontalSpeed: number;
  parachuteAutoDeployAltitude: number;
  parachuteDeployAnimDuration: number;
  parachuteFallSpeed: number;
  parachuteHorizontalSpeed: number;
  groundMoveSpeed: number;
  safeZonePhases: SafeZonePhaseConfig[];
}

export interface PlayerAgent {
  id: number;
  callsign: string;
  isLocalHuman: boolean;
  position: Vec2;
  altitude: number;
  velocity: Vec2;
  headingRadians: number;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  kills: number;
  state: PlayerLifecycleState;
  parachuteAnim: ParachuteAnimState;
  parachuteDeployProgress: number;
  parachuteSwayPhase: number;
  jumpTimestamp: number;
  landTimestamp: number;
  eliminationTimestamp: number;
  finalPlacement: number;
  eliminationReason: string;
  plannedJumpProgress: number;
  desiredLandingTarget: Vec2;
  botCautionThreshold: number;
  botSpeedFactor: number;
}

export interface AirplaneState {
  startPosition: Vec2;
  endPosition: Vec2;
  currentPosition: Vec2;
  headingRadians: number;
  flightProgress: number;
  totalFlightDistance: number;
  isActive: boolean;
}

export interface SafeZoneState {
  currentCenter: Vec2;
  currentRadius: number;
  targetCenter: Vec2;
  targetRadius: number;
  shrinkStartCenter: Vec2;
  shrinkStartRadius: number;
  phaseIndex: number;
  stage: SafeZoneStage;
  stageTimer: number;
  damagePerSecond: number;
  warningMessage: string;
}

export interface EliminationEvent {
  playerId: number;
  callsign: string;
  placement: number;
  reason: string;
  timestamp: number;
}

export interface MatchResult {
  winnerPlayerId: number;
  winnerCallsign: string;
  totalParticipants: number;
  matchDurationSeconds: number;
  finalSafeZonePhase: number;
  announcementText: string;
  localPlayerPlacement: number;
  localPlayerSurvivalSeconds: number;
}

export const DEFAULT_BATTLE_ROYALE_CONFIG: BattleRoyaleConfig = {
  maxPlayers: 50,
  arenaSizeMeters: 4000,
  preparationDuration: 3.0,
  planeAltitudeMeters: 1400,
  planeSpeed: 215,
  jumpAllowedStartProgress: 0.08,
  forceEjectEndProgress: 0.92,
  skydiveFallSpeed: 84,
  skydiveHorizontalSpeed: 68,
  parachuteAutoDeployAltitude: 280,
  parachuteDeployAnimDuration: 0.65,
  parachuteFallSpeed: 32,
  parachuteHorizontalSpeed: 48,
  groundMoveSpeed: 18,
  safeZonePhases: [
    { phaseNumber: 1, waitDuration: 16, warningLead: 5, shrinkDuration: 18, targetRadius: 1480, damagePerSecond: 5 },
    { phaseNumber: 2, waitDuration: 14, warningLead: 5, shrinkDuration: 16, targetRadius: 940, damagePerSecond: 10 },
    { phaseNumber: 3, waitDuration: 12, warningLead: 4, shrinkDuration: 14, targetRadius: 520, damagePerSecond: 16 },
    { phaseNumber: 4, waitDuration: 10, warningLead: 4, shrinkDuration: 12, targetRadius: 230, damagePerSecond: 25 },
    { phaseNumber: 5, waitDuration: 8, warningLead: 3, shrinkDuration: 10, targetRadius: 38, damagePerSecond: 40 },
  ],
};

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function vecDistance(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function vecLerp(a: Vec2, b: Vec2, t: number): Vec2 {
  const ct = clamp(t, 0, 1);
  return { x: a.x + (b.x - a.x) * ct, y: a.y + (b.y - a.y) * ct };
}

export function vecNormalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  return len > 1e-5 ? { x: v.x / len, y: v.y / len } : { x: 0, y: 0 };
}

export interface BattleRoyaleSnapshot {
  config: BattleRoyaleConfig;
  matchPhase: MatchPhase;
  prepRemaining: number;
  elapsedSeconds: number;
  aliveCount: number;
  totalPlayers: number;
  players: PlayerAgent[];
  airplane: AirplaneState;
  safeZone: SafeZoneState;
  recentEliminations: EliminationEvent[];
  result: MatchResult | null;
}

export class BattleRoyaleEngine {
  public readonly config: BattleRoyaleConfig;
  public matchPhase: MatchPhase = 'PREPARATION';
  public prepRemaining = 0;
  public elapsedSeconds = 0;
  public aliveCount = 0;
  public players: PlayerAgent[] = [];
  public airplane!: AirplaneState;
  public safeZone!: SafeZoneState;
  public recentEliminations: EliminationEvent[] = [];
  public result: MatchResult | null = null;

  private rng: () => number = Math.random;

  constructor(customConfig?: Partial<BattleRoyaleConfig>) {
    this.config = { ...DEFAULT_BATTLE_ROYALE_CONFIG, ...customConfig };
    this.startNewMatch(this.config.maxPlayers);
  }

  public startNewMatch(requestedPlayers = 50, seed?: number): void {
    const actualSeed = seed ?? Math.floor(Date.now() % 1000000);
    this.rng = createSeededRng(actualSeed);

    const count = clamp(requestedPlayers, 2, 50);
    this.matchPhase = 'PREPARATION';
    this.prepRemaining = this.config.preparationDuration;
    this.elapsedSeconds = 0;
    this.aliveCount = count;
    this.recentEliminations = [];
    this.result = null;

    const center = {
      x: this.config.arenaSizeMeters * 0.5,
      y: this.config.arenaSizeMeters * 0.5,
    };

    // Setup initial safe zone
    const firstPhase = this.config.safeZonePhases[0];
    const startRadius = this.config.arenaSizeMeters * 0.6;
    const targetOffsetMax = Math.max(0, (startRadius - firstPhase.targetRadius) * 0.55);
    const zoneAngle = this.rng() * Math.PI * 2;
    const zoneDist = this.rng() * targetOffsetMax;
    const firstTargetCenter = {
      x: clamp(center.x + Math.cos(zoneAngle) * zoneDist, firstPhase.targetRadius + 30, this.config.arenaSizeMeters - firstPhase.targetRadius - 30),
      y: clamp(center.y + Math.sin(zoneAngle) * zoneDist, firstPhase.targetRadius + 30, this.config.arenaSizeMeters - firstPhase.targetRadius - 30),
    };

    this.safeZone = {
      currentCenter: { ...center },
      currentRadius: startRadius,
      targetCenter: firstTargetCenter,
      targetRadius: firstPhase.targetRadius,
      shrinkStartCenter: { ...center },
      shrinkStartRadius: startRadius,
      phaseIndex: 0,
      stage: 'WAITING',
      stageTimer: firstPhase.waitDuration,
      damagePerSecond: firstPhase.damagePerSecond,
      warningMessage: '',
    };

    // Setup airplane flight chord across arena
    const flightAngle = this.rng() * Math.PI * 2;
    const dir = { x: Math.cos(flightAngle), y: Math.sin(flightAngle) };
    const perp = { x: -dir.y, y: dir.x };
    const halfSpan = this.config.arenaSizeMeters * 0.56;
    const lateral = (this.rng() - 0.5) * this.config.arenaSizeMeters * 0.24;

    const startPosition = {
      x: center.x - dir.x * halfSpan + perp.x * lateral,
      y: center.y - dir.y * halfSpan + perp.y * lateral,
    };
    const endPosition = {
      x: center.x + dir.x * halfSpan + perp.x * lateral,
      y: center.y + dir.y * halfSpan + perp.y * lateral,
    };

    this.airplane = {
      startPosition,
      endPosition,
      currentPosition: { ...startPosition },
      headingRadians: Math.atan2(dir.y, dir.x),
      flightProgress: 0,
      totalFlightDistance: Math.max(1, vecDistance(startPosition, endPosition)),
      isActive: false,
    };

    // Populate up to 50 players inside the airplane
    this.players = [];
    for (let i = 0; i < count; i++) {
      const isHuman = i === 0;
      const landingAngle = this.rng() * Math.PI * 2;
      const landingDist = Math.sqrt(this.rng()) * this.config.arenaSizeMeters * 0.42;
      const targetPos = {
        x: clamp(center.x + Math.cos(landingAngle) * landingDist, 40, this.config.arenaSizeMeters - 40),
        y: clamp(center.y + Math.sin(landingAngle) * landingDist, 40, this.config.arenaSizeMeters - 40),
      };

      this.players.push({
        id: i + 1,
        callsign: isHuman ? 'YOU-01' : `UNIT-${String(i + 1).padStart(2, '0')}`,
        isLocalHuman: isHuman,
        position: { ...startPosition },
        altitude: this.config.planeAltitudeMeters,
        velocity: { x: 0, y: 0 },
        headingRadians: this.airplane.headingRadians,
        health: 100,
        maxHealth: 100,
        armor: 0,
        maxArmor: 100,
        kills: 0,
        state: 'IN_AIRPLANE',
        parachuteAnim: 'NONE',
        parachuteDeployProgress: 0,
        parachuteSwayPhase: this.rng() * Math.PI * 2,
        jumpTimestamp: 0,
        landTimestamp: 0,
        eliminationTimestamp: 0,
        finalPlacement: 0,
        eliminationReason: '',
        plannedJumpProgress: 0.14 + this.rng() * 0.72,
        desiredLandingTarget: targetPos,
        botCautionThreshold: 0.45 + this.rng() * 0.65,
        botSpeedFactor: 0.55 + this.rng() * 0.5,
      });
    }
  }

  public skipPreparation(): void {
    if (this.matchPhase === 'PREPARATION') {
      this.prepRemaining = 0;
      this.matchPhase = 'AIRBORNE_DROP';
      this.airplane.isActive = true;
    }
  }

  public canLocalPlayerJump(): boolean {
    const human = this.getLocalHumanPlayer();
    return (
      human !== null &&
      human.state === 'IN_AIRPLANE' &&
      this.airplane.isActive &&
      this.airplane.flightProgress >= this.config.jumpAllowedStartProgress &&
      this.airplane.flightProgress <= this.config.forceEjectEndProgress
    );
  }

  public canLocalPlayerDeployParachute(): boolean {
    const human = this.getLocalHumanPlayer();
    return human !== null && human.state === 'SKYDIVING';
  }

  public tryLocalPlayerJump(): boolean {
    const human = this.getLocalHumanPlayer();
    if (!human) return false;
    return this.tryJumpPlayer(human);
  }

  public tryLocalPlayerDeployParachute(): boolean {
    const human = this.getLocalHumanPlayer();
    if (!human) return false;
    return this.tryDeployParachute(human);
  }

  public getLocalHumanPlayer(): PlayerAgent | null {
    return this.players.find((p) => p.isLocalHuman) ?? null;
  }

  public tick(rawDeltaTime: number, localInput: Vec2): void {
    if (this.matchPhase === 'COMPLETED') {
      return;
    }

    const dt = clamp(rawDeltaTime, 0, 0.05);

    if (this.matchPhase === 'PREPARATION') {
      this.prepRemaining = Math.max(0, this.prepRemaining - dt);
      if (this.prepRemaining <= 0) {
        this.matchPhase = 'AIRBORNE_DROP';
        this.airplane.isActive = true;
      }
      return;
    }

    this.elapsedSeconds += dt;

    // 1. Update Airplane system
    if (this.airplane.isActive) {
      const deltaProgress = (this.config.planeSpeed * dt) / this.airplane.totalFlightDistance;
      this.airplane.flightProgress = clamp(this.airplane.flightProgress + deltaProgress, 0, 1);
      this.airplane.currentPosition = vecLerp(
        this.airplane.startPosition,
        this.airplane.endPosition,
        this.airplane.flightProgress,
      );

      for (const p of this.players) {
        if (p.state !== 'IN_AIRPLANE') continue;
        p.position = { ...this.airplane.currentPosition };
        p.altitude = this.config.planeAltitudeMeters;
        p.headingRadians = this.airplane.headingRadians;

        const canJump =
          this.airplane.flightProgress >= this.config.jumpAllowedStartProgress &&
          this.airplane.flightProgress <= this.config.forceEjectEndProgress;

        if (!p.isLocalHuman && canJump && this.airplane.flightProgress >= p.plannedJumpProgress) {
          this.tryJumpPlayer(p);
        } else if (this.airplane.flightProgress >= this.config.forceEjectEndProgress) {
          this.tryJumpPlayer(p);
        }
      }

      if (this.airplane.flightProgress >= 1) {
        this.airplane.isActive = false;
      }
    }

    // 2. Update Player Descent (Parachute) & Ground Movement
    let anyInPlane = false;
    for (const p of this.players) {
      if (p.state === 'ELIMINATED') continue;
      if (p.state === 'IN_AIRPLANE') {
        anyInPlane = true;
        continue;
      }

      const rawDir = p.isLocalHuman ? localInput : this.computeBotDirection(p);
      const len = Math.hypot(rawDir.x, rawDir.y);
      const steer = len > 1 ? { x: rawDir.x / len, y: rawDir.y / len } : rawDir;

      if (p.state === 'SKYDIVING') {
        p.parachuteAnim = 'FREEFALL_TUCK';
        p.velocity = {
          x: steer.x * this.config.skydiveHorizontalSpeed,
          y: steer.y * this.config.skydiveHorizontalSpeed,
        };
        p.position = this.clampToArena({
          x: p.position.x + p.velocity.x * dt,
          y: p.position.y + p.velocity.y * dt,
        });
        p.altitude = Math.max(0, p.altitude - this.config.skydiveFallSpeed * dt);
        if (Math.hypot(steer.x, steer.y) > 0.05) {
          p.headingRadians = Math.atan2(steer.y, steer.x);
        }
        if (p.altitude <= this.config.parachuteAutoDeployAltitude) {
          this.tryDeployParachute(p);
        }
      } else if (p.state === 'PARACHUTING') {
        if (p.parachuteDeployProgress < 1) {
          p.parachuteDeployProgress = Math.min(
            1,
            p.parachuteDeployProgress + dt / Math.max(0.1, this.config.parachuteDeployAnimDuration),
          );
          p.parachuteAnim = p.parachuteDeployProgress < 1 ? 'DEPLOYING_CANOPY' : 'GLIDING_OPEN';
        } else if (p.altitude <= 42) {
          p.parachuteAnim = 'LANDING_FLARE';
        } else {
          p.parachuteAnim = 'GLIDING_OPEN';
        }

        p.parachuteSwayPhase += dt * 3.5;
        p.velocity = {
          x: steer.x * this.config.parachuteHorizontalSpeed,
          y: steer.y * this.config.parachuteHorizontalSpeed,
        };
        p.position = this.clampToArena({
          x: p.position.x + p.velocity.x * dt,
          y: p.position.y + p.velocity.y * dt,
        });
        p.altitude = Math.max(0, p.altitude - this.config.parachuteFallSpeed * dt);
        if (Math.hypot(steer.x, steer.y) > 0.05) {
          p.headingRadians = Math.atan2(steer.y, steer.x);
        }
        if (p.altitude <= 0) {
          this.completeLanding(p);
        }
      } else if (p.state === 'ON_GROUND') {
        const speed = p.isLocalHuman
          ? this.config.groundMoveSpeed
          : this.config.groundMoveSpeed * p.botSpeedFactor;
        p.velocity = { x: steer.x * speed, y: steer.y * speed };
        p.position = this.clampToArena({
          x: p.position.x + p.velocity.x * dt,
          y: p.position.y + p.velocity.y * dt,
        });
        if (Math.hypot(steer.x, steer.y) > 0.05) {
          p.headingRadians = Math.atan2(steer.y, steer.x);
        }
      }
    }

    if (!anyInPlane && !this.airplane.isActive && this.matchPhase === 'AIRBORNE_DROP') {
      this.matchPhase = 'COMBAT_SURVIVAL';
    }

    // 3. Update Circular Safe Zone
    this.updateSafeZone(dt);

    // 4. Evaluate Winner Condition
    this.evaluateWinner();
  }

  private tryJumpPlayer(player: PlayerAgent): boolean {
    if (player.state !== 'IN_AIRPLANE') return false;
    const canJump =
      this.airplane.isActive &&
      this.airplane.flightProgress >= this.config.jumpAllowedStartProgress &&
      this.airplane.flightProgress <= this.config.forceEjectEndProgress;
    if (!canJump) return false;

    player.state = 'SKYDIVING';
    player.parachuteAnim = 'FREEFALL_TUCK';
    player.altitude = this.config.planeAltitudeMeters;
    player.jumpTimestamp = this.elapsedSeconds;
    player.parachuteDeployProgress = 0;
    return true;
  }

  private tryDeployParachute(player: PlayerAgent): boolean {
    if (player.state !== 'SKYDIVING') return false;
    player.state = 'PARACHUTING';
    player.parachuteAnim = 'DEPLOYING_CANOPY';
    player.parachuteDeployProgress = 0;
    return true;
  }

  private completeLanding(player: PlayerAgent): void {
    player.altitude = 0;
    player.velocity = { x: 0, y: 0 };
    player.state = 'ON_GROUND';
    player.parachuteAnim = 'DETACHED';
    player.landTimestamp = this.elapsedSeconds;
  }

  private updateSafeZone(dt: number): void {
    const phases = this.config.safeZonePhases;
    if (this.safeZone.phaseIndex < phases.length) {
      const phase = phases[this.safeZone.phaseIndex];
      if (this.safeZone.stage === 'WAITING') {
        this.safeZone.stageTimer = Math.max(0, this.safeZone.stageTimer - dt);
        if (this.safeZone.stageTimer <= phase.warningLead) {
          this.safeZone.stage = 'WARNING';
          this.safeZone.warningMessage = `Safe Zone Phase ${phase.phaseNumber} shrinking in ${Math.ceil(this.safeZone.stageTimer)}s`;
        }
      } else if (this.safeZone.stage === 'WARNING') {
        this.safeZone.stageTimer = Math.max(0, this.safeZone.stageTimer - dt);
        this.safeZone.warningMessage = `Safe Zone Phase ${phase.phaseNumber} shrinking in ${Math.ceil(this.safeZone.stageTimer)}s`;
        if (this.safeZone.stageTimer <= 0) {
          this.safeZone.stage = 'SHRINKING';
          this.safeZone.stageTimer = phase.shrinkDuration;
          this.safeZone.warningMessage = `Safe Zone Phase ${phase.phaseNumber} closing`;
        }
      } else if (this.safeZone.stage === 'SHRINKING') {
        this.safeZone.stageTimer = Math.max(0, this.safeZone.stageTimer - dt);
        const t = 1 - this.safeZone.stageTimer / Math.max(0.01, phase.shrinkDuration);
        this.safeZone.currentCenter = vecLerp(
          this.safeZone.shrinkStartCenter,
          this.safeZone.targetCenter,
          t,
        );
        this.safeZone.currentRadius =
          this.safeZone.shrinkStartRadius +
          (this.safeZone.targetRadius - this.safeZone.shrinkStartRadius) * t;

        if (this.safeZone.stageTimer <= 0) {
          this.safeZone.currentCenter = { ...this.safeZone.targetCenter };
          this.safeZone.currentRadius = this.safeZone.targetRadius;
          this.advanceSafeZonePhase();
        }
      } else if (this.safeZone.stage === 'FINALIZED' && this.safeZone.currentRadius > 0) {
        this.safeZone.currentRadius = Math.max(0, this.safeZone.currentRadius - 2.2 * dt);
      }
    }

    // Apply damage outside Safe Zone once landed (or after 45s drop window)
    for (const p of this.players) {
      if (p.state === 'ELIMINATED' || p.state === 'IN_AIRPLANE' || p.state === 'IN_PREPARATION') {
        continue;
      }
      if ((p.state === 'SKYDIVING' || p.state === 'PARACHUTING') && this.elapsedSeconds < 45) {
        continue;
      }

      if (!this.isInsideSafeZone(p.position)) {
        p.health = Math.max(0, p.health - this.safeZone.damagePerSecond * dt);
        if (p.health <= 0) {
          this.eliminatePlayer(p, `Outside Safe Zone (Phase ${this.safeZone.phaseIndex + 1})`);
        }
      }
    }
  }

  private advanceSafeZonePhase(): void {
    const nextIdx = this.safeZone.phaseIndex + 1;
    if (nextIdx >= this.config.safeZonePhases.length) {
      this.safeZone.phaseIndex = this.config.safeZonePhases.length - 1;
      this.safeZone.stage = 'FINALIZED';
      this.safeZone.stageTimer = 0;
      this.safeZone.warningMessage = 'Final Safe Zone active — Stay inside the circle';
      return;
    }

    const next = this.config.safeZonePhases[nextIdx];
    this.safeZone.phaseIndex = nextIdx;
    this.safeZone.shrinkStartCenter = { ...this.safeZone.currentCenter };
    this.safeZone.shrinkStartRadius = this.safeZone.currentRadius;
    this.safeZone.targetRadius = next.targetRadius;
    this.safeZone.damagePerSecond = next.damagePerSecond;

    const maxOffset = Math.max(0, (this.safeZone.currentRadius - next.targetRadius) * 0.65);
    const angle = this.rng() * Math.PI * 2;
    const dist = this.rng() * maxOffset;
    this.safeZone.targetCenter = {
      x: clamp(
        this.safeZone.currentCenter.x + Math.cos(angle) * dist,
        next.targetRadius + 20,
        this.config.arenaSizeMeters - next.targetRadius - 20,
      ),
      y: clamp(
        this.safeZone.currentCenter.y + Math.sin(angle) * dist,
        next.targetRadius + 20,
        this.config.arenaSizeMeters - next.targetRadius - 20,
      ),
    };
    this.safeZone.stage = 'WAITING';
    this.safeZone.stageTimer = next.waitDuration;
    this.safeZone.warningMessage = '';
  }

  public isInsideSafeZone(pos: Vec2): boolean {
    return vecDistance(pos, this.safeZone.currentCenter) <= this.safeZone.currentRadius;
  }

  private eliminatePlayer(player: PlayerAgent, reason: string): void {
    if (player.state === 'ELIMINATED') return;
    const placement = this.aliveCount;
    player.health = 0;
    player.state = 'ELIMINATED';
    player.parachuteAnim = 'DETACHED';
    player.eliminationTimestamp = this.elapsedSeconds;
    player.finalPlacement = placement;
    player.eliminationReason = reason;

    this.aliveCount = Math.max(0, this.aliveCount - 1);
    this.recentEliminations.unshift({
      playerId: player.id,
      callsign: player.callsign,
      placement,
      reason,
      timestamp: this.elapsedSeconds,
    });
    if (this.recentEliminations.length > 6) {
      this.recentEliminations.pop();
    }
  }

  public applyDamageToPlayer(
    victimId: number,
    rawDamage: number,
    attackerId: number,
    weaponName: string,
  ): { hit: boolean; eliminated: boolean } {
    const victim = this.players.find((p) => p.id === victimId);
    if (!victim || victim.state === 'ELIMINATED' || victim.state === 'IN_AIRPLANE' || victim.state === 'IN_PREPARATION') {
      return { hit: false, eliminated: false };
    }
    const dmg = Math.max(0, rawDamage);
    let remaining = dmg;
    if (victim.armor > 0) {
      const absorbed = Math.min(victim.armor, dmg * 0.55);
      victim.armor = Math.max(0, victim.armor - absorbed);
      remaining -= absorbed;
    }
    victim.health = Math.max(0, victim.health - remaining);
    if (victim.health <= 0) {
      this.eliminatePlayerByCombat(victimId, attackerId, weaponName);
      return { hit: true, eliminated: true };
    }
    return { hit: true, eliminated: false };
  }

  public eliminatePlayerByCombat(victimId: number, attackerId: number, weaponName: string): boolean {
    const victim = this.players.find((p) => p.id === victimId);
    if (!victim || victim.state === 'ELIMINATED') return false;
    const attacker = this.players.find((p) => p.id === attackerId);
    if (attacker && attacker.id !== victim.id) {
      attacker.kills += 1;
    }
    const label = attacker ? `${attacker.callsign} · ${weaponName}` : weaponName;
    this.eliminatePlayer(victim, label);
    this.evaluateWinner();
    return true;
  }

  public tryRespawnLocalPlayer(): boolean {
    const human = this.getLocalHumanPlayer();
    if (!human || human.state !== 'ELIMINATED' || this.matchPhase === 'COMPLETED' || this.aliveCount <= 1) {
      return false;
    }
    human.state = 'PARACHUTING';
    human.parachuteAnim = 'DEPLOYING_CANOPY';
    human.parachuteDeployProgress = 0.2;
    human.health = human.maxHealth;
    human.armor = 35;
    human.altitude = 260;
    human.position = { ...this.safeZone.currentCenter };
    human.finalPlacement = 0;
    human.eliminationReason = '';
    this.aliveCount = Math.min(this.players.length, this.aliveCount + 1);
    return true;
  }

  private evaluateWinner(): void {
    if (this.result !== null) return;
    if (this.aliveCount > 1) return;

    const winner = this.players.find((p) => p.state !== 'ELIMINATED');
    if (!winner) return;

    winner.finalPlacement = 1;
    const human = this.getLocalHumanPlayer();
    this.matchPhase = 'COMPLETED';
    this.result = {
      winnerPlayerId: winner.id,
      winnerCallsign: winner.callsign,
      totalParticipants: this.players.length,
      matchDurationSeconds: this.elapsedSeconds,
      finalSafeZonePhase: this.safeZone.phaseIndex + 1,
      announcementText: 'LAST STAND WINNER',
      localPlayerPlacement: human ? (human.finalPlacement || 1) : 1,
      localPlayerSurvivalSeconds: human
        ? human.state === 'ELIMINATED'
          ? human.eliminationTimestamp
          : this.elapsedSeconds
        : this.elapsedSeconds,
    };
  }

  private computeBotDirection(bot: PlayerAgent): Vec2 {
    if (bot.state === 'SKYDIVING' || bot.state === 'PARACHUTING') {
      return vecNormalize({
        x: bot.desiredLandingTarget.x - bot.position.x,
        y: bot.desiredLandingTarget.y - bot.position.y,
      });
    }

    if (this.safeZone.stage === 'FINALIZED') {
      // In final collapsed ring, bots on the perimeter slowly fail or contend for exact center
      const d = vecDistance(bot.position, this.safeZone.currentCenter);
      if (d > this.safeZone.currentRadius * 0.5 && bot.id % 2 === 0) {
        return { x: 0, y: 0 };
      }
      return vecNormalize({
        x: this.safeZone.currentCenter.x - bot.position.x,
        y: this.safeZone.currentCenter.y - bot.position.y,
      });
    }

    const distToTarget = vecDistance(bot.position, this.safeZone.targetCenter);
    if (!this.isInsideSafeZone(bot.position) || distToTarget > this.safeZone.targetRadius * bot.botCautionThreshold) {
      return vecNormalize({
        x: this.safeZone.targetCenter.x - bot.position.x,
        y: this.safeZone.targetCenter.y - bot.position.y,
      });
    }

    return { x: 0, y: 0 };
  }

  private clampToArena(pos: Vec2): Vec2 {
    const margin = 12;
    const max = this.config.arenaSizeMeters - margin;
    return {
      x: clamp(pos.x, margin, max),
      y: clamp(pos.y, margin, max),
    };
  }
}
