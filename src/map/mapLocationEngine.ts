import {
  BuildingArchetype,
  CHUNK_GRID_COUNT,
  CHUNK_SIZE_METERS,
  clamp,
  getChunkKey,
  getLocationAt,
  getNearestRoadInfo,
  getTunnelAt,
  MAP_SIZE_METERS,
  NAWASENA_LOCATIONS,
  NAWASENA_ROADS,
  NawasenaLocation,
  RegionType,
  SWAMP_SPEC,
  Vec2,
  walkableHeightAt,
} from './nawasenaConfig';

export {
  MAP_SIZE_METERS,
  CHUNK_SIZE_METERS,
  CHUNK_GRID_COUNT,
  NAWASENA_LOCATIONS,
  NAWASENA_ROADS,
  getLocationAt,
  getChunkKey,
  clamp,
};
export type { RegionType, BuildingArchetype, Vec2, NawasenaLocation };

export interface RegionDefinition {
  type: RegionType;
  displayName: string;
  center: Vec2;
  radius: number;
  color: string;
  description: string;
}

export interface BoxObstacle {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  kind: 'wall' | 'door' | 'prop' | 'container' | 'ship' | 'tree' | 'tank' | 'tower';
  color: string;
  buildingId?: string;
  floorLevel?: number;
}

export interface BuildingWindowSpec {
  side: 'north' | 'south' | 'east' | 'west';
  offset: number; // offset from wall center
  width: number;
}

export interface StaircaseZone {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  axis: 'x' | 'z';
  ascendPositive: boolean;
}

export interface BuildingDoor {
  id: string;
  buildingId: string;
  hingeX: number;
  hingeZ: number;
  width: number;
  orientation: 'horizontal' | 'vertical';
  isOpen: boolean;
  openProgress: number;
}

export interface BuildingEntity {
  id: string;
  name: string;
  archetype: BuildingArchetype;
  locationId: string;
  locationName: string;
  region: RegionType;
  chunkKey: string;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  floors: number;
  floorHeight: number;
  wallColor: string;
  roofColor: string;
  isHighRise: boolean;
  door: BuildingDoor;
  walls: BoxObstacle[];
  windows: BuildingWindowSpec[];
  staircase: StaircaseZone | null;
  interiorProps: BoxObstacle[];
  interiorAnchor: Vec2;
}

export type LootCategory =
  | 'Weapon'
  | 'Ammo'
  | 'Armor'
  | 'Helmet'
  | 'Medkit'
  | 'Attachment'
  | 'Backpack'
  | 'Support';

export interface LootItemEntity {
  id: number;
  name: string;
  category: LootCategory;
  region: RegionType;
  locationName: string;
  position: Vec2;
  floorIndex: number;
  isIndoor: boolean;
  collected: boolean;
  color: string;
}

export interface LocationPin {
  x: number;
  z: number;
  region: RegionType;
  locationName: string;
}

export const PLAYER_RADIUS = 2.2;
export const DOOR_INTERACT_RANGE = 15;
export const LOOT_PICKUP_RANGE = 11;
export const RENDER_CULL_RADIUS = 720;

export const MAP_REGIONS: RegionDefinition[] = [
  {
    type: 'Kota',
    displayName: 'Nawasena City & Terminal',
    center: { x: 1320, z: 1450 },
    radius: 560,
    color: '#60A5FA',
    description: 'Gedung perkantoran, rumah sakit, sekolah, bandara, dan pangkalan militer.',
  },
  {
    type: 'Desa',
    displayName: 'Green Valley & Coast',
    center: { x: 960, z: 2720 },
    radius: 540,
    color: '#FBBF24',
    description: 'Desa asri, persawahan terasering, pantai Sunset Beach, dan ngarai Red Canyon.',
  },
  {
    type: 'Hutan',
    displayName: 'Shadow Forest & Peaks',
    center: { x: 2850, z: 1080 },
    radius: 620,
    color: '#34D399',
    description: 'Hutan hujan tropis lebat, pegunungan Frost Peak, Danau Crystal, dan Echo Ridge.',
  },
  {
    type: 'Pelabuhan',
    displayName: 'Black Harbor & Factory',
    center: { x: 3050, z: 3250 },
    radius: 560,
    color: '#38BDF8',
    description: 'Pelabuhan kapal kargo, kontainer, gudang dermaga, dan kawasan pabrik Rust Factory.',
  },
];

export function getRegionAt(pos: Vec2): RegionDefinition {
  const loc = getLocationAt(pos);
  return MAP_REGIONS.find((r) => r.type === loc.region) ?? MAP_REGIONS[0];
}

