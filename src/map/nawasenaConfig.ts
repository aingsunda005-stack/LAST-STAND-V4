export type RegionType = 'Kota' | 'Desa' | 'Hutan' | 'Pelabuhan';

export type BuildingArchetype =
  | 'Rumah Kecil'
  | 'Rumah Besar'
  | 'Apartemen'
  | 'Gedung Perkantoran'
  | 'Gudang'
  | 'Rumah Sakit'
  | 'Sekolah'
  | 'Toko'
  | 'Pabrik'
  | 'Menara Komunikasi';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface NawasenaLocation {
  id: string;
  name: string;
  region: RegionType;
  biomeLabel: string;
  center: Vec2;
  radius: number;
  baseElevation: number;
  color: string;
  description: string;
}

export interface RoadSegment {
  id: string;
  kind: 'main' | 'village' | 'mountain' | 'dirt' | 'bridge' | 'runway';
  width: number;
  points: Vec2[];
}

export interface BridgeSpec {
  id: string;
  cx: number;
  cz: number;
  length: number;
  width: number;
  deckY: number;
  angleY: number; // rotation around Y (0 = spans X axis)
}

export interface TunnelSpec {
  id: string;
  name: string;
  start: Vec2;
  end: Vec2;
  width: number;
  clearanceHeight: number;
  startFloorY: number;
  endFloorY: number;
  overburdenHeight: number;
}

export interface WaterfallSpec {
  topX: number;
  topZ: number;
  bottomX: number;
  bottomZ: number;
  width: number;
  topY: number;
  bottomY: number;
}

export interface SwampSpec {
  cx: number;
  cz: number;
  radius: number;
  waterY: number;
}

export const MAP_SIZE_METERS = 4000;
export const CHUNK_SIZE_METERS = 500;
export const CHUNK_GRID_COUNT = 8; // 8 x 8 = 64 chunks covering 4000x4000m
export const WATER_LEVEL_Y = -2.2;

export const CRYSTAL_LAKE_CENTER: Vec2 = { x: 2050, z: 2320 };
export const CRYSTAL_LAKE_RADIUS = 235;

export const SWAMP_SPEC: SwampSpec = {
  cx: 2740,
  cz: 1245,
  radius: 105,
  waterY: 8.6,
};

