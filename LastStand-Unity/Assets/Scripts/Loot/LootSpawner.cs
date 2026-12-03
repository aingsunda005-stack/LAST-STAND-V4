using System.Collections.Generic;
using LastStand.MapLocation.Core;
using LastStand.MapLocation.World;
using UnityEngine;

namespace LastStand.MapLocation.Loot
{
    /// <summary>
    /// Automatically spawns loot across Kota, Desa, Hutan, and Pelabuhan (both indoors and outdoors)
    /// and optimizes runtime cost via distance culling.
    /// </summary>
    public sealed class LootSpawner : MonoBehaviour
    {
        [SerializeField] private float renderCullDistanceMeters = 75f;

        private readonly List<LootItem> _spawnedLoot = new();
        private Transform _playerTransform;
        private int _cullCursor;

        public IReadOnlyList<LootItem> SpawnedLoot => _spawnedLoot;

        public void SpawnAllRegionLoot(IReadOnlyList<LootAnchorPoint> anchors, Transform playerTransform)
        {
            _playerTransform = playerTransform;
            _spawnedLoot.Clear();

            for (int i = 0; i < anchors.Count; i++)
            {
                var anchor = anchors[i];
                var category = PickCategoryForRegion(anchor.Region, i);
                string itemName = GetItemDisplayName(category, anchor.Region);
                Color color = GetCategoryColor(category);

                var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
                go.name = $"Loot_{anchor.Region}_{i}";
                go.transform.SetParent(transform, false);
                go.transform.position = anchor.Position + new Vector3(0f, 0.35f, 0f);
                go.transform.localScale = new Vector3(0.75f, 0.55f, 0.75f);

                var col = go.GetComponent<Collider>();
                col.isTrigger = true;

                var rend = go.GetComponent<Renderer>();
                rend.sharedMaterial = PerformanceOptimizer.GetInstancedMaterial(color, 0.55f);

                var item = go.AddComponent<LootItem>();
                item.Initialize(i + 1, itemName, category, anchor.Region, anchor.IsIndoor, rend);
                _spawnedLoot.Add(item);
            }
        }

        private void Update()
        {
            if (_playerTransform == null || _spawnedLoot.Count == 0) return;

            // Amortized distance culling (checks up to 12 items per frame -> zero frame spikes on Android)
            float maxDistSq = renderCullDistanceMeters * renderCullDistanceMeters;
            Vector3 playerPos = _playerTransform.position;
            int checks = Mathf.Min(12, _spawnedLoot.Count);

            for (int k = 0; k < checks; k++)
            {
                _cullCursor = (_cullCursor + 1) % _spawnedLoot.Count;
                var item = _spawnedLoot[_cullCursor];
                if (item.IsCollected) continue;

                float dSq = (item.transform.position - playerPos).sqrMagnitude;
                item.SetRenderVisible(dSq <= maxDistSq);
            }
        }

        private static LootCategory PickCategoryForRegion(RegionType region, int index)
        {
            return region switch
            {
                RegionType.Kota => (LootCategory)(index % 5),
                RegionType.Pelabuhan => (index % 2 == 0) ? LootCategory.SupplyCrate : LootCategory.ArmorPlate,
                RegionType.Hutan => (index % 2 == 0) ? LootCategory.Medkit : LootCategory.TacticalGear,
                _ => (LootCategory)((index + 1) % 4)
            };
        }

        private static string GetItemDisplayName(LootCategory cat, RegionType region)
        {
            return $"{cat} ({region})";
        }

        private static Color GetCategoryColor(LootCategory cat)
        {
            return cat switch
            {
                LootCategory.SupplyCrate => new Color(0.95f, 0.72f, 0.16f),
                LootCategory.Medkit => new Color(0.22f, 0.82f, 0.45f),
                LootCategory.ArmorPlate => new Color(0.24f, 0.68f, 0.96f),
                LootCategory.AmmoPack => new Color(0.86f, 0.44f, 0.22f),
                _ => new Color(0.75f, 0.55f, 0.92f)
            };
        }
    }
}
