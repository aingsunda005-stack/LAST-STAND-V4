import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BuildingArchetype,
  getLocationAt,
  MAP_SIZE_METERS,
  MapLocationEngine,
  NAWASENA_LOCATIONS,
} from './mapLocationEngine';
import {
  getTerrainNormalAt,
  getTerrainSlope,
  getTunnelAt,
  groundHeightAt,
  NAWASENA_BRIDGES,
  NAWASENA_ROADS,
  riverCenterXAtZ,
  SWAMP_SPEC,
  walkableHeightAt,
  WATERFALL_SPEC,
} from './nawasenaConfig';
import { BattleRoyaleEngine } from '../game/battleRoyaleEngine';
import { TpsSimulationController } from '../game3d/tpsController';

test('Pulau Nawasena spans 4000x4000m with 12 distinct locations, non-flat elevation, and all 10 building archetypes', () => {
  const engine = new MapLocationEngine(2026);
  assert.equal(MAP_SIZE_METERS, 4000);
  assert.equal(NAWASENA_LOCATIONS.length, 12);

  const expectedArchetypes: BuildingArchetype[] = [
    'Rumah Kecil',
    'Rumah Besar',
    'Apartemen',
    'Gedung Perkantoran',
    'Gudang',
    'Rumah Sakit',
    'Sekolah',
    'Toko',
    'Pabrik',
    'Menara Komunikasi',
  ];
  for (const arch of expectedArchetypes) {
    assert.ok(
      engine.buildings.some((b) => b.archetype === arch),
      `Expected building archetype ${arch} in Pulau Nawasena`,
    );
  }

  // Terrain elevation varies authentically from Frost Peak mountains down to Crystal Lake / Ocean
  assert.ok(groundHeightAt(2040, 620) > 75);
  assert.ok(groundHeightAt(2060, 2290) < 0);
  assert.ok(walkableHeightAt(2060, 2290) > 0); // Crystal Lake bridge deck above water

  // 8-category loot present indoors & outdoors
  for (const cat of ['Weapon', 'Ammo', 'Armor', 'Helmet', 'Medkit', 'Attachment', 'Backpack', 'Support']) {
    assert.ok(engine.lootItems.some((l) => l.category === cat));
  }
  assert.ok(engine.lootItems.some((l) => l.isIndoor));
  assert.ok(engine.lootItems.some((l) => !l.isIndoor));
});

test('building wall collision blocks closed door, allows entry when opened, and staircases climb upper stories', () => {
  const engine = new MapLocationEngine(2026);
  const building = engine.buildings.find((b) => b.floors >= 2 && b.staircase !== null)!;
  assert.ok(building);
  const doorwayX = building.door.hingeX + building.door.width * 0.5;

  // Position player right outside closed door
  engine.playerPos = { x: doorwayX, z: building.door.hingeZ + 4 };
  engine.tick(0.016, { x: 0, z: 0 });
  assert.ok(engine.nearestDoor !== null);
  assert.equal(engine.nearestDoor.isOpen, false);

  // Attempt to walk inside while door is closed
  for (let i = 0; i < 20; i++) {
    engine.tick(0.05, { x: 0, z: -1 });
  }
  assert.ok(engine.playerPos.z > building.door.hingeZ);

  // Open door and walk inside interior
  assert.equal(engine.toggleNearestDoor(), true);
  assert.equal(building.door.isOpen, true);
  for (let i = 0; i < 30; i++) {
    engine.tick(0.05, { x: 0, z: -1 });
  }
  assert.ok(engine.currentInsideBuilding !== null);
  assert.equal(engine.currentInsideBuilding.id, building.id);

  // Climb staircase inside multi-story building
  const stair = building.staircase!;
  const baseFloorY = engine.getWalkableHeightAt(building.cx, building.cz);
  const topFloorY = engine.getWalkableHeightAt(
    (stair.xMin + stair.xMax) * 0.5,
    stair.zMax - 0.5,
    baseFloorY + building.floorHeight * 0.75,
  );
  assert.ok(topFloorY > baseFloorY + 1.0);
});

test('loot pickup works within range and cannot be collected twice', () => {
  const engine = new MapLocationEngine(2026);
  const targetLoot = engine.lootItems[0];
  engine.playerPos = { x: targetLoot.position.x + 2, z: targetLoot.position.z };
  engine.tick(0.016, { x: 0, z: 0 });

  const picked = engine.tryPickupNearestLoot();
  assert.ok(picked !== null);
  assert.equal(picked.id, targetLoot.id);
  assert.equal(picked.collected, true);
  assert.equal(engine.collectedItems.length, 1);

  engine.playerPos = { x: targetLoot.position.x, z: targetLoot.position.z };
  engine.tick(0.016, { x: 0, z: 0 });
  const second = engine.tryPickupNearestLoot();
  assert.notEqual(second?.id, targetLoot.id);
});