export const NAWASENA_LOCATIONS: NawasenaLocation[] = [
  {
    id: 'nawasena_city',
    name: 'Nawasena City',
    region: 'Kota',
    biomeLabel: 'Metropolitan Urban',
    center: { x: 1320, z: 1450 },
    radius: 360,
    baseElevation: 6.5,
    color: '#60A5FA',
    description: 'Kota besar berkontur dengan gedung bertingkat, rumah sakit, sekolah, apartemen, dan jalan raya.',
  },
  {
    id: 'black_harbor',
    name: 'Black Harbor',
    region: 'Pelabuhan',
    biomeLabel: 'Deepwater Port',
    center: { x: 3050, z: 3250 },
    radius: 340,
    baseElevation: 3.2,
    color: '#38BDF8',
    description: 'Pelabuhan pesisir bertingkat, dermaga kayu, kapal kontainer, tebing pantai, dan yard peti kemas.',
  },
  {
    id: 'green_valley',
    name: 'Green Valley',
    region: 'Desa',
    biomeLabel: 'Village & Rice Terraces',
    center: { x: 960, z: 2720 },
    radius: 320,
    baseElevation: 6.2,
    color: '#FBBF24',
    description: 'Lembah luas asri, perbukitan hijau, persawahan bertingkat, dan sungai kecil pedesaan.',
  },
  {
    id: 'iron_base',
    name: 'Iron Base',
    region: 'Kota',
    biomeLabel: 'Military Fortress',
    center: { x: 2460, z: 1660 },
    radius: 300,
    baseElevation: 16.0,
    color: '#94A3B8',
    description: 'Kompleks militer di dataran tinggi dengan bukit pertahanan alami, jalan menanjak, dan helipad.',
  },
  {
    id: 'shadow_forest',
    name: 'Shadow Forest',
    region: 'Hutan',
    biomeLabel: 'Dense Jungle & Swamp',
    center: { x: 2850, z: 1080 },
    radius: 380,
    baseElevation: 15.0,
    color: '#34D399',
    description: 'Hutan hujan tropis berbukit dengan lembah kecil, batu besar, rawa alami, dan sungai hutan.',
  },
  {
    id: 'frost_peak',
    name: 'Frost Peak',
    region: 'Hutan',
    biomeLabel: 'Alpine Mountain',
    center: { x: 2040, z: 620 },
    radius: 340,
    baseElevation: 92.0,
    color: '#E2E8F0',
    description: 'Pegunungan tinggi bertingkat, tebing batu curam, jalur berkelok, air terjun hulu, dan terowongan.',
  },
  {
    id: 'rust_factory',
    name: 'Rust Factory',
    region: 'Pelabuhan',
    biomeLabel: 'Heavy Industrial',
    center: { x: 3280, z: 2140 },
    radius: 310,
    baseElevation: 9.0,
    color: '#FB923C',
    description: 'Cekungan industri berat yang dikelilingi tebing tambang, bukit kecil, pabrik, dan gudang logistik.',
  },
  {
    id: 'sunset_beach',
    name: 'Sunset Beach',
    region: 'Desa',
    biomeLabel: 'Tropical Resort Coast',
    center: { x: 780, z: 3400 },
    radius: 330,
    baseElevation: 2.8,
    color: '#F472B6',
    description: 'Pantai miring keemasan dengan gundukan pasir, tebing pesisir, dan resort bertingkat.',
  },
  {
    id: 'red_canyon',
    name: 'Red Canyon',
    region: 'Desa',
    biomeLabel: 'Mining Gorge & Cliffs',
    center: { x: 680, z: 1680 },
    radius: 330,
    baseElevation: 16.0,
    color: '#EF4444',
    description: 'Ngarai tebing batu tinggi terakota, cekungan tambang terbuka, dan jalur tanah berbukit.',
  },
  {
    id: 'sky_terminal',
    name: 'Sky Terminal',
    region: 'Kota',
    biomeLabel: 'Island Airport',
    center: { x: 1720, z: 3240 },
    radius: 360,
    baseElevation: 4.2,
    color: '#818CF8',
    description: 'Landasan pacu datar dikelilingi perbukitan alami, terminal penumpang, hanggar, dan menara ATC.',
  },
  {
    id: 'crystal_lake',
    name: 'Crystal Lake',
    region: 'Hutan',
    biomeLabel: 'Emerald Crater Lake',
    center: { x: 2050, z: 2320 },
    radius: 310,
    baseElevation: 3.0,
    color: '#2DD4BF',
    description: 'Danau kawah alami yang dikelilingi bukit, dialiri sungai & air terjun gunung dengan jembatan penghubung.',
  },
  {
    id: 'echo_ridge',
    name: 'Echo Ridge',
    region: 'Hutan',
    biomeLabel: 'Observatory Highland',
    center: { x: 3360, z: 1380 },
    radius: 300,
    baseElevation: 62.0,
    color: '#A78BFA',
    description: 'Punggung bukit tinggi dan jurang alami dengan observatorium di dataran tinggi dan hutan pegunungan.',
  },
];

export const NAWASENA_TUNNELS: TunnelSpec[] = [
  {
    id: 'tunnel_frost_east',
    name: 'Terowongan Puncak Utara',
    start: { x: 2295, z: 755 },
    end: { x: 2455, z: 845 },
    width: 16,
    clearanceHeight: 9.5,
    startFloorY: 46.0,
    endFloorY: 34.0,
    overburdenHeight: 28.0,
  },
];

