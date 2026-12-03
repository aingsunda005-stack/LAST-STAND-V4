using LastStand.MapLocation.Core;
using UnityEngine;
using UnityEngine.UI;

namespace LastStand.MapLocation.SafeZone
{
    /// <summary>
    /// Synchronizes Safe Zone circles with both the rotating MiniMap radar and the 1:1 Full Tactical Map:
    /// - Current Safe Zone circle + outer danger area tint
    /// - Next Target Safe Zone circle
    /// - Smooth phase-transition circle animation matching real world coordinates on Pulau Nawasena.
    /// </summary>
    public sealed class SafeZoneMinimap : MonoBehaviour
    {
        [Header("Core References")]
        [SerializeField] private SafeZoneManager manager;
        [SerializeField] private Transform playerTransform;

        [Header("Rotating MiniMap Settings")]
        [SerializeField] private RectTransform miniMapContainer;
        [SerializeField] private float radarViewRangeMeters = 240f;
        [SerializeField] private float minimapRadiusPx = 88f;

        [Header("Full Map Settings")]
        [SerializeField] private RectTransform fullMapSurfaceRect;
        [SerializeField] private RectTransform fullMapPlayerMarker;

        [Header("Styling")]
        [SerializeField] private Color currentZoneColor = new Color(0.24f, 0.76f, 1.0f, 0.92f);
        [SerializeField] private Color nextZoneColor = new Color(1.0f, 0.84f, 0.20f, 0.88f);
        [SerializeField] private Color dangerFillColor = new Color(0.95f, 0.20f, 0.18f, 0.20f);
        [SerializeField] private float smoothLerpSpeed = 8f;

        private RectTransform _miniCurrentRing;
        private RectTransform _miniNextRing;
        private RectTransform _miniDangerRing;

        private RectTransform _fullCurrentRing;
        private RectTransform _fullNextRing;
        private RectTransform _fullDangerOverlay;

        private Texture2D _ringTexture;
        private Sprite _ringSprite;
        private Texture2D _dangerRingTexture;
        private Sprite _dangerRingSprite;

        private Vector2 _displayedCurrentCenter;
        private float _displayedCurrentRadius;
        private Vector2 _displayedTargetCenter;
        private float _displayedTargetRadius;
        private bool _hasDisplayedState;

        private void Awake()
        {
            if (manager == null) manager = GetComponent<SafeZoneManager>();
        }

        private void Start()
        {
            TryAutoBindSceneMaps();
        }

        private void OnDestroy()
        {
            if (_ringSprite != null) Destroy(_ringSprite);
            if (_ringTexture != null) Destroy(_ringTexture);
            if (_dangerRingSprite != null) Destroy(_dangerRingSprite);
            if (_dangerRingTexture != null) Destroy(_dangerRingTexture);
        }

        public void Bind(SafeZoneManager safeZoneManager)
        {
            manager = safeZoneManager;
            SnapDisplayedStateToManager();
        }

        public void BindMinimapTargets(
            RectTransform radarContainer,
            RectTransform fullMapSurface = null,
            Transform player = null,
            RectTransform fullPlayerMarker = null,
            float radarRangeMeters = 240f,
            float radarRadiusPixels = 88f)
        {
            miniMapContainer = radarContainer;
            fullMapSurfaceRect = fullMapSurface;
            if (player != null) playerTransform = player;
            if (fullPlayerMarker != null) fullMapPlayerMarker = fullPlayerMarker;
            radarViewRangeMeters = Mathf.Max(10f, radarRangeMeters);
            minimapRadiusPx = Mathf.Max(16f, radarRadiusPixels);

            EnsureRingOverlaysCreated();
            SnapDisplayedStateToManager();
        }

