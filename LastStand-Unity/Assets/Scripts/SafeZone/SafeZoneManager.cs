using System;
using System.Collections.Generic;
using LastStand.MapLocation.Core;
using UnityEngine;

namespace LastStand.MapLocation.SafeZone
{
    public enum SafeZoneLifecycleStage
    {
        Inactive = 0,
        Countdown = 1,
        Shrinking = 2,
        FinalZoneHold = 3
    }

    [Serializable]
    public sealed class SafeZonePhaseDefinition
    {
        public int phaseNumber;
        [Range(0f, 1f)] public float radiusRatio;
        public float preparationSeconds = 180f;
        public float shrinkDurationSeconds = 45f;
        public float damagePerInterval = 5f;
    }

    [Serializable]
    public struct SafeZoneNetworkSnapshot
    {
        public int sequenceNumber;
        public long serverTimestampMs;
        public int phaseIndex;
        public int phaseNumber;
        public int totalPhases;
        public SafeZoneLifecycleStage stage;
        public float stageRemainingSeconds;
        public float stageTotalSeconds;
        public Vector2 currentCenterXZ;
        public float currentRadiusMeters;
        public Vector2 targetCenterXZ;
        public float targetRadiusMeters;
        public Vector2 shrinkStartCenterXZ;
        public float shrinkStartRadiusMeters;
        public float currentDamagePerInterval;
        public float mapSizeMeters;
    }

    public interface ISafeZoneNetworkBridge
    {
        bool IsServer { get; }
        void BroadcastSnapshot(SafeZoneNetworkSnapshot snapshot);
        event Action<SafeZoneNetworkSnapshot> OnSnapshotReceived;
    }

    /// <summary>
    /// Server-authoritative Safe Zone state machine for LAST STAND (Pulau Nawasena 4000m x 4000m).
    /// Manages 7 phases (100% -> 75% -> 55% -> 35% -> 20% -> 10% -> Final Zone) with 180s preparation per phase,
    /// strict map boundary clamping, and client read-only snapshot synchronization.
    /// </summary>
    public sealed class SafeZoneManager : MonoBehaviour
    {
        public const float DefaultPreparationSeconds = 180f;
        public const float DefaultMinimumFinalRadiusMeters = 25f;

        [Header("Authority & Map Bounds")]
        [SerializeField] private bool isServerAuthority = true;
        [SerializeField] private float mapSizeMeters = MapWorldConstants.MapSizeMeters;
        [SerializeField] private float minimumFinalRadiusMeters = DefaultMinimumFinalRadiusMeters;
        [SerializeField] private float boundarySafetyMarginMeters = 5f;
        [SerializeField] private int deterministicSeed = 0;

        [Header("Phase Configuration (3 Minutes / 180s Preparation Each)")]
        [SerializeField] private List<SafeZonePhaseDefinition> phases = new();

        private System.Random _rng;
        private ISafeZoneNetworkBridge _networkBridge;
        private int _sequenceCounter;
        private int _lastAppliedSequence = -1;

        public bool IsServerAuthority => _networkBridge != null ? _networkBridge.IsServer : isServerAuthority;
        public float MapSizeMeters => mapSizeMeters;
        public float MaxMapRadiusMeters => mapSizeMeters * 0.5f;
        public int TotalPhases => phases != null ? phases.Count : 0;
        public int CurrentPhaseIndex { get; private set; }
        public int CurrentPhaseNumber => TotalPhases == 0 ? 1 : Mathf.Clamp(CurrentPhaseIndex + 1, 1, TotalPhases);
        public bool IsFinalPhase => TotalPhases > 0 && CurrentPhaseIndex >= TotalPhases - 1;
        public SafeZoneLifecycleStage CurrentStage { get; private set; } = SafeZoneLifecycleStage.Inactive;

        public Vector2 CurrentCenterXZ { get; private set; }
        public float CurrentRadiusMeters { get; private set; }
        public Vector2 TargetCenterXZ { get; private set; }
        public float TargetRadiusMeters { get; private set; }
        public Vector2 ShrinkStartCenterXZ { get; private set; }
        public float ShrinkStartRadiusMeters { get; private set; }