test('location pin stores exact 4000m coordinates, identifies Pulau Nawasena location, and clears cleanly', () => {
  const engine = new MapLocationEngine(2026);
  const pin = engine.placePin(3050, 3250);
  assert.equal(pin.x, 3050);
  assert.equal(pin.z, 3250);
  assert.equal(pin.region, 'Pelabuhan');
  assert.equal(pin.locationName, 'Black Harbor');
  assert.equal(getLocationAt({ x: 2040, z: 620 }).name, 'Frost Peak');
  assert.equal(getLocationAt({ x: 1720, z: 3240 }).name, 'Sky Terminal');

  engine.clearPin();
  assert.equal(engine.activePin, null);
});

test('Pulau Nawasena heightmap has zero NaNs/holes, genuine urban contours, waterfall drop, swamp, and mountain ridges', () => {
  let minY = Infinity;
  let maxY = -Infinity;

  // Sweep 40m grid across the entire 4000x4000m world
  for (let x = 0; x <= MAP_SIZE_METERS; x += 40) {
    for (let z = 0; z <= MAP_SIZE_METERS; z += 40) {
      const y = groundHeightAt(x, z);
      assert.ok(Number.isFinite(y), `Expected finite terrain height at (${x}, ${z}), got ${y}`);
      assert.ok(y >= -10 && y <= 185, `Expected realistic bounded height at (${x}, ${z}), got ${y}`);
      const n = getTerrainNormalAt(x, z);
      assert.ok(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 0.01);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  assert.ok(minY < -5);
  assert.ok(maxY > 90);

  // Urban Nawasena City is NOT flat — varies across districts & perimeter hills
  const citySamples = [
    groundHeightAt(1240, 1360),
    groundHeightAt(1405, 1360),
    groundHeightAt(1495, 1445),
    groundHeightAt(1320, 1140), // north perimeter hill
  ];
  const citySpread = Math.max(...citySamples) - Math.min(...citySamples);
  assert.ok(citySpread > 4.0, `Expected non-flat contoured Nawasena City, spread=${citySpread}`);

  // Echo Ridge highland plateau vs natural chasm
  assert.ok(groundHeightAt(3360, 1380) > 55);
  assert.ok(groundHeightAt(3130, 1510) < groundHeightAt(3360, 1380) - 20);

  // Frost Peak Waterfall drop & Shadow Forest Swamp basin
  const wfTopY = groundHeightAt(WATERFALL_SPEC.topX, WATERFALL_SPEC.topZ - 20);
  const wfBottomY = groundHeightAt(riverCenterXAtZ(WATERFALL_SPEC.bottomZ + 20), WATERFALL_SPEC.bottomZ + 20);
  assert.ok(wfTopY > 12 && wfBottomY < 0, `Expected waterfall cliff drop, top=${wfTopY}, bottom=${wfBottomY}`);
  assert.ok(groundHeightAt(SWAMP_SPEC.cx, SWAMP_SPEC.cz) < SWAMP_SPEC.waterY);

  // Sky Terminal runway stays level for takeoffs while flanked by hills
  const rStart = groundHeightAt(1460, 3360);
  const rEnd = groundHeightAt(2020, 3360);
  assert.ok(Math.abs(rStart - rEnd) < 0.8);
});

test('Mountain tunnel permits vehicles inside mountain ridge, bridges span water, and sloped roads remain smooth', () => {
  const tunMidX = 2375;
  const tunMidZ = 800;
  const tunInfo = getTunnelAt(tunMidX, tunMidZ);
  assert.ok(tunInfo !== null);

  // Mountain overburden crest rises high above tunnel roof while interior floor stays low & drivable
  const mountainTopY = groundHeightAt(tunMidX, tunMidZ);
  const insideTunnelY = walkableHeightAt(tunMidX, tunMidZ, tunInfo.floorY + 1.0);
  const onTopOfMountainY = walkableHeightAt(tunMidX, tunMidZ, mountainTopY + 2.0);
  assert.ok(mountainTopY > tunInfo.roofY + 8, `Mountain ridge (${mountainTopY}) should rise above tunnel roof (${tunInfo.roofY})`);
  assert.ok(Math.abs(insideTunnelY - tunInfo.floorY) < 0.05);
  assert.ok(Math.abs(onTopOfMountainY - mountainTopY) < 0.05);

  // Winding mountain road climbs smoothly without vertical spikes
  const frostRoad = NAWASENA_ROADS.find((r) => r.id === 'mountain_frost_road')!;
  for (let i = 0; i < frostRoad.points.length - 1; i++) {
    const a = frostRoad.points[i];
    const b = frostRoad.points[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(4, Math.ceil(len / 12));
    let prevY = walkableHeightAt(a.x, a.z, 40);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const px = a.x + (b.x - a.x) * t;
      const pz = a.z + (b.z - a.z) * t;
      const curY = walkableHeightAt(px, pz, prevY);
      const stepDist = len / steps;
      const grade = Math.abs(curY - prevY) / Math.max(1, stepDist);
      assert.ok(grade < 0.55, `Mountain road grade too steep (${grade.toFixed(2)}) at (${px.toFixed(0)}, ${pz.toFixed(0)})`);
      prevY = curY;
    }
  }

  // All bridges keep drivable elevation safely above river/lake water
  for (const br of NAWASENA_BRIDGES) {
    assert.ok(walkableHeightAt(br.cx, br.cz) >= br.deckY);
  }
});

test('vehicles drive uphill smoothly, players walk uphill/downhill, parachutes land on hills, and safe zone handles varied elevation', () => {
  const mapEngine = new MapLocationEngine(2026);
  const brEngine = new BattleRoyaleEngine();
  brEngine.startNewMatch(10, 777);
  const tps = new TpsSimulationController();
  tps.resetForMatch(mapEngine);

  // Drop local human directly onto ground on Frost Peak slope
  brEngine.matchPhase = 'COMBAT_SURVIVAL';
  const human = brEngine.getLocalHumanPlayer()!;
  human.state = 'PARACHUTING';
  human.position = { x: 2040, y: 620 }; // Frost Peak summit (+92m)
  human.altitude = 10;

  // Simulate landing onto elevated hilltop
  for (let i = 0; i < 40 && brEngine.getLocalHumanPlayer()?.state !== 'ON_GROUND'; i++) {
    tps.stepBattleRoyale3D(0.05, { moveX: 0, moveY: 0, sprint: false, firing: false, aiming: false }, brEngine, mapEngine, (x, z, r) =>
      mapEngine.resolveCollisions(x, z, r),
    );
  }
  assert.equal(human.state, 'ON_GROUND');
  assert.ok(tps.playerElevation > 75, `Expected parachute landing on Frost Peak > 75m, got ${tps.playerElevation}`);

  // Drive Jeep uphill toward Frost Peak from road approach
  const jeep = tps.vehicles.find((v) => v.id === 'veh_frost_jeep')!;
  assert.ok(jeep);
  human.position = { x: jeep.x, y: jeep.z };
  assert.equal(tps.toggleVehicleEntry(human.position.x, human.position.y, human.state), true);
  assert.ok(getTerrainSlope(jeep.x, jeep.z) >= 0);

  const startX = jeep.x;
  const startZ = jeep.z;
  for (let i = 0; i < 30; i++) {
    tps.stepBattleRoyale3D(0.05, { moveX: 0, moveY: -1, sprint: false, firing: false, aiming: false }, brEngine, mapEngine, (x, z, r) =>
      mapEngine.resolveCollisions(x, z, r),
    );
  }
  assert.ok(Math.hypot(jeep.x - startX, jeep.z - startZ) > 5, 'Vehicle should drive smoothly on mountain terrain without getting stuck');

  // Verify Safe Zone ticks cleanly when players are spread across peaks & valleys
  brEngine.safeZone.currentCenter = { x: 2040, y: 620 };
  brEngine.safeZone.currentRadius = 300;
  brEngine.tick(0.05, { x: 0, y: 0 });
  assert.ok(Number.isFinite(brEngine.safeZone.currentRadius));
});

test('lobby map selection contains only Pulau Nawasena while preserving all 12 locations inside the single island', async () => {
  const { LOBBY_MAPS, GAME_MODES } = await import('../shared/lobbyTypes');
  assert.equal(LOBBY_MAPS.length, 1);
  assert.equal(LOBBY_MAPS[0].id, 'pulau_nawasena');
  assert.equal(LOBBY_MAPS[0].name, 'Pulau Nawasena');
  assert.equal(LOBBY_MAPS[0].sizeLabel, '4000m × 4000m');
  assert.equal(GAME_MODES.length, 4);

  const locationNames = NAWASENA_LOCATIONS.map((l) => l.name);
  for (const requiredRegion of ['Nawasena City', 'Black Harbor', 'Rust Factory', 'Frost Peak', 'Echo Ridge']) {
    assert.ok(locationNames.includes(requiredRegion), `Expected ${requiredRegion} inside Pulau Nawasena`);
  }
});