export const NAWASENA_ROADS: RoadSegment[] = [
  // Primary Ring Highway connecting major districts
  {
    id: 'highway_ring_west',
    kind: 'main',
    width: 18,
    points: [
      { x: 1320, z: 1450 }, // Nawasena City
      { x: 1120, z: 2080 },
      { x: 960, z: 2720 }, // Green Valley
      { x: 1180, z: 3240 },
      { x: 1720, z: 3240 }, // Sky Terminal
    ],
  },
  {
    id: 'highway_ring_south',
    kind: 'main',
    width: 18,
    points: [
      { x: 1720, z: 3240 }, // Sky Terminal
      { x: 2350, z: 3260 },
      { x: 3050, z: 3250 }, // Black Harbor
    ],
  },
  {
    id: 'highway_ring_east',
    kind: 'main',
    width: 18,
    points: [
      { x: 3050, z: 3250 }, // Black Harbor
      { x: 3220, z: 2680 },
      { x: 3280, z: 2140 }, // Rust Factory
      { x: 2880, z: 1840 },
      { x: 2460, z: 1660 }, // Iron Base
    ],
  },
  {
    id: 'highway_ring_north',
    kind: 'main',
    width: 18,
    points: [
      { x: 2460, z: 1660 }, // Iron Base
      { x: 1880, z: 1540 },
      { x: 1320, z: 1450 }, // Nawasena City
    ],
  },
  // Central Cross-Island Bridge Road (Nawasena City -> Crystal Lake -> Iron Base / Rust Factory)
  {
    id: 'highway_central_cross',
    kind: 'main',
    width: 16,
    points: [
      { x: 1320, z: 1450 },
      { x: 1660, z: 1960 },
      { x: 1860, z: 2290 },
      { x: 2260, z: 2290 }, // Crosses Crystal Lake bridge
      { x: 2800, z: 2220 },
      { x: 3280, z: 2140 },
    ],
  },
  // Winding Alpine Switchback Road up Frost Peak and through Mountain Tunnel to Shadow Forest
  {
    id: 'mountain_frost_road',
    kind: 'mountain',
    width: 14,
    points: [
      { x: 1320, z: 1450 }, // Nawasena City
      { x: 1475, z: 1180 },
      { x: 1710, z: 1030 },
      { x: 1640, z: 840 }, // West switchback bend
      { x: 1850, z: 735 },
      { x: 2040, z: 620 }, // Frost Peak summit
      { x: 2205, z: 705 },
      { x: 2295, z: 755 }, // Tunnel West Portal
      { x: 2455, z: 845 }, // Tunnel East Portal
      { x: 2670, z: 965 },
      { x: 2850, z: 1080 }, // Shadow Forest
    ],
  },
  // Winding Steep Road from Iron Base up Echo Ridge Chasm
  {
    id: 'mountain_echo_road',
    kind: 'mountain',
    width: 13,
    points: [
      { x: 2460, z: 1660 }, // Iron Base
      { x: 2770, z: 1620 },
      { x: 3020, z: 1510 },
      { x: 3175, z: 1580 }, // Ridge hairpin
      { x: 3290, z: 1465 },
      { x: 3360, z: 1380 }, // Echo Ridge Observatory
    ],
  },
  // Village & Beach Coastal Roads (crosses Green Valley tributary creek)
  {
    id: 'village_sunset_road',
    kind: 'village',
    width: 12,
    points: [
      { x: 960, z: 2720 }, // Green Valley
      { x: 840, z: 3060 },
      { x: 780, z: 3400 }, // Sunset Beach
      { x: 1240, z: 3420 },
      { x: 1720, z: 3240 }, // Sky Terminal
    ],
  },
  // Dirt Mining & Forest Trails
  {
    id: 'dirt_canyon_trail',
    kind: 'dirt',
    width: 11,
    points: [
      { x: 1320, z: 1450 },
      { x: 980, z: 1560 },
      { x: 680, z: 1680 }, // Red Canyon
      { x: 760, z: 2200 },
      { x: 960, z: 2720 }, // Green Valley
    ],
  },
  {
    id: 'dirt_forest_trail',
    kind: 'dirt',
    width: 11,
    points: [
      { x: 2850, z: 1080 }, // Shadow Forest
      { x: 2880, z: 1265 }, // Skirts east of Shadow Forest Swamp
      { x: 2680, z: 1460 },
      { x: 2460, z: 1660 }, // Iron Base
    ],
  },
  // Sky Terminal Runway
  {
    id: 'sky_terminal_runway',
    kind: 'runway',
    width: 34,
    points: [
      { x: 1440, z: 3360 },
      { x: 2040, z: 3360 },
    ],
  },
];

export const NAWASENA_BRIDGES: BridgeSpec[] = [
  { id: 'bridge_north_river', cx: 2110, cz: 1525, length: 140, width: 17, deckY: 6.2, angleY: 0.14 },
  { id: 'bridge_crystal_lake', cx: 2060, cz: 2290, length: 244, width: 17, deckY: 4.2, angleY: 0 },
  { id: 'bridge_south_river', cx: 2215, cz: 3255, length: 150, width: 18, deckY: 4.4, angleY: 0 },
  { id: 'bridge_green_creek', cx: 1110, cz: 2990, length: 68, width: 14, deckY: 5.0, angleY: 0.36 },
];

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-5) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

export function riverCenterXAtZ(z: number): number {
  return 2065 + Math.sin(z * 0.0024) * 165 + Math.cos(z * 0.0052) * 58;
}

export const WATERFALL_SPEC: WaterfallSpec = {
  topX: riverCenterXAtZ(1085),
  topZ: 1085,
  bottomX: riverCenterXAtZ(1155),
  bottomZ: 1155,
  width: 34,
  topY: 16.5,
  bottomY: WATER_LEVEL_Y,
};

export function greenValleyStreamXAtZ(z: number): number {
  return 1120 + Math.sin(z * 0.0075) * 42;
}

export function distanceToSegmentSq(px: number, pz: number, a: Vec2, b: Vec2): { distSq: number; t: number } {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const wx = px - a.x;
  const wz = pz - a.z;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return { distSq: wx * wx + wz * wz, t: 0 };
  const t = clamp((wx * vx + wz * vz) / lenSq, 0, 1);
  const cx = a.x + vx * t;
  const cz = a.z + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return { distSq: dx * dx + dz * dz, t };
}