        private void LateUpdate()
        {
            if (manager == null || manager.CurrentStage == SafeZoneLifecycleStage.Inactive) return;

            if (!_hasDisplayedState)
            {
                SnapDisplayedStateToManager();
            }

            float lerpAlpha = 1f - Mathf.Exp(-Mathf.Max(1f, smoothLerpSpeed) * Time.deltaTime);
            _displayedCurrentCenter = Vector2.Lerp(_displayedCurrentCenter, manager.CurrentCenterXZ, lerpAlpha);
            _displayedCurrentRadius = Mathf.Lerp(_displayedCurrentRadius, manager.CurrentRadiusMeters, lerpAlpha);
            _displayedTargetCenter = Vector2.Lerp(_displayedTargetCenter, manager.TargetCenterXZ, lerpAlpha);
            _displayedTargetRadius = Mathf.Lerp(_displayedTargetRadius, manager.TargetRadiusMeters, lerpAlpha);

            UpdateRotatingMiniMap();
            UpdateFullMap();
        }

        public bool TryGetNormalizedBounds(
            out Vector2 currentNormalizedCenter,
            out float currentNormalizedRadius,
            out Vector2 targetNormalizedCenter,
            out float targetNormalizedRadius)
        {
            if (manager == null)
            {
                currentNormalizedCenter = Vector2.zero;
                currentNormalizedRadius = 0f;
                targetNormalizedCenter = Vector2.zero;
                targetNormalizedRadius = 0f;
                return false;
            }

            float mapSize = Mathf.Max(1f, manager.MapSizeMeters);
            currentNormalizedCenter = new Vector2(
                Mathf.Clamp01(manager.CurrentCenterXZ.x / mapSize),
                Mathf.Clamp01(manager.CurrentCenterXZ.y / mapSize)
            );
            currentNormalizedRadius = Mathf.Clamp01(manager.CurrentRadiusMeters / mapSize);

            targetNormalizedCenter = new Vector2(
                Mathf.Clamp01(manager.TargetCenterXZ.x / mapSize),
                Mathf.Clamp01(manager.TargetCenterXZ.y / mapSize)
            );
            targetNormalizedRadius = Mathf.Clamp01(manager.TargetRadiusMeters / mapSize);
            return true;
        }

        private void SnapDisplayedStateToManager()
        {
            if (manager == null) return;
            _displayedCurrentCenter = manager.CurrentCenterXZ;
            _displayedCurrentRadius = manager.CurrentRadiusMeters;
            _displayedTargetCenter = manager.TargetCenterXZ;
            _displayedTargetRadius = manager.TargetRadiusMeters;
            _hasDisplayedState = manager.CurrentStage != SafeZoneLifecycleStage.Inactive;
        }

        private void UpdateRotatingMiniMap()
        {
            if (miniMapContainer == null) return;
            EnsureRingOverlaysCreated();

            if (playerTransform == null)
            {
                TryResolvePlayer();
                if (playerTransform == null) return;
            }

            float scale = minimapRadiusPx / Mathf.Max(1f, radarViewRangeMeters);
            float yawRad = playerTransform.eulerAngles.y * Mathf.Deg2Rad;
            Vector3 playerPos = playerTransform.position;

            if (_miniCurrentRing != null)
            {
                Vector2 delta = new Vector2(_displayedCurrentCenter.x - playerPos.x, _displayedCurrentCenter.y - playerPos.z);
                _miniCurrentRing.anchoredPosition = RotateByHeading(delta, yawRad) * scale;
                float diameter = Mathf.Max(4f, _displayedCurrentRadius * 2f * scale);
                _miniCurrentRing.sizeDelta = new Vector2(diameter, diameter);
            }

            if (_miniDangerRing != null && _miniCurrentRing != null)
            {
                _miniDangerRing.anchoredPosition = _miniCurrentRing.anchoredPosition;
                float outerDiameter = Mathf.Max(8f, _displayedCurrentRadius * 2.5f * scale);
                _miniDangerRing.sizeDelta = new Vector2(outerDiameter, outerDiameter);
            }

            if (_miniNextRing != null)
            {
                bool showNext = manager.CurrentStage != SafeZoneLifecycleStage.FinalZoneHold;
                _miniNextRing.gameObject.SetActive(showNext);
                if (showNext)
                {
                    Vector2 delta = new Vector2(_displayedTargetCenter.x - playerPos.x, _displayedTargetCenter.y - playerPos.z);
                    _miniNextRing.anchoredPosition = RotateByHeading(delta, yawRad) * scale;
                    float diameter = Mathf.Max(4f, _displayedTargetRadius * 2f * scale);
                    _miniNextRing.sizeDelta = new Vector2(diameter, diameter);
                }
            }
        }

