import * as THREE from 'three';
import {
  BuildingEntity,
  CHUNK_GRID_COUNT,
  CHUNK_SIZE_METERS,
  clamp,
  MAP_SIZE_METERS,
  MapLocationEngine,
  NAWASENA_ROADS,
  PLAYER_RADIUS,
} from '../map/mapLocationEngine';
import {
  CRYSTAL_LAKE_CENTER,
  CRYSTAL_LAKE_RADIUS,
  getNearestRoadInfo,
  getPuddleIntensityAt,
  getTerrainNormalAt,
  getTerrainSlope,
  getTunnelAt,
  greenValleyStreamXAtZ,
  groundHeightAt,
  NAWASENA_BRIDGES,
  NAWASENA_LOCATIONS,
  NAWASENA_TUNNELS,
  riverCenterXAtZ,
  RoadSegment,
  SWAMP_SPEC,
  walkableHeightAt,
  WATER_LEVEL_Y,
  WATERFALL_SPEC,
} from '../map/nawasenaConfig';
import { GraphicsSettings } from './types3d';

export {
  groundHeightAt,
  walkableHeightAt,
  WATER_LEVEL_Y,
  getTerrainNormalAt,
  getTerrainSlope,
  getTunnelAt,
};

export interface BuildingMeshBundle {
  building: BuildingEntity;
  chunkX: number;
  chunkZ: number;
  group: THREE.Group;
  interiorGroup: THREE.Group;
  roofMesh: THREE.Mesh;
  roofMat: THREE.MeshStandardMaterial;
  doorPivot: THREE.Group;
  baseY: number;
}

export interface WorldChunkNode {
  cx: number;
  cz: number;
  centerX: number;
  centerZ: number;
  group: THREE.Group;
  terrainLod: THREE.LOD;
  foliageGroup: THREE.Group;
  grassInst: THREE.InstancedMesh | null;
  tallGrassInst: THREE.InstancedMesh | null;
  bushInst: THREE.InstancedMesh | null;
  fernInst: THREE.InstancedMesh | null;
  puddleInst: THREE.InstancedMesh | null;
}

export interface World3DContext {
  worldGroup: THREE.Group;
  chunks: WorldChunkNode[];
  buildingBundles: BuildingMeshBundle[];
  lodNodes: THREE.LOD[];
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshPhysicalMaterial;
  swampMesh: THREE.Mesh;
  waterfallTex: THREE.CanvasTexture;
  waterfallMist: THREE.Group;
  terrainMat: THREE.MeshStandardMaterial;
  puddleMat: THREE.MeshStandardMaterial;
  cloudGroup: THREE.Group;
  cloudMat: THREE.MeshStandardMaterial;
  beaconLights: THREE.Mesh[];
  wallColliders: THREE.Box3[];
  disposables: Array<{ dispose: () => void }>;
  resolveHorizontalCollision: (x: number, z: number, radius: number) => { x: number; z: number };
  clampCameraAgainstWorld: (pivot: THREE.Vector3, desiredCam: THREE.Vector3) => THREE.Vector3;
  updateWorldStreaming: (camX: number, camZ: number, camera: THREE.Camera, gfx: GraphicsSettings) => {
    activeChunks: number;
    culledChunks: number;
  };
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-5) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Seamless organic multi-detail micro-texture for vertex-blended terrain
 * (zero blocky square grid lines).
 */