export function getNearestRoadInfo(x: number, z: number): { road: RoadSegment | null; dist: number; halfWidth: number } {
  let bestRoad: RoadSegment | null = null;
  let bestDistSq = Infinity;
  let bestHalfW = 0;

  for (const r of NAWASENA_ROADS) {
    for (let i = 0; i < r.points.length - 1; i++) {
      const { distSq } = distanceToSegmentSq(x, z, r.points[i], r.points[i + 1]);
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestRoad = r;
        bestHalfW = r.width * 0.5;
      }
    }
  }
  return { road: bestRoad, dist: Math.sqrt(bestDistSq), halfWidth: bestHalfW };
}

export function getTunnelAt(
  x: number,
  z: number,
): { tunnel: TunnelSpec; t: number; lateralDist: number; floorY: number; roofY: number } | null {
  for (const tun of NAWASENA_TUNNELS) {
    const vx = tun.end.x - tun.start.x;
    const vz = tun.end.z - tun.start.z;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 1e-4) continue;
    const rawT = ((x - tun.start.x) * vx + (z - tun.start.z) * vz) / lenSq;
    if (rawT < -0.02 || rawT > 1.02) continue;
    const t = clamp(rawT, 0, 1);
    const cx = tun.start.x + vx * t;
    const cz = tun.start.z + vz * t;
    const lateralDist = Math.hypot(x - cx, z - cz);
    if (lateralDist <= tun.width * 0.56) {
      const floorY = lerp(tun.startFloorY, tun.endFloorY, t);
      return {
        tunnel: tun,
        t,
        lateralDist,
        floorY,
        roofY: floorY + tun.clearanceHeight,
      };
    }
  }
  return null;
}

export function getLocationAt(pos: Vec2): NawasenaLocation {
  let best = NAWASENA_LOCATIONS[0];
  let bestScore = Infinity;
  for (const loc of NAWASENA_LOCATIONS) {
    const d = Math.hypot(pos.x - loc.center.x, pos.z - loc.center.z);
    const norm = d / loc.radius;
    if (norm < bestScore) {
      bestScore = norm;
      best = loc;
    }
  }
  return best;
}