        public float StageRemainingSeconds { get; private set; }
        public float StageTotalSeconds { get; private set; }
        public float CurrentDamagePerInterval { get; private set; }

        public event Action<int, bool> OnPhaseChanged;
        public event Action<SafeZoneLifecycleStage> OnStageChanged;
        public event Action<SafeZoneNetworkSnapshot> OnSnapshotSynchronized;

        private void Awake()
        {
            EnsureDefaultPhases();
        }

        private void OnDestroy()
        {
            if (_networkBridge != null)
            {
                _networkBridge.OnSnapshotReceived -= HandleRemoteSnapshot;
                _networkBridge = null;
            }
        }

        public void EnsureDefaultPhases()
        {
            if (phases != null && phases.Count >= 7) return;

            phases = new List<SafeZonePhaseDefinition>
            {
                new SafeZonePhaseDefinition { phaseNumber = 1, radiusRatio = 1.00f, preparationSeconds = DefaultPreparationSeconds, shrinkDurationSeconds = 50f, damagePerInterval = 2f },
                new SafeZonePhaseDefinition { phaseNumber = 2, radiusRatio = 0.75f, preparationSeconds = DefaultPreparationSeconds, shrinkDurationSeconds = 45f, damagePerInterval = 4f },
                new SafeZonePhaseDefinition { phaseNumber = 3, radiusRatio = 0.55f, preparationSeconds = DefaultPreparationSeconds, shrinkDurationSeconds = 40f, damagePerInterval = 7f },
                new SafeZonePhaseDefinition { phaseNumber = 4, radiusRatio = 0.35f, preparationSeconds = DefaultPreparationSeconds, shrinkDurationSeconds = 35f, damagePerInterval = 11f },
                new SafeZonePhaseDefinition { phaseNumber = 5, radiusRatio = 0.20f, preparationSeconds = DefaultPreparationSeconds, shrinkDurationSeconds = 30f, damagePerInterval = 16f },
                new SafeZonePhaseDefinition { phaseNumber = 6, radiusRatio = 0.10f, preparationSeconds = DefaultPreparationSeconds, shrinkDurationSeconds = 25f, damagePerInterval = 22f },
                new SafeZonePhaseDefinition { phaseNumber = 7, radiusRatio = 0.00f, preparationSeconds = DefaultPreparationSeconds, shrinkDurationSeconds = 20f, damagePerInterval = 30f }
            };
        }

        public void BindNetworkBridge(ISafeZoneNetworkBridge bridge)
        {
            if (_networkBridge != null)
            {
                _networkBridge.OnSnapshotReceived -= HandleRemoteSnapshot;
            }

            _networkBridge = bridge;
            if (_networkBridge != null)
            {
                isServerAuthority = _networkBridge.IsServer;
                _networkBridge.OnSnapshotReceived += HandleRemoteSnapshot;
            }
        }

        public void SetServerAuthority(bool serverAuthority)
        {
            isServerAuthority = serverAuthority;
        }

        /// <summary>
        /// Server-only: starts the Safe Zone lifecycle at Phase 1 (100% radius) with a 180-second countdown.
        /// Clients cannot invoke phase initialization or phase jumps.
        /// </summary>
        public bool StartMatchSafeZone(int? overrideSeed = null)
        {
            if (!IsServerAuthority)
            {
                Debug.LogWarning("[SafeZoneManager] Rejected client attempt to start or modify Safe Zone phase.");
                return false;
            }

            EnsureDefaultPhases();
            int activeSeed = overrideSeed ?? (deterministicSeed != 0 ? deterministicSeed : Environment.TickCount);
            _rng = new System.Random(activeSeed);
            _sequenceCounter = 0;
            _lastAppliedSequence = -1;

            Vector2 mapCenter = new Vector2(mapSizeMeters * 0.5f, mapSizeMeters * 0.5f);
            float initialRadius = ComputePhaseRadius(0);

            CurrentCenterXZ = ClampCenterToMap(mapCenter, initialRadius);
            CurrentRadiusMeters = initialRadius;
            ShrinkStartCenterXZ = CurrentCenterXZ;
            ShrinkStartRadiusMeters = CurrentRadiusMeters;

            EnterPhaseCountdown(0);
            PublishServerSnapshot();
            return true;
        }

