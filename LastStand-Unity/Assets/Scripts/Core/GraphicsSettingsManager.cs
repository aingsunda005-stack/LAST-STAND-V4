using System;
using System.Collections;
using UnityEngine;
using UnityEngine.Rendering;

namespace LastStand.MapLocation.Core
{
    public enum GraphicsQualityTier
    {
        Low = 0,
        Medium = 1,
        High = 2,
        Ultra = 3,
        Auto = 4
    }

    /// <summary>
    /// Adaptive Graphics Manager for Android 5.0+ (API 21) and PC:
    /// - LOW: Texture Low, Shadow Off, Effects Low, AA Off, Low Render Scale
    /// - MEDIUM: Texture Medium, Shadow Low, Effects Medium, Medium Render Scale
    /// - HIGH: Texture High, Shadow Medium, Effects High, Full Render Scale
    /// - AUTO: Detects device RAM/CPU/GPU/API capability and dynamically scales resolution/tier to keep FPS stable.
    /// </summary>
    public sealed class GraphicsSettingsManager : MonoBehaviour
    {
        [Header("Startup Mode")]
        [SerializeField] private bool applyAutoOnStart = true;
        [SerializeField] private float fpsCheckIntervalSeconds = 3.0f;

        private WaitForSecondsRealtime _fpsMonitorWait;
        private Coroutine _fpsMonitorCoroutine;
        private int _framesSinceCheck;
        private float _elapsedSinceCheck;
        private int _nativeWidth;
        private int _nativeHeight;

        public GraphicsQualityTier RequestedMode { get; private set; } = GraphicsQualityTier.Auto;
        public GraphicsQualityTier CurrentQuality { get; private set; } = GraphicsQualityTier.Medium;
        public int TargetFps { get; private set; } = 60;
        public bool DynamicResolutionEnabled { get; private set; } = true;
        public bool AutoGraphicsEnabled { get; private set; } = true;
        public float CurrentRenderScale { get; private set; } = 1.0f;
        public float LastMeasuredFps { get; private set; } = 60f;

        public event Action<GraphicsQualityTier, float, int> OnGraphicsPresetApplied;

        private void Awake()
        {
            _nativeWidth = Mathf.Max(640, Screen.currentResolution.width > 0 ? Screen.currentResolution.width : Screen.width);
            _nativeHeight = Mathf.Max(360, Screen.currentResolution.height > 0 ? Screen.currentResolution.height : Screen.height);
            _fpsMonitorWait = new WaitForSecondsRealtime(Mathf.Max(1f, fpsCheckIntervalSeconds));
        }

        private void Start()
        {
            if (applyAutoOnStart)
            {
                ApplyAutoPreset();
            }
        }

        private void OnDisable()
        {
            StopAutoFpsMonitor();
        }

        private void Update()
        {
            if (!AutoGraphicsEnabled) return;
            _framesSinceCheck++;
            _elapsedSinceCheck += Time.unscaledDeltaTime;
        }

        public void ApplyAutoPreset(int androidApiLevel = 21, int overrideTargetFps = 0)
        {
            RequestedMode = GraphicsQualityTier.Auto;
            AutoGraphicsEnabled = true;

            GraphicsQualityTier detected = DetectRecommendedTier(
                SystemInfo.systemMemorySize,
                SystemInfo.graphicsMemorySize,
                SystemInfo.processorCount,
                SystemInfo.graphicsShaderLevel,
                androidApiLevel
            );

            int recommendedFps = overrideTargetFps > 0
                ? Mathf.Clamp(overrideTargetFps, 30, 90)
                : (detected == GraphicsQualityTier.Low ? 30 : 60);

            ApplyResolvedTier(detected, recommendedFps, true);
            StartAutoFpsMonitor();
        }

        public void ApplyPreset(GraphicsQualityTier tier, int fpsCap, bool dynamicResolution)
        {
            RequestedMode = tier;

            if (tier == GraphicsQualityTier.Auto)
            {
                ApplyAutoPreset(21, fpsCap);
                return;
            }

            AutoGraphicsEnabled = false;
            StopAutoFpsMonitor();
            ApplyResolvedTier(tier, fpsCap, dynamicResolution);
        }

        public static GraphicsQualityTier DetectRecommendedTier(
            int systemMemoryMb,
            int graphicsMemoryMb,
            int processorCount,
            int shaderLevel,
            int androidApiLevel)
        {
            // Conservative thresholds so Android 5.0 - 7.0 (1-2 GB RAM, GLES 2/3) run smoothly without OOM
            if (systemMemoryMb > 0 && systemMemoryMb <= 2200)
            {
                return GraphicsQualityTier.Low;
            }
            if (processorCount > 0 && processorCount <= 4)
            {
                return GraphicsQualityTier.Low;
            }
            if (shaderLevel > 0 && shaderLevel < 35)
            {
                return GraphicsQualityTier.Low;
            }
            if (androidApiLevel > 0 && androidApiLevel < 24 && systemMemoryMb <= 3200)
            {
                return GraphicsQualityTier.Low;
            }

            if ((systemMemoryMb > 0 && systemMemoryMb <= 4200) || (graphicsMemoryMb > 0 && graphicsMemoryMb <= 1024))
            {
                return GraphicsQualityTier.Medium;
            }

            return GraphicsQualityTier.High;
        }