export function getChunkKey(x: number, z: number): string {
  const cx = clamp(Math.floor(x / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);
  const cz = clamp(Math.floor(z / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);
  return `${cx}_${cz}`;
}

/**
 * Un-graded organic multi-octave FBM & biome terrain height before road corridor smoothing.
 * Produces mountains, cliffs, canyons, hills, plateaus, basins, coastal bluffs, terraces,
 * waterfall headwater gorge, tributary streams, and natural swamp depressions.
 */
function rawSculptedHeightAt(x: number, z: number): number {
  const dxC = x - 2000;
  const dzC = z - 2000;
  const ang = Math.atan2(dzC, dxC);
  const coastRadius =
    1765 +
    Math.sin(ang * 3 + 0.5) * 145 +
    Math.cos(ang * 5 - 0.3) * 88 +
    Math.sin(ang * 7 + 2.1) * 44 +
    Math.sin(ang * 2 + 1.1) * 95;
  const distC = Math.hypot(dxC, dzC);

  // Black Harbor deepwater container basin (SE)
  if (x > 2680 && z > 3430 && x < 3520) {
    const tHarbor = smoothstep(3430, 3495, z);
    return lerp(2.2, -6.5, tHarbor);
  }

  // Deep surrounding tropical ocean
  if (distC > coastRadius + 115) {
    return -7.5;
  }

  // Multi-octave rolling hills, ridges & natural ground contour
  const macroRidge = Math.abs(Math.sin(x * 0.0029 + Math.cos(z * 0.0024) * 1.4)) * 12.5;
  const hills =
    Math.sin(x * 0.0044) * Math.cos(z * 0.0041) * 10.5 +
    Math.sin(x * 0.0108 + z * 0.0082) * 4.4 +
    Math.cos(x * 0.0235 - z * 0.0195) * 1.65 +
    Math.sin(x * 0.047 + z * 0.039) * 0.55;

  let h = 4.2 + macroRidge + hills;

  // 1. FROST PEAK: Layered high mountains, steep rocky ridges, alpine slopes & mountain valley
  const dFrost = Math.hypot((x - 2040) * 0.88, (z - 620) * 1.06);
  if (dFrost < 740) {
    const f = 1 - dFrost / 740;
    const terracedSlope = Math.floor(f * 6.5) / 6.5;
    const sharpRidge = Math.abs(Math.sin(x * 0.0135 + Math.cos(z * 0.011) * 1.5)) * 22;
    const secondaryPeak = Math.max(0, 1 - Math.hypot(x - 1830, z - 560) / 260) * 32;
    h += lerp(f * f, terracedSlope * f, 0.25) * (126 + sharpRidge) + secondaryPeak;

    // Small summit research pad ONLY at summit station (not flattening the whole mountain)
    const dSummit = Math.hypot(x - 2040, z - 620);
    if (dSummit < 85) {
      h = lerp(h, 94.0 + Math.sin(x * 0.03) * 1.5, smoothstep(85, 42, dSummit));
    }
  }

  // 2. ECHO RIDGE: High ridge, elevated observatory plateau, natural chasm/ravine & mountain forest
  const dEcho = Math.hypot(x - 3360, z - 1380);
  if (dEcho < 540) {
    const ridgeClimb = smoothstep(540, 165, dEcho);
    const ridgeCrags = Math.abs(Math.sin(x * 0.02 + z * 0.018)) * 9.5;
    h = lerp(h, 62 + ridgeCrags, ridgeClimb);
    // Natural deep chasm/ravine along SW edge of Echo Ridge
    const dChasm = Math.abs((x - 3130) * 0.78 + (z - 1510) * 0.62);
    if (dChasm < 95 && dEcho < 440) {
      const cut = smoothstep(95, 28, dChasm) * smoothstep(440, 290, dEcho);
      h = lerp(h, 16.5, cut);
    }
  }

  // 3. NAWASENA CITY: Gently undulating urban hills + perimeter hills framing the skyline
  const dCity = Math.hypot(x - 1320, z - 1450);
  if (dCity < 430) {
    const urbanUndulation = 7.2 + Math.sin(x * 0.012) * 3.8 + Math.cos(z * 0.014) * 3.2;
    const cityBlend = smoothstep(430, 210, dCity);
    h = lerp(h, urbanUndulation, cityBlend);
    // Perimeter hills around north/west rim of city
    if (dCity > 265 && dCity < 425) {
      const rim = Math.sin(((dCity - 265) / 160) * Math.PI);
      h += rim * (14.5 + Math.sin(ang * 5) * 4.5);
    }
  }

  // 4. GREEN VALLEY: Broad green valley, perimeter hills & stepped rice terraces
  const dValley = Math.hypot(x - 960, z - 2720);
  if (dValley < 410) {
    const valleySlope = 5.4 + Math.sin(x * 0.009 + z * 0.007) * 2.4 + (2720 - z) * 0.011;
    h = lerp(h, valleySlope, smoothstep(410, 180, dValley));
    if (dValley > 255) {
      h += smoothstep(255, 390, dValley) * 14.0;
    }
  }
  // Stepped rice terraces (persawahan bertingkat) south of Green Valley
  if (x > 640 && x < 1260 && z > 2820 && z < 3160) {
    const slopedBase = Math.max(2.5, h + (3150 - z) * 0.032);
    const terraced = Math.floor(slopedBase * 0.72) / 0.72;
    h = lerp(h, terraced, 0.72);
  }

  // 5. SHADOW FOREST: Uneven hilly jungle floor, ridges & gullies + marsh basin
  const dForest = Math.hypot(x - 2850, z - 1080);
  if (dForest < 460) {
    const jungleUndulation =
      15.5 +
      Math.sin(x * 0.018) * Math.cos(z * 0.016) * 8.2 +
      Math.abs(Math.sin(x * 0.032 - z * 0.025)) * 4.8;
    h = lerp(h, jungleUndulation, smoothstep(460, 220, dForest));
  }
  // Shadow Forest Swamp / Marsh Basin (Rawa)
  const dSwamp = Math.hypot(x - SWAMP_SPEC.cx, z - SWAMP_SPEC.cz);
  if (dSwamp < SWAMP_SPEC.radius + 45) {
    const swampDepth = smoothstep(SWAMP_SPEC.radius + 45, SWAMP_SPEC.radius * 0.35, dSwamp);
    h = lerp(h, SWAMP_SPEC.waterY - 1.65, swampDepth);
  }

  // 6. IRON BASE: Elevated military plateau with tiered slopes & defensive perimeter hills
  const dIron = Math.hypot(x - 2460, z - 1660);
  if (dIron < 390) {
    const tiered = 14.5 + smoothstep(1820, 1520, z) * 7.5 + Math.sin(x * 0.015) * 1.6;
    h = lerp(h, tiered, smoothstep(390, 190, dIron));
    if (dIron > 225 && dIron < 365) {
      h += Math.sin(((dIron - 225) / 140) * Math.PI) * 11.5;
    }
  }

  // 7. RUST FACTORY: Industrial hollow framed by quarry cliff walls & small hills
  const dFactory = Math.hypot(x - 3280, z - 2140);
  if (dFactory < 380) {
    const basin = 8.4 + Math.sin(x * 0.014 + z * 0.012) * 2.2;
    h = lerp(h, basin, smoothstep(380, 200, dFactory));
    if (dFactory > 215 && dFactory < 360) {
      h += Math.sin(((dFactory - 215) / 145) * Math.PI) * 16.5;
    }
  }

  // 8. RED CANYON: High terracotta canyon cliffs, rock mesa & open quarry pit
  const dCanyon = Math.hypot(x - 680, z - 1680);
  if (dCanyon < 510) {
    const mesa = smoothstep(510, 270, dCanyon);
    const strata = Math.floor((42 + Math.sin(x * 0.025 + z * 0.02) * 5.5) * 0.45) / 0.45;
    h = lerp(h, strata, mesa);
    // Gorge carving down the canyon
    const gorgeCenterX = 680 + Math.sin(z * 0.008) * 58;
    const gorgeDist = Math.abs(x - gorgeCenterX);
    if (gorgeDist < 145) {
      const cut = smoothstep(145, 68, gorgeDist);
      h = lerp(h, 14.8 + Math.sin(z * 0.02) * 2.2, cut);
    }
    // Deep mining quarry basin north of buildings
    const dPit = Math.hypot(x - 680, z - 1510);
    if (dPit < 95) {
      h = lerp(h, 6.5, smoothstep(95, 40, dPit));
    }
  }

  // 9. BLACK HARBOR: Elevated coastal port platform + eastern coastal cliff bluffs
  const dHarbor = Math.hypot(x - 3050, z - 3250);
  if (dHarbor < 350) {
    const portSlope = 2.8 + smoothstep(3360, 3060, z) * 3.4;
    h = lerp(h, portSlope, smoothstep(350, 175, dHarbor));
  }
  const dHarborCliff = Math.hypot(x - 3445, z - 3180);
  if (dHarborCliff < 185) {
    h += smoothstep(185, 65, dHarborCliff) * 21.0;
  }

  // 10. SUNSET BEACH: Sloping sandy beach, coastal dunes, tiered resort & rocky cliff headland
  const dBeach = Math.hypot(x - 780, z - 3400);
  if (dBeach < 380) {
    const dunes = Math.sin(x * 0.045) * Math.cos(z * 0.042) * 1.45;
    const slopeResort = 2.0 + smoothstep(3520, 3260, z) * 6.5 + dunes;
    h = lerp(h, slopeResort, smoothstep(380, 180, dBeach));
  }
  const dHeadland = Math.hypot(x - 510, z - 3250);
  if (dHeadland < 170) {
    h += smoothstep(170, 55, dHeadland) * 20.0;
  }

  // 11. SKY TERMINAL: Level paved runway strip ONLY, framed by rolling island hills
  if (x > 1380 && x < 2100 && z > 3305 && z < 3415) {
    const rxT = Math.min(smoothstep(1380, 1435, x), smoothstep(2100, 2045, x));
    const rzT = Math.min(smoothstep(3305, 3338, z), smoothstep(3415, 3382, z));
    h = lerp(h, 4.1, rxT * rzT);
  }
  const dAirportApron = Math.hypot(x - 1720, z - 3210);
  if (dAirportApron < 220) {
    h = lerp(h, 4.4 + (3260 - z) * 0.015, smoothstep(220, 110, dAirportApron));
  }

  // 12. CRYSTAL LAKE: Crater ring hills around the lake basin
  const dLake = Math.hypot(x - CRYSTAL_LAKE_CENTER.x, z - CRYSTAL_LAKE_CENTER.z);
  if (dLake > CRYSTAL_LAKE_RADIUS + 20 && dLake < CRYSTAL_LAKE_RADIUS + 185) {
    const ring = Math.sin(((dLake - (CRYSTAL_LAKE_RADIUS + 20)) / 165) * Math.PI);
    h += ring * (11.5 + Math.sin(ang * 4) * 3.5);
  }
  if (dLake < CRYSTAL_LAKE_RADIUS + 85) {
    const shoreBlend = smoothstep(CRYSTAL_LAKE_RADIUS + 85, CRYSTAL_LAKE_RADIUS - 35, dLake);
    h = lerp(h, -6.4, shoreBlend);
  }

  // 13. MOUNTAIN WATERFALL GORGE + WINDING RIVER + GREEN VALLEY STREAM
  const rCenter = riverCenterXAtZ(z);
  const rDist = Math.abs(x - rCenter);
  if (z >= 840 && z <= WATERFALL_SPEC.topZ && rDist < 54) {
    // High mountain headwater stream bed cascading down Frost Peak foothills
    const headElev = lerp(24.0, WATERFALL_SPEC.topY - 1.2, smoothstep(840, WATERFALL_SPEC.topZ, z));
    h = lerp(h, headElev, smoothstep(54, 18, rDist));
  } else if (z > WATERFALL_SPEC.topZ && z < WATERFALL_SPEC.bottomZ && rDist < 68) {
    // Steep 3D Waterfall Cliff Drop into plunge pool
    const cliffT = smoothstep(WATERFALL_SPEC.topZ, WATERFALL_SPEC.bottomZ, z);
    const dropElev = lerp(WATERFALL_SPEC.topY - 1.5, -5.8, cliffT);
    h = lerp(h, dropElev, smoothstep(68, 22, rDist));
  } else if (z >= WATERFALL_SPEC.bottomZ && z < 3820 && rDist < 68) {
    const riverBlend = smoothstep(68, 26, rDist);
    h = lerp(h, -5.8, riverBlend);
  }

  // Green Valley Tributary Stream
  if (z >= 2540 && z <= 3450) {
    const gxCenter = greenValleyStreamXAtZ(z);
    const gDist = Math.abs(x - gxCenter);
    if (gDist < 34) {
      h = lerp(h, -3.4, smoothstep(34, 11, gDist));
    }
  }

  // 14. IRREGULAR ISLAND COASTLINE & SANDY/ROCKY SHORELINE
  if (distC > coastRadius - 115) {
    const beachT = smoothstep(coastRadius - 115, coastRadius + 95, distC);
    h = lerp(h, -7.4, beachT);
  }

  return h;
}

// Precompute smooth road segments & AABBs once at module load for fast, bump-free road grading
interface GradedRoadSegment {
  roadKind: RoadSegment['kind'];
  ax: number;
  az: number;
  bx: number;
  bz: number;
  vx: number;
  vz: number;
  lenSq: number;
  halfWidth: number;
  y0: number;
  y1: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const GRADED_ROAD_SEGMENTS: GradedRoadSegment[] = (() => {
  const out: GradedRoadSegment[] = [];
  const pad = 22;

  for (const road of NAWASENA_ROADS) {
    if (road.kind === 'runway') continue; // Runway already sculpted explicitly

    // Sub-sample raw terrain height along each vertex & smooth elevations iteratively
    const ys = road.points.map((p) => {
      const tun = getTunnelAt(p.x, p.z);
      if (tun) return tun.floorY;
      return Math.max(1.2, rawSculptedHeightAt(p.x, p.z));
    });

    // Smooth elevation transitions between consecutive road nodes (skipping tunnel ends)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < ys.length - 1; i++) {
        if (getTunnelAt(road.points[i].x, road.points[i].z)) continue;
        ys[i] = ys[i] * 0.55 + (ys[i - 1] + ys[i + 1]) * 0.225;
      }
    }

    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const halfW = road.width * 0.5;
      out.push({
        roadKind: road.kind,
        ax: a.x,
        az: a.z,
        bx: b.x,
        bz: b.z,
        vx: b.x - a.x,
        vz: b.z - a.z,
        lenSq: Math.max(1, (b.x - a.x) ** 2 + (b.z - a.z) ** 2),
        halfWidth: halfW,
        y0: ys[i],
        y1: ys[i + 1],
        minX: Math.min(a.x, b.x) - halfW - pad,
        maxX: Math.max(a.x, b.x) + halfW + pad,
        minZ: Math.min(a.z, b.z) - halfW - pad,
        maxZ: Math.max(a.z, b.z) + halfW + pad,
      });
    }
  }
  return out;
})();

