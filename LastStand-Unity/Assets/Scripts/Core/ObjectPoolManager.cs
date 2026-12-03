using System.Collections.Generic;
using UnityEngine;

namespace LastStand.MapLocation.Core
{
    /// <summary>
    /// Lightweight Object Pool preventing GC spikes and excessive RAM usage on Android 5.0+ devices.
    /// Automatically caps per-key pool capacity and cleans up cleanly on destroy.
    /// </summary>
    public sealed class ObjectPoolManager : MonoBehaviour
    {
        [SerializeField] private int maxPoolSizePerKey = 48;

        private readonly Dictionary<string, Queue<GameObject>> _pools = new Dictionary<string, Queue<GameObject>>();
        private readonly Dictionary<GameObject, string> _activeLookup = new Dictionary<GameObject, string>();

        public int TotalPooledCount
        {
            get
            {
                int total = 0;
                foreach (var kvp in _pools)
                {
                    total += kvp.Value.Count;
                }
                return total;
            }
        }

        private void OnDestroy()
        {
            ClearAll();
        }

        public void Prewarm(string key, GameObject prefab, int count)
        {
            if (string.IsNullOrEmpty(key) || prefab == null || count <= 0) return;

            Queue<GameObject> queue = GetOrCreateQueue(key);
            int cap = Mathf.Max(1, maxPoolSizePerKey);
            while (queue.Count < Mathf.Min(count, cap))
            {
                GameObject instance = Instantiate(prefab, transform);
                instance.name = prefab.name + "_Pooled";
                instance.SetActive(false);
                queue.Enqueue(instance);
            }
        }

        public GameObject Spawn(string key, GameObject prefab, Vector3 position, Quaternion rotation, Transform parent = null)
        {
            if (string.IsNullOrEmpty(key) || prefab == null) return null;

            Queue<GameObject> queue = GetOrCreateQueue(key);
            GameObject instance = null;

            while (queue.Count > 0 && instance == null)
            {
                instance = queue.Dequeue();
            }

            if (instance == null)
            {
                instance = Instantiate(prefab, position, rotation, parent);
            }
            else
            {
                instance.transform.SetParent(parent, false);
                instance.transform.SetPositionAndRotation(position, rotation);
            }

            _activeLookup[instance] = key;
            instance.SetActive(true);
            return instance;
        }

        public void Despawn(GameObject instance)
        {
            if (instance == null) return;

            instance.SetActive(false);
            if (_activeLookup.TryGetValue(instance, out string key))
            {
                _activeLookup.Remove(instance);
                Queue<GameObject> queue = GetOrCreateQueue(key);
                if (queue.Count < Mathf.Max(1, maxPoolSizePerKey))
                {
                    instance.transform.SetParent(transform, false);
                    queue.Enqueue(instance);
                    return;
                }
            }

            Destroy(instance);
        }

        public void ClearAll()
        {
            foreach (var kvp in _pools)
            {
                while (kvp.Value.Count > 0)
                {
                    GameObject go = kvp.Value.Dequeue();
                    if (go != null) Destroy(go);
                }
            }
            _pools.Clear();
            _activeLookup.Clear();
        }

        private Queue<GameObject> GetOrCreateQueue(string key)
        {
            if (!_pools.TryGetValue(key, out Queue<GameObject> queue))
            {
                queue = new Queue<GameObject>();
                _pools[key] = queue;
            }
            return queue;
        }
    }
}
