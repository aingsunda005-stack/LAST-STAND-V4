import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleRoyaleEngine } from './battleRoyaleEngine';

test('enforces maximum 50 players and starts match in airplane after preparation', () => {
  const engine = new BattleRoyaleEngine({ preparationDuration: 1.0 });
  engine.startNewMatch(75, 42);

  assert.equal(engine.players.length, 50);
  assert.equal(engine.aliveCount, 50);
  assert.equal(engine.matchPhase, 'PREPARATION');
  assert.ok(engine.players.every((p) => p.state === 'IN_AIRPLANE'));

  for (let i = 0; i < 25; i++) {
    engine.tick(0.05, { x: 0, y: 0 });
  }

  assert.equal(engine.matchPhase, 'AIRBORNE_DROP');
  assert.equal(engine.airplane.isActive, true);
});

test('supports jump from plane, parachute deploy, directional steering, and auto landing', () => {
  const engine = new BattleRoyaleEngine({
    preparationDuration: 0.1,
    planeAltitudeMeters: 600,
    parachuteAutoDeployAltitude: 200,
  });
  engine.startNewMatch(10, 7);

  for (let i = 0; i < 80; i++) {
    engine.tick(0.05, { x: 0, y: 0 });
    if (engine.canLocalPlayerJump()) break;
  }

  assert.equal(engine.tryLocalPlayerJump(), true);
  const human = engine.getLocalHumanPlayer()!;
  assert.equal(human.state, 'SKYDIVING');
  assert.equal(human.parachuteAnim, 'FREEFALL_TUCK');

  const startX = human.position.x;
  assert.equal(engine.tryLocalPlayerDeployParachute(), true);
  assert.equal(human.state, 'PARACHUTING');

  for (let i = 0; i < 1200 && human.state !== 'ON_GROUND'; i++) {
    engine.tick(0.05, { x: 1, y: 0 });
  }

  assert.equal(human.state, 'ON_GROUND');
  assert.equal(human.parachuteAnim, 'DETACHED');
  assert.equal(human.altitude, 0);
  assert.ok(human.position.x > startX);
});

test('shrinks safe zone with warning and declares LAST STAND WINNER when 1 player remains', () => {
  const engine = new BattleRoyaleEngine({
    arenaSizeMeters: 1000,
    preparationDuration: 0.05,
    safeZonePhases: [
      { phaseNumber: 1, waitDuration: 0.2, warningLead: 0.1, shrinkDuration: 0.4, targetRadius: 80, damagePerSecond: 60 },
      { phaseNumber: 2, waitDuration: 0.2, warningLead: 0.1, shrinkDuration: 0.4, targetRadius: 8, damagePerSecond: 120 },
    ],
  });
  engine.startNewMatch(6, 11);

  let sawWarning = false;
  for (let i = 0; i < 3000 && engine.result === null; i++) {
    if (engine.safeZone.stage === 'WARNING') sawWarning = true;
    const human = engine.getLocalHumanPlayer()!;
    if (engine.canLocalPlayerJump()) engine.tryLocalPlayerJump();
    const dx = engine.safeZone.targetCenter.x - human.position.x;
    const dy = engine.safeZone.targetCenter.y - human.position.y;
    const len = Math.hypot(dx, dy) || 1;
    engine.tick(0.05, { x: dx / len, y: dy / len });
  }

  assert.equal(sawWarning, true);
  assert.notEqual(engine.result, null);
  assert.equal(engine.result!.announcementText, 'LAST STAND WINNER');
  assert.equal(engine.aliveCount, 1);
  assert.equal(engine.matchPhase, 'COMPLETED');
});

test('Pulau Nawasena default Battle Royale config runs at 4000x4000m scale with 50 players', () => {
  const engine = new BattleRoyaleEngine();
  engine.startNewMatch(50, 2026);
  assert.equal(engine.config.arenaSizeMeters, 4000);
  assert.equal(engine.players.length, 50);
  assert.ok(engine.safeZone.currentRadius >= 1800);
});

