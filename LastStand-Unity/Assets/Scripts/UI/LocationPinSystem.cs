using System;
using LastStand.MapLocation.Core;
using UnityEngine;

namespace LastStand.MapLocation.UI
{
    /// <summary>
    /// Manages the player's world-space location marker (pin), exact coordinate readout, and 3D beacon.
    /// </summary>
    public sealed class LocationPinSystem : MonoBehaviour
    {
        public bool HasActivePin { get; private set; }
        public Vector3 PinWorldPosition { get; private set; }
        public string PinRegionName { get; private set; } = string.Empty;

        private GameObject _worldBeacon;

        public event Action? OnPinUpdated;

        private void Awake()
        {
            _worldBeacon = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            _worldBeacon.name = "WorldLocationPinBeacon";
            Destroy(_worldBeacon.GetComponent<Collider>());
            _worldBeacon.transform.SetParent(transform, false);
            _worldBeacon.transform.localScale = new Vector3(0.9f, 35f, 0.9f);
            _worldBeacon.GetComponent<Renderer>().sharedMaterial =
                PerformanceOptimizer.GetInstancedMaterial(new Color(0.98f, 0.42f, 0.16f), 0.7f);
            _worldBeacon.SetActive(false);
        }

        public void PlacePin(Vector3 worldPos)
        {
            Vector3 clamped = new(
                Mathf.Clamp(worldPos.x, 0f, MapWorldConstants.MapSizeMeters),
                0f,
                Mathf.Clamp(worldPos.z, 0f, MapWorldConstants.MapSizeMeters)
            );

            HasActivePin = true;
            PinWorldPosition = clamped;
            PinRegionName = MapWorldConstants.GetRegionAt(clamped).DisplayName;

            if (_worldBeacon != null)
            {
                _worldBeacon.transform.position = new Vector3(clamped.x, 35f, clamped.z);
                _worldBeacon.SetActive(true);
            }

            OnPinUpdated?.Invoke();
        }

        public void ClearPin()
        {
            HasActivePin = false;
            PinWorldPosition = Vector3.zero;
            PinRegionName = string.Empty;

            if (_worldBeacon != null)
            {
                _worldBeacon.SetActive(false);
            }

            OnPinUpdated?.Invoke();
        }

        public string GetFormattedCoordinates()
        {
            return HasActivePin ? MapCoordinateUtility.FormatCoordinates(PinWorldPosition) : "No Pin Placed";
        }
    }
}