export function formatWorldCoordinates(pos: Vec2): string {
  return `X: ${Math.round(pos.x)}m, Z: ${Math.round(pos.z)}m`;
}

const ARCHETYPE_PALETTES: Record<BuildingArchetype, { wall: string; roof: string; floors: number; floorH: number }> = {
  'Rumah Kecil': { wall: '#DFD2BE', roof: '#9A3412', floors: 1, floorH: 4.4 },
  'Rumah Besar': { wall: '#E5DDD0', roof: '#7C2D12', floors: 2, floorH: 4.5 },
  Apartemen: { wall: '#94A3B8', roof: '#334155', floors: 3, floorH: 4.6 },
  'Gedung Perkantoran': { wall: '#64748B', roof: '#1E293B', floors: 4, floorH: 4.8 },
  Gudang: { wall: '#475569', roof: '#1E293B', floors: 1, floorH: 8.4 },
  'Rumah Sakit': { wall: '#F1F5F9', roof: '#DC2626', floors: 2, floorH: 4.8 },
  Sekolah: { wall: '#E2E8F0', roof: '#B45309', floors: 2, floorH: 4.6 },
  Toko: { wall: '#CBD5E1', roof: '#0369A1', floors: 1, floorH: 4.8 },
  Pabrik: { wall: '#57534E', roof: '#292524', floors: 2, floorH: 5.4 },
  'Menara Komunikasi': { wall: '#475569', roof: '#0F172A', floors: 1, floorH: 4.6 },
};

