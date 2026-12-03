using System;
using System.Collections.Generic;
using LastStand.MapLocation.Core;
using UnityEngine;

namespace LastStand.MapLocation.SafeZone
{
    [Serializable]
    public sealed class SafeZoneSelfTestReport
    {
        public bool allPassed;
        public int passedCount;
        public int failedCount;
        public List<string> details = new List<string>();
    }

    /// <summary>
    /// Runtime / EditMode deterministic verification harness for the LAST STAND Safe Zone System.
    /// Exercises 180s countdown, 7-phase progression, smooth shrink, Pulau Nawasena boundary clamping,
    /// single-interval progressive damage + disconnect safety, minimap sync, multiplayer authority, and Final Zone.
    /// </summary>
    public sealed class SafeZoneSystemSelfTest : MonoBehaviour
    {
        [SerializeField] private bool runOnStart = false;

        public SafeZoneSelfTestReport LastReport { get; private set; }

        private void Start()
        {
            if (runOnStart)
            {
                LastReport = RunAllTests();
            }
        }

        [ContextMenu("Run Safe Zone Self Tests")]
        public SafeZoneSelfTestReport RunAllTests()
        {
            var report = new SafeZoneSelfTestReport();

            ExecuteCase(report, "Countdown_180Seconds_And_UI_Color_States", TestCountdown180SecondsAndUiColors);
            ExecuteCase(report, "ZonePhases_All7Transitions_100_To_Final", TestAllSevenPhaseTransitions);
            ExecuteCase(report, "ZoneShrink_SmoothInterpolation_And_NawasenaBounds", TestSmoothShrinkAndNawasenaBounds);
            ExecuteCase(report, "OutsideZoneDamage_SinglePerInterval_And_DisconnectSafety", TestOutsideZoneDamageAndDisconnectSafety);
            ExecuteCase(report, "Minimap_NormalizedCoordinates_MatchWorldZone", TestMinimapSync);
            ExecuteCase(report, "Multiplayer_ServerAuthority_RejectsClientMutation", TestMultiplayerServerSyncAndAuthority);

            report.allPassed = report.failedCount == 0;
            Debug.Log($"[SafeZoneSystemSelfTest] Completed: {report.passedCount} passed, {report.failedCount} failed.");
            return report;
        }

        private static void ExecuteCase(SafeZoneSelfTestReport report, string name, Action testAction)
        {
            try
            {
                testAction();
                report.passedCount++;
                report.details.Add($"PASS: {name}");
            }
            catch (Exception ex)
            {
                report.failedCount++;
                report.details.Add($"FAIL: {name} -> {ex.Message}");
                Debug.LogError($"[SafeZoneSystemSelfTest] {name} failed: {ex}");
            }
        }

        private static void AssertTrue(bool condition, string message)
        {
            if (!condition)
            {
                throw new InvalidOperationException(message);
            }
        }

        private static void TestCountdown180SecondsAndUiColors()
        {
            var go = new GameObject("Test_Countdown");
            try
            {
                var mgr = go.AddComponent<SafeZoneManager>();
                var timer = go.AddComponent<SafeZoneTimer>();
                var dmg = go.AddComponent<SafeZoneDamage>();
                var ui = go.AddComponent<SafeZoneUI>();
                ui.Bind(mgr, timer, dmg);

                AssertTrue(mgr.StartMatchSafeZone(12345), "Server must start match safe zone.");
                AssertTrue(Mathf.Approximately(mgr.StageRemainingSeconds, 180f), "Phase 1 must start with 180s countdown.");
                AssertTrue(SafeZoneTimer.FormatCountdown(180f) == "03:00", "180s must format as 03:00.");

                ui.RefreshCountdownDisplay(180, 180f, 1, SafeZoneLifecycleStage.Countdown, false);
                AssertTrue(ui.LastCountdownLabel == "NEXT SHRINK: 03:00", "Top HUD must show NEXT SHRINK: 03:00.");

                // Advance 1 second -> 02:59
                mgr.AdvanceServerStep(1f);
                ui.RefreshCountdownDisplay(Mathf.CeilToInt(mgr.StageRemainingSeconds), 180f, 1, SafeZoneLifecycleStage.Countdown, false);
                AssertTrue(ui.LastCountdownLabel == "NEXT SHRINK: 02:59", "Countdown after 1s must show NEXT SHRINK: 02:59.");

                // Advance to 25s left -> Yellow warning color
                mgr.AdvanceServerStep(154f);
                ui.RefreshCountdownDisplay(Mathf.CeilToInt(mgr.StageRemainingSeconds), 180f, 1, SafeZoneLifecycleStage.Countdown, false);
                AssertTrue(ui.LastCountdownColor.r > 0.9f && ui.LastCountdownColor.g > 0.7f && ui.LastCountdownColor.b < 0.3f,
                    "Countdown <= 30s must turn yellow.");

                // Advance to 8s left -> Red critical color
                mgr.AdvanceServerStep(17f);
                ui.RefreshCountdownDisplay(Mathf.CeilToInt(mgr.StageRemainingSeconds), 180f, 1, SafeZoneLifecycleStage.Countdown, false);
                AssertTrue(ui.LastCountdownColor.r > 0.9f && ui.LastCountdownColor.g < 0.35f,
                    "Countdown <= 10s must turn red.");
            }
            finally
            {
                DestroyImmediate(go);
            }
        }

