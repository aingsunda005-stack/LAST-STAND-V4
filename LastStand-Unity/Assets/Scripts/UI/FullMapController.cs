using LastStand.MapLocation.Core;
using LastStand.MapLocation.Loot;
using LastStand.MapLocation.Player;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace LastStand.MapLocation.UI
{
    /// <summary>
    /// Full-screen clickable Tactical Map + HUD status bar for Region, Coordinates, Loot Pickup, Door Toggle, and Pin Management.
    /// </summary>
    public sealed class FullMapController : MonoBehaviour, IPointerClickHandler
    {
        private RectTransform _mapSurfaceRect;
        private LocationPinSystem _pinSystem;
        private Transform _player;
        private RectTransform _playerMapMarker;
        private RectTransform _pinMapMarker;
        private GameObject _fullMapOverlay;
        private Text _hudLocationText;
        private Text _hudPinCoordText;
        private Text _hudLootText;
        private Button _interactDoorBtn;
        private Button _pickupLootBtn;

        private PlayerMapMovementController _movement;
        private PlayerLootCollector _lootCollector;

        public bool IsMapOpen => _fullMapOverlay != null && _fullMapOverlay.activeSelf;

        public void Bind(
            GameObject fullMapOverlay,
            RectTransform mapSurfaceRect,
            LocationPinSystem pinSystem,
            Transform player,
            PlayerMapMovementController movement,
            PlayerLootCollector lootCollector,
            RectTransform playerMapMarker,
            RectTransform pinMapMarker,
            Text hudLocationText,
            Text hudPinCoordText,
            Text hudLootText,
            Button interactDoorBtn,
            Button pickupLootBtn)
        {
            _fullMapOverlay = fullMapOverlay;
            _mapSurfaceRect = mapSurfaceRect;
            _pinSystem = pinSystem;
            _player = player;
            _movement = movement;
            _lootCollector = lootCollector;
            _playerMapMarker = playerMapMarker;
            _pinMapMarker = pinMapMarker;
            _hudLocationText = hudLocationText;
            _hudPinCoordText = hudPinCoordText;
            _hudLootText = hudLootText;
            _interactDoorBtn = interactDoorBtn;
            _pickupLootBtn = pickupLootBtn;
        }

        public void ToggleFullMap()
        {
            if (_fullMapOverlay != null)
            {
                _fullMapOverlay.SetActive(!_fullMapOverlay.activeSelf);
            }
        }

        public void OnPointerClick(PointerEventData eventData)
        {
            if (_mapSurfaceRect == null || _pinSystem == null) return;
            if (RectTransformUtility.ScreenPointToLocalPointInRectangle(_mapSurfaceRect, eventData.position, eventData.pressEventCamera, out Vector2 localPt))
            {
                Vector3 worldPos = MapCoordinateUtility.RectLocalToWorld(localPt, _mapSurfaceRect, 0f);
                _pinSystem.PlacePin(worldPos);
            }
        }

        private void Update()
        {
            if (Input.GetKeyDown(KeyCode.M))
            {
                ToggleFullMap();
            }

            if (_player == null) return;

            var region = MapWorldConstants.GetRegionAt(_player.position);
            if (_hudLocationText != null)
            {
                _hudLocationText.text = $"{region.DisplayName} · {MapCoordinateUtility.FormatCoordinates(_player.position)}";
            }

            if (_hudPinCoordText != null && _pinSystem != null)
            {
                _hudPinCoordText.text = _pinSystem.HasActivePin
                    ? $"Pin ({_pinSystem.PinRegionName}): {_pinSystem.GetFormattedCoordinates()}"
                    : "Pin: Tap map to place marker";
            }

            if (_hudLootText != null && _lootCollector != null)
            {
                _hudLootText.text = $"Loot Collected: {_lootCollector.CollectedItems.Count}";
            }

            if (_interactDoorBtn != null && _movement != null)
            {
                _interactDoorBtn.gameObject.SetActive(_movement.NearestDoor != null);
            }

            if (_pickupLootBtn != null && _lootCollector != null)
            {
                _pickupLootBtn.gameObject.SetActive(_lootCollector.NearestLootInRange != null);
            }

            if (IsMapOpen && _mapSurfaceRect != null)
            {
                if (_playerMapMarker != null)
                {
                    _playerMapMarker.anchoredPosition = MapCoordinateUtility.WorldToRectLocal(_player.position, _mapSurfaceRect);
                }
                if (_pinMapMarker != null && _pinSystem != null)
                {
                    _pinMapMarker.gameObject.SetActive(_pinSystem.HasActivePin);
                    if (_pinSystem.HasActivePin)
                    {
                        _pinMapMarker.anchoredPosition = MapCoordinateUtility.WorldToRectLocal(_pinSystem.PinWorldPosition, _mapSurfaceRect);
                    }
                }
            }
        }
    }
}
