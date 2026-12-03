using System;
using System.Collections;
using UnityEngine;

namespace LastStand.MapLocation.SafeZone
{
    /// <summary>
    /// Single-coroutine 1-second timer driving Safe Zone countdown updates and multiplayer sync broadcasts.
    /// Avoids per-frame UI allocations and stops cleanly on disable/destroy.
    /// </summary>
    public sealed class SafeZoneTimer : MonoBehaviour
    {
        [SerializeField] private SafeZoneManager manager;
        [SerializeField] private float serverSyncBroadcastIntervalSeconds = 5f;

        private readonly WaitForSecondsRealtime _oneSecondWait = new WaitForSecondsRealtime(1f);
        private Coroutine _timerCoroutine;
        private int _elapsedSinceBroadcast;
        private int _lastReportedWholeSecond = -1;

        /// <summary>
        /// Fired once per second with (remainingWholeSeconds, totalStageSeconds, phaseNumber, stage, isFinalPhase).
        /// </summary>
        public event Action<int, float, int, SafeZoneLifecycleStage, bool> OnSecondTick;

        private void Awake()
        {
            if (manager == null)
            {
                manager = GetComponent<SafeZoneManager>();
            }
        }

        private void OnEnable()
        {
            if (manager != null)
            {
                manager.OnSnapshotSynchronized += HandleSnapshotSynchronized;
            }
        }

        private void OnDisable()
        {
            StopTimer();
            if (manager != null)
            {
                manager.OnSnapshotSynchronized -= HandleSnapshotSynchronized;
            }
        }

        public void StartTimer()
        {
            if (_timerCoroutine != null)
            {
                StopCoroutine(_timerCoroutine);
            }
            _elapsedSinceBroadcast = 0;
            _lastReportedWholeSecond = -1;
            _timerCoroutine = StartCoroutine(RunOneSecondLoop());
            EmitSecondTickIfChanged(force: true);
        }

        public void StopTimer()
        {
            if (_timerCoroutine != null)
            {
                StopCoroutine(_timerCoroutine);
                _timerCoroutine = null;
            }
        }

        public static string FormatCountdown(float remainingSeconds)
        {
            int totalSec = Mathf.Max(0, Mathf.CeilToInt(remainingSeconds));
            int minutes = totalSec / 60;
            int seconds = totalSec % 60;
            return $"{minutes:00}:{seconds:00}";
        }

        private IEnumerator RunOneSecondLoop()
        {
            while (enabled && manager != null)
            {
                yield return _oneSecondWait;

                if (manager.CurrentStage == SafeZoneLifecycleStage.Inactive)
                {
                    continue;
                }

                if (manager.IsServerAuthority)
                {
                    if (manager.CurrentStage == SafeZoneLifecycleStage.Countdown)
                    {
                        manager.AdvanceServerStep(1f);
                        _elapsedSinceBroadcast++;
                        if (_elapsedSinceBroadcast >= Mathf.Max(1, Mathf.RoundToInt(serverSyncBroadcastIntervalSeconds)))
                        {
                            _elapsedSinceBroadcast = 0;
                            manager.PublishServerSnapshot();
                        }
                    }
                }
                else
                {
                    // Client locally ticks display countdown between server snapshots (cannot trigger phase transitions)
                    EmitClientDisplayTick();
                }

                EmitSecondTickIfChanged(force: false);
            }

            _timerCoroutine = null;
        }

        private void EmitClientDisplayTick()
        {
            // Keep UI responsive at 1Hz without mutating authoritative server phase/stage state
            if (manager == null) return;
            manager.TickClientCountdownDisplayOnly(1f);
            EmitSecondTickIfChanged(force: true);
        }

        private void HandleSnapshotSynchronized(SafeZoneNetworkSnapshot snapshot)
        {
            _elapsedSinceBroadcast = 0;
            EmitSecondTickIfChanged(force: true);
        }

        private void EmitSecondTickIfChanged(bool force)
        {
            if (manager == null) return;
            int whole = Mathf.Max(0, Mathf.CeilToInt(manager.StageRemainingSeconds));
            if (!force && whole == _lastReportedWholeSecond)
            {
                return;
            }

            _lastReportedWholeSecond = whole;
            OnSecondTick?.Invoke(
                whole,
                manager.StageTotalSeconds,
                manager.CurrentPhaseNumber,
                manager.CurrentStage,
                manager.IsFinalPhase
            );
        }
    }
}
