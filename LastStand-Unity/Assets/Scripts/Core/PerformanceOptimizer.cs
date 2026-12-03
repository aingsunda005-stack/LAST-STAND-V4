using System;
using System.Collections.Generic;
using UnityEngine;

namespace LastStand.MapLocation.Core
{
    /// <summary>
    /// Configures GPU Instancing, shader compatibility fallbacks for Android 5.0+ (GLES2/GLES3),
    /// Camera layer render-distance culling + Occlusion Culling, static draw-call batching, and LODGroup setup.
    /// </summary>
    public static class PerformanceOptimizer
    {
        private static readonly Dictionary<Color, Material> CachedMaterials = new();

        public static Material GetInstancedMaterial(Color color, float smoothness = 0.25f)
        {
            if (CachedMaterials.TryGetValue(color, out var existing) && existing != null)
            {
                return existing;
            }

            bool lowEndMobile = Application.isMobilePlatform &&
                                (SystemInfo.systemMemorySize <= 2200 || SystemInfo.graphicsShaderLevel < 35);

            Shader shader = lowEndMobile
                ? (Shader.Find("Mobile/Diffuse") ?? Shader.Find("Standard") ?? Shader.Find("Unlit/Color"))
                : (Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard") ?? Shader.Find("Mobile/Diffuse") ?? Shader.Find("Unlit/Color"));

            var mat = new Material(shader)
            {
                color = color,
                enableInstancing = SystemInfo.supportsInstancing
            };
            if (mat.HasProperty("_Glossiness"))
            {
                mat.SetFloat("_Glossiness", smoothness);
            }
            CachedMaterials[color] = mat;
            return mat;
        }

        public static void ConfigureCameraRenderDistances(Camera targetCamera)
        {
            if (targetCamera == null) return;

            bool isMobile = Application.isMobilePlatform;
            float[] distances = new float[32];

            // Layer 9: Buildings, Layer 10: EnvironmentProps, Layer 11: Loot
            bool lowRamMobile = isMobile && SystemInfo.systemMemorySize <= 2200;
            distances[9] = lowRamMobile ? 210f : (isMobile ? 280f : 420f);
            distances[10] = lowRamMobile ? 130f : (isMobile ? 185f : 300f);
            distances[11] = lowRamMobile ? 48f : (isMobile ? 65f : 110f);

            targetCamera.layerCullDistances = distances;
            targetCamera.layerCullSpherical = true;
            targetCamera.farClipPlane = lowRamMobile ? 340f : (isMobile ? 420f : 680f);
            targetCamera.useOcclusionCulling = true;

            if (isMobile)
            {
                targetCamera.allowHDR = false;
                targetCamera.allowMSAA = false;
            }
        }

        public static void ReduceDrawCallsForStaticRoot(GameObject staticRoot)
        {
            if (staticRoot == null) return;
            try
            {
                StaticBatchingUtility.Combine(staticRoot);
            }
            catch (Exception)
            {
                // Safely skip static batching if platform/driver rejects combined mesh layout
            }
        }

        public static void TrimUnusedMemory()
        {
            Resources.UnloadUnusedAssets();
        }

        public static LODGroup AttachSingleMeshLod(GameObject root, Renderer[] highDetailRenderers, float cullRelativeHeight = 0.04f)
        {
            var lodGroup = root.GetComponent<LODGroup>() ?? root.AddComponent<LODGroup>();
            var lods = new[]
            {
                new LOD(0.35f, highDetailRenderers),
                new LOD(cullRelativeHeight, highDetailRenderers)
            };
            lodGroup.SetLODs(lods);
            lodGroup.RecalculateBounds();
            return lodGroup;
        }

        public static LODGroup AttachTwoTierLod(GameObject root, Renderer[] lod0Renderers, Renderer[] lod1Renderers, float cullHeight = 0.03f)
        {
            var lodGroup = root.GetComponent<LODGroup>() ?? root.AddComponent<LODGroup>();
            var lods = new[]
            {
                new LOD(0.28f, lod0Renderers),
                new LOD(cullHeight, lod1Renderers)
            };
            lodGroup.SetLODs(lods);
            lodGroup.RecalculateBounds();
            return lodGroup;
        }
    }
}