function createOrganicTerrainTexture(anisotropy: number, compressed: boolean): THREE.CanvasTexture {
  const size = compressed ? 512 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, size, size);

  // Soft mottled organic patches (grass/earth/pebbles) without hard borders
  for (let i = 0; i < 650; i++) {
    const px = (i * 199) % size;
    const py = (i * 337) % size;
    const r = 6 + (i % 18);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(15,23,42,0.055)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine mineral grain & blade flecks
  for (let i = 0; i < 5500; i++) {
    const gx = (i * 173 + 29) % size;
    const gy = (i * 313 + 71) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.075)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function createWaterfallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#0ea5e9');
  grad.addColorStop(0.5, '#38bdf8');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Vertical rushing foam streaks
  for (let i = 0; i < 240; i++) {
    const x = (i * 37) % 256;
    const y = (i * 83) % 512;
    const h = 28 + (i % 64);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.58)' : 'rgba(224,242,254,0.34)';
    ctx.fillRect(x, y, 3 + (i % 4), h);
    if (y + h > 512) {
      ctx.fillRect(x, 0, 3 + (i % 4), y + h - 512);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createGridTex(bgHex: string, lineHex: string, cells = 6, anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  const step = 256 / cells;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(256, i * step);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function createContainerTex(baseHex: string, anisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 4, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 4, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Builds high-precision terrain chunk mesh with smooth continuous multi-material vertex blending
 * across Grass, Soil, Sand, Rock, Gravel, Mud, Snow, Urban Pavement, and Wet Ground.
 */
function buildTerrainChunkGeo(cx: number, cz: number, segs: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(CHUNK_SIZE_METERS, CHUNK_SIZE_METERS, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const centerX = cx * CHUNK_SIZE_METERS + CHUNK_SIZE_METERS * 0.5;
  const centerZ = cz * CHUNK_SIZE_METERS + CHUNK_SIZE_METERS * 0.5;
  geo.translate(centerX, 0, centerZ);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cSand = new THREE.Color(0xd9bd8e);
  const cGrass = new THREE.Color(0x3f6e36);
  const cPaddy = new THREE.Color(0x528f33);
  const cForest = new THREE.Color(0x214726);
  const cSoil = new THREE.Color(0x6b533b);
  const cGravel = new THREE.Color(0x737982);
  const cRock = new THREE.Color(0x626e7d);
  const cCanyon = new THREE.Color(0xa64b2a);
  const cSnow = new THREE.Color(0xeef2f6);
  const cCity = new THREE.Color(0x434b59);
  const cMilitary = new THREE.Color(0x4b5446);
  const cPort = new THREE.Color(0x4b5563);
  const cMud = new THREE.Color(0x473b2d);
  const cWetDark = new THREE.Color(0x29322c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const y = groundHeightAt(vx, vz);
    pos.setY(i, y);

    const slope = getTerrainSlope(vx, vz);

    // Subtle procedural variation so neighboring regions transition organically
    const patchNoise = 0.5 + 0.5 * Math.sin(vx * 0.017 + Math.cos(vz * 0.013) * 1.8);

    const dCity = Math.hypot(vx - 1320, vz - 1450);
    const dAirport = Math.hypot(vx - 1720, vz - 3240);
    const dMilitary = Math.hypot(vx - 2460, vz - 1660);
    const dHarbor = Math.hypot(vx - 3050, vz - 3250);
    const dFactory = Math.hypot(vx - 3280, vz - 2140);
    const dForest = Math.hypot(vx - 2850, vz - 1080);
    const dSwamp = Math.hypot(vx - SWAMP_SPEC.cx, vz - SWAMP_SPEC.cz);
    const dCanyon = Math.hypot(vx - 680, vz - 1680);
    const dBeach = Math.hypot(vx - 780, vz - 3400);
    const dLake = Math.hypot(vx - CRYSTAL_LAKE_CENTER.x, vz - CRYSTAL_LAKE_CENTER.z);
    const rDist = Math.abs(vx - riverCenterXAtZ(vz));
    const gStreamDist = zInValleyStream(vz) ? Math.abs(vx - greenValleyStreamXAtZ(vz)) : 999;

    // 1. Base natural vegetation / earth blend
    tmp.copy(cGrass).lerp(cSoil, patchNoise * 0.22);

    // Forest biome richness
    const forestWeight = smoothstep(470, 210, dForest);
    if (forestWeight > 0) {
      tmp.lerp(cForest, forestWeight * 0.85);
    }

    // Green Valley stepped rice terraces
    if (vx > 610 && vx < 1290 && vz > 2800 && vz < 3180) {
      const paddyWeight =
        smoothstep(610, 680, vx) *
        smoothstep(1290, 1220, vx) *
        smoothstep(2800, 2860, vz) *
        smoothstep(3180, 3120, vz);
      tmp.lerp(cPaddy, paddyWeight * 0.85);
    }

    // Red Canyon terracotta earth & strata
    const canyonWeight = smoothstep(490, 230, dCanyon);
    if (canyonWeight > 0) {
      tmp.lerp(cCanyon, canyonWeight * 0.9);
    }

    // Urban / Military / Port / Industrial ground blends (fade gracefully into hills!)
    const urbanWeight = Math.max(smoothstep(330, 170, dCity), smoothstep(320, 170, dAirport));
    if (urbanWeight > 0) tmp.lerp(cCity, urbanWeight * 0.78);

    const milWeight = smoothstep(285, 145, dMilitary);
    if (milWeight > 0) tmp.lerp(cMilitary, milWeight * 0.82);

    const portWeight = Math.max(smoothstep(320, 170, dHarbor), smoothstep(290, 155, dFactory));
    if (portWeight > 0) tmp.lerp(cPort, portWeight * 0.78);

    // Gravel shoulders along mountain/dirt/main roads
    const nearRoad = getNearestRoadInfo(vx, vz);
    if (nearRoad.dist < nearRoad.halfWidth + 8.5 && !getTunnelAt(vx, vz)) {
      const gravelW = smoothstep(nearRoad.halfWidth + 8.5, nearRoad.halfWidth + 1.5, nearRoad.dist);
      const shoulderColor = nearRoad.road?.kind === 'dirt' ? cSoil : cGravel;
      tmp.lerp(shoulderColor, gravelW * 0.8);
    }

    // Rock exposed smoothly by elevation OR steep slope!
    const rockByAlt = smoothstep(24, 54, y) * (1 - canyonWeight * 0.6);
    const rockBySlope = smoothstep(0.08, 0.28, slope);
    const rockWeight = clamp(Math.max(rockByAlt, rockBySlope), 0, 1);
    if (rockWeight > 0) {
      const rockCol = canyonWeight > 0.35 ? cCanyon.clone().lerp(cRock, 0.35) : cRock;
      tmp.lerp(rockCol, rockWeight * 0.92);
    }

    // Alpine Snow on Frost Peak (attenuated slightly on sheer vertical rock cliffs)
    const snowWeight = smoothstep(64, 92, y) * (1 - smoothstep(0.32, 0.55, slope) * 0.65);
    if (snowWeight > 0) {
      tmp.lerp(cSnow, snowWeight * 0.92);
    }

    // Sand & Coastal Transition
    const lowBeachW = smoothstep(3.4, -0.4, y);
    const sunsetSandW = smoothstep(330, 140, dBeach) * smoothstep(9.0, 2.5, y);
    const lakeSandW = smoothstep(CRYSTAL_LAKE_RADIUS + 42, CRYSTAL_LAKE_RADIUS - 5, dLake);
    const sandW = clamp(Math.max(lowBeachW, sunsetSandW, lakeSandW), 0, 1);
    if (sandW > 0) {
      tmp.lerp(cSand, sandW * 0.86);
    }

    // Mud & Wet Ground around River, Stream, Swamp, Underwater, and Puddles
    const riverBankW = vz > 860 && vz < 3820 ? smoothstep(62, 26, rDist) : 0;
    const streamBankW = smoothstep(28, 10, gStreamDist);
    const swampW = smoothstep(SWAMP_SPEC.radius + 32, SWAMP_SPEC.radius * 0.45, dSwamp);
    const submergedW = smoothstep(0.3, -2.5, y);
    const mudW = clamp(Math.max(swampW, submergedW, riverBankW * 0.72, streamBankW * 0.68), 0, 1);
    if (mudW > 0) {
      tmp.lerp(cMud, mudW * 0.85);
    }

    // Wetness sheen darkening near water edge & natural puddle pockets
    const puddleW = getPuddleIntensityAt(vx, vz, y);
    const wetEdge = clamp(Math.max(puddleW * 0.65, smoothstep(WATER_LEVEL_Y + 2.0, WATER_LEVEL_Y + 0.1, y) * 0.35), 0, 0.7);
    if (wetEdge > 0) {
      tmp.lerp(cWetDark, wetEdge);
    }

    // Subtle Ambient Occlusion in gorges, valleys & crevices
    const ao = clamp(0.84 + y * 0.006 - slope * 0.14, 0.72, 1.0);
    colors[i * 3] = tmp.r * ao;
    colors[i * 3 + 1] = tmp.g * ao;
    colors[i * 3 + 2] = tmp.b * ao;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function zInValleyStream(z: number): boolean {
  return z >= 2540 && z <= 3450;
}

function buildRoadRibbonGeometry(road: RoadSegment): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = road.width * 0.5;
  const sampleStep = 10; // High density so switchbacks & hills sit flush with contour

  const sampled: Array<{ x: number; z: number; nx: number; nz: number }> = [];
  for (let i = 0; i < road.points.length - 1; i++) {
    const a = road.points[i];
    const b = road.points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(segLen / sampleStep));
    const dx = (b.x - a.x) / Math.max(1, segLen);
    const dz = (b.z - a.z) / Math.max(1, segLen);
    const nx = -dz;
    const nz = dx;

    for (let s = 0; s <= (i === road.points.length - 2 ? steps : steps - 1); s++) {
      const t = s / steps;
      sampled.push({
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        nx,
        nz,
      });
    }
  }

  let accumDist = 0;
  for (let i = 0; i < sampled.length; i++) {
    const p = sampled[i];
    if (i > 0) {
      accumDist += Math.hypot(p.x - sampled[i - 1].x, p.z - sampled[i - 1].z);
    }
    const lx = p.x - p.nx * halfW;
    const lz = p.z - p.nz * halfW;
    const rx = p.x + p.nx * halfW;
    const rz = p.z + p.nz * halfW;

    const tun = getTunnelAt(p.x, p.z);
    let roadY: number;
    if (tun) {
      roadY = tun.floorY + 0.14;
    } else {
      const ly = walkableHeightAt(lx, lz);
      const ry = walkableHeightAt(rx, rz);
      const cy = walkableHeightAt(p.x, p.z);
      roadY = Math.max(cy, (ly + ry) * 0.5) + 0.16;
    }

    positions.push(lx, roadY, lz, rx, roadY, rz);
    uvs.push(0, accumDist * 0.05, 1, accumDist * 0.05);

    if (i > 0) {
      const base = (i - 1) * 2;
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildIslandWorld3D(
  mapEngine: MapLocationEngine,
  renderer: THREE.WebGLRenderer,
  gfx?: GraphicsSettings,
): World3DContext {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const worldGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const buildingBundles: BuildingMeshBundle[] = [];
  const lodNodes: THREE.LOD[] = [];
  const beaconLights: THREE.Mesh[] = [];
  const wallColliders: THREE.Box3[] = [];
  const chunks: WorldChunkNode[] = [];
  const chunkMap = new Map<string, WorldChunkNode>();

  // 1. Shared Seamless Organic PBR Terrain Material
  const terrainTex = createOrganicTerrainTexture(maxAniso, gfx?.textureCompression ?? true);
  terrainTex.repeat.set(20, 20);
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainTex,
    roughness: 0.9,
    metalness: 0.03,
  });
  disposables.push(terrainTex, terrainMat);

  // Outer Ocean Floor Skirt beyond 4000x4000m
  const oceanSkirtGeo = new THREE.PlaneGeometry(7600, 7600, 12, 12);
  oceanSkirtGeo.rotateX(-Math.PI / 2);
  oceanSkirtGeo.translate(2000, -7.8, 2000);
  const oceanSkirtMat = new THREE.MeshStandardMaterial({ color: 0x162b38, roughness: 0.95 });
  const oceanSkirt = new THREE.Mesh(oceanSkirtGeo, oceanSkirtMat);
  worldGroup.add(oceanSkirt);
  disposables.push(oceanSkirtGeo, oceanSkirtMat);

  // 2. Main Water Surface (Ocean, Crystal Lake, River & Tributary Creek)
  const waterGeo = new THREE.PlaneGeometry(7200, 7200, 40, 40);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.translate(2000, WATER_LEVEL_Y, 2000);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b5e7a,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.86,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 2b. Shadow Forest Swamp / Marsh Basin Water Plane (Rawa)
  const swampGeo = new THREE.CircleGeometry(SWAMP_SPEC.radius, 28);
  swampGeo.rotateX(-Math.PI / 2);
  swampGeo.translate(SWAMP_SPEC.cx, SWAMP_SPEC.waterY, SWAMP_SPEC.cz);
  const swampMat = new THREE.MeshPhysicalMaterial({
    color: 0x264638,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.55,
    transparent: true,
    opacity: 0.88,
  });
  const swampMesh = new THREE.Mesh(swampGeo, swampMat);
  swampMesh.receiveShadow = true;
  worldGroup.add(swampMesh);
  disposables.push(swampGeo, swampMat);

  // 2c. Frost Peak Headwater Stream + 3D Cascading Waterfall & Plunge Mist
  const waterfallTex = createWaterfallTexture();
  waterfallTex.repeat.set(1, 2);
  const waterfallMat = new THREE.MeshStandardMaterial({
    map: waterfallTex,
    color: 0xe0f2fe,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  // Upper stream plane leading into waterfall lip
  const upperStreamPos: number[] = [];
  const upperStreamUv: number[] = [];
  const upperStreamIdx: number[] = [];
  const streamSteps = 10;
  for (let i = 0; i <= streamSteps; i++) {
    const z = lerpNum(865, WATERFALL_SPEC.topZ, i / streamSteps);
    const cx = riverCenterXAtZ(z);
    const y = lerpNum(23.5, WATERFALL_SPEC.topY - 0.5, i / streamSteps);
    const hw = 16;
    upperStreamPos.push(cx - hw, y, z, cx + hw, y, z);
    upperStreamUv.push(0, i * 0.25, 1, i * 0.25);
    if (i > 0) {
      const b = (i - 1) * 2;
      upperStreamIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const upperStreamGeo = new THREE.BufferGeometry();
  upperStreamGeo.setAttribute('position', new THREE.Float32BufferAttribute(upperStreamPos, 3));
  upperStreamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(upperStreamUv, 2));
  upperStreamGeo.setIndex(upperStreamIdx);
  upperStreamGeo.computeVertexNormals();
  const upperStreamMesh = new THREE.Mesh(upperStreamGeo, waterfallMat);
  worldGroup.add(upperStreamMesh);

  // Curved cascading waterfall curtain
  const wfPos: number[] = [];
  const wfUv: number[] = [];
  const wfIdx: number[] = [];
  const wfRows = 12;
  for (let i = 0; i <= wfRows; i++) {
    const t = i / wfRows;
    const z = lerpNum(WATERFALL_SPEC.topZ, WATERFALL_SPEC.bottomZ, t);
    const cx = riverCenterXAtZ(z);
    // Parabolic drop arc
    const y = lerpNum(WATERFALL_SPEC.topY - 0.4, WATERFALL_SPEC.bottomY - 0.3, t * t * (2 - t * 0.75));
    const hw = WATERFALL_SPEC.width * (0.48 + t * 0.14);
    wfPos.push(cx - hw, y, z, cx + hw, y, z);
    wfUv.push(0, t * 2.2, 1, t * 2.2);
    if (i > 0) {
      const b = (i - 1) * 2;
      wfIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const wfGeo = new THREE.BufferGeometry();
  wfGeo.setAttribute('position', new THREE.Float32BufferAttribute(wfPos, 3));
  wfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wfUv, 2));
  wfGeo.setIndex(wfIdx);
  wfGeo.computeVertexNormals();
  const wfMesh = new THREE.Mesh(wfGeo, waterfallMat);
  worldGroup.add(wfMesh);

  // Rising spray mist puffs at plunge pool
  const waterfallMist = new THREE.Group();
  const mistGeo = new THREE.SphereGeometry(5.5, 8, 8);
  const mistMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    roughness: 1.0,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const plungeCx = riverCenterXAtZ(WATERFALL_SPEC.bottomZ);
  for (let m = 0; m < 8; m++) {
    const puff = new THREE.Mesh(mistGeo, mistMat);
    puff.position.set(plungeCx + (m - 3.5) * 4.5, WATERFALL_SPEC.bottomY + 1.5 + (m % 3) * 1.4, WATERFALL_SPEC.bottomZ - 2 + (m % 2) * 5);
    puff.scale.set(1.3, 0.7, 1.2);
    waterfallMist.add(puff);
  }
  worldGroup.add(waterfallMist);
  disposables.push(waterfallTex, waterfallMat, upperStreamGeo, wfGeo, mistGeo, mistMat);

  // 3. Build 8x8 (500m x 500m) Terrain Chunks with Higher-Resolution LOD
  for (let cx = 0; cx < CHUNK_GRID_COUNT; cx++) {
    for (let cz = 0; cz < CHUNK_GRID_COUNT; cz++) {
      const cGroup = new THREE.Group();
      const terrainLod = new THREE.LOD();
      const highGeo = buildTerrainChunkGeo(cx, cz, 32);
      const lowGeo = buildTerrainChunkGeo(cx, cz, 12);
      const highMesh = new THREE.Mesh(highGeo, terrainMat);
      highMesh.receiveShadow = true;
      const lowMesh = new THREE.Mesh(lowGeo, terrainMat);
      lowMesh.receiveShadow = true;

      terrainLod.addLevel(highMesh, 0);
      terrainLod.addLevel(lowMesh, 980);
      terrainLod.position.set(cx * CHUNK_SIZE_METERS + 250, 0, cz * CHUNK_SIZE_METERS + 250);
      highMesh.position.set(-(cx * CHUNK_SIZE_METERS + 250), 0, -(cz * CHUNK_SIZE_METERS + 250));
      lowMesh.position.set(-(cx * CHUNK_SIZE_METERS + 250), 0, -(cz * CHUNK_SIZE_METERS + 250));

      cGroup.add(terrainLod);
      lodNodes.push(terrainLod);
      disposables.push(highGeo, lowGeo);

      const foliageGroup = new THREE.Group();
      cGroup.add(foliageGroup);
      worldGroup.add(cGroup);

      const node: WorldChunkNode = {
        cx,
        cz,
        centerX: cx * CHUNK_SIZE_METERS + CHUNK_SIZE_METERS * 0.5,
        centerZ: cz * CHUNK_SIZE_METERS + CHUNK_SIZE_METERS * 0.5,
        group: cGroup,
        terrainLod,
        foliageGroup,
        grassInst: null,
        tallGrassInst: null,
        bushInst: null,
        fernInst: null,
        puddleInst: null,
      };
      chunks.push(node);
      chunkMap.set(`${cx}_${cz}`, node);
    }
  }

  // 4. Interconnected Roads, Bridges, Mountain Tunnel & Sky Terminal Runway
  const asphaltTex = createGridTex('#1d242e', 'rgba(255,255,255,0.04)', 4, maxAniso);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.82,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x71583f, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1 });
  const runwayMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  disposables.push(asphaltTex, asphaltMat, mountainMat, dirtMat, runwayMat, stripeMat);

  for (const road of NAWASENA_ROADS) {
    const geo = buildRoadRibbonGeometry(road);
    const mat =
      road.kind === 'main'
        ? asphaltMat
        : road.kind === 'mountain'
          ? mountainMat
          : road.kind === 'runway'
            ? runwayMat
            : dirtMat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    disposables.push(geo);
  }

  // 4b. 3D Mountain Tunnel Vault, Stone Portals & Interior Tunnel Lamps
  const tunConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const tunLampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  disposables.push(tunConcreteMat, tunLampMat);

  for (const tun of NAWASENA_TUNNELS) {
    const dx = tun.end.x - tun.start.x;
    const dz = tun.end.z - tun.start.z;
    const len = Math.hypot(dx, dz);
    const angleY = Math.atan2(dx, dz);
    const midX = (tun.start.x + tun.end.x) * 0.5;
    const midZ = (tun.start.z + tun.end.z) * 0.5;
    const midY = (tun.startFloorY + tun.endFloorY) * 0.5;
    const slopePitch = Math.atan2(tun.endFloorY - tun.startFloorY, len);

    const tunGrp = new THREE.Group();
    tunGrp.position.set(midX, midY, midZ);
    tunGrp.rotation.y = angleY;

    const pitchGrp = new THREE.Group();
    pitchGrp.rotation.x = -slopePitch;
    tunGrp.add(pitchGrp);

    // Arched roof tunnel shell spanning length
    const archGeo = new THREE.CylinderGeometry(
      tun.width * 0.52,
      tun.width * 0.52,
      len + 4,
      16,
      1,
      true,
      0,
      Math.PI,
    );
    archGeo.rotateZ(Math.PI * 0.5);
    archGeo.rotateY(Math.PI * 0.5);
    const archMesh = new THREE.Mesh(archGeo, tunConcreteMat);
    archMesh.position.y = tun.clearanceHeight * 0.5;
    archMesh.scale.set(1, (tun.clearanceHeight * 0.5) / (tun.width * 0.52), 1);
    archMesh.receiveShadow = true;
    pitchGrp.add(archMesh);

    // Tunnel side walls + curb + glowing ceiling lights
    const sideWallGeo = new THREE.BoxGeometry(1.1, tun.clearanceHeight * 0.55, len + 4);
    for (const sx of [-tun.width * 0.52, tun.width * 0.52]) {
      const sw = new THREE.Mesh(sideWallGeo, tunConcreteMat);
      sw.position.set(sx, tun.clearanceHeight * 0.275, 0);
      pitchGrp.add(sw);
    }

    const lampGeo = new THREE.BoxGeometry(1.8, 0.3, 2.2);
    for (let lz = -len * 0.4; lz <= len * 0.4; lz += 22) {
      const lamp = new THREE.Mesh(lampGeo, tunLampMat);
      lamp.position.set(0, tun.clearanceHeight - 0.6, lz);
      pitchGrp.add(lamp);
    }

    worldGroup.add(tunGrp);
    disposables.push(archGeo, sideWallGeo, lampGeo);
  }

  // Runway Center Stripes at Sky Terminal
  const rStripeGeo = new THREE.BoxGeometry(16, 0.08, 1.4);
  for (let rx = 1475; rx <= 2015; rx += 36) {
    const sy = walkableHeightAt(rx, 3360) + 0.22;
    const stripe = new THREE.Mesh(rStripeGeo, stripeMat);
    stripe.position.set(rx, sy, 3360);
    worldGroup.add(stripe);
  }
  disposables.push(rStripeGeo);

  // 3D Bridges across River, Tributary Creek & Crystal Lake
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75, metalness: 0.25 });
  const bridgeSteelMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.65 });
  disposables.push(bridgeDeckMat, bridgeSteelMat);

  for (const br of NAWASENA_BRIDGES) {
    const grp = new THREE.Group();
    grp.position.set(br.cx, 0, br.cz);
    grp.rotation.y = br.angleY;

    const deckGeo = new THREE.BoxGeometry(br.length, 0.9, br.width);
    const deck = new THREE.Mesh(deckGeo, bridgeDeckMat);
    deck.position.y = br.deckY - 0.4;
    deck.castShadow = true;
    deck.receiveShadow = true;
    grp.add(deck);

    const railGeo = new THREE.BoxGeometry(br.length, 1.5, 0.7);
    for (const sz of [-br.width * 0.47, br.width * 0.47]) {
      const rail = new THREE.Mesh(railGeo, bridgeSteelMat);
      rail.position.set(0, br.deckY + 0.75, sz);
      rail.castShadow = true;
      grp.add(rail);
    }

    const pillarGeo = new THREE.CylinderGeometry(1.3, 1.6, 12, 10);
    for (let px = -br.length * 0.38; px <= br.length * 0.38; px += br.length * 0.38) {
      for (const pz of [-br.width * 0.36, br.width * 0.36]) {
        const p = new THREE.Mesh(pillarGeo, bridgeDeckMat);
        p.position.set(px, br.deckY - 6.2, pz);
        grp.add(p);
      }
    }
    worldGroup.add(grp);
    disposables.push(deckGeo, railGeo, pillarGeo);
  }

  // 5. All 10 Enterable Multi-Floor Building Archetypes with Hillside Foundation Plinths & Door Ramps
  const floorTex = createGridTex('#414754', 'rgba(15,23,42,0.28)', 6, maxAniso);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.08 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x3f444d, roughness: 0.92, metalness: 0.05 });
  const stairMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.82, metalness: 0.15 });
  const propWoodMat = new THREE.MeshStandardMaterial({ color: 0x78573a, roughness: 0.8 });
  const propCrateMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.72, metalness: 0.2 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.58, metalness: 0.22 });
  const glassWinMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.78,
    transparent: true,
    opacity: 0.58,
  });
  const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.35 });
  const steelMastMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.72 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const obsDomeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.35 });
  disposables.push(
    floorTex,
    floorMat,
    plinthMat,
    stairMat,
    propWoodMat,
    propCrateMat,
    doorMat,
    glassWinMat,
    redCrossMat,
    steelMastMat,
    beaconMat,
    obsDomeMat,
  );

  for (const b of mapEngine.buildings) {
    const baseY = walkableHeightAt(b.cx, b.cz);
    const totalWallH = b.floors * b.floorHeight;
    const bGrp = new THREE.Group();
    const interiorGroup = new THREE.Group();
    bGrp.add(interiorGroup);

    const wallMat = new THREE.MeshStandardMaterial({
      color: b.wallColor,
      roughness: 0.78,
      metalness: b.archetype === 'Gudang' || b.archetype === 'Pabrik' ? 0.32 : 0.08,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: b.roofColor,
      roughness: 0.68,
      metalness: 0.2,
      transparent: true,
      opacity: 1.0,
    });
    disposables.push(wallMat, roofMat);

    // Deep Concrete Foundation Plinth so buildings never hover on hillsides
    const plinthGeo = new THREE.BoxGeometry(b.width + 0.9, 6.5, b.depth + 0.9);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(b.cx, baseY - 3.15, b.cz);
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    bGrp.add(plinth);
    disposables.push(plinthGeo);

    // Doorway Entry Ramp/Steps linking sloped streets smoothly to building threshold
    const doorCenterX = b.door.hingeX + b.door.width * 0.5;
    const outerStepY = walkableHeightAt(doorCenterX, b.door.hingeZ + 4.4);
    const rampRise = baseY + 0.25 - outerStepY;
    const rampLen = 4.4;
    const rampSlope = Math.atan2(rampRise, rampLen);
    const rampGeo = new THREE.BoxGeometry(b.door.width + 2.2, 2.2, Math.hypot(rampLen, rampRise) + 0.4);
    const rampMesh = new THREE.Mesh(rampGeo, plinthMat);
    rampMesh.position.set(doorCenterX, (baseY + 0.25 + outerStepY) * 0.5 - 1.05, b.door.hingeZ + rampLen * 0.5);
    rampMesh.rotation.x = rampSlope;
    rampMesh.receiveShadow = true;
    bGrp.add(rampMesh);
    disposables.push(rampGeo);

    // Ground Floor Slab
    const gSlabGeo = new THREE.BoxGeometry(b.width, 0.36, b.depth);
    const gSlab = new THREE.Mesh(gSlabGeo, floorMat);
    gSlab.position.set(b.cx, baseY + 0.18, b.cz);
    gSlab.receiveShadow = true;
    bGrp.add(gSlab);
    disposables.push(gSlabGeo);

    // Upper Floor Slabs (with stairwell cutout on the West side when stairs exist)
    if (b.floors > 1) {
      const upperFloorW = b.width - 7.0;
      const uGeo = new THREE.BoxGeometry(Math.max(4, upperFloorW), 0.32, b.depth - 1.4);
      for (let f = 1; f < b.floors; f++) {
        const uSlab = new THREE.Mesh(uGeo, floorMat);
        uSlab.position.set(b.cx + 3.2, baseY + f * b.floorHeight, b.cz);
        uSlab.receiveShadow = true;
        uSlab.castShadow = true;
        interiorGroup.add(uSlab);
      }
      disposables.push(uGeo);
    }

    // 3D Staircase (Tangga) connecting every floor
    if (b.staircase && b.floors > 1) {
      const st = b.staircase;
      const stW = st.xMax - st.xMin;
      const stLen = st.zMax - st.zMin;
      const stepsPerFloor = 10;
      const stepGeo = new THREE.BoxGeometry(stW, 0.34, stLen / stepsPerFloor + 0.15);
      for (let f = 0; f < b.floors - 1; f++) {
        const fBaseY = baseY + 0.25 + f * b.floorHeight;
        for (let s = 0; s < stepsPerFloor; s++) {
          const t = (s + 0.5) / stepsPerFloor;
          const step = new THREE.Mesh(stepGeo, stairMat);
          step.position.set((st.xMin + st.xMax) * 0.5, fBaseY + t * b.floorHeight, st.zMax - t * stLen);
          step.castShadow = true;
          step.receiveShadow = true;
          interiorGroup.add(step);
        }
      }
      disposables.push(stepGeo);
    }

    // Solid Perimeter Walls + Doorway + Window Cutouts
    for (const w of b.walls) {
      const isBackOrSide = w.id.endsWith('_back') || w.id.endsWith('_left') || w.id.endsWith('_right');
      if (isBackOrSide && b.archetype !== 'Menara Komunikasi') {
        const sillH = 1.35;
        const winH = 1.65;
        const sillGeo = new THREE.BoxGeometry(w.halfW * 2, sillH, w.halfD * 2);
        const sill = new THREE.Mesh(sillGeo, wallMat);
        sill.position.set(w.cx, baseY + sillH * 0.5, w.cz);
        sill.castShadow = true;
        sill.receiveShadow = true;
        bGrp.add(sill);

        const winGeo = new THREE.BoxGeometry(w.halfW * 1.96, winH, w.halfD * 0.45);
        const win = new THREE.Mesh(winGeo, glassWinMat);
        win.position.set(w.cx, baseY + sillH + winH * 0.5, w.cz);
        bGrp.add(win);

        const upperH = Math.max(1.0, totalWallH - (sillH + winH));
        const upperGeo = new THREE.BoxGeometry(w.halfW * 2, upperH, w.halfD * 2);
        const upper = new THREE.Mesh(upperGeo, wallMat);
        upper.position.set(w.cx, baseY + sillH + winH + upperH * 0.5, w.cz);
        upper.castShadow = true;
        upper.receiveShadow = true;
        bGrp.add(upper);

        disposables.push(sillGeo, winGeo, upperGeo);
      } else {
        const wGeo = new THREE.BoxGeometry(w.halfW * 2, totalWallH, w.halfD * 2);
        const wMesh = new THREE.Mesh(wGeo, wallMat);
        wMesh.position.set(w.cx, baseY + totalWallH * 0.5, w.cz);
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;
        bGrp.add(wMesh);
        disposables.push(wGeo);
      }

      wallColliders.push(
        new THREE.Box3(
          new THREE.Vector3(w.cx - w.halfW, baseY, w.cz - w.halfD),
          new THREE.Vector3(w.cx + w.halfW, baseY + totalWallH, w.cz + w.halfD),
        ),
      );
    }

    if (b.floors >= 2) {
      const bandGeo = new THREE.BoxGeometry(b.width + 0.3, 1.5, b.depth + 0.3);
      for (let f = 1; f < b.floors; f++) {
        const band = new THREE.Mesh(bandGeo, glassWinMat);
        band.position.set(b.cx, baseY + f * b.floorHeight + 2.2, b.cz);
        bGrp.add(band);
      }
      disposables.push(bandGeo);
    }

    for (const p of b.interiorProps) {
      const pH = p.id.endsWith('_table') ? 1.8 : 2.1;
      const pGeo = new THREE.BoxGeometry(p.halfW * 2, pH, p.halfD * 2);
      const pMesh = new THREE.Mesh(pGeo, p.id.endsWith('_table') ? propWoodMat : propCrateMat);
      pMesh.position.set(p.cx, baseY + pH * 0.5 + 0.3, p.cz);
      pMesh.castShadow = true;
      pMesh.receiveShadow = true;
      interiorGroup.add(pMesh);
      disposables.push(pGeo);
    }

    const doorPivot = new THREE.Group();
    doorPivot.position.set(b.door.hingeX, baseY + 0.25, b.door.hingeZ);
    const doorH = Math.min(4.2, b.floorHeight - 0.5);
    const doorGeo = new THREE.BoxGeometry(b.door.width, doorH, 0.5);
    const doorMesh = new THREE.Mesh(doorGeo, doorMat);
    doorMesh.position.set(b.door.width * 0.5, doorH * 0.5, 0);
    doorMesh.castShadow = true;
    doorPivot.add(doorMesh);
    bGrp.add(doorPivot);
    disposables.push(doorGeo);

    const transH = Math.max(0.5, totalWallH - doorH);
    const transGeo = new THREE.BoxGeometry(b.door.width, transH, 1.35);
    const trans = new THREE.Mesh(transGeo, wallMat);
    trans.position.set(b.door.hingeX + b.door.width * 0.5, baseY + doorH + transH * 0.5, b.door.hingeZ);
    bGrp.add(trans);
    disposables.push(transGeo);

    let roofMesh: THREE.Mesh;
    if (b.archetype === 'Rumah Kecil' || b.archetype === 'Rumah Besar' || b.archetype === 'Sekolah') {
      const roofGeo = new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.74, 3.8, 4);
      roofGeo.rotateY(Math.PI * 0.25);
      roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.position.set(b.cx, baseY + totalWallH + 1.9, b.cz);
      disposables.push(roofGeo);
    } else {
      const roofGeo = new THREE.BoxGeometry(b.width + 1.2, 0.85, b.depth + 1.2);
      roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.position.set(b.cx, baseY + totalWallH + 0.42, b.cz);
      disposables.push(roofGeo);
    }
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    bGrp.add(roofMesh);

    if (b.archetype === 'Rumah Sakit') {
      const hBarGeo = new THREE.BoxGeometry(5.5, 1.2, 0.4);
      const vBarGeo = new THREE.BoxGeometry(1.2, 5.5, 0.4);
      const hBar = new THREE.Mesh(hBarGeo, redCrossMat);
      const vBar = new THREE.Mesh(vBarGeo, redCrossMat);
      hBar.position.set(b.cx, baseY + totalWallH - 1.8, b.cz + b.depth * 0.5 + 0.75);
      vBar.position.set(b.cx, baseY + totalWallH - 1.8, b.cz + b.depth * 0.5 + 0.75);
      bGrp.add(hBar, vBar);
      disposables.push(hBarGeo, vBarGeo);
    } else if (b.archetype === 'Pabrik') {
      const stackGeo = new THREE.CylinderGeometry(1.4, 2.0, 14, 10);
      for (const sx of [-b.width * 0.28, b.width * 0.28]) {
        const st = new THREE.Mesh(stackGeo, steelMastMat);
        st.position.set(b.cx + sx, baseY + totalWallH + 7, b.cz - b.depth * 0.25);
        st.castShadow = true;
        bGrp.add(st);
      }
      disposables.push(stackGeo);
    } else if (b.archetype === 'Menara Komunikasi') {
      const mastGeo = new THREE.CylinderGeometry(0.6, 2.6, 28, 6);
      const mast = new THREE.Mesh(mastGeo, steelMastMat);
      mast.position.set(b.cx, baseY + totalWallH + 14, b.cz);
      mast.castShadow = true;
      const dishGeo = new THREE.CylinderGeometry(3.2, 0.5, 1.2, 12);
      const dish = new THREE.Mesh(dishGeo, obsDomeMat);
      dish.position.set(b.cx, baseY + totalWallH + 22, b.cz + 1.5);
      dish.rotation.x = 0.7;
      const beaconGeo = new THREE.SphereGeometry(0.65, 8, 8);
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(b.cx, baseY + totalWallH + 28.5, b.cz);
      bGrp.add(mast, dish, beacon);
      beaconLights.push(beacon);
      disposables.push(mastGeo, dishGeo, beaconGeo);
    } else if (b.id === 'er_obs') {
      const domeGeo = new THREE.SphereGeometry(b.width * 0.36, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
      const dome = new THREE.Mesh(domeGeo, obsDomeMat);
      dome.position.set(b.cx, baseY + totalWallH + 0.8, b.cz);
      dome.castShadow = true;
      bGrp.add(dome);
      disposables.push(domeGeo);
    }

    const chunkX = clamp(Math.floor(b.cx / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);
    const chunkZ = clamp(Math.floor(b.cz / CHUNK_SIZE_METERS), 0, CHUNK_GRID_COUNT - 1);
    const targetChunk = chunkMap.get(`${chunkX}_${chunkZ}`)?.group ?? worldGroup;
    targetChunk.add(bGrp);
    buildingBundles.push({ building: b, chunkX, chunkZ, group: bGrp, interiorGroup, roofMesh, roofMat, doorPivot, baseY });
  }

  // 6. Location-Specific Landmarks
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x6e4e32, roughness: 0.88 });
  const shipHullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.38 });
  const shipCabinMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.15 });
  const shipRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65, metalness: 0.25 });
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.6 });
  const helipadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
  disposables.push(pierMat, shipHullMat, shipCabinMat, shipRedMat, craneMat, helipadMat);

  const pierGeo = new THREE.BoxGeometry(40, 1.4, 240);
  for (const px of [2890, 3210]) {
    const pier = new THREE.Mesh(pierGeo, pierMat);
    pier.position.set(px, 1.25, 3530);
    pier.receiveShadow = true;
    pier.castShadow = true;
    (chunkMap.get('5_6')?.group ?? worldGroup).add(pier);
  }
  disposables.push(pierGeo);

  const craneColGeo = new THREE.BoxGeometry(2.5, 28, 2.5);
  const craneBoomGeo = new THREE.BoxGeometry(36, 2.2, 3.2);
  for (const [kx, kz] of [
    [2915, 3425],
    [3195, 3425],
  ]) {
    const cGrp = new THREE.Group();
    const gy = walkableHeightAt(kx, kz);
    cGrp.position.set(kx, gy, kz);
    const leg = new THREE.Mesh(craneColGeo, craneMat);
    leg.position.y = 14;
    const boom = new THREE.Mesh(craneBoomGeo, craneMat);
    boom.position.set(0, 27, 8);
    boom.rotation.y = Math.PI * 0.5;
    cGrp.add(leg, boom);
    (chunkMap.get('5_6')?.group ?? worldGroup).add(cGrp);
  }
  disposables.push(craneColGeo, craneBoomGeo);

  const heliGeo = new THREE.CylinderGeometry(18, 18, 0.35, 24);
  const heliY = walkableHeightAt(2460, 1660);
  const heli = new THREE.Mesh(heliGeo, helipadMat);
  heli.position.set(2460, heliY + 0.18, 1660);
  heli.receiveShadow = true;
  (chunkMap.get('4_3')?.group ?? worldGroup).add(heli);
  disposables.push(heliGeo);

  // Props (Ships, Shipping Containers, Industrial Tanks)
  for (const prop of mapEngine.props) {
    if (prop.kind === 'tree') continue;
    const cKey = `${clamp(Math.floor(prop.cx / CHUNK_SIZE_METERS), 0, 7)}_${clamp(Math.floor(prop.cz / CHUNK_SIZE_METERS), 0, 7)}`;
    const parent = chunkMap.get(cKey)?.group ?? worldGroup;

    if (prop.kind === 'ship') {
      const shipGrp = new THREE.Group();
      shipGrp.position.set(prop.cx, WATER_LEVEL_Y + 3.0, prop.cz);
      const hullGeo = new THREE.BoxGeometry(prop.halfW * 2, 8.5, prop.halfD * 2);
      const hull = new THREE.Mesh(hullGeo, shipHullMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      const trimGeo = new THREE.BoxGeometry(prop.halfW * 2 + 0.6, 2.4, prop.halfD * 2 + 0.6);
      const trim = new THREE.Mesh(trimGeo, shipRedMat);
      trim.position.y = -3.2;
      const bridgeGeo = new THREE.BoxGeometry(prop.halfW * 1.45, 13, 18);
      const bridge = new THREE.Mesh(bridgeGeo, shipCabinMat);
      bridge.position.set(0, 10, -prop.halfD + 16);
      bridge.castShadow = true;
      shipGrp.add(hull, trim, bridge);
      parent.add(shipGrp);
      disposables.push(hullGeo, trimGeo, bridgeGeo);
    } else if (prop.kind === 'container') {
      const baseY = walkableHeightAt(prop.cx, prop.cz);
      const cTex = createContainerTex(prop.color, maxAniso);
      const cMat = new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.6, metalness: 0.42 });
      const cGeo = new THREE.BoxGeometry(prop.halfW * 2, 5.6, prop.halfD * 2);
      const cMesh = new THREE.Mesh(cGeo, cMat);
      cMesh.position.set(prop.cx, baseY + 2.8, prop.cz);
      cMesh.castShadow = true;
      cMesh.receiveShadow = true;
      parent.add(cMesh);
      wallColliders.push(
        new THREE.Box3(
          new THREE.Vector3(prop.cx - prop.halfW, baseY, prop.cz - prop.halfD),
          new THREE.Vector3(prop.cx + prop.halfW, baseY + 5.6, prop.cz + prop.halfD),
        ),
      );
      disposables.push(cTex, cMat, cGeo);
    } else if (prop.kind === 'tank') {
      const baseY = walkableHeightAt(prop.cx, prop.cz);
      const tGeo = new THREE.CylinderGeometry(prop.halfW, prop.halfW, 14, 16);
      const tMesh = new THREE.Mesh(tGeo, steelMastMat);
      tMesh.position.set(prop.cx, baseY + 7, prop.cz);
      tMesh.castShadow = true;
      tMesh.receiveShadow = true;
      parent.add(tMesh);
      wallColliders.push(
        new THREE.Box3(
          new THREE.Vector3(prop.cx - prop.halfW, baseY, prop.cz - prop.halfD),
          new THREE.Vector3(prop.cx + prop.halfW, baseY + 14, prop.cz + prop.halfD),
        ),
      );
      disposables.push(tGeo);
    }
  }

  // 7. Varied Biome Trees with Visible Root Flares & 3-Tier LOD
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d24, roughness: 0.92 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.84 });
  const leafBrightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.78 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.88 });

  const trunkGeo = new THREE.CylinderGeometry(0.58, 0.96, 6.4, 7);
  const rootFlareGeo = new THREE.ConeGeometry(1.75, 2.2, 5); // Visible tree roots flared into sloped ground
  const cone1Geo = new THREE.ConeGeometry(4.5, 7.5, 8);
  const cone2Geo = new THREE.ConeGeometry(3.2, 5.8, 8);
  const palmCapGeo = new THREE.ConeGeometry(5.2, 2.8, 7);
  const alpineConeGeo = new THREE.ConeGeometry(3.4, 9.2, 7);
  const lowConeGeo = new THREE.ConeGeometry(4.2, 11.0, 5);
  disposables.push(
    trunkMat,
    leafDarkMat,
    leafBrightMat,
    palmLeafMat,
    pineLeafMat,
    trunkGeo,
    rootFlareGeo,
    cone1Geo,
    cone2Geo,
    palmCapGeo,
    alpineConeGeo,
    lowConeGeo,
  );

  const treeProps = mapEngine.props.filter((p) => p.kind === 'tree');
  for (let i = 0; i < treeProps.length; i++) {
    const tp = treeProps[i];
    const ty = groundHeightAt(tp.cx, tp.cz);
    if (ty < WATER_LEVEL_Y + 0.5) continue;

    const isPalm = ty < 5.2 && (tp.cz > 2900 || tp.cx < 1100);
    const isAlpine = ty > 25;
    const isTallJungle = Math.hypot(tp.cx - 2850, tp.cz - 1080) < 420 && i % 3 !== 0;

    const lod = new THREE.LOD();
    const scale = isTallJungle ? 1.15 + ((i * 31) % 45) / 100 : 0.78 + ((i * 37) % 48) / 100;
    lod.position.set(tp.cx, ty - 0.35, tp.cz);
    lod.scale.setScalar(scale);

    const highGrp = new THREE.Group();
    const tMesh = new THREE.Mesh(trunkGeo, trunkMat);
    tMesh.position.y = 3.2;
    tMesh.castShadow = true;
    highGrp.add(tMesh);

    const rootFlare = new THREE.Mesh(rootFlareGeo, trunkMat);
    rootFlare.position.y = 0.75;
    rootFlare.rotation.y = (i * 1.1) % Math.PI;
    highGrp.add(rootFlare);

    if (isPalm) {
      const cap = new THREE.Mesh(palmCapGeo, palmLeafMat);
      cap.position.y = 6.9;
      cap.castShadow = true;
      highGrp.add(cap);
    } else if (isAlpine) {
      const p1 = new THREE.Mesh(alpineConeGeo, pineLeafMat);
      p1.position.y = 6.8;
      p1.castShadow = true;
      const p2 = new THREE.Mesh(cone2Geo, pineLeafMat);
      p2.position.y = 10.6;
      p2.castShadow = true;
      highGrp.add(p1, p2);
    } else {
      const c1 = new THREE.Mesh(cone1Geo, leafDarkMat);
      c1.position.y = 7.6;
      c1.castShadow = true;
      highGrp.add(c1);
      const c2 = new THREE.Mesh(cone2Geo, leafBrightMat);
      c2.position.y = 10.8;
      c2.castShadow = true;
      highGrp.add(c2);
    }

    const lowMesh = new THREE.Mesh(lowConeGeo, isPalm ? palmLeafMat : isAlpine ? pineLeafMat : leafDarkMat);
    lowMesh.position.y = 6.2;

    lod.addLevel(highGrp, 0);
    lod.addLevel(lowMesh, 220);

    const cKey = `${clamp(Math.floor(tp.cx / CHUNK_SIZE_METERS), 0, 7)}_${clamp(Math.floor(tp.cz / CHUNK_SIZE_METERS), 0, 7)}`;
    (chunkMap.get(cKey)?.foliageGroup ?? worldGroup).add(lod);
    lodNodes.push(lod);
  }

  // 8. Chunked Instanced Large/Small Boulders, Bushes, Ferns, Short/Tall Grass & Puddles
  const rockGeo = new THREE.DodecahedronGeometry(3.2, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.05 });
  const bushGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x2e6f30, roughness: 0.88 });
  const fernGeo = new THREE.ConeGeometry(1.1, 1.85, 5);
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const grassGeo = new THREE.ConeGeometry(0.42, 1.15, 4);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.88 });
  const tallGrassGeo = new THREE.ConeGeometry(0.48, 2.35, 4);
  const tallGrassMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.88 });
  const puddleGeo = new THREE.CircleGeometry(3.4, 14);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x3b6070,
    roughness: 0.06,
    metalness: 0.45,
    transparent: true,
    opacity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(
    rockGeo,
    rockMat,
    bushGeo,
    bushMat,
    fernGeo,
    fernMat,
    grassGeo,
    grassMat,
    tallGrassGeo,
    tallGrassMat,
    puddleGeo,
    puddleMat,
  );

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (const chunk of chunks) {
    const centerY = groundHeightAt(chunk.centerX, chunk.centerZ);
    if (centerY < -6.5) continue;

    // Biome-aware density factor (Shadow Forest / Valley lush, City / Airport clean)
    const isDenseForest = Math.hypot(chunk.centerX - 2850, chunk.centerZ - 1080) < 620;
    const isUrbanCore =
      Math.hypot(chunk.centerX - 1320, chunk.centerZ - 1450) < 350 ||
      Math.hypot(chunk.centerX - 1720, chunk.centerZ - 3240) < 350;

    // 20 Small & Large Rocks/Boulders per chunk
    const rockCount = 20;
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    for (let i = 0; i < rockCount; i++) {
      const rx = chunk.cx * CHUNK_SIZE_METERS + 30 + ((i * 173 + chunk.cx * 61) % 440);
      const rz = chunk.cz * CHUNK_SIZE_METERS + 30 + ((i * 227 + chunk.cz * 83) % 440);
      const ry = groundHeightAt(rx, rz);
      const roadInfo = getNearestRoadInfo(rx, rz);
      if (ry < WATER_LEVEL_Y + 0.3 || roadInfo.dist < roadInfo.halfWidth + 4.0) {
        dummy.position.set(rx, -40, rz);
        dummy.scale.setScalar(0.01);
      } else {
        // Mix small rocks (0.4x) and large boulders (2.3x) especially near slopes & cliffs
        const slope = getTerrainSlope(rx, rz);
        const isLargeBoulder = i % 4 === 0 || slope > 0.18;
        const s = isLargeBoulder ? 1.25 + ((i * 19) % 110) / 100 : 0.4 + ((i * 23) % 55) / 100;
        dummy.position.set(rx, ry + s * 0.45, rz);
        dummy.rotation.set(i * 0.4, i * 1.1, i * 0.25);
        dummy.scale.set(s * 1.32, s * 0.78, s);
      }
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
      const inCanyon = Math.hypot(rx - 680, rz - 1680) < 420;
      const onSnow = ry > 68;
      tmpColor.setHex(inCanyon ? 0x9a3412 : onSnow ? 0x94a3b8 : i % 2 === 0 ? 0x64748b : 0x475569);
      rockInst.setColorAt(i, tmpColor);
    }
    rockInst.computeBoundingSphere();
    chunk.foliageGroup.add(rockInst);

    // Bushes (higher density in forests & hillsides)
    const bushCount = isDenseForest ? 38 : isUrbanCore ? 14 : 26;
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    for (let i = 0; i < bushCount; i++) {
      const bx = chunk.cx * CHUNK_SIZE_METERS + 25 + ((i * 149 + chunk.cx * 97) % 450);
      const bz = chunk.cz * CHUNK_SIZE_METERS + 25 + ((i * 211 + chunk.cz * 43) % 450);
      const by = groundHeightAt(bx, bz);
      const roadInfo = getNearestRoadInfo(bx, bz);
      if (by < WATER_LEVEL_Y + 0.8 || by > 58 || roadInfo.dist < roadInfo.halfWidth + 3.5) {
        dummy.position.set(bx, -40, bz);
        dummy.scale.setScalar(0.01);
      } else {
        dummy.position.set(bx, by + 0.65, bz);
        dummy.rotation.set(0, i * 0.8, 0);
        const s = 0.8 + (i % 4) * 0.24;
        dummy.scale.set(s * 1.25, s * 0.82, s);
      }
      dummy.updateMatrix();
      bushInst.setMatrixAt(i, dummy.matrix);
    }
    bushInst.computeBoundingSphere();
    chunk.foliageGroup.add(bushInst);
    chunk.bushInst = bushInst;

    // Wild Ferns / Reed Clusters (forests, slopes, swamp & riverbanks)
    const fernCount = isDenseForest ? 32 : 18;
    const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
    for (let i = 0; i < fernCount; i++) {
      const fx = chunk.cx * CHUNK_SIZE_METERS + 22 + ((i * 181 + chunk.cx * 73) % 456);
      const fz = chunk.cz * CHUNK_SIZE_METERS + 22 + ((i * 239 + chunk.cz * 59) % 456);
      const fy = groundHeightAt(fx, fz);
      const roadInfo = getNearestRoadInfo(fx, fz);
      if (fy < WATER_LEVEL_Y + 0.4 || fy > 48 || roadInfo.dist < roadInfo.halfWidth + 3.0) {
        dummy.position.set(fx, -40, fz);
        dummy.scale.setScalar(0.01);
      } else {
        dummy.position.set(fx, fy + 0.7, fz);
        dummy.rotation.set(0.25, i * 0.9, 0.15);
        const s = 0.85 + (i % 4) * 0.25;
        dummy.scale.set(s * 1.3, s, s * 1.3);
      }
      dummy.updateMatrix();
      fernInst.setMatrixAt(i, dummy.matrix);
    }
    fernInst.computeBoundingSphere();
    chunk.foliageGroup.add(fernInst);
    chunk.fernInst = fernInst;

    // Short Grass Tufts
    const grassCount = isUrbanCore ? 22 : 52;
    const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    for (let i = 0; i < grassCount; i++) {
      const gx = chunk.cx * CHUNK_SIZE_METERS + 18 + ((i * 131 + chunk.cx * 53) % 464);
      const gz = chunk.cz * CHUNK_SIZE_METERS + 18 + ((i * 263 + chunk.cz * 71) % 464);
      const gy = groundHeightAt(gx, gz);
      const roadInfo = getNearestRoadInfo(gx, gz);
      if (gy < WATER_LEVEL_Y + 0.8 || gy > 46 || roadInfo.dist < roadInfo.halfWidth + 2.5) {
        dummy.position.set(gx, -40, gz);
        dummy.scale.setScalar(0.01);
      } else {
        dummy.position.set(gx, gy + 0.42, gz);
        dummy.rotation.set(0, i * 0.6, 0);
        dummy.scale.setScalar(0.85 + (i % 5) * 0.16);
      }
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.computeBoundingSphere();
    chunk.foliageGroup.add(grassInst);
    chunk.grassInst = grassInst;

    // Tall Meadow / Riverside / Swamp Grass Blades
    const tallCount = isDenseForest ? 30 : 20;
    const tallGrassInst = new THREE.InstancedMesh(tallGrassGeo, tallGrassMat, tallCount);
    for (let i = 0; i < tallCount; i++) {
      const gx = chunk.cx * CHUNK_SIZE_METERS + 20 + ((i * 157 + chunk.cx * 47) % 460);
      const gz = chunk.cz * CHUNK_SIZE_METERS + 20 + ((i * 277 + chunk.cz * 89) % 460);
      const gy = groundHeightAt(gx, gz);
      const roadInfo = getNearestRoadInfo(gx, gz);
      if (gy < WATER_LEVEL_Y + 0.3 || gy > 36 || roadInfo.dist < roadInfo.halfWidth + 3.0) {
        dummy.position.set(gx, -40, gz);
        dummy.scale.setScalar(0.01);
      } else {
        dummy.position.set(gx, gy + 0.9, gz);
        dummy.rotation.set((i % 3 - 1) * 0.12, i * 0.75, 0);
        dummy.scale.setScalar(0.9 + (i % 4) * 0.22);
      }
      dummy.updateMatrix();
      tallGrassInst.setMatrixAt(i, dummy.matrix);
    }
    tallGrassInst.computeBoundingSphere();
    chunk.foliageGroup.add(tallGrassInst);
    chunk.tallGrassInst = tallGrassInst;

    // Reflective Wet Ground Puddles (Genangan Air) in low flat depressions
    const puddleCount = 8;
    const puddleInst = new THREE.InstancedMesh(puddleGeo, puddleMat, puddleCount);
    for (let i = 0; i < puddleCount; i++) {
      const px = chunk.cx * CHUNK_SIZE_METERS + 40 + ((i * 251 + chunk.cx * 103) % 420);
      const pz = chunk.cz * CHUNK_SIZE_METERS + 40 + ((i * 317 + chunk.cz * 67) % 420);
      const py = groundHeightAt(px, pz);
      const slope = getTerrainSlope(px, pz);
      if (py < WATER_LEVEL_Y + 0.8 || py > 24 || slope > 0.09) {
        dummy.position.set(px, -40, pz);
        dummy.scale.setScalar(0.01);
      } else {
        dummy.position.set(px, py + 0.08, pz);
        dummy.rotation.set(0, i * 1.3, 0);
        const s = 0.75 + (i % 3) * 0.45;
        dummy.scale.set(s * 1.2, 1, s * 0.85);
      }
      dummy.updateMatrix();
      puddleInst.setMatrixAt(i, dummy.matrix);
    }
    puddleInst.computeBoundingSphere();
    chunk.foliageGroup.add(puddleInst);
    chunk.puddleInst = puddleInst;
  }

  // 9. 3D Volumetric Drifting Clouds over Pulau Nawasena
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
  });
  const puffGeo = new THREE.SphereGeometry(48, 10, 8);
  disposables.push(cloudMat, puffGeo);

  for (let i = 0; i < 28; i++) {
    const cluster = new THREE.Group();
    const cx = ((i * 467) % 4400) - 200;
    const cz = ((i * 719) % 4400) - 200;
    cluster.position.set(cx, 540 + (i % 4) * 55, cz);
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set((p - 1) * 42, (p % 2) * 12, (p - 1) * 18);
      puff.scale.set(1.7, 0.55, 1.15);
      cluster.add(puff);
    }
    cloudGroup.add(cluster);
  }
  worldGroup.add(cloudGroup);

  // Collision & Tunnel-Aware Camera Ray-March Helpers
  const resolveHorizontalCollision = (x: number, z: number, radius: number) => {
    return mapEngine.resolveCollisions(x, z, Math.max(radius, PLAYER_RADIUS * 0.5));
  };

  const _camTest = new THREE.Vector3();
  const clampCameraAgainstWorld = (pivot: THREE.Vector3, desiredCam: THREE.Vector3): THREE.Vector3 => {
    const out = desiredCam.clone();
    const pivotTunnel = getTunnelAt(pivot.x, pivot.z);
    const inTunnel = Boolean(pivotTunnel && pivot.y <= pivotTunnel.roofY + 0.5);
    const steps = 10;

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      _camTest.lerpVectors(pivot, desiredCam, t);

      if (inTunnel) {
        const camTun = getTunnelAt(_camTest.x, _camTest.z);
        if (camTun) {
          out.y = clamp(out.y, camTun.floorY + 0.7, camTun.roofY - 0.85);
          continue;
        }
      }

      const minGroundY = walkableHeightAt(_camTest.x, _camTest.z, pivot.y) + 0.65;
      if (_camTest.y < minGroundY) {
        out.lerpVectors(pivot, desiredCam, Math.max(0.22, (s - 1) / steps));
        out.y = Math.max(out.y, walkableHeightAt(out.x, out.z, pivot.y) + 0.8);
        return out;
      }

      for (let i = 0; i < wallColliders.length; i++) {
        if (wallColliders[i].containsPoint(_camTest)) {
          out.lerpVectors(pivot, desiredCam, Math.max(0.22, (s - 1) / steps));
          return out;
        }
      }
    }
    return out;
  };

  // Chunk Streaming, LOD & Occlusion Culling Controller
  const updateWorldStreaming = (camX: number, camZ: number, camera: THREE.Camera, gfx: GraphicsSettings) => {
    const maxRenderDist =
      gfx.quality === 'Low' ? 880 : gfx.quality === 'Medium' ? 1350 : gfx.quality === 'High' ? 1950 : 2900;
    const foliageDist = gfx.quality === 'Low' ? 500 : gfx.quality === 'Medium' ? 780 : 1150;
    const detailFoliageDist = gfx.quality === 'Low' ? 220 : gfx.quality === 'Medium' ? 420 : 680;
    const maxRenderSq = maxRenderDist * maxRenderDist;
    const foliageSq = foliageDist * foliageDist;
    const detailSq = detailFoliageDist * detailFoliageDist;

    let activeChunks = 0;
    let culledChunks = 0;

    for (const chunk of chunks) {
      const dSq = (chunk.centerX - camX) ** 2 + (chunk.centerZ - camZ) ** 2;
      const visible = !gfx.occlusionCulling || dSq <= maxRenderSq;
      chunk.group.visible = visible;
      if (visible) {
        activeChunks++;
        chunk.terrainLod.update(camera);
        chunk.foliageGroup.visible = dSq <= foliageSq;
        if (chunk.grassInst) chunk.grassInst.visible = dSq <= detailSq;
        if (chunk.tallGrassInst) chunk.tallGrassInst.visible = dSq <= detailSq * 1.15;
        if (chunk.bushInst) chunk.bushInst.visible = dSq <= detailSq * 1.45;
        if (chunk.fernInst) chunk.fernInst.visible = dSq <= detailSq * 1.3;
        if (chunk.puddleInst) chunk.puddleInst.visible = gfx.quality !== 'Low' && dSq <= detailSq * 1.4;
      } else {
        culledChunks++;
      }
    }

    const lodScale = Math.max(0.6, gfx.lodBias);
    const interiorDistSq = (320 * lodScale) ** 2;
    for (const bundle of buildingBundles) {
      const dSq = (bundle.building.cx - camX) ** 2 + (bundle.building.cz - camZ) ** 2;
      bundle.interiorGroup.visible = !gfx.occlusionCulling || dSq <= interiorDistSq;
    }

    return { activeChunks, culledChunks };
  };

  return {
    worldGroup,
    chunks,
    buildingBundles,
    lodNodes,
    waterMesh,
    waterMat,
    swampMesh,
    waterfallTex,
    waterfallMist,
    terrainMat,
    puddleMat,
    cloudGroup,
    cloudMat,
    beaconLights,
    wallColliders,
    disposables,
    resolveHorizontalCollision,
    clampCameraAgainstWorld,
    updateWorldStreaming,
  };
}

export { NAWASENA_LOCATIONS };