        /// <summary>
        /// Server-only: advances the countdown or shrinking state by a discrete step (called from SafeZoneTimer / SafeZoneController).
        /// </summary>
        public bool AdvanceServerStep(float deltaSeconds)
        {
            if (!IsServerAuthority || CurrentStage == SafeZoneLifecycleStage.Inactive || deltaSeconds <= 0f)
            {
                return false;
            }

            if (CurrentStage == SafeZoneLifecycleStage.Countdown)
            {
                StageRemainingSeconds = Mathf.Max(0f, StageRemainingSeconds - deltaSeconds);
                if (StageRemainingSeconds <= 0f)
                {
                    BeginShrinkForCurrentPhase();
                    PublishServerSnapshot();
                }
                return true;
            }

            if (CurrentStage == SafeZoneLifecycleStage.Shrinking)
            {
                StageRemainingSeconds = Mathf.Max(0f, StageRemainingSeconds - deltaSeconds);
                float duration = Mathf.Max(0.01f, StageTotalSeconds);
                float progress = Mathf.Clamp01(1f - (StageRemainingSeconds / duration));
                float smoothProgress = progress * progress * (3f - 2f * progress);

                CurrentCenterXZ = Vector2.Lerp(ShrinkStartCenterXZ, TargetCenterXZ, smoothProgress);
                CurrentRadiusMeters = Mathf.Lerp(ShrinkStartRadiusMeters, TargetRadiusMeters, smoothProgress);

                if (StageRemainingSeconds <= 0f)
                {
                    CompleteShrinkAndAdvance();
                    PublishServerSnapshot();
                }
                return true;
            }

            return true;
        }

        /// <summary>
        /// Client-only: ticks display countdown between authoritative snapshots without ever mutating phase, stage, center, or radius.
        /// </summary>
        public void TickClientCountdownDisplayOnly(float elapsedSeconds)
        {
            if (IsServerAuthority || CurrentStage != SafeZoneLifecycleStage.Countdown || elapsedSeconds <= 0f)
            {
                return;
            }

            StageRemainingSeconds = Mathf.Max(0f, StageRemainingSeconds - elapsedSeconds);
        }

        /// <summary>
        /// Server-only explicit transition helper (used for server verification/testing).
        /// Clients are strictly blocked from altering phases directly.
        /// </summary>
        public bool TryForcePhaseFromServer(int phaseIndex)
        {
            if (!IsServerAuthority || phaseIndex < 0 || phaseIndex >= TotalPhases)
            {
                return false;
            }

            float radius = ComputePhaseRadius(phaseIndex);
            CurrentRadiusMeters = radius;
            CurrentCenterXZ = ClampCenterToMap(CurrentCenterXZ, radius);
            EnterPhaseCountdown(phaseIndex);
            PublishServerSnapshot();
            return true;
        }

        public bool IsInsideSafeZone(Vector3 worldPosition)
        {
            Vector2 posXZ = new Vector2(worldPosition.x, worldPosition.z);
            return Vector2.Distance(posXZ, CurrentCenterXZ) <= CurrentRadiusMeters;
        }

        public Vector3 GetDirectionToSafeZone(Vector3 worldPosition)
        {
            Vector2 posXZ = new Vector2(worldPosition.x, worldPosition.z);
            Vector2 delta = CurrentCenterXZ - posXZ;
            if (delta.sqrMagnitude <= 1e-4f)
            {
                return Vector3.zero;
            }

            Vector2 dir = delta.normalized;
            return new Vector3(dir.x, 0f, dir.y);
        }