        private static void TestAllSevenPhaseTransitions()
        {
            var go = new GameObject("Test_Phases");
            try
            {
                var mgr = go.AddComponent<SafeZoneManager>();
                AssertTrue(mgr.StartMatchSafeZone(99), "Match safe zone should start.");
                AssertTrue(mgr.TotalPhases == 7, "Default configuration must define 7 phases.");

                float[] expectedPhaseRadii =
                {
                    2000f * 1.00f, // Phase 1: 100%
                    2000f * 0.75f, // Phase 2: 75%
                    2000f * 0.55f, // Phase 3: 55%
                    2000f * 0.35f, // Phase 4: 35%
                    2000f * 0.20f, // Phase 5: 20%
                    2000f * 0.10f, // Phase 6: 10%
                    SafeZoneManager.DefaultMinimumFinalRadiusMeters // Phase 7: Final minimum radius
                };

                for (int phaseIdx = 0; phaseIdx < expectedPhaseRadii.Length; phaseIdx++)
                {
                    AssertTrue(mgr.CurrentPhaseIndex == phaseIdx, $"Expected phase index {phaseIdx}, got {mgr.CurrentPhaseIndex}.");
                    AssertTrue(Mathf.Approximately(mgr.CurrentRadiusMeters, expectedPhaseRadii[phaseIdx]),
                        $"Phase {phaseIdx + 1} radius mismatch: expected {expectedPhaseRadii[phaseIdx]}, got {mgr.CurrentRadiusMeters}.");
                    AssertTrue(mgr.CurrentStage == SafeZoneLifecycleStage.Countdown,
                        $"Phase {phaseIdx + 1} should begin in Countdown stage.");
                    AssertTrue(Mathf.Approximately(mgr.StageRemainingSeconds, 180f),
                        $"Phase {phaseIdx + 1} must have 180s preparation countdown.");

                    // Complete 180s countdown
                    mgr.AdvanceServerStep(180f);
                    AssertTrue(mgr.CurrentStage == SafeZoneLifecycleStage.Shrinking,
                        $"Phase {phaseIdx + 1} must enter Shrinking stage after 180s countdown.");

                    // Complete shrinking
                    float shrinkDuration = mgr.StageTotalSeconds;
                    mgr.AdvanceServerStep(shrinkDuration);
                }

                AssertTrue(mgr.CurrentStage == SafeZoneLifecycleStage.FinalZoneHold,
                    "After final phase shrink, Safe Zone must hold at FinalZoneHold.");
                AssertTrue(Mathf.Approximately(mgr.CurrentRadiusMeters, SafeZoneManager.DefaultMinimumFinalRadiusMeters),
                    "Final Zone radius must remain at configured minimum radius.");
            }
            finally
            {
                DestroyImmediate(go);
            }
        }

        private static void TestSmoothShrinkAndNawasenaBounds()
        {
            var go = new GameObject("Test_Bounds");
            try
            {
                var mgr = go.AddComponent<SafeZoneManager>();
                mgr.StartMatchSafeZone(777);

                // Complete Phase 1 countdown -> enter shrink
                mgr.AdvanceServerStep(180f);
                AssertTrue(mgr.CurrentStage == SafeZoneLifecycleStage.Shrinking, "Should be shrinking.");

                float prevRadius = mgr.CurrentRadiusMeters;
                float halfDuration = mgr.StageTotalSeconds * 0.5f;
                mgr.AdvanceServerStep(halfDuration);
                float midRadius = mgr.CurrentRadiusMeters;
                AssertTrue(midRadius < prevRadius && midRadius > mgr.TargetRadiusMeters,
                    "Mid-shrink radius must interpolate smoothly between start and target.");

                // Verify target & current circles never exceed Pulau Nawasena [0, 4000]
                for (int p = 0; p < mgr.TotalPhases; p++)
                {
                    AssertTrue(mgr.TryForcePhaseFromServer(p), $"Force phase {p} should succeed on server.");
                    VerifyCircleInsideNawasena(mgr.CurrentCenterXZ, mgr.CurrentRadiusMeters, $"Phase {p + 1} current");
                    VerifyCircleInsideNawasena(mgr.TargetCenterXZ, mgr.TargetRadiusMeters, $"Phase {p + 1} target");
                }
            }
            finally
            {
                DestroyImmediate(go);
            }
        }

