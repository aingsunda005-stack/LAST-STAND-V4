using System;
using System.Collections.Generic;
using UnityEngine;

namespace LastStand.MapLocation.Loot
{
    /// <summary>
    /// Detects loot within player pickup radius and ensures collected items cannot be re-collected.
    /// </summary>
    public sealed class PlayerLootCollector : MonoBehaviour
    {
        [SerializeField] private float pickupRangeMeters = 3.2f;

        private readonly List<string> _collectedNames = new();
        private LootSpawner _spawner;

        public IReadOnlyList<string> CollectedItems => _collectedNames;
        public LootItem NearestLootInRange { get; private set; }

        public event Action<LootItem>? OnLootCollected;

        public void Initialize(LootSpawner spawner)
        {
            _spawner = spawner;
        }

        private void Update()
        {
            NearestLootInRange = FindNearestAvailableLoot();
            if (NearestLootInRange != null && Input.GetKeyDown(KeyCode.F))
            {
                TryPickupNearestLoot();
            }
        }

        public bool TryPickupNearestLoot()
        {
            LootItem candidate = FindNearestAvailableLoot();
            if (candidate == null || !candidate.TryCollect())
            {
                return false;
            }

            _collectedNames.Add(candidate.ItemName);
            OnLootCollected?.Invoke(candidate);
            NearestLootInRange = null;
            return true;
        }

        private LootItem FindNearestAvailableLoot()
        {
            if (_spawner == null) return null;

            float bestDistSq = pickupRangeMeters * pickupRangeMeters;
            LootItem best = null;
            Vector3 myPos = transform.position;
            var items = _spawner.SpawnedLoot;

            for (int i = 0; i < items.Count; i++)
            {
                var item = items[i];
                if (item.IsCollected) continue;

                float dSq = (item.transform.position - myPos).sqrMagnitude;
                if (dSq <= bestDistSq)
                {
                    bestDistSq = dSq;
                    best = item;
                }
            }
            return best;
        }
    }
}