        public SafeZoneNetworkSnapshot CreateSnapshot()
        {
            return new SafeZoneNetworkSnapshot
            {
                sequenceNumber = _sequenceCounter,
                serverTimestampMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                phaseIndex = CurrentPhaseIndex,
                phaseNumber = CurrentPhaseNumber,
                totalPhases = TotalPhases,
                stage = CurrentStage,
                stageRemainingSeconds = StageRemainingSeconds,
                stageTotalSeconds = StageTotalSeconds,
                currentCenterXZ = CurrentCenterXZ,
                currentRadiusMeters = CurrentRadiusMeters,
                targetCenterXZ = TargetCenterXZ,
                targetRadiusMeters = TargetRadiusMeters,
                shrinkStartCenterXZ = ShrinkStartCenterXZ,
                shrinkStartRadiusMeters = ShrinkStartRadiusMeters,
                currentDamagePerInterval = CurrentDamagePerInterval,
                mapSizeMeters = mapSizeMeters
            };
        }

        public void PublishServerSnapshot()
        {
            if (!IsServerAuthority) return;
            _sequenceCounter++;
            SafeZoneNetworkSnapshot snapshot = CreateSnapshot();
            _networkBridge?.BroadcastSnapshot(snapshot);
            OnSnapshotSynchronized?.Invoke(snapshot);
        }

        /// <summary>
        /// Applies authoritative server snapshot on clients. Rejects stale packets and never runs on server-owned instance.
        /// </summary>
        public void ApplyServerSnapshot(SafeZoneNetworkSnapshot snapshot)
        {
            if (IsServerAuthority) return;
            if (snapshot.sequenceNumber <= _lastAppliedSequence) return;

            _lastAppliedSequence = snapshot.sequenceNumber;
            bool phaseChanged = snapshot.phaseIndex != CurrentPhaseIndex;
            bool stageChanged = snapshot.stage != CurrentStage;

            mapSizeMeters = snapshot.mapSizeMeters > 1f ? snapshot.mapSizeMeters : mapSizeMeters;
            CurrentPhaseIndex = Mathf.Clamp(snapshot.phaseIndex, 0, Mathf.Max(0, TotalPhases - 1));
            CurrentStage = snapshot.stage;
            StageTotalSeconds = Mathf.Max(0f, snapshot.stageTotalSeconds);

            // Compensate clock delta smoothly while clamped inside authoritative bounds
            long nowMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            float networkLeadSec = Mathf.Clamp((nowMs - snapshot.serverTimestampMs) * 0.001f, 0f, 2.0f);
            StageRemainingSeconds = Mathf.Max(0f, snapshot.stageRemainingSeconds - networkLeadSec);

            CurrentCenterXZ = ClampCenterToMap(snapshot.currentCenterXZ, snapshot.currentRadiusMeters);
            CurrentRadiusMeters = Mathf.Max(0f, snapshot.currentRadiusMeters);
            TargetCenterXZ = ClampCenterToMap(snapshot.targetCenterXZ, snapshot.targetRadiusMeters);
            TargetRadiusMeters = Mathf.Max(0f, snapshot.targetRadiusMeters);
            ShrinkStartCenterXZ = snapshot.shrinkStartCenterXZ;
            ShrinkStartRadiusMeters = snapshot.shrinkStartRadiusMeters;
            CurrentDamagePerInterval = Mathf.Max(0f, snapshot.currentDamagePerInterval);

            if (phaseChanged)
            {
                OnPhaseChanged?.Invoke(CurrentPhaseNumber, IsFinalPhase);
            }
            if (stageChanged)
            {
                OnStageChanged?.Invoke(CurrentStage);
            }
            OnSnapshotSynchronized?.Invoke(snapshot);
        }

        private void HandleRemoteSnapshot(SafeZoneNetworkSnapshot snapshot)
        {
            ApplyServerSnapshot(snapshot);
        }

