using System.Collections.Generic;
using LastStand.MapLocation.Core;
using UnityEngine;

namespace LastStand.MapLocation.World
{
    public readonly struct LootAnchorPoint
    {
        public readonly RegionType Region;
        public readonly Vector3 Position;
        public readonly bool IsIndoor;

        public LootAnchorPoint(RegionType region, Vector3 position, bool isIndoor)
        {
            Region = region;
            Position = position;
            IsIndoor = isIndoor;
        }
    }

    /// <summary>
    /// Generates the 4000m x 4000m PULAU NAWASENA open-world Battle Royale map across 12 locations:
    /// Nawasena City, Black Harbor, Green Valley, Iron Base, Shadow Forest, Frost Peak,
    /// Rust Factory, Sunset Beach, Red Canyon, Sky Terminal, Crystal Lake, and Echo Ridge.
    /// </summary>
    public sealed class MapWorldGenerator : MonoBehaviour
    {
        public List<LootAnchorPoint> GeneratedLootAnchors { get; } = new();
        public List<BuildingStructure> Buildings { get; } = new();

        public void GenerateWorld(int seed = 2026)
        {
            GeneratedLootAnchors.Clear();
            Buildings.Clear();

            Random.InitState(seed);
            BuildBaseGroundAndSea();
            BuildNawasenaCity();
            BuildBlackHarbor();
            BuildGreenValleyAndSunsetBeach();
            BuildIronBaseAndRustFactory();
            BuildShadowForestFrostPeakAndEchoRidge();
            BuildSkyTerminalRedCanyonAndCrystalLake();
        }

        private void BuildBaseGroundAndSea()
        {
            var ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "PulauNawasena_TerrainBase";
            ground.layer = 8;
            ground.isStatic = true;
            ground.transform.SetParent(transform, false);
            ground.transform.position = new Vector3(2000f, 0f, 2000f);
            ground.transform.localScale = new Vector3(400f, 1f, 400f);
            ground.GetComponent<Renderer>().sharedMaterial =
                PerformanceOptimizer.GetInstancedMaterial(new Color(0.18f, 0.28f, 0.19f), 0.1f);

            var water = GameObject.CreatePrimitive(PrimitiveType.Plane);
            water.name = "Nawasena_OceanAndRiver";
            water.layer = 4;
            water.transform.SetParent(transform, false);
            water.transform.position = new Vector3(2000f, -2.2f, 2000f);
            water.transform.localScale = new Vector3(520f, 1f, 520f);
            water.GetComponent<Renderer>().sharedMaterial =
                PerformanceOptimizer.GetInstancedMaterial(new Color(0.08f, 0.28f, 0.40f), 0.72f);
        }

        private void BuildNawasenaCity()
        {
            var root = CreateRegionParent("Loc_NawasenaCity");
            Material asphalt = PerformanceOptimizer.GetInstancedMaterial(new Color(0.18f, 0.19f, 0.21f), 0.2f);
            CreateStaticSurface(root, "City_MainHighway", new Vector3(1320f, 0.06f, 1450f), new Vector3(26f, 0.08f, 700f), asphalt);
            CreateStaticSurface(root, "City_CrossAvenue", new Vector3(1320f, 0.06f, 1450f), new Vector3(700f, 0.08f, 24f), asphalt);

            SpawnBuilding(root, "City_Office_TowerA", RegionType.Kota, new Vector3(1240f, 0f, 1380f), new Vector3(24f, 4.8f, 20f), new Color(0.39f, 0.45f, 0.55f), true);
            SpawnBuilding(root, "City_Hospital_RS", RegionType.Kota, new Vector3(1410f, 0f, 1370f), new Vector3(32f, 4.8f, 22f), new Color(0.92f, 0.94f, 0.96f), true);
            SpawnBuilding(root, "City_School_SMA", RegionType.Kota, new Vector3(1240f, 0f, 1525f), new Vector3(30f, 4.6f, 18f), new Color(0.86f, 0.89f, 0.93f), true);
            SpawnBuilding(root, "City_Apartment_N", RegionType.Kota, new Vector3(1410f, 0f, 1520f), new Vector3(22f, 4.6f, 18f), new Color(0.58f, 0.64f, 0.72f), true);
            SpawnBuilding(root, "City_Shop_Plaza", RegionType.Kota, new Vector3(1320f, 0f, 1595f), new Vector3(18f, 4.8f, 14f), new Color(0.76f, 0.80f, 0.86f), false);
        }