function createBuilding(
  id: string,
  name: string,
  archetype: BuildingArchetype,
  location: NawasenaLocation,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  floorsOverride?: number,
): BuildingEntity {
  const pal = ARCHETYPE_PALETTES[archetype];
  const floors = floorsOverride ?? pal.floors;
  const floorHeight = pal.floorH;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const wallT = 1.35;
  const doorW = archetype === 'Gudang' || archetype === 'Pabrik' ? Math.min(11, width * 0.36) : Math.min(6.4, width * 0.3);
  const frontSegW = Math.max(2, (width - doorW) * 0.5);

  const walls: BoxObstacle[] = [
    { id: `${id}_back`, cx, cz: cz - halfD, halfW, halfD: wallT * 0.5, kind: 'wall', color: pal.wall, buildingId: id },
    { id: `${id}_left`, cx: cx - halfW, cz, halfW: wallT * 0.5, halfD, kind: 'wall', color: pal.wall, buildingId: id },
    { id: `${id}_right`, cx: cx + halfW, cz, halfW: wallT * 0.5, halfD, kind: 'wall', color: pal.wall, buildingId: id },
    {
      id: `${id}_frontL`,
      cx: cx - (doorW * 0.5 + frontSegW * 0.5),
      cz: cz + halfD,
      halfW: frontSegW * 0.5,
      halfD: wallT * 0.5,
      kind: 'wall',
      color: pal.wall,
      buildingId: id,
    },
    {
      id: `${id}_frontR`,
      cx: cx + (doorW * 0.5 + frontSegW * 0.5),
      cz: cz + halfD,
      halfW: frontSegW * 0.5,
      halfD: wallT * 0.5,
      kind: 'wall',
      color: pal.wall,
      buildingId: id,
    },
  ];

  const windows: BuildingWindowSpec[] = [
    { side: 'north', offset: -width * 0.22, width: Math.min(4.2, width * 0.18) },
    { side: 'north', offset: width * 0.22, width: Math.min(4.2, width * 0.18) },
    { side: 'east', offset: 0, width: Math.min(4.0, depth * 0.25) },
    { side: 'west', offset: 0, width: Math.min(4.0, depth * 0.25) },
  ];

  const staircase: StaircaseZone | null =
    floors > 1
      ? {
          xMin: cx - halfW + 2.2,
          xMax: cx - halfW + 6.4,
          zMin: cz - halfD + 2.4,
          zMax: cz + halfD - 4.2,
          axis: 'z',
          ascendPositive: false, // climb toward north (-Z)
        }
      : null;

  const interiorProps: BoxObstacle[] = [
    {
      id: `${id}_table`,
      cx: cx + width * 0.18,
      cz: cz - depth * 0.16,
      halfW: 2.0,
      halfD: 1.2,
      kind: 'prop',
      color: '#78573A',
      buildingId: id,
      floorLevel: 0,
    },
    {
      id: `${id}_crate`,
      cx: cx + width * 0.24,
      cz: cz + depth * 0.14,
      halfW: 1.4,
      halfD: 1.4,
      kind: 'prop',
      color: '#57534E',
      buildingId: id,
      floorLevel: 0,
    },
  ];

  const door: BuildingDoor = {
    id: `${id}_door`,
    buildingId: id,
    hingeX: cx - doorW * 0.5,
    hingeZ: cz + halfD,
    width: doorW,
    orientation: 'horizontal',
    isOpen: false,
    openProgress: 0,
  };

  return {
    id,
    name,
    archetype,
    locationId: location.id,
    locationName: location.name,
    region: location.region,
    chunkKey: getChunkKey(cx, cz),
    cx,
    cz,
    width,
    depth,
    floors,
    floorHeight,
    wallColor: pal.wall,
    roofColor: pal.roof,
    isHighRise: floors >= 3,
    door,
    walls,
    windows,
    staircase,
    interiorProps,
    interiorAnchor: { x: cx + width * 0.1, z: cz + 1.5 },
  };
}

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class MapLocationEngine {
  public playerPos: Vec2 = { x: 1320, z: 1510 };
  public playerElevation = 0;
  public playerHeading = -Math.PI * 0.5;
  public playerSpeed = 48;

  public buildings: BuildingEntity[] = [];
  public props: BoxObstacle[] = [];
  public lootItems: LootItemEntity[] = [];
  public collectedItems: LootItemEntity[] = [];
  public activePin: LocationPin | null = null;

  public buildingsByChunk = new Map<string, BuildingEntity[]>();
  public propsByChunk = new Map<string, BoxObstacle[]>();

  public nearestDoor: BuildingDoor | null = null;
  public nearestLoot: LootItemEntity | null = null;
  public currentInsideBuilding: BuildingEntity | null = null;
  public visibleLodCount = 0;
  public culledLodCount = 0;

  constructor(seed = 2026) {
    this.generateWorld(seed);
  }

  public generateWorld(seed = 2026): void {
    const rng = createSeededRng(seed);
    this.buildings = [];
    this.props = [];
    this.lootItems = [];
    this.collectedItems = [];
    this.buildingsByChunk.clear();
    this.propsByChunk.clear();
    this.activePin = null;

    const lootAnchors: Array<{ region: RegionType; locationName: string; pos: Vec2; isIndoor: boolean; floorIndex: number }> = [];
    const locMap = new Map(NAWASENA_LOCATIONS.map((l) => [l.id, l]));

    const addBld = (
      id: string,
      name: string,
      archetype: BuildingArchetype,
      locId: string,
      cx: number,
      cz: number,
      w: number,
      d: number,
      floorsOverride?: number,
    ) => {
      const loc = locMap.get(locId)!;
      const b = createBuilding(id, name, archetype, loc, cx, cz, w, d, floorsOverride);
      this.buildings.push(b);
      const list = this.buildingsByChunk.get(b.chunkKey) ?? [];
      list.push(b);
      this.buildingsByChunk.set(b.chunkKey, list);

      lootAnchors.push({ region: loc.region, locationName: loc.name, pos: b.interiorAnchor, isIndoor: true, floorIndex: 0 });
      if (b.floors >= 2) {
        lootAnchors.push({
          region: loc.region,
          locationName: loc.name,
          pos: { x: b.cx + b.width * 0.14, z: b.cz - b.depth * 0.12 },
          isIndoor: true,
          floorIndex: 1,
        });
      }
      lootAnchors.push({
        region: loc.region,
        locationName: loc.name,
        pos: { x: cx + w * 0.68, z: cz + d * 0.45 },
        isIndoor: false,
        floorIndex: 0,
      });
    };

    const addProp = (prop: BoxObstacle) => {
      this.props.push(prop);
      const key = getChunkKey(prop.cx, prop.cz);
      const list = this.propsByChunk.get(key) ?? [];
      list.push(prop);
      this.propsByChunk.set(key, list);
    };

    // 1. NAWASENA CITY (Kota: High-rise offices, Apartments, Hospital, School, Shops, Comms)
    addBld('nc_office_1', 'Nawasena Trade Tower', 'Gedung Perkantoran', 'nawasena_city', 1240, 1360, 36, 30, 4);
    addBld('nc_office_2', 'Apex Financial Plaza', 'Gedung Perkantoran', 'nawasena_city', 1405, 1360, 34, 28, 3);
    addBld('nc_apt_1', 'Apartemen Merdeka A', 'Apartemen', 'nawasena_city', 1235, 1525, 32, 24, 3);
    addBld('nc_apt_2', 'Apartemen Merdeka B', 'Apartemen', 'nawasena_city', 1410, 1530, 30, 24, 3);
    addBld('nc_hospital', 'RSUD Nawasena', 'Rumah Sakit', 'nawasena_city', 1140, 1445, 38, 28, 2);
    addBld('nc_school', 'SMA Negeri Nawasena', 'Sekolah', 'nawasena_city', 1495, 1445, 40, 26, 2);
    addBld('nc_shop_1', 'Minimarket Sentral', 'Toko', 'nawasena_city', 1320, 1280, 24, 18);
    addBld('nc_shop_2', 'Toko Taktis Metro', 'Toko', 'nawasena_city', 1320, 1605, 24, 18);
    addBld('nc_tower', 'Menara Siar Nawasena', 'Menara Komunikasi', 'nawasena_city', 1515, 1310, 16, 16);

    // 2. BLACK HARBOR (Pelabuhan: Warehouses, Port Office, Shops, Ships, Containers)
    addBld('bh_wh_1', 'Gudang Dermaga 01', 'Gudang', 'black_harbor', 2910, 3190, 42, 28);
    addBld('bh_wh_2', 'Gudang Dermaga 02', 'Gudang', 'black_harbor', 3180, 3190, 42, 28);
    addBld('bh_wh_3', 'Gudang Logistik Timur', 'Gudang', 'black_harbor', 3045, 3085, 38, 24);
    addBld('bh_office', 'Kantor Syahbandar', 'Gedung Perkantoran', 'black_harbor', 2810, 3290, 28, 22, 2);
    addBld('bh_shop', 'Kantin Pelabuhan', 'Toko', 'black_harbor', 3290, 3290, 22, 18);

    addProp({ id: 'bh_ship_1', cx: 2890, cz: 3585, halfW: 18, halfD: 54, kind: 'ship', color: '#1E293B' });
    addProp({ id: 'bh_ship_2', cx: 3210, cz: 3585, halfW: 18, halfD: 54, kind: 'ship', color: '#334155' });
    const containerPalette = ['#DC2626', '#2563EB', '#D97706', '#059669'];
    for (let i = 0; i < 16; i++) {
      const cx = 2890 + (i % 8) * 42;
      const cz = 3305 + Math.floor(i / 8) * 32;
      addProp({
        id: `bh_cont_${i}`,
        cx,
        cz,
        halfW: 12,
        halfD: 4.8,
        kind: 'container',
        color: containerPalette[i % containerPalette.length],
      });
      if (i % 4 === 0) {
        lootAnchors.push({ region: 'Pelabuhan', locationName: 'Black Harbor', pos: { x: cx, z: cz + 9 }, isIndoor: false, floorIndex: 0 });
      }
    }

    // 3. GREEN VALLEY (Desa: Small houses, Large houses, School, Shop, Rice paddies)
    addBld('gv_h1', 'Rumah Sawah Utara', 'Rumah Kecil', 'green_valley', 895, 2650, 20, 16);
    addBld('gv_h2', 'Rumah Kepala Desa', 'Rumah Besar', 'green_valley', 1025, 2650, 26, 20, 2);
    addBld('gv_h3', 'Rumah Lumbung Barat', 'Rumah Kecil', 'green_valley', 875, 2775, 20, 16);
    addBld('gv_h4', 'Rumah Tani Timur', 'Rumah Kecil', 'green_valley', 1055, 2775, 20, 16);
    addBld('gv_shop', 'Warung Serba Ada', 'Toko', 'green_valley', 960, 2720, 22, 18);
    addBld('gv_school', 'SDN Green Valley', 'Sekolah', 'green_valley', 810, 2690, 32, 22, 2);

    // 4. IRON BASE (Kota/Military: Barracks, Ammo Warehouses, Comms Tower, Medical Bunker)
    addBld('ib_hq', 'Markas Komando Iron', 'Gedung Perkantoran', 'iron_base', 2460, 1585, 34, 26, 3);
    addBld('ib_barrack_1', 'Barak Batalyon A', 'Apartemen', 'iron_base', 2350, 1685, 30, 22, 2);
    addBld('ib_depot_1', 'Gudang Persenjataan', 'Gudang', 'iron_base', 2575, 1685, 36, 24);
    addBld('ib_med', 'Klinik Medis Militer', 'Rumah Sakit', 'iron_base', 2460, 1765, 28, 22, 2);
    addBld('ib_tower', 'Menara Radar Iron Base', 'Menara Komunikasi', 'iron_base', 2360, 1575, 16, 16);

    // 5. SHADOW FOREST (Hutan: Ranger Cabins, Outpost Warehouse, Comms Relay)
    addBld('sf_cabin_1', 'Pos Penjaga Rimba', 'Rumah Kecil', 'shadow_forest', 2845, 1075, 22, 18);
    addBld('sf_cabin_2', 'Pondok Penebang', 'Rumah Besar', 'shadow_forest', 2740, 1170, 24, 18, 2);
    addBld('sf_wh', 'Gudang Ekspedisi Hutan', 'Gudang', 'shadow_forest', 2965, 1130, 30, 22);
    addBld('sf_tower', 'Menara Pantau Api', 'Menara Komunikasi', 'shadow_forest', 2875, 975, 15, 15);

    // 6. FROST PEAK (Hutan/Alpine: Summit Research Station, Lodge, Alpine Comms Tower)
    addBld('fp_station', 'Stasiun Riset Frost Peak', 'Gedung Perkantoran', 'frost_peak', 2040, 610, 30, 22, 2);
    addBld('fp_lodge', 'Villa Pendaki Salju', 'Rumah Besar', 'frost_peak', 1970, 665, 24, 18, 2);
    addBld('fp_tower', 'Menara Transmisi Puncak', 'Menara Komunikasi', 'frost_peak', 2110, 625, 15, 15);

    // 7. RUST FACTORY (Pelabuhan/Industrial: Heavy Factories, Warehouses, Tanks)
    addBld('rf_fac_1', 'Pabrik Peleburan A', 'Pabrik', 'rust_factory', 3220, 2080, 44, 30, 2);
    addBld('rf_fac_2', 'Pabrik Perakitan B', 'Pabrik', 'rust_factory', 3355, 2170, 40, 28, 2);
    addBld('rf_wh', 'Gudang Bahan Baku', 'Gudang', 'rust_factory', 3190, 2215, 34, 24);
    addBld('rf_office', 'Kantor Mandor Industri', 'Rumah Besar', 'rust_factory', 3355, 2050, 24, 20, 2);
    addProp({ id: 'rf_tank_1', cx: 3285, cz: 2245, halfW: 9, halfD: 9, kind: 'tank', color: '#78716C' });
    addProp({ id: 'rf_tank_2', cx: 3320, cz: 2245, halfW: 9, halfD: 9, kind: 'tank', color: '#78716C' });

    // 8. SUNSET BEACH (Desa/Resort: Beach Villas, Bungalows, Resort Shop)
    addBld('sb_villa_1', 'Villa Ombak Barat', 'Rumah Besar', 'sunset_beach', 715, 3365, 26, 20, 2);
    addBld('sb_villa_2', 'Resort Panorama', 'Rumah Besar', 'sunset_beach', 855, 3380, 28, 20, 2);
    addBld('sb_bungalow_1', 'Bungalo Kelapa', 'Rumah Kecil', 'sunset_beach', 780, 3465, 20, 16);
    addBld('sb_shop', 'Toko Selancar & Kopi', 'Toko', 'sunset_beach', 920, 3330, 22, 18);

    // 9. RED CANYON (Desa/Mine: Mining Warehouse, Quarry House, Comms)
    addBld('rc_wh', 'Gudang Tambang Ngarai', 'Gudang', 'red_canyon', 675, 1655, 34, 24);
    addBld('rc_house', 'Pos Geologi Tambang', 'Rumah Besar', 'red_canyon', 735, 1730, 24, 18, 2);
    addBld('rc_cabin', 'Barak Pekerja Tambang', 'Rumah Kecil', 'red_canyon', 615, 1735, 20, 16);

    // 10. SKY TERMINAL (Kota/Airport: Main Terminal, Hangars, ATC Tower, Airport Clinic)
    addBld('st_terminal', 'Terminal Penumpang Sky', 'Gedung Perkantoran', 'sky_terminal', 1720, 3215, 52, 30, 2);
    addBld('st_hangar_1', 'Hanggar Pesawat 01', 'Gudang', 'sky_terminal', 1555, 3245, 44, 34);
    addBld('st_hangar_2', 'Hanggar Pesawat 02', 'Gudang', 'sky_terminal', 1885, 3245, 44, 34);
    addBld('st_atc', 'Menara ATC Sky Terminal', 'Menara Komunikasi', 'sky_terminal', 1720, 3140, 16, 16);

    // 11. CRYSTAL LAKE (Hutan/Lake: Lakeside Villas, Boathouse, Cabins)
    addBld('cl_villa_n', 'Villa Danau Utara', 'Rumah Besar', 'crystal_lake', 2050, 2020, 26, 20, 2);
    addBld('cl_cabin_w', 'Rumah Kayu Barat', 'Rumah Kecil', 'crystal_lake', 1755, 2320, 20, 16);
    addBld('cl_cabin_e', 'Rumah Kayu Timur', 'Rumah Kecil', 'crystal_lake', 2345, 2320, 20, 16);
    addBld('cl_shop', 'Dermaga & Toko Danau', 'Toko', 'crystal_lake', 2050, 2610, 22, 18);

    // 12. ECHO RIDGE (Hutan/Observatory: Observatory HQ, Research Cabin, Giant Comms Tower)
    addBld('er_obs', 'Observatorium Echo Ridge', 'Gedung Perkantoran', 'echo_ridge', 3360, 1375, 34, 28, 3);
    addBld('er_cabin', 'Asrama Peneliti', 'Rumah Besar', 'echo_ridge', 3285, 1445, 24, 18, 2);
    addBld('er_tower', 'Menara Antena Echo', 'Menara Komunikasi', 'echo_ridge', 3435, 1365, 16, 16);

    // Procedural Island Trees (Shadow Forest, Valley, Coast Palms, Alpine Pines, Riverside)
    // Placed safely outside building pads, roads, tunnels, and deep waterways
    const totalTrees = 560;
    for (let i = 0; i < totalTrees; i++) {
      let tx = 350 + rng() * 3300;
      let tz = 350 + rng() * 3300;
      // Bias extra clusters into Shadow Forest, Crystal Lake woods, and Echo foothills
      if (i < 190) {
        const a = rng() * Math.PI * 2;
        const d = 55 + rng() * 360;
        tx = 2850 + Math.cos(a) * d;
        tz = 1080 + Math.sin(a) * d;
      } else if (i < 265) {
        const a = rng() * Math.PI * 2;
        const d = 265 + rng() * 145;
        tx = 2050 + Math.cos(a) * d;
        tz = 2320 + Math.sin(a) * d;
      } else if (i < 315) {
        // Riverside & Waterfall forest corridor
        const side = i % 2 === 0 ? -1 : 1;
        tz = 980 + rng() * 2200;
        tx = 2065 + Math.sin(tz * 0.0024) * 165 + Math.cos(tz * 0.0052) * 58 + side * (58 + rng() * 45);
      }

      const gy = walkableHeightAt(tx, tz);
      if (gy < -0.6 || gy > 72) continue;
      // Avoid swamp water basin & tunnel corridor
      if (Math.hypot(tx - SWAMP_SPEC.cx, tz - SWAMP_SPEC.cz) < SWAMP_SPEC.radius * 0.85) continue;
      if (getTunnelAt(tx, tz)) continue;
      const roadInfo = getNearestRoadInfo(tx, tz);
      if (roadInfo.dist < roadInfo.halfWidth + 5.5) continue;

      // Avoid clipping buildings
      const nearBld = this.buildings.some((b) => Math.abs(b.cx - tx) < b.width * 0.74 && Math.abs(b.cz - tz) < b.depth * 0.74);
      if (nearBld) continue;

      addProp({
        id: `tree_${i}`,
        cx: tx,
        cz: tz,
        halfW: 1.9,
        halfD: 1.9,
        kind: 'tree',
        color: '#15803D',
      });
      if (i % 48 === 0) {
        const loc = getLocationAt({ x: tx, z: tz });
        lootAnchors.push({ region: loc.region, locationName: loc.name, pos: { x: tx + 4, z: tz }, isIndoor: false, floorIndex: 0 });
      }
    }

    // Spawn Rich 8-Category Loot across all 12 Locations & Buildings
    const categories: LootCategory[] = ['Weapon', 'Ammo', 'Armor', 'Helmet', 'Medkit', 'Attachment', 'Backpack', 'Support'];
    const catColors: Record<LootCategory, string> = {
      Weapon: '#F59E0B',
      Ammo: '#FB7185',
      Armor: '#38BDF8',
      Helmet: '#60A5FA',
      Medkit: '#22C55E',
      Attachment: '#A78BFA',
      Backpack: '#FBBF24',
      Support: '#2DD4BF',
    };

    this.lootItems = lootAnchors.map((anchor, idx) => {
      const cat = categories[idx % categories.length];
      return {
        id: idx + 1,
        name: `${cat} · ${anchor.locationName}`,
        category: cat,
        region: anchor.region,
        locationName: anchor.locationName,
        position: { ...anchor.pos },
        floorIndex: anchor.floorIndex,
        isIndoor: anchor.isIndoor,
        collected: false,
        color: catColors[cat],
      };
    });

    this.updateInteractionsAndLod();
  }

  /**
   * Computes exact walkable surface elevation including sculpted 3D terrain,
   * mountain tunnels, bridges, sloped building doorway ramps, multi-story floors,
   * and 3D staircase ramps.
   */
  public getWalkableHeightAt(x: number, z: number, currentY?: number): number {
    let bestY = walkableHeightAt(x, z, currentY);

    // Check extended margin for front entry ramp of buildings seated on sloped terrain
    const b = this.findBuildingAt(x, z, 5.2);
    if (!b) return bestY;

    const baseFloorY = walkableHeightAt(b.cx, b.cz) + 0.25;
    const insideFootprint = Math.abs(x - b.cx) <= b.width * 0.5 + 1.2 && Math.abs(z - b.cz) <= b.depth * 0.5 + 1.2;

    if (!insideFootprint) {
      // Smooth entry ramp right in front of building doorway on hillsides
      const doorCenterX = b.door.hingeX + b.door.width * 0.5;
      const distOut = z - b.door.hingeZ;
      if (Math.abs(x - doorCenterX) <= b.door.width * 0.7 && distOut >= 0 && distOut <= 4.4) {
        const rampT = 1 - clamp(distOut / 4.4, 0, 1);
        const outerGround = walkableHeightAt(x, b.door.hingeZ + 4.4, currentY);
        const rampY = outerGround + (baseFloorY - outerGround) * rampT;
        return Math.max(bestY, rampY);
      }
      return bestY;
    }

    bestY = Math.max(bestY, baseFloorY);

    if (b.floors <= 1 || !b.staircase) return bestY;

    const refY = currentY ?? baseFloorY;
    const stair = b.staircase;
    const inStairFootprint = x >= stair.xMin && x <= stair.xMax && z >= stair.zMin && z <= stair.zMax;

    // Check which story the player is currently closest to
    for (let f = 1; f < b.floors; f++) {
      const floorY = baseFloorY + f * b.floorHeight;
      const prevFloorY = baseFloorY + (f - 1) * b.floorHeight;

      if (inStairFootprint) {
        const span = stair.axis === 'z' ? stair.zMax - stair.zMin : stair.xMax - stair.xMin;
        const pos = stair.axis === 'z' ? z - stair.zMin : x - stair.xMin;
        const rawT = clamp(pos / Math.max(1, span), 0, 1);
        const t = stair.ascendPositive ? rawT : 1 - rawT;
        const rampY = prevFloorY + t * b.floorHeight;
        if (Math.abs(refY - rampY) < b.floorHeight * 0.85) {
          bestY = Math.max(bestY, rampY);
        }
      } else if (refY >= floorY - 1.35) {
        bestY = Math.max(bestY, floorY);
      }
    }

    return bestY;
  }

  public findBuildingAt(x: number, z: number, margin = 0): BuildingEntity | null {
    const cx = clamp(Math.floor(x / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);
    const cz = clamp(Math.floor(z / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.buildingsByChunk.get(`${cx + dx}_${cz + dz}`);
        if (!list) continue;
        for (const b of list) {
          if (Math.abs(x - b.cx) <= b.width * 0.5 + margin && Math.abs(z - b.cz) <= b.depth * 0.5 + margin) {
            return b;
          }
        }
      }
    }
    return null;
  }

  public tick(dt: number, input: Vec2): void {
    const clampedDt = clamp(dt, 0, 0.05);

    for (const b of this.buildings) {
      const target = b.door.isOpen ? 1 : 0;
      b.door.openProgress += (target - b.door.openProgress) * Math.min(1, clampedDt * 10);
    }

    const len = Math.hypot(input.x, input.z);
    if (len > 0.01) {
      const nx = input.x / Math.max(1, len);
      const nz = input.z / Math.max(1, len);
      this.playerHeading = Math.atan2(nz, nx);

      const nextX = clamp(this.playerPos.x + nx * this.playerSpeed * clampedDt, 24, MAP_SIZE_METERS - 24);
      const nextZ = clamp(this.playerPos.z + nz * this.playerSpeed * clampedDt, 24, MAP_SIZE_METERS - 24);

      const resolved = this.resolveCollisions(nextX, nextZ);
      this.playerPos.x = resolved.x;
      this.playerPos.z = resolved.z;
    }

    this.playerElevation = this.getWalkableHeightAt(this.playerPos.x, this.playerPos.z, this.playerElevation);
    this.updateInteractionsAndLod();
  }

  public toggleNearestDoor(): boolean {
    if (!this.nearestDoor) return false;
    this.nearestDoor.isOpen = !this.nearestDoor.isOpen;
    return true;
  }

  public tryPickupNearestLoot(): LootItemEntity | null {
    if (!this.nearestLoot || this.nearestLoot.collected) {
      return null;
    }
    this.nearestLoot.collected = true;
    this.collectedItems.push(this.nearestLoot);
    const picked = this.nearestLoot;
    this.nearestLoot = null;
    this.updateInteractionsAndLod();
    return picked;
  }

  public placePin(x: number, z: number): LocationPin {
    const clampedPos: Vec2 = {
      x: clamp(x, 0, MAP_SIZE_METERS),
      z: clamp(z, 0, MAP_SIZE_METERS),
    };
    const loc = getLocationAt(clampedPos);
    this.activePin = {
      x: clampedPos.x,
      z: clampedPos.z,
      region: loc.region,
      locationName: loc.name,
    };
    return this.activePin;
  }

  public clearPin(): void {
    this.activePin = null;
  }

  public resolveCollisions(x: number, z: number, radius = PLAYER_RADIUS): Vec2 {
    let rx = x;
    let rz = z;

    const pushOut = (cx: number, cz: number, halfW: number, halfD: number) => {
      const closestX = clamp(rx, cx - halfW, cx + halfW);
      const closestZ = clamp(rz, cz - halfD, cz + halfD);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          const penX = halfW + radius - Math.abs(rx - cx);
          const penZ = halfD + radius - Math.abs(rz - cz);
          if (penX < penZ) rx += rx >= cx ? penX : -penX;
          else rz += rz >= cz ? penZ : -penZ;
        }
      }
    };

    const chunkX = clamp(Math.floor(rx / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);
    const chunkZ = clamp(Math.floor(rz / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${chunkX + dx}_${chunkZ + dz}`;
        const bList = this.buildingsByChunk.get(key);
        if (bList) {
          for (const b of bList) {
            if (Math.abs(rx - b.cx) > b.width && Math.abs(rz - b.cz) > b.depth) continue;
            for (const w of b.walls) pushOut(w.cx, w.cz, w.halfW, w.halfD);
            for (const p of b.interiorProps) pushOut(p.cx, p.cz, p.halfW, p.halfD);
            if (!b.door.isOpen) {
              pushOut(b.door.hingeX + b.door.width * 0.5, b.door.hingeZ, b.door.width * 0.5, 0.9);
            }
          }
        }

        const pList = this.propsByChunk.get(key);
        if (pList) {
          for (const prop of pList) {
            if (Math.abs(rx - prop.cx) > prop.halfW + 10 || Math.abs(rz - prop.cz) > prop.halfD + 10) continue;
            pushOut(prop.cx, prop.cz, prop.halfW, prop.halfD);
          }
        }
      }
    }

    return {
      x: clamp(rx, 24, MAP_SIZE_METERS - 24),
      z: clamp(rz, 24, MAP_SIZE_METERS - 24),
    };
  }

  private updateInteractionsAndLod(): void {
    this.currentInsideBuilding =
      this.findBuildingAt(this.playerPos.x, this.playerPos.z, -0.4) ?? null;

    let bestDoor: BuildingDoor | null = null;
    let bestDoorDist = DOOR_INTERACT_RANGE;
    for (const b of this.buildings) {
      const doorCenterX = b.door.hingeX + b.door.width * 0.5;
      const d = Math.hypot(doorCenterX - this.playerPos.x, b.door.hingeZ - this.playerPos.z);
      if (d <= bestDoorDist) {
        bestDoorDist = d;
        bestDoor = b.door;
      }
    }
    this.nearestDoor = bestDoor;

    let bestLoot: LootItemEntity | null = null;
    let bestLootDist = LOOT_PICKUP_RANGE;
    for (const item of this.lootItems) {
      if (item.collected) continue;
      const d = Math.hypot(item.position.x - this.playerPos.x, item.position.z - this.playerPos.z);
      if (d <= bestLootDist) {
        bestLootDist = d;
        bestLoot = item;
      }
    }
    this.nearestLoot = bestLoot;

    let visible = 0;
    let culled = 0;
    const cullSq = RENDER_CULL_RADIUS * RENDER_CULL_RADIUS;
    for (const prop of this.props) {
      const dx = prop.cx - this.playerPos.x;
      const dz = prop.cz - this.playerPos.z;
      if (dx * dx + dz * dz <= cullSq) visible++;
      else culled++;
    }
    for (const b of this.buildings) {
      const dx = b.cx - this.playerPos.x;
      const dz = b.cz - this.playerPos.z;
      if (dx * dx + dz * dz <= cullSq * 1.4) visible++;
      else culled++;
    }
    this.visibleLodCount = visible;
    this.culledLodCount = culled;
  }
}
