using UnityEngine;

namespace LastStand.MapLocation.Core
{
    /// <summary>
    /// Guarantees 1:1 coordinate fidelity between 3D Unity world positions and 2D Full Map / Mini Map markers.
    /// </summary>
    public static class MapCoordinateUtility
    {
        public static Vector2 WorldToNormalized(Vector3 worldPosition, float mapSize = MapWorldConstants.MapSizeMeters)
        {
            return new Vector2(
                Mathf.Clamp01(worldPosition.x / mapSize),
                Mathf.Clamp01(worldPosition.z / mapSize)
            );
        }

        public static Vector3 NormalizedToWorld(Vector2 normalizedMapPoint, float groundY = 0f, float mapSize = MapWorldConstants.MapSizeMeters)
        {
            return new Vector3(
                Mathf.Clamp01(normalizedMapPoint.x) * mapSize,
                groundY,
                Mathf.Clamp01(normalizedMapPoint.y) * mapSize
            );
        }

        public static Vector2 WorldToRectLocal(Vector3 worldPosition, RectTransform mapRect, float mapSize = MapWorldConstants.MapSizeMeters)
        {
            Vector2 norm = WorldToNormalized(worldPosition, mapSize);
            Vector2 size = mapRect.rect.size;
            return new Vector2(
                (norm.x - 0.5f) * size.x,
                (norm.y - 0.5f) * size.y
            );
        }

        public static Vector3 RectLocalToWorld(Vector2 localPoint, RectTransform mapRect, float groundY = 0f, float mapSize = MapWorldConstants.MapSizeMeters)
        {
            Vector2 size = mapRect.rect.size;
            Vector2 norm = new(
                (localPoint.x / Mathf.Max(1f, size.x)) + 0.5f,
                (localPoint.y / Mathf.Max(1f, size.y)) + 0.5f
            );
            return NormalizedToWorld(norm, groundY, mapSize);
        }

        public static string FormatCoordinates(Vector3 worldPosition)
        {
            return $"X: {Mathf.RoundToInt(worldPosition.x)}m  Z: {Mathf.RoundToInt(worldPosition.z)}m";
        }
    }
}