        private void BuildBlackHarbor()
        {
            var root = CreateRegionParent("Loc_BlackHarbor");
            Material concreteDock = PerformanceOptimizer.GetInstancedMaterial(new Color(0.35f, 0.37f, 0.39f), 0.15f);
            Material woodPier = PerformanceOptimizer.GetInstancedMaterial(new Color(0.45f, 0.32f, 0.20f), 0.1f);
            Material shipHull = PerformanceOptimizer.GetInstancedMaterial(new Color(0.24f, 0.27f, 0.32f), 0.3f);

            CreateStaticSurface(root, "BlackHarbor_Apron", new Vector3(3050f, 0.15f, 3250f), new Vector3(420f, 0.3f, 280f), concreteDock);
            CreateStaticSurface(root, "BlackHarbor_PierW", new Vector3(2940f, 0.25f, 3500f), new Vector3(22f, 0.5f, 130f), woodPier);
            CreateStaticSurface(root, "BlackHarbor_PierE", new Vector3(3160f, 0.25f, 3500f), new Vector3(22f, 0.5f, 130f), woodPier);

            SpawnBuilding(root, "Harbor_Warehouse_A", RegionType.Pelabuhan, new Vector3(2920f, 0f, 3150f), new Vector3(34f, 8.2f, 22f), new Color(0.28f, 0.35f, 0.42f), false);
            SpawnBuilding(root, "Harbor_Warehouse_B", RegionType.Pelabuhan, new Vector3(3160f, 0f, 3150f), new Vector3(34f, 8.2f, 22f), new Color(0.28f, 0.35f, 0.42f), false);
            CreateCargoShip(root, "BlackHarbor_Ship_A", new Vector3(2900f, 1.2f, 3530f), shipHull);
            CreateCargoShip(root, "BlackHarbor_Ship_B", new Vector3(3200f, 1.2f, 3530f), shipHull);
        }

        private void BuildGreenValleyAndSunsetBeach()
        {
            var village = CreateRegionParent("Loc_GreenValley");
            SpawnBuilding(village, "GreenValley_RumahKecil_1", RegionType.Desa, new Vector3(920f, 0f, 2670f), new Vector3(13f, 4.4f, 11f), new Color(0.84f, 0.78f, 0.68f), false);
            SpawnBuilding(village, "GreenValley_RumahBesar_1", RegionType.Desa, new Vector3(1020f, 0f, 2740f), new Vector3(18f, 4.5f, 14f), new Color(0.86f, 0.82f, 0.74f), true);

            var beach = CreateRegionParent("Loc_SunsetBeach");
            SpawnBuilding(beach, "SunsetBeach_ResortShop", RegionType.Desa, new Vector3(790f, 0f, 3360f), new Vector3(18f, 4.6f, 13f), new Color(0.95f, 0.88f, 0.76f), false);
        }

        private void BuildIronBaseAndRustFactory()
        {
            var iron = CreateRegionParent("Loc_IronBase");
            SpawnBuilding(iron, "IronBase_Armory", RegionType.Kota, new Vector3(2400f, 0f, 1610f), new Vector3(30f, 7.6f, 20f), new Color(0.35f, 0.40f, 0.46f), false);
            SpawnBuilding(iron, "IronBase_CommsTower", RegionType.Kota, new Vector3(2530f, 0f, 1660f), new Vector3(12f, 4.6f, 12f), new Color(0.30f, 0.35f, 0.42f), true);

            var factory = CreateRegionParent("Loc_RustFactory");
            SpawnBuilding(factory, "RustFactory_Plant_A", RegionType.Pelabuhan, new Vector3(3230f, 0f, 2090f), new Vector3(36f, 5.4f, 24f), new Color(0.36f, 0.33f, 0.31f), true);
            SpawnBuilding(factory, "RustFactory_Plant_B", RegionType.Pelabuhan, new Vector3(3350f, 0f, 2200f), new Vector3(34f, 5.4f, 22f), new Color(0.36f, 0.33f, 0.31f), true);
        }

