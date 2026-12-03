using System;
using System.Collections.Generic;
using LastStand.MapLocation.Core;
using UnityEngine;

namespace LastStand.MapLocation.Android
{
    [Serializable]
    public sealed class AndroidCompatibilityTestReport
    {
        public bool allPassed;
        public int passedCount;
        public int failedCount;
        public List<string> details = new List<string>();
    }

    /// <summary>
    /// Verification suite covering Android 5.0 (API 21) through Android 15 (API 35) matrix,
    /// Low/Medium/High/Auto graphics tiering, Object Pooling, AssetBundle fallback,
    /// storage persistence fallback, and non-fatal error resilience.
    /// </summary>
    public sealed class AndroidCompatibilitySelfTest : MonoBehaviour
    {
        [SerializeField] private bool runOnStart = false;

        public AndroidCompatibilityTestReport LastReport { get; private set; }

        private void Start()
        {
            if (runOnStart)
            {
                LastReport = RunAllTests();
            }
        }

        [ContextMenu("Run Android 5.0+ Compatibility Self Tests")]
        public AndroidCompatibilityTestReport RunAllTests()
        {
            var report = new AndroidCompatibilityTestReport();

            ExecuteCase(report, "Android_API_21_To_35_Matrix_AutoTiering", TestApi21To35MatrixAndAutoGraphics);
            ExecuteCase(report, "Graphics_Low_Medium_High_Presets", TestGraphicsPresets);
            ExecuteCase(report, "ObjectPool_Spawn_Despawn_Reuse", TestObjectPoolReuse);
            ExecuteCase(report, "AssetStreaming_MissingBundle_UsesFallback", TestAssetStreamingFallback);
            ExecuteCase(report, "Storage_And_NonFatalError_Resilience", TestStorageAndNonFatalErrors);

            report.allPassed = report.failedCount == 0;
            Debug.Log($"[AndroidCompatibilitySelfTest] Completed: {report.passedCount} passed, {report.failedCount} failed.");
            return report;
        }

        private static void ExecuteCase(AndroidCompatibilityTestReport report, string name, Action action)
        {
            try
            {
                action();
                report.passedCount++;
                report.details.Add("PASS: " + name);
            }
            catch (Exception ex)
            {
                report.failedCount++;
                report.details.Add("FAIL: " + name + " -> " + ex.Message);
                Debug.LogError("[AndroidCompatibilitySelfTest] " + name + " failed: " + ex);
            }
        }

        private static void AssertTrue(bool condition, string message)
        {
            if (!condition)
            {
                throw new InvalidOperationException(message);
            }
        }

        private static void TestApi21To35MatrixAndAutoGraphics()
        {
            int[] androidApiVersions = { 21, 23, 24, 26, 28, 29, 30, 31, 33, 34, 35 };
            foreach (int api in androidApiVersions)
            {
                AssertTrue(api >= AndroidCompatibilityManager.MinimumSupportedApiLevel, $"API {api} below minSdk 21.");

                // Entry-level 1.5 GB RAM Android device -> must pick Low
                GraphicsQualityTier entryTier = GraphicsSettingsManager.DetectRecommendedTier(1536, 512, 4, 30, api);
                AssertTrue(entryTier == GraphicsQualityTier.Low, $"API {api} 1.5GB device should select Low.");

                // Mid-range 4 GB RAM Android 8-13 device -> must pick Medium
                GraphicsQualityTier midTier = GraphicsSettingsManager.DetectRecommendedTier(4096, 1024, 8, 50, Math.Max(26, api));
                AssertTrue(midTier == GraphicsQualityTier.Medium, $"API {api} 4GB device should select Medium.");

                // Flagship 8 GB RAM Android 11-15 device -> must pick High
                GraphicsQualityTier highTier = GraphicsSettingsManager.DetectRecommendedTier(8192, 4096, 8, 50, Math.Max(30, api));
                AssertTrue(highTier == GraphicsQualityTier.High, $"API {api} 8GB device should select High.");
            }
        }

