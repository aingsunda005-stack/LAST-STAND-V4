using System.Collections.Generic;
using LastStand.MapLocation.Core;
using UnityEngine;
using UnityEngine.UI;

namespace LastStand.MapLocation.UI
{
    /// <summary>
    /// Lightweight UI Mini Map following player position & heading rotation in real time,
    /// rendering region icons and the player's location pin without an expensive 2nd Camera RenderTexture.
    /// </summary>
    public sealed class MiniMapController : MonoBehaviour
    {
        [SerializeField] private float radarViewRangeMeters = 240f;
        [SerializeField] private float minimapRadiusPx = 88f;

        private Transform _player;
        private LocationPinSystem _pinSystem;
        private RectTransform _radarContainer;
        private RectTransform _playerArrowIcon;
        private RectTransform _pinMarkerIcon;
        private readonly List<(RegionDefinition Region, RectTransform Icon)> _regionIcons = new();

        public void Initialize(
            Transform player,
            LocationPinSystem pinSystem,
            RectTransform radarContainer,
            RectTransform playerArrowIcon,
            RectTransform pinMarkerIcon,
            List<(RegionDefinition, RectTransform)> regionIcons)
        {
            _player = player;
            _pinSystem = pinSystem;
            _radarContainer = radarContainer;
            _playerArrowIcon = playerArrowIcon;
            _pinMarkerIcon = pinMarkerIcon;
            _regionIcons.Clear();
            _regionIcons.AddRange(regionIcons);
        }

        private void LateUpdate()
        {
            if (_player == null || _radarContainer == null) return;

            float scale = minimapRadiusPx / Mathf.Max(1f, radarViewRangeMeters);
            float playerYawRad = _player.eulerAngles.y * Mathf.Deg2Rad;
            Vector3 playerPos = _player.position;

            // Player icon remains centered and points upward while radar rotates relative to player heading
            if (_playerArrowIcon != null)
            {
                _playerArrowIcon.anchoredPosition = Vector2.zero;
                _playerArrowIcon.localRotation = Quaternion.identity;
            }

            // Update 4 Region landmarks
            for (int i = 0; i < _regionIcons.Count; i++)
            {
                var (region, icon) = _regionIcons[i];
                Vector2 delta = new(region.CenterXZ.x - playerPos.x, region.CenterXZ.y - playerPos.z);
                Vector2 rotated = RotateByHeading(delta, playerYawRad) * scale;
                if (rotated.magnitude > minimapRadiusPx - 10f)
                {
                    rotated = rotated.normalized * (minimapRadiusPx - 10f);
                }
                icon.anchoredPosition = rotated;
            }

            // Update Location Pin icon on Mini Map
            if (_pinMarkerIcon != null)
            {
                if (_pinSystem != null && _pinSystem.HasActivePin)
                {
                    _pinMarkerIcon.gameObject.SetActive(true);
                    Vector2 delta = new(_pinSystem.PinWorldPosition.x - playerPos.x, _pinSystem.PinWorldPosition.z - playerPos.z);
                    Vector2 rotated = RotateByHeading(delta, playerYawRad) * scale;
                    if (rotated.magnitude > minimapRadiusPx - 8f)
                    {
                        rotated = rotated.normalized * (minimapRadiusPx - 8f);
                    }
                    _pinMarkerIcon.anchoredPosition = rotated;
                }
                else
                {
                    _pinMarkerIcon.gameObject.SetActive(false);
                }
            }
        }

        private static Vector2 RotateByHeading(Vector2 v, float yawRad)
        {
            float cos = Mathf.Cos(yawRad);
            float sin = Mathf.Sin(yawRad);
            return new Vector2(
                v.x * cos - v.y * sin,
                v.x * sin + v.y * cos
            );
        }
    }
}