        private void BuildShadowForestFrostPeakAndEchoRidge()
        {
            var forest = CreateRegionParent("Loc_ShadowForest");
            Material trunkMat = PerformanceOptimizer.GetInstancedMaterial(new Color(0.32f, 0.22f, 0.14f), 0.05f);
            Material foliageHigh = PerformanceOptimizer.GetInstancedMaterial(new Color(0.14f, 0.38f, 0.18f), 0.1f);
            Material foliageLow = PerformanceOptimizer.GetInstancedMaterial(new Color(0.12f, 0.32f, 0.16f), 0.05f);
            SpawnBuilding(forest, "ShadowForest_Outpost", RegionType.Hutan, new Vector3(2850f, 0f, 1080f), new Vector3(14f, 4.4f, 12f), new Color(0.45f, 0.32f, 0.22f), false);

            for (int i = 0; i < 120; i++)
            {
                float angle = Random.Range(0f, Mathf.PI * 2f);
                float dist = Random.Range(42f, 340f);
                Vector3 pos = new(2850f + Mathf.Cos(angle) * dist, 0f, 1080f + Mathf.Sin(angle) * dist);
                CreateLodTree(forest, $"ShadowTree_{i}", pos, trunkMat, foliageHigh, foliageLow);
            }

            var frost = CreateRegionParent("Loc_FrostPeak");
            SpawnBuilding(frost, "FrostPeak_Station", RegionType.Hutan, new Vector3(2040f, 74f, 620f), new Vector3(22f, 4.8f, 16f), new Color(0.82f, 0.86f, 0.92f), true);

            var echo = CreateRegionParent("Loc_EchoRidge");
            SpawnBuilding(echo, "EchoRidge_Observatory", RegionType.Hutan, new Vector3(3360f, 42f, 1380f), new Vector3(20f, 4.8f, 18f), new Color(0.88f, 0.90f, 0.94f), true);
        }

        private void BuildSkyTerminalRedCanyonAndCrystalLake()
        {
            var airport = CreateRegionParent("Loc_SkyTerminal");
            Material runwayMat = PerformanceOptimizer.GetInstancedMaterial(new Color(0.16f, 0.18f, 0.22f), 0.2f);
            CreateStaticSurface(airport, "SkyTerminal_Runway", new Vector3(1720f, 0.08f, 3360f), new Vector3(680f, 0.1f, 38f), runwayMat);
            SpawnBuilding(airport, "SkyTerminal_HangarA", RegionType.Kota, new Vector3(1630f, 0f, 3190f), new Vector3(40f, 8.4f, 24f), new Color(0.32f, 0.38f, 0.45f), false);
            SpawnBuilding(airport, "SkyTerminal_ATC", RegionType.Kota, new Vector3(1760f, 0f, 3175f), new Vector3(16f, 4.8f, 16f), new Color(0.45f, 0.52f, 0.62f), true);

            var canyon = CreateRegionParent("Loc_RedCanyon");
            SpawnBuilding(canyon, "RedCanyon_Depot", RegionType.Desa, new Vector3(680f, 18f, 1680f), new Vector3(26f, 6.8f, 18f), new Color(0.65f, 0.32f, 0.22f), false);

            var lake = CreateRegionParent("Loc_CrystalLake");
            SpawnBuilding(lake, "CrystalLake_Lodge", RegionType.Hutan, new Vector3(1830f, 3f, 2240f), new Vector3(18f, 4.5f, 14f), new Color(0.84f, 0.78f, 0.66f), true);
        }

        private void SpawnBuilding(Transform parent, string name, RegionType region, Vector3 pos, Vector3 size, Color wallColor, bool upperStory)
        {
            var b = BuildingStructure.CreateBuilding(
                parent,
                name,
                region,
                pos,
                size,
                0f,
                wallColor,
                new Color(0.20f, 0.22f, 0.26f),
                new Color(0.45f, 0.36f, 0.26f),
                upperStory
            );
            Buildings.Add(b);
            GeneratedLootAnchors.Add(new LootAnchorPoint(region, b.InteriorSpawnPoint, true));
            GeneratedLootAnchors.Add(new LootAnchorPoint(region, pos + new Vector3(size.x * 0.65f, 0.5f, 0f), false));
        }