        private static void TestGraphicsPresets()
        {
            var go = new GameObject("Test_Gfx");
            try
            {
                var gfx = go.AddComponent<GraphicsSettingsManager>();

                gfx.ApplyPreset(GraphicsQualityTier.Low, 30, true);
                AssertTrue(gfx.CurrentQuality == GraphicsQualityTier.Low, "Low tier should be active.");
                AssertTrue(QualitySettings.shadows == ShadowQuality.Disable, "Low tier must disable shadows.");
                AssertTrue(QualitySettings.antiAliasing == 0, "Low tier must disable anti-aliasing.");
                AssertTrue(gfx.CurrentRenderScale < 0.75f, "Low tier must apply low render scale.");

                gfx.ApplyPreset(GraphicsQualityTier.Medium, 60, true);
                AssertTrue(gfx.CurrentQuality == GraphicsQualityTier.Medium, "Medium tier should be active.");
                AssertTrue(QualitySettings.shadows == ShadowQuality.HardOnly, "Medium tier must use low/hard shadows.");

                gfx.ApplyPreset(GraphicsQualityTier.High, 60, false);
                AssertTrue(gfx.CurrentQuality == GraphicsQualityTier.High, "High tier should be active.");
                AssertTrue(QualitySettings.shadows == ShadowQuality.All, "High tier must enable medium/all shadows.");
            }
            finally
            {
                DestroyImmediate(go);
            }
        }

        private static void TestObjectPoolReuse()
        {
            var root = new GameObject("Test_Pool");
            var prefab = GameObject.CreatePrimitive(PrimitiveType.Cube);
            try
            {
                var pool = root.AddComponent<ObjectPoolManager>();
                pool.Prewarm("crate", prefab, 2);
                AssertTrue(pool.TotalPooledCount == 2, "Prewarm must queue 2 inactive objects.");

                var first = pool.Spawn("crate", prefab, Vector3.zero, Quaternion.identity);
                AssertTrue(first != null && first.activeSelf, "Spawned object must be active.");
                AssertTrue(pool.TotalPooledCount == 1, "Pool count must decrement on spawn.");

                pool.Despawn(first);
                AssertTrue(!first.activeSelf, "Despawned object must be inactive.");
                AssertTrue(pool.TotalPooledCount == 2, "Despawned object must return cleanly to pool.");
            }
            finally
            {
                if (prefab != null) DestroyImmediate(prefab);
                DestroyImmediate(root);
            }
        }

        private static void TestAssetStreamingFallback()
        {
            var go = new GameObject("Test_Streaming");
            try
            {
                var streaming = go.AddComponent<AndroidAssetStreamingManager>();
                bool fallbackTriggered = false;
                streaming.LoadLocalBundleOrFallback(
                    "non_existent_nawasena_pack.bundle",
                    _ => { },
                    () => fallbackTriggered = true
                );
                AssertTrue(fallbackTriggered, "Missing AssetBundle must immediately trigger safe fallback.");
            }
            finally
            {
                DestroyImmediate(go);
            }
        }

        private static void TestStorageAndNonFatalErrors()
        {
            var go = new GameObject("Test_Compat");
            try
            {
                var compat = go.AddComponent<AndroidCompatibilityManager>();
                compat.EnforceLandscapeFullscreen();
                AssertTrue(!Screen.autorotateToPortrait && Screen.autorotateToLandscapeLeft,
                    "Screen orientation must lock to Landscape.");

                bool saved = compat.SaveTextSafe("compat_test.txt", "nawasena_ok");
                AssertTrue(saved, "Safe storage save must succeed via file or PlayerPrefs fallback.");
                string loaded = compat.LoadTextSafe("compat_test.txt");
                AssertTrue(loaded == "nawasena_ok", "Safe storage load must return saved payload.");

                string receivedNotice = null;
                compat.OnCompatibilityNotice += msg => receivedNotice = msg;
                compat.ReportNonFatalFeatureError("VoiceChat", "Mic unavailable; gameplay continues.");
                AssertTrue(!string.IsNullOrEmpty(receivedNotice), "Non-fatal feature error must emit user notice cleanly.");
            }
            finally
            {
                DestroyImmediate(go);
            }
        }
    }
}
