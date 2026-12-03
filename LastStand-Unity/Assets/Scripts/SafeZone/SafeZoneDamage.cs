using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace LastStand.MapLocation.SafeZone
{
    public interface ISafeZoneDamageTarget
    {
        Transform Transform { get; }
        bool IsAlive { get; }
        void ApplySafeZoneDamage(float amount, int phaseNumber);
    }

    /// <summary>
    /// Applies progressive outside-zone damage strictly once per configured interval on the server,
    /// tracks local player outside-zone warning state and direction toward the Safe Zone,
    /// and safely prunes disconnected or destroyed targets without memory leaks.
    /// </summary>
    public sealed class SafeZoneDamage : MonoBehaviour
    {
        [Header("Dependencies")]
        [SerializeField] private SafeZoneManager manager;
        [SerializeField] private Transform localPlayerTransform;

        [Header("Damage Interval")]
        [SerializeField] private float damageIntervalSeconds = 1.0f;

        private readonly List<ISafeZoneDamageTarget> _registeredTargets = new List<ISafeZoneDamageTarget>();
        private readonly List<Transform> _fallbackTransforms = new List<Transform>();

        private WaitForSecondsRealtime _cachedWait;
        private float _cachedWaitDuration = -1f;
        private Coroutine _damageCoroutine;

        public bool IsLocalPlayerOutside { get; private set; }
        public Vector3 DirectionToSafeZone { get; private set; }
        public float DistanceOutsideMeters { get; private set; }
        public float CurrentDamagePerInterval => manager != null ? manager.CurrentDamagePerInterval : 0f;
        public int TotalDamageTicksProcessed { get; private set; }
        public int TrackedTargetCount => _registeredTargets.Count + _fallbackTransforms.Count;
        public Transform LocalPlayerTransform => localPlayerTransform;

        /// <summary>
        /// Fired when local player zone status is evaluated on each interval tick:
        /// (isOutside, directionToSafeZone, distanceOutsideMeters, damagePerInterval).
        /// </summary>
        public event Action<bool, Vector3, float, float> OnLocalPlayerZoneStatusChanged;

        /// <summary>
        /// Fired when the local player receives Safe Zone tick damage: (damageAmount, phaseNumber).
        /// </summary>
        public event Action<float, int> OnLocalPlayerDamaged;

        private void Awake()
        {
            if (manager == null)
            {
                manager = GetComponent<SafeZoneManager>();
            }
        }

        private void OnDisable()
        {
            StopDamageMonitor();
        }

        private void OnDestroy()
        {
            StopDamageMonitor();
            _registeredTargets.Clear();
            _fallbackTransforms.Clear();
            OnLocalPlayerZoneStatusChanged = null;
            OnLocalPlayerDamaged = null;
        }

        public void BindManager(SafeZoneManager safeZoneManager)
        {
            manager = safeZoneManager;
        }

        public void SetLocalPlayer(Transform playerTransform)
        {
            localPlayerTransform = playerTransform;
            if (playerTransform != null)
            {
                var target = playerTransform.GetComponent<ISafeZoneDamageTarget>();
                if (target != null)
                {
                    RegisterTarget(target);
                }
                else
                {
                    RegisterPlayerTransform(playerTransform);
                }
            }

            EvaluateLocalPlayerStatus();
        }

        public void RegisterTarget(ISafeZoneDamageTarget target)
        {
            if (IsTargetNullOrDestroyed(target)) return;
            if (!_registeredTargets.Contains(target))
            {
                _registeredTargets.Add(target);
            }
        }

        public void UnregisterTarget(ISafeZoneDamageTarget target)
        {
            if (target == null) return;
            _registeredTargets.Remove(target);
        }

        public void RegisterPlayerTransform(Transform playerTransform)
        {
            if (playerTransform == null) return;
            var targetComponent = playerTransform.GetComponent<ISafeZoneDamageTarget>();
            if (targetComponent != null)
            {
                RegisterTarget(targetComponent);
                return;
            }

            if (!_fallbackTransforms.Contains(playerTransform))
            {
                _fallbackTransforms.Add(playerTransform);
            }
        }

        public void UnregisterPlayerTransform(Transform playerTransform)
        {
            if (playerTransform == null) return;
            _fallbackTransforms.Remove(playerTransform);

            for (int i = _registeredTargets.Count - 1; i >= 0; i--)
            {
                ISafeZoneDamageTarget target = _registeredTargets[i];
                if (IsTargetNullOrDestroyed(target) || target.Transform == playerTransform)
                {
                    _registeredTargets.RemoveAt(i);
                }
            }
        }

        public void StartDamageMonitor()
        {
            TryAutoDiscoverLocalPlayer();
            if (_damageCoroutine != null)
            {
                StopCoroutine(_damageCoroutine);
            }
            _damageCoroutine = StartCoroutine(RunDamageLoop());
            EvaluateLocalPlayerStatus();
        }

        public void StopDamageMonitor()
        {
            if (_damageCoroutine != null)
            {
                StopCoroutine(_damageCoroutine);
                _damageCoroutine = null;
            }
        }

        /// <summary>
        /// Executes exactly one damage evaluation interval (used by the interval coroutine and deterministic tests).
        /// </summary>
        public void ProcessDamageIntervalTick()
        {
            if (manager == null || manager.CurrentStage == SafeZoneLifecycleStage.Inactive)
            {
                return;
            }

            EvaluateLocalPlayerStatus();

            // Server is the sole authority for applying health damage
            if (!manager.IsServerAuthority)
            {
                return;
            }

            float dmg = Mathf.Max(0f, manager.CurrentDamagePerInterval);
            int phaseNumber = manager.CurrentPhaseNumber;
            TotalDamageTicksProcessed++;

            if (dmg <= 0f)
            {
                return;
            }

            // 1. Registered ISafeZoneDamageTarget instances (prune null/destroyed safely)
            for (int i = _registeredTargets.Count - 1; i >= 0; i--)
            {
                ISafeZoneDamageTarget target = _registeredTargets[i];
                if (IsTargetNullOrDestroyed(target))
                {
                    _registeredTargets.RemoveAt(i);
                    continue;
                }

                if (!target.IsAlive)
                {
                    continue;
                }

                Transform t = target.Transform;
                if (t == null)
                {
                    _registeredTargets.RemoveAt(i);
                    continue;
                }

                if (!manager.IsInsideSafeZone(t.position))
                {
                    target.ApplySafeZoneDamage(dmg, phaseNumber);
                    if (localPlayerTransform != null && t == localPlayerTransform)
                    {
                        OnLocalPlayerDamaged?.Invoke(dmg, phaseNumber);
                    }
                }
            }

            // 2. Fallback transforms without ISafeZoneDamageTarget
            for (int i = _fallbackTransforms.Count - 1; i >= 0; i--)
            {
                Transform t = _fallbackTransforms[i];
                if (t == null)
                {
                    _fallbackTransforms.RemoveAt(i);
                    continue;
                }

                if (!manager.IsInsideSafeZone(t.position))
                {
                    t.gameObject.SendMessage("TakeDamage", dmg, SendMessageOptions.DontRequireReceiver);
                    if (localPlayerTransform != null && t == localPlayerTransform)
                    {
                        OnLocalPlayerDamaged?.Invoke(dmg, phaseNumber);
                    }
                }
            }
        }

        public void EvaluateLocalPlayerStatus()
        {
            if (manager == null || localPlayerTransform == null || manager.CurrentStage == SafeZoneLifecycleStage.Inactive)
            {
                if (IsLocalPlayerOutside)
                {
                    IsLocalPlayerOutside = false;
                    DirectionToSafeZone = Vector3.zero;
                    DistanceOutsideMeters = 0f;
                    OnLocalPlayerZoneStatusChanged?.Invoke(false, Vector3.zero, 0f, 0f);
                }
                return;
            }

            Vector3 pos = localPlayerTransform.position;
            Vector2 posXZ = new Vector2(pos.x, pos.z);
            float distanceFromCenter = Vector2.Distance(posXZ, manager.CurrentCenterXZ);
            bool outside = distanceFromCenter > manager.CurrentRadiusMeters;

            IsLocalPlayerOutside = outside;
            DistanceOutsideMeters = outside ? Mathf.Max(0f, distanceFromCenter - manager.CurrentRadiusMeters) : 0f;
            DirectionToSafeZone = outside ? manager.GetDirectionToSafeZone(pos) : Vector3.zero;

            OnLocalPlayerZoneStatusChanged?.Invoke(
                IsLocalPlayerOutside,
                DirectionToSafeZone,
                DistanceOutsideMeters,
                manager.CurrentDamagePerInterval
            );
        }

        private IEnumerator RunDamageLoop()
        {
            while (enabled && manager != null)
            {
                yield return GetOrCreateWait();
                ProcessDamageIntervalTick();
            }

            _damageCoroutine = null;
        }

        private WaitForSecondsRealtime GetOrCreateWait()
        {
            float clampedInterval = Mathf.Max(0.2f, damageIntervalSeconds);
            if (_cachedWait == null || !Mathf.Approximately(_cachedWaitDuration, clampedInterval))
            {
                _cachedWaitDuration = clampedInterval;
                _cachedWait = new WaitForSecondsRealtime(clampedInterval);
            }
            return _cachedWait;
        }

        private void TryAutoDiscoverLocalPlayer()
        {
            if (localPlayerTransform != null) return;

            GameObject tagged = GameObject.FindWithTag("Player");
            if (tagged != null)
            {
                SetLocalPlayer(tagged.transform);
                return;
            }

            GameObject named = GameObject.Find("LocalPlayer");
            if (named != null)
            {
                SetLocalPlayer(named.transform);
            }
        }

        private static bool IsTargetNullOrDestroyed(ISafeZoneDamageTarget target)
        {
            if (target == null) return true;
            if (target is UnityEngine.Object unityObj && unityObj == null) return true;
            return target.Transform == null;
        }
    }
}