        private static void CreateCargoShip(Transform parent, string shipName, Vector3 pos, Material hullMat)
        {
            var ship = new GameObject(shipName);
            ship.transform.SetParent(parent, false);
            ship.transform.position = pos;
            ship.layer = 10;

            var hull = GameObject.CreatePrimitive(PrimitiveType.Cube);
            hull.name = "Hull";
            hull.layer = 10;
            hull.isStatic = true;
            hull.transform.SetParent(ship.transform, false);
            hull.transform.localScale = new Vector3(14f, 4.5f, 52f);
            var hullRend = hull.GetComponent<Renderer>();
            hullRend.sharedMaterial = hullMat;

            var bridge = GameObject.CreatePrimitive(PrimitiveType.Cube);
            bridge.name = "Bridge";
            bridge.layer = 10;
            bridge.isStatic = true;
            bridge.transform.SetParent(ship.transform, false);
            bridge.transform.localPosition = new Vector3(0f, 5.2f, -15f);
            bridge.transform.localScale = new Vector3(10f, 6.0f, 9f);
            var bridgeRend = bridge.GetComponent<Renderer>();
            bridgeRend.sharedMaterial = PerformanceOptimizer.GetInstancedMaterial(new Color(0.84f, 0.86f, 0.88f), 0.25f);

            PerformanceOptimizer.AttachSingleMeshLod(ship, new[] { hullRend, bridgeRend }, 0.025f);
        }

        private static void CreateLodTree(Transform parent, string treeName, Vector3 pos, Material trunkMat, Material foliageHigh, Material foliageLow)
        {
            var tree = new GameObject(treeName);
            tree.transform.SetParent(parent, false);
            tree.transform.position = pos;
            tree.layer = 10;

            var trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            trunk.name = "Trunk";
            trunk.layer = 10;
            trunk.isStatic = true;
            trunk.transform.SetParent(tree.transform, false);
            trunk.transform.localPosition = new Vector3(0f, 2.2f, 0f);
            trunk.transform.localScale = new Vector3(0.75f, 2.2f, 0.75f);
            var trunkRend = trunk.GetComponent<Renderer>();
            trunkRend.sharedMaterial = trunkMat;

            // LOD0 detailed canopy
            var canopyHigh = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            canopyHigh.name = "Canopy_LOD0";
            canopyHigh.layer = 10;
            canopyHigh.isStatic = true;
            canopyHigh.transform.SetParent(tree.transform, false);
            canopyHigh.transform.localPosition = new Vector3(0f, 5.6f, 0f);
            canopyHigh.transform.localScale = new Vector3(4.2f, 4.8f, 4.2f);
            Destroy(canopyHigh.GetComponent<Collider>());
            var highRend = canopyHigh.GetComponent<Renderer>();
            highRend.sharedMaterial = foliageHigh;

            // LOD1 simplified billboard/cube canopy
            var canopyLow = GameObject.CreatePrimitive(PrimitiveType.Cube);
            canopyLow.name = "Canopy_LOD1";
            canopyLow.layer = 10;
            canopyLow.isStatic = true;
            canopyLow.transform.SetParent(tree.transform, false);
            canopyLow.transform.localPosition = new Vector3(0f, 5.4f, 0f);
            canopyLow.transform.localScale = new Vector3(3.6f, 4.2f, 3.6f);
            Destroy(canopyLow.GetComponent<Collider>());
            var lowRend = canopyLow.GetComponent<Renderer>();
            lowRend.sharedMaterial = foliageLow;

            PerformanceOptimizer.AttachTwoTierLod(tree, new[] { trunkRend, highRend }, new[] { trunkRend, lowRend }, 0.03f);
        }

        private Transform CreateRegionParent(string regionName)
        {
            var go = new GameObject(regionName);
            go.transform.SetParent(transform, false);
            return go.transform;
        }

        private static void CreateStaticSurface(Transform parent, string name, Vector3 pos, Vector3 scale, Material mat, bool hasCollider = true)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.layer = 8;
            go.isStatic = true;
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            if (!hasCollider)
            {
                Destroy(go.GetComponent<Collider>());
            }
        }
    }
}