function isOverWaterChannel(x: number, z: number): boolean {
  const dLake = Math.hypot(x - CRYSTAL_LAKE_CENTER.x, z - CRYSTAL_LAKE_CENTER.z);
  if (dLake < CRYSTAL_LAKE_RADIUS + 20) return true;
  if (z > WATERFALL_SPEC.topZ && z < 3820 && Math.abs(x - riverCenterXAtZ(z)) < 42) return true;
  if (z > 2540 && z < 3450 && Math.abs(x - greenValleyStreamXAtZ(z)) < 22) return true;
  return false;
}

/**
 * Deterministic 3D Terrain Height (meters) for 4000x4000m PULAU NAWASENA.
 * Combines sculpted 12-biome heightmap, smoothed winding mountain/valley roads,
 * and mountain overburden crests rising above tunnel portals.
 */
export function groundHeightAt(x: number, z: number): number {
  let h = rawSculptedHeightAt(x, z);

  // Raise rocky mountain ridge cleanly OVER any tunnel corridor (terowongan menembus bukit)
  const tun = getTunnelAt(x, z);
  if (tun) {
    const portalT = Math.sin(tun.t * Math.PI);
    const ridgeMask = smoothstep(tun.tunnel.width * 0.56, 0, tun.lateralDist);
    const minOverburden = tun.floorY + tun.tunnel.clearanceHeight + 4.5 + tun.tunnel.overburdenHeight * portalT;
    h = Math.max(h, lerp(h, minOverburden, ridgeMask));
    return h;
  }

  // Do not raise river/lake beds under bridge spans
  if (isOverWaterChannel(x, z)) {
    return h;
  }

  // Smooth lateral grading along road corridors so vehicles climb mountain switchbacks without snagging
  let bestWeight = 0;
  let targetRoadY = h;
  const shoulderPad = 14;

  for (let i = 0; i < GRADED_ROAD_SEGMENTS.length; i++) {
    const s = GRADED_ROAD_SEGMENTS[i];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    const t = clamp(((x - s.ax) * s.vx + (z - s.az) * s.vz) / s.lenSq, 0, 1);
    const cx = s.ax + s.vx * t;
    const cz = s.az + s.vz * t;
    const dist = Math.hypot(x - cx, z - cz);
    const outer = s.halfWidth + shoulderPad;
    if (dist < outer) {
      const w = smoothstep(outer, s.halfWidth + 1.0, dist);
      if (w > bestWeight) {
        bestWeight = w;
        targetRoadY = lerp(s.y0, s.y1, t);
      }
    }
  }

  if (bestWeight > 0) {
    h = lerp(h, targetRoadY, bestWeight * 0.92);
  }

  return h;
}