        private void UpdateFullMap()
        {
            if (fullMapSurfaceRect == null || !fullMapSurfaceRect.gameObject.activeInHierarchy) return;
            EnsureRingOverlaysCreated();

            float mapSize = Mathf.Max(1f, manager.MapSizeMeters);
            Vector2 surfaceSize = fullMapSurfaceRect.rect.size;
            float pxPerMeterX = surfaceSize.x / mapSize;
            float pxPerMeterY = surfaceSize.y / mapSize;

            if (_fullCurrentRing != null)
            {
                _fullCurrentRing.anchoredPosition = MapCoordinateUtility.WorldToRectLocal(
                    new Vector3(_displayedCurrentCenter.x, 0f, _displayedCurrentCenter.y),
                    fullMapSurfaceRect,
                    mapSize
                );
                _fullCurrentRing.sizeDelta = new Vector2(
                    Mathf.Max(4f, _displayedCurrentRadius * 2f * pxPerMeterX),
                    Mathf.Max(4f, _displayedCurrentRadius * 2f * pxPerMeterY)
                );
            }

            if (_fullDangerOverlay != null && _fullCurrentRing != null)
            {
                _fullDangerOverlay.anchoredPosition = _fullCurrentRing.anchoredPosition;
                _fullDangerOverlay.sizeDelta = new Vector2(
                    Mathf.Max(8f, _displayedCurrentRadius * 2.6f * pxPerMeterX),
                    Mathf.Max(8f, _displayedCurrentRadius * 2.6f * pxPerMeterY)
                );
            }

            if (_fullNextRing != null)
            {
                bool showNext = manager.CurrentStage != SafeZoneLifecycleStage.FinalZoneHold;
                _fullNextRing.gameObject.SetActive(showNext);
                if (showNext)
                {
                    _fullNextRing.anchoredPosition = MapCoordinateUtility.WorldToRectLocal(
                        new Vector3(_displayedTargetCenter.x, 0f, _displayedTargetCenter.y),
                        fullMapSurfaceRect,
                        mapSize
                    );
                    _fullNextRing.sizeDelta = new Vector2(
                        Mathf.Max(4f, _displayedTargetRadius * 2f * pxPerMeterX),
                        Mathf.Max(4f, _displayedTargetRadius * 2f * pxPerMeterY)
                    );
                }
            }

            if (fullMapPlayerMarker != null && playerTransform != null)
            {
                fullMapPlayerMarker.anchoredPosition = MapCoordinateUtility.WorldToRectLocal(
                    playerTransform.position,
                    fullMapSurfaceRect,
                    mapSize
                );
            }
        }

        private void EnsureRingOverlaysCreated()
        {
            if (miniMapContainer != null && _miniCurrentRing == null)
            {
                _miniDangerRing = CreateCircleImage(miniMapContainer, "MiniMapDangerAreaRing", GetOrCreateDangerRingSprite(), dangerFillColor);
                _miniNextRing = CreateCircleImage(miniMapContainer, "MiniMapNextZoneRing", GetOrCreateRingSprite(), nextZoneColor);
                _miniCurrentRing = CreateCircleImage(miniMapContainer, "MiniMapCurrentZoneRing", GetOrCreateRingSprite(), currentZoneColor);

                _miniCurrentRing.SetAsFirstSibling();
                _miniNextRing.SetAsFirstSibling();
                _miniDangerRing.SetAsFirstSibling();
            }

            if (fullMapSurfaceRect != null && _fullCurrentRing == null)
            {
                _fullDangerOverlay = CreateCircleImage(fullMapSurfaceRect, "FullMapDangerAreaRing", GetOrCreateDangerRingSprite(), dangerFillColor);
                _fullNextRing = CreateCircleImage(fullMapSurfaceRect, "FullMapNextZoneRing", GetOrCreateRingSprite(), nextZoneColor);
                _fullCurrentRing = CreateCircleImage(fullMapSurfaceRect, "FullMapCurrentZoneRing", GetOrCreateRingSprite(), currentZoneColor);

                _fullCurrentRing.SetAsFirstSibling();
                _fullNextRing.SetAsFirstSibling();
                _fullDangerOverlay.SetAsFirstSibling();
            }
        }