        private void ApplyResolvedTier(GraphicsQualityTier tier, int fpsCap, bool dynamicResolution)
        {
            CurrentQuality = tier;
            TargetFps = Mathf.Clamp(fpsCap, 30, 90);
            DynamicResolutionEnabled = dynamicResolution;

            int levelCount = QualitySettings.names != null ? QualitySettings.names.Length : 0;
            if (levelCount > 0)
            {
                QualitySettings.SetQualityLevel(Mathf.Clamp((int)tier, 0, levelCount - 1), true);
            }

            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = TargetFps;

            switch (tier)
            {
                case GraphicsQualityTier.Low:
                    QualitySettings.globalTextureMipmapLimit = 2; // Texture Low (quarter res)
                    QualitySettings.shadows = ShadowQuality.Disable; // Shadow Off
                    QualitySettings.shadowResolution = ShadowResolution.Low;
                    QualitySettings.shadowDistance = 0f;
                    QualitySettings.softParticles = false; // Effects Low
                    QualitySettings.particleRaycastBudget = 16;
                    QualitySettings.antiAliasing = 0; // Anti-Aliasing Off
                    QualitySettings.lodBias = 0.60f;
                    ApplySafeRenderScale(0.68f);
                    break;

                case GraphicsQualityTier.Medium:
                    QualitySettings.globalTextureMipmapLimit = 1; // Texture Medium (half res)
                    QualitySettings.shadows = ShadowQuality.HardOnly; // Shadow Low
                    QualitySettings.shadowResolution = ShadowResolution.Low;
                    QualitySettings.shadowDistance = 35f;
                    QualitySettings.softParticles = false; // Effects Medium
                    QualitySettings.particleRaycastBudget = 64;
                    QualitySettings.antiAliasing = 0;
                    QualitySettings.lodBias = 0.85f;
                    ApplySafeRenderScale(dynamicResolution ? 0.84f : 0.90f);
                    break;

                case GraphicsQualityTier.High:
                    QualitySettings.globalTextureMipmapLimit = 0; // Texture High (full res)
                    QualitySettings.shadows = ShadowQuality.All; // Shadow Medium
                    QualitySettings.shadowResolution = ShadowResolution.Medium;
                    QualitySettings.shadowDistance = 60f;
                    QualitySettings.softParticles = true; // Effects High
                    QualitySettings.particleRaycastBudget = 256;
                    QualitySettings.antiAliasing = Application.isMobilePlatform ? 0 : 2;
                    QualitySettings.lodBias = 1.10f;
                    ApplySafeRenderScale(dynamicResolution ? 0.95f : 1.0f);
                    break;

                case GraphicsQualityTier.Ultra:
                    QualitySettings.globalTextureMipmapLimit = 0;
                    QualitySettings.shadows = ShadowQuality.All;
                    QualitySettings.shadowResolution = ShadowResolution.High;
                    QualitySettings.shadowDistance = 85f;
                    QualitySettings.softParticles = true;
                    QualitySettings.particleRaycastBudget = 512;
                    QualitySettings.antiAliasing = 2;
                    QualitySettings.lodBias = 1.35f;
                    ApplySafeRenderScale(1.0f);
                    break;
            }

            OnGraphicsPresetApplied?.Invoke(CurrentQuality, CurrentRenderScale, TargetFps);
        }

        public void ApplySafeRenderScale(float scale)
        {
            CurrentRenderScale = Mathf.Clamp(scale, 0.58f, 1.0f);

            try
            {
                ScalableBufferManager.ResizeBuffers(CurrentRenderScale, CurrentRenderScale);
            }
            catch (Exception)
            {
                // Fallback for older Android 5.0 / OpenGL ES 2.0 drivers where dynamic buffers are unavailable
            }

            if (Application.isMobilePlatform && _nativeWidth > 0 && _nativeHeight > 0)
            {
                int targetW = Mathf.Max(640, Mathf.RoundToInt(_nativeWidth * CurrentRenderScale));
                int targetH = Mathf.Max(360, Mathf.RoundToInt(_nativeHeight * CurrentRenderScale));
                if (Mathf.Abs(Screen.width - targetW) > 32)
                {
                    Screen.SetResolution(targetW, targetH, FullScreenMode.FullScreenWindow);
                }
            }
        }

        public void HandleLowMemoryEmergency()
        {
            if (CurrentQuality > GraphicsQualityTier.Low)
            {
                ApplyResolvedTier(GraphicsQualityTier.Low, 30, true);
            }
            else if (CurrentRenderScale > 0.62f)
            {
                ApplySafeRenderScale(0.60f);
            }
        }

        private void StartAutoFpsMonitor()
        {
            StopAutoFpsMonitor();
            _framesSinceCheck = 0;
            _elapsedSinceCheck = 0f;
            if (gameObject.activeInHierarchy)
            {
                _fpsMonitorCoroutine = StartCoroutine(MonitorFpsLoop());
            }
        }

        private void StopAutoFpsMonitor()
        {
            if (_fpsMonitorCoroutine != null)
            {
                StopCoroutine(_fpsMonitorCoroutine);
                _fpsMonitorCoroutine = null;
            }
        }

        private IEnumerator MonitorFpsLoop()
        {
            while (enabled && AutoGraphicsEnabled)
            {
                yield return _fpsMonitorWait;

                if (_elapsedSinceCheck <= 0.1f) continue;

                LastMeasuredFps = _framesSinceCheck / _elapsedSinceCheck;
                _framesSinceCheck = 0;
                _elapsedSinceCheck = 0f;

                float minAcceptableFps = TargetFps * 0.78f;
                if (LastMeasuredFps < minAcceptableFps)
                {
                    if (CurrentRenderScale > 0.66f)
                    {
                        ApplySafeRenderScale(CurrentRenderScale - 0.10f);
                    }
                    else if (CurrentQuality > GraphicsQualityTier.Low)
                    {
                        ApplyResolvedTier(CurrentQuality - 1, CurrentQuality - 1 == GraphicsQualityTier.Low ? 30 : TargetFps, true);
                    }
                }
            }

            _fpsMonitorCoroutine = null;
        }
    }
}