        private static void VerifyCircleInsideNawasena(Vector2 center, float radius, string label)
        {
            const float mapSize = MapWorldConstants.MapSizeMeters;
            AssertTrue(center.x - radius >= -0.01f && center.x + radius <= mapSize + 0.01f,
                $"{label} X bounds exceeded Pulau Nawasena (center={center.x}, r={radius}).");
            AssertTrue(center.y - radius >= -0.01f && center.y + radius <= mapSize + 0.01f,
                $"{label} Z bounds exceeded Pulau Nawasena (center={center.y}, r={radius}).");
        }

        private static void TestOutsideZoneDamageAndDisconnectSafety()
        {
            var root = new GameObject("Test_Damage");
            var playerOutsideGo = new GameObject("MockPlayerOutside");
            var playerInsideGo = new GameObject("MockPlayerInside");
            var disconnectedGo = new GameObject("MockDisconnectedPlayer");

            try
            {
                var mgr = root.AddComponent<SafeZoneManager>();
                var dmg = root.AddComponent<SafeZoneDamage>();
                dmg.BindManager(mgr);

                mgr.StartMatchSafeZone(42);
                // Move to Phase 2 (radius 1500 around ~2000,2000) so outside position is safely inside [0,4000]
                mgr.TryForcePhaseFromServer(1);

                var outsideTarget = playerOutsideGo.AddComponent<MockDamageTarget>();
                playerOutsideGo.transform.position = new Vector3(100f, 0f, 100f);

                var insideTarget = playerInsideGo.AddComponent<MockDamageTarget>();
                playerInsideGo.transform.position = new Vector3(mgr.CurrentCenterXZ.x, 0f, mgr.CurrentCenterXZ.y);

                var disconnectedTarget = disconnectedGo.AddComponent<MockDamageTarget>();
                disconnectedGo.transform.position = new Vector3(50f, 0f, 50f);

                dmg.SetLocalPlayer(playerOutsideGo.transform);
                dmg.RegisterTarget(insideTarget);
                dmg.RegisterTarget(disconnectedTarget);

                // Single interval tick applies damage exactly once
                dmg.ProcessDamageIntervalTick();
                AssertTrue(outsideTarget.HitCount == 1, "Outside target must take damage exactly once per interval.");
                AssertTrue(insideTarget.HitCount == 0, "Inside target must take zero zone damage.");
                AssertTrue(dmg.IsLocalPlayerOutside, "Local player outside status must be true.");
                AssertTrue(dmg.DirectionToSafeZone.sqrMagnitude > 0.9f, "Direction indicator vector must point to safe zone.");

                float phase2Damage = outsideTarget.TotalDamageReceived;

                // Destroy disconnected player object and tick again -> must prune safely without exception
                DestroyImmediate(disconnectedGo);
                dmg.TryForceCleanupCheckOrTickForTest(mgr);

                // Advance to Phase 5 -> damage per interval must increase
                mgr.TryForcePhaseFromServer(4);
                dmg.ProcessDamageIntervalTick();
                float phase5Damage = outsideTarget.LastDamageAmount;
                AssertTrue(phase5Damage > phase2Damage, "Damage per interval must increase in later phases.");
            }
            finally
            {
                if (playerOutsideGo != null) DestroyImmediate(playerOutsideGo);
                if (playerInsideGo != null) DestroyImmediate(playerInsideGo);
                if (disconnectedGo != null) DestroyImmediate(disconnectedGo);
                DestroyImmediate(root);
            }
        }

