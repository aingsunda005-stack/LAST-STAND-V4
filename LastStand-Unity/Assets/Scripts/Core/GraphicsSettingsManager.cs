using UnityEngine;
using UnityEngine.Rendering;

namespace LastStand.MapLocation.Core
{
    public enum GraphicsQualityTier { Low = 0, Medium = 1, High = 2, Ultra = 3 }

    /// <summary>
    /// Controls Low/Medium/High/Ultra presets, 30/60/90 FPS caps, LOD bias,
    /// Dynamic Resolution scaling, Shadows, and Occlusion Culling.
    /// </summary>
    public sealed class GraphicsSettingsManager : MonoBehaviour
    {
        public GraphicsQualityTier CurrentQuality { get; private set; } = GraphicsQualityTier.High;
        public int TargetFps { get; private set; } = 60;
        public bool DynamicResolutionEnabled { get; private set; } = true;

        public void ApplyPreset(GraphicsQualityTier tier, int fpsCap, bool dynamicResolution)
        {
            CurrentQuality = tier;
            TargetFps = Mathf.Clamp(fpsCap, 30, 90);
            DynamicResolutionEnabled = dynamicResolution;

            QualitySettings.SetQualityLevel((int)tier, true);
            Application.targetFrameRate = TargetFps;

            switch (tier)
            {
                case GraphicsQualityTier.Low:
                    QualitySettings.lodBias = 0.65f;
                    QualitySettings.shadows = ShadowQuality.Disable;
                    ScalableBufferManager.ResizeBuffers(0.7f, 0.7f);
                    break;
                case GraphicsQualityTier.Medium:
                    QualitySettings.lodBias = 0.85f;
                    QualitySettings.shadows = ShadowQuality.HardOnly;
                    ScalableBufferManager.ResizeBuffers(dynamicResolution ? 0.85f : 1f, dynamicResolution ? 0.85f : 1f);
                    break;
                case GraphicsQualityTier.High:
                    QualitySettings.lodBias = 1.1f;
                    QualitySettings.shadows = ShadowQuality.All;
                    ScalableBufferManager.ResizeBuffers(1f, 1f);
                    break;
                case GraphicsQualityTier.Ultra:
                    QualitySettings.lodBias = 1.4f;
                    QualitySettings.shadows = ShadowQuality.All;
                    ScalableBufferManager.ResizeBuffers(1f, 1f);
                    break;
            }
        }
    }
}
