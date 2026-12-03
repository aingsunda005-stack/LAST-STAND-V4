using System.Collections.Generic;
using UnityEngine;

namespace LastStand.MapLocation.Core
{
    /// <summary>
    /// Configures GPU Instancing, Camera layer render-distance culling, and LODGroup setup for Android & PC.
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

            Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var mat = new Material(shader)
            {
                color = color,
                enableInstancing = true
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
            distances[9] = isMobile ? 280f : 420f;
            distances[10] = isMobile ? 185f : 300f;
            distances[11] = isMobile ? 65f : 110f;

            targetCamera.layerCullDistances = distances;
            targetCamera.layerCullSpherical = true;
            targetCamera.farClipPlane = isMobile ? 420f : 680f;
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