        private static void TestMinimapSync()
        {
            var go = new GameObject("Test_Minimap");
            try
            {
                var mgr = go.AddComponent<SafeZoneManager>();
                var minimap = go.AddComponent<SafeZoneMinimap>();
                minimap.Bind(mgr);
                mgr.StartMatchSafeZone(555);
                mgr.TryForcePhaseFromServer(2); // Phase 3: 55% = 1100m on 4000m map

                AssertTrue(minimap.TryGetNormalizedBounds(out Vector2 curCenter, out float curRadius, out Vector2 tgtCenter, out float tgtRadius),
                    "Minimap normalized bounds must be available.");
                AssertTrue(Mathf.Abs(curRadius - (1100f / 4000f)) < 0.001f,
                    "Minimap normalized radius must match world radius / mapSize.");
                AssertTrue(curCenter.x >= 0f && curCenter.x <= 1f && curCenter.y >= 0f && curCenter.y <= 1f,
                    "Minimap normalized center must be within [0,1].");
                AssertTrue(tgtRadius <= curRadius,
                    "Minimap target zone radius must be <= current zone radius.");
            }
            finally
            {
                DestroyImmediate(go);
            }
        }

        private static void TestMultiplayerServerSyncAndAuthority()
        {
            var serverGo = new GameObject("Test_Server");
            var clientGo = new GameObject("Test_Client");
            try
            {
                var bridge = new MockSafeZoneNetworkBridge(isServer: true);
                var clientBridge = new MockSafeZoneNetworkBridge(isServer: false);
                bridge.ConnectPeer(clientBridge);

                var serverMgr = serverGo.AddComponent<SafeZoneManager>();
                var clientMgr = clientGo.AddComponent<SafeZoneManager>();
                serverMgr.BindNetworkBridge(bridge);
                clientMgr.BindNetworkBridge(clientBridge);

                AssertTrue(serverMgr.StartMatchSafeZone(2026), "Server must start match.");
                serverMgr.TryForcePhaseFromServer(3); // Phase 4

                // Client must now mirror Phase 4, radius, and center
                AssertTrue(clientMgr.CurrentPhaseNumber == 4, $"Client must mirror server Phase 4, got {clientMgr.CurrentPhaseNumber}.");
                AssertTrue(Mathf.Approximately(clientMgr.CurrentRadiusMeters, serverMgr.CurrentRadiusMeters),
                    "Client radius must match server radius.");
                AssertTrue(Vector2.Distance(clientMgr.CurrentCenterXZ, serverMgr.CurrentCenterXZ) < 0.01f,
                    "Client center must match server center.");

                // Client attempts to tamper with phase or step must be rejected
                AssertTrue(!clientMgr.StartMatchSafeZone(1), "Client must NOT be allowed to start match safe zone.");
                AssertTrue(!clientMgr.TryForcePhaseFromServer(0), "Client must NOT be allowed to change phase.");
                AssertTrue(!clientMgr.AdvanceServerStep(50f), "Client must NOT advance authoritative server step.");
                AssertTrue(clientMgr.CurrentPhaseNumber == 4, "Client phase must remain unchanged after rejected tamper attempts.");
            }
            finally
            {
                DestroyImmediate(serverGo);
                DestroyImmediate(clientGo);
            }
        }

        private sealed class MockDamageTarget : MonoBehaviour, ISafeZoneDamageTarget
        {
            public Transform Transform => transform;
            public bool IsAlive => true;
            public int HitCount { get; private set; }
            public float TotalDamageReceived { get; private set; }
            public float LastDamageAmount { get; private set; }

            public void ApplySafeZoneDamage(float amount, int phaseNumber)
            {
                HitCount++;
                LastDamageAmount = amount;
                TotalDamageReceived += amount;
            }
        }

        private sealed class MockSafeZoneNetworkBridge : ISafeZoneNetworkBridge
        {
            private MockSafeZoneNetworkBridge _peer;

            public bool IsServer { get; }
            public event Action<SafeZoneNetworkSnapshot> OnSnapshotReceived;

            public MockSafeZoneNetworkBridge(bool isServer)
            {
                IsServer = isServer;
            }

            public void ConnectPeer(MockSafeZoneNetworkBridge peer)
            {
                _peer = peer;
            }

            public void BroadcastSnapshot(SafeZoneNetworkSnapshot snapshot)
            {
                _peer?.OnSnapshotReceived?.Invoke(snapshot);
            }
        }
    }

    internal static class SafeZoneDamageTestExtensions
    {
        public static void TryForceCleanupCheckOrTickForTest(this SafeZoneDamage damage, SafeZoneManager mgr)
        {
            int before = damage.TrackedTargetCount;
            damage.ProcessDamageIntervalTick();
            if (damage.TrackedTargetCount >= before)
            {
                throw new InvalidOperationException("Destroyed target was not pruned during SafeZoneDamage tick.");
            }
        }
    }
}