        private void TryAutoBindSceneMaps()
        {
            if (miniMapContainer == null)
            {
                var mini = FindObjectOfType<LastStand.MapLocation.UI.MiniMapController>(true);
                if (mini != null)
                {
                    miniMapContainer = mini.GetComponent<RectTransform>();
                }
            }

            if (fullMapSurfaceRect == null)
            {
                var full = FindObjectOfType<LastStand.MapLocation.UI.FullMapController>(true);
                if (full != null)
                {
                    fullMapSurfaceRect = full.GetComponent<RectTransform>();
                }
            }

            if (playerTransform == null)
            {
                TryResolvePlayer();
            }

            EnsureRingOverlaysCreated();
        }

        private void TryResolvePlayer()
        {
            GameObject tagged = GameObject.FindWithTag("Player");
            if (tagged != null)
            {
                playerTransform = tagged.transform;
                return;
            }

            GameObject named = GameObject.Find("LocalPlayer");
            if (named != null)
            {
                playerTransform = named.transform;
            }
        }

        private static RectTransform CreateCircleImage(Transform parent, string name, Sprite sprite, Color color)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var img = go.AddComponent<Image>();
            img.raycastTarget = false;
            img.sprite = sprite;
            img.color = color;

            RectTransform rt = img.rectTransform;
            rt.anchorMin = new Vector2(0.5f, 0.5f);
            rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.anchoredPosition = Vector2.zero;
            return rt;
        }

        private Sprite GetOrCreateRingSprite()
        {
            if (_ringSprite != null) return _ringSprite;

            const int size = 128;
            _ringTexture = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear
            };

            Color[] pixels = new Color[size * size];
            float half = (size - 1) * 0.5f;
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = (x - half) / half;
                    float dy = (y - half) / half;
                    float dist = Mathf.Sqrt(dx * dx + dy * dy);
                    float band = 1f - Mathf.Abs(dist - 0.95f) / 0.045f;
                    float alpha = Mathf.Clamp01(band);
                    pixels[y * size + x] = new Color(1f, 1f, 1f, alpha);
                }
            }

            _ringTexture.SetPixels(pixels);
            _ringTexture.Apply();
            _ringSprite = Sprite.Create(_ringTexture, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f));
            return _ringSprite;
        }

        private Sprite GetOrCreateDangerRingSprite()
        {
            if (_dangerRingSprite != null) return _dangerRingSprite;

            const int size = 128;
            _dangerRingTexture = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear
            };

            Color[] pixels = new Color[size * size];
            float half = (size - 1) * 0.5f;
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dx = (x - half) / half;
                    float dy = (y - half) / half;
                    float dist = Mathf.Sqrt(dx * dx + dy * dy);
                    // Outer hazard halo outside the safe circle boundary (0.80..1.00 normalized band)
                    float alpha = dist >= 0.80f && dist <= 1.00f
                        ? Mathf.Clamp01((dist - 0.80f) / 0.12f) * (1f - Mathf.Clamp01((dist - 0.96f) / 0.04f))
                        : 0f;
                    pixels[y * size + x] = new Color(1f, 1f, 1f, alpha);
                }
            }

            _dangerRingTexture.SetPixels(pixels);
            _dangerRingTexture.Apply();
            _dangerRingSprite = Sprite.Create(_dangerRingTexture, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f));
            return _dangerRingSprite;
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