/**
 * Returns the surface unit normal vector at (x, z) using central finite differences.
 * Used for 3D terrain shader/color blending and vehicle pitch/roll alignment on slopes!
 */
export function getTerrainNormalAt(x: number, z: number, step = 2.0): Vec3 {
  const hL = groundHeightAt(x - step, z);
  const hR = groundHeightAt(x + step, z);
  const hD = groundHeightAt(x, z - step);
  const hU = groundHeightAt(x, z + step);
  const nx = hL - hR;
  const ny = 2 * step;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

/**
 * Returns terrain slope steepness in [0..1], where 0 is flat and >0.25 is steep cliff.
 */
export function getTerrainSlope(x: number, z: number): number {
  return clamp(1 - getTerrainNormalAt(x, z).y, 0, 1);
}

/**
 * Deterministic moisture / puddle mask in low-lying pockets & urban roads.
 */
export function getPuddleIntensityAt(x: number, z: number, y?: number): number {
  const h = y ?? groundHeightAt(x, z);
  if (h < WATER_LEVEL_Y + 0.4 || h > 26) return 0;
  const n = Math.sin(x * 0.031 + Math.cos(z * 0.027) * 2.1) * Math.cos(z * 0.029 - x * 0.017);
  if (n < 0.74) return 0;
  return smoothstep(0.74, 0.94, n);
}

/**
 * Returns walkable ground height including 3D bridges, mountain tunnel floor, harbor piers,
 * and Sky Terminal runway. When `refY` is provided near/below a tunnel ceiling, returns tunnel roadbed!
 */
export function walkableHeightAt(x: number, z: number, refY?: number): number {
  let y = groundHeightAt(x, z);

  // Mountain Tunnel pass-through floor when inside or entering tunnel portals
  const tun = getTunnelAt(x, z);
  if (tun) {
    const insideTunnelEnvelope =
      refY === undefined || refY <= tun.roofY - 0.8 || tun.t < 0.14 || tun.t > 0.86;
    if (insideTunnelEnvelope) {
      y = tun.floorY;
    }
  }

  // 3D Bridges over River, Tributary Creek & Crystal Lake
  for (const br of NAWASENA_BRIDGES) {
    const cos = Math.cos(-br.angleY);
    const sin = Math.sin(-br.angleY);
    const dx = x - br.cx;
    const dz = z - br.cz;
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= br.length * 0.5 && Math.abs(lz) <= br.width * 0.55) {
      y = Math.max(y, br.deckY);
    }
  }

  // Black Harbor wooden cargo piers (south basin)
  if (z >= 3410 && z <= 3680) {
    if (Math.abs(x - 2890) <= 22 || Math.abs(x - 3210) <= 22) {
      y = Math.max(y, 1.9);
    }
  }

  // Crystal Lake lakeside wooden dock
  if (z >= 2470 && z <= 2575 && Math.abs(x - 2050) <= 16) {
    y = Math.max(y, 0.8);
  }

  return y;
}
