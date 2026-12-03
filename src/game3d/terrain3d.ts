// Unified facade re-exporting Pulau Nawasena 4000x4000m 3D chunked terrain, buildings & world streaming
export {
  buildIslandWorld3D,
  groundHeightAt,
  walkableHeightAt,
  getTerrainNormalAt,
  getTerrainSlope,
  getTunnelAt,
  WATER_LEVEL_Y,
  NAWASENA_LOCATIONS,
} from './nawasenaWorld3d';
export type { BuildingMeshBundle, World3DContext, WorldChunkNode } from './nawasenaWorld3d';