        private void EnterPhaseCountdown(int phaseIndex)
        {
            CurrentPhaseIndex = Mathf.Clamp(phaseIndex, 0, TotalPhases - 1);
            SafeZonePhaseDefinition phase = phases[CurrentPhaseIndex];

            CurrentDamagePerInterval = phase.damagePerInterval;
            ShrinkStartCenterXZ = CurrentCenterXZ;
            ShrinkStartRadiusMeters = CurrentRadiusMeters;

            int nextPhaseIndex = Mathf.Min(CurrentPhaseIndex + 1, TotalPhases - 1);
            float nextRadius = phaseIndex < TotalPhases - 1
                ? ComputePhaseRadius(nextPhaseIndex)
                : Mathf.Max(1f, minimumFinalRadiusMeters);

            TargetRadiusMeters = Mathf.Min(CurrentRadiusMeters, nextRadius);
            TargetCenterXZ = SelectValidTargetCenter(CurrentCenterXZ, CurrentRadiusMeters, TargetRadiusMeters);

            CurrentStage = SafeZoneLifecycleStage.Countdown;
            StageTotalSeconds = Mathf.Max(1f, phase.preparationSeconds);
            StageRemainingSeconds = StageTotalSeconds;

            OnPhaseChanged?.Invoke(CurrentPhaseNumber, IsFinalPhase);
            OnStageChanged?.Invoke(CurrentStage);
        }

        private void BeginShrinkForCurrentPhase()
        {
            SafeZonePhaseDefinition phase = phases[CurrentPhaseIndex];
            ShrinkStartCenterXZ = CurrentCenterXZ;
            ShrinkStartRadiusMeters = CurrentRadiusMeters;

            CurrentStage = SafeZoneLifecycleStage.Shrinking;
            StageTotalSeconds = Mathf.Max(1f, phase.shrinkDurationSeconds);
            StageRemainingSeconds = StageTotalSeconds;

            OnStageChanged?.Invoke(CurrentStage);
        }

        private void CompleteShrinkAndAdvance()
        {
            CurrentCenterXZ = TargetCenterXZ;
            CurrentRadiusMeters = TargetRadiusMeters;

            if (CurrentPhaseIndex + 1 < TotalPhases)
            {
                EnterPhaseCountdown(CurrentPhaseIndex + 1);
            }
            else
            {
                CurrentStage = SafeZoneLifecycleStage.FinalZoneHold;
                StageTotalSeconds = 0f;
                StageRemainingSeconds = 0f;
                TargetCenterXZ = CurrentCenterXZ;
                TargetRadiusMeters = CurrentRadiusMeters;
                OnStageChanged?.Invoke(CurrentStage);
            }
        }

        private float ComputePhaseRadius(int phaseIndex)
        {
            SafeZonePhaseDefinition phase = phases[Mathf.Clamp(phaseIndex, 0, TotalPhases - 1)];
            if (phase.radiusRatio <= 0f || phaseIndex >= TotalPhases - 1)
            {
                return Mathf.Clamp(minimumFinalRadiusMeters, 1f, MaxMapRadiusMeters);
            }

            return Mathf.Clamp(MaxMapRadiusMeters * phase.radiusRatio, minimumFinalRadiusMeters, MaxMapRadiusMeters);
        }

        private Vector2 SelectValidTargetCenter(Vector2 currentCenter, float currentRadius, float targetRadius)
        {
            if (targetRadius >= MaxMapRadiusMeters - boundarySafetyMarginMeters)
            {
                return new Vector2(mapSizeMeters * 0.5f, mapSizeMeters * 0.5f);
            }

            if (_rng == null)
            {
                _rng = new System.Random(Environment.TickCount);
            }

            float maxOffset = Mathf.Max(0f, currentRadius - targetRadius);
            float angle = (float)(_rng.NextDouble() * Math.PI * 2.0);
            float dist = (float)_rng.NextDouble() * maxOffset;

            Vector2 candidate = currentCenter + new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * dist;
            return ClampCenterToMap(candidate, targetRadius);
        }

        public Vector2 ClampCenterToMap(Vector2 candidateCenter, float radiusMeters)
        {
            float halfMap = mapSizeMeters * 0.5f;
            float clampedRadius = Mathf.Clamp(radiusMeters, 0f, halfMap);
            float effectiveMargin = clampedRadius + boundarySafetyMarginMeters;

            if (effectiveMargin >= halfMap)
            {
                return new Vector2(halfMap, halfMap);
            }

            return new Vector2(
                Mathf.Clamp(candidateCenter.x, effectiveMargin, mapSizeMeters - effectiveMargin),
                Mathf.Clamp(candidateCenter.y, effectiveMargin, mapSizeMeters - effectiveMargin)
            );
        }
    }
}
