using System;
using System.Collections;
using UnityEngine;
using UnityEngine.UI;

namespace LastStand.MapLocation.SafeZone
{
    /// <summary>
    /// Event-driven Safe Zone HUD controller:
    /// - Updates top-center phase & countdown text strictly 1x per second (zero per-frame text allocations).
    /// - Colors countdown Yellow when time is almost up and Red right before/during shrink.
    /// - Shows OUTSIDE SAFE ZONE warning banner, pulsing red screen-edge vignette, and directional arrow when outside.
    /// </summary>
    public sealed class SafeZoneUI : MonoBehaviour
    {
        [Header("Core References")]
        [SerializeField] private SafeZoneManager manager;
        [SerializeField] private SafeZoneTimer timer;
        [SerializeField] private SafeZoneDamage damageSystem;
        [SerializeField] private Transform localPlayerTransform;

        [Header("Countdown Thresholds & Colors")]
        [SerializeField] private float warningYellowSeconds = 30f;
        [SerializeField] private float criticalRedSeconds = 10f;
        [SerializeField] private Color normalTimerColor = new Color(0.95f, 0.97f, 1.0f, 1.0f);
        [SerializeField] private Color yellowTimerColor = new Color(1.0f, 0.84f, 0.16f, 1.0f);
        [SerializeField] private Color redTimerColor = new Color(0.98f, 0.24f, 0.22f, 1.0f);

        [Header("Optional Pre-Wired HUD Elements")]
        [SerializeField] private Text phaseHeaderText;
        [SerializeField] private Text countdownText;
        [SerializeField] private GameObject outsideWarningGroup;
        [SerializeField] private Text outsideWarningText;
        [SerializeField] private Text outsideDistanceText;
        [SerializeField] private RectTransform directionArrowRect;
        [SerializeField] private Image dangerEdgeVignette;

        private Canvas _autoCanvas;
        private Texture2D _vignetteTexture;
        private Sprite _vignetteSprite;
        private Texture2D _arrowTexture;
        private Sprite _arrowSprite;
        private Coroutine _vignettePulseCoroutine;
        private bool _isSubscribed;
        private bool _isOutside;
        private float _damageFlashBoost;

        public string LastPhaseLabel { get; private set; } = string.Empty;
        public string LastCountdownLabel { get; private set; } = string.Empty;
        public Color LastCountdownColor { get; private set; } = Color.white;
        public bool IsOutsideWarningVisible => outsideWarningGroup != null && outsideWarningGroup.activeSelf;

        private void Awake()
        {
            if (manager == null) manager = GetComponent<SafeZoneManager>();
            if (timer == null) timer = GetComponent<SafeZoneTimer>();
            if (damageSystem == null) damageSystem = GetComponent<SafeZoneDamage>();

            EnsureHudBuilt();
            SetOutsideWarningVisible(false);
        }

        private void OnEnable()
        {
            SubscribeEvents();
        }

        private void OnDisable()
        {
            UnsubscribeEvents();
            StopVignettePulse();
        }

        private void OnDestroy()
        {
            UnsubscribeEvents();
            StopVignettePulse();

            if (_vignetteSprite != null) Destroy(_vignetteSprite);
            if (_vignetteTexture != null) Destroy(_vignetteTexture);
            if (_arrowSprite != null) Destroy(_arrowSprite);
            if (_arrowTexture != null) Destroy(_arrowTexture);
        }

        public void Bind(SafeZoneManager safeZoneManager, SafeZoneTimer safeZoneTimer, SafeZoneDamage safeZoneDamage, Transform playerTransform = null)
        {
            UnsubscribeEvents();
            manager = safeZoneManager;
            timer = safeZoneTimer;
            damageSystem = safeZoneDamage;
            if (playerTransform != null)
            {
                localPlayerTransform = playerTransform;
            }
            EnsureHudBuilt();
            SubscribeEvents();

            if (manager != null && manager.CurrentStage != SafeZoneLifecycleStage.Inactive)
            {
                RefreshCountdownDisplay(
                    Mathf.CeilToInt(manager.StageRemainingSeconds),
                    manager.StageTotalSeconds,
                    manager.CurrentPhaseNumber,
                    manager.CurrentStage,
                    manager.IsFinalPhase
                );
            }
        }

        public void SetLocalPlayerTransform(Transform playerTransform)
        {
            localPlayerTransform = playerTransform;
        }

        private void SubscribeEvents()
        {
            if (_isSubscribed) return;

            if (timer != null)
            {
                timer.OnSecondTick += HandleSecondTick;
            }
            if (manager != null)
            {
                manager.OnPhaseChanged += HandlePhaseChanged;
                manager.OnStageChanged += HandleStageChanged;
            }
            if (damageSystem != null)
            {
                damageSystem.OnLocalPlayerZoneStatusChanged += HandleLocalZoneStatusChanged;
                damageSystem.OnLocalPlayerDamaged += HandleLocalPlayerDamaged;
            }

            _isSubscribed = true;
        }

        private void UnsubscribeEvents()
        {
            if (!_isSubscribed) return;

            if (timer != null)
            {
                timer.OnSecondTick -= HandleSecondTick;
            }
            if (manager != null)
            {
                manager.OnPhaseChanged -= HandlePhaseChanged;
                manager.OnStageChanged -= HandleStageChanged;
            }
            if (damageSystem != null)
            {
                damageSystem.OnLocalPlayerZoneStatusChanged -= HandleLocalZoneStatusChanged;
                damageSystem.OnLocalPlayerDamaged -= HandleLocalPlayerDamaged;
            }

            _isSubscribed = false;
        }

        private void HandleSecondTick(int remainingWholeSeconds, float totalStageSeconds, int phaseNumber, SafeZoneLifecycleStage stage, bool isFinalPhase)
        {
            RefreshCountdownDisplay(remainingWholeSeconds, totalStageSeconds, phaseNumber, stage, isFinalPhase);
        }

        private void HandlePhaseChanged(int phaseNumber, bool isFinalPhase)
        {
            if (manager == null) return;
            RefreshCountdownDisplay(
                Mathf.CeilToInt(manager.StageRemainingSeconds),
                manager.StageTotalSeconds,
                phaseNumber,
                manager.CurrentStage,
                isFinalPhase
            );
        }

        private void HandleStageChanged(SafeZoneLifecycleStage stage)
        {
            if (manager == null) return;
            RefreshCountdownDisplay(
                Mathf.CeilToInt(manager.StageRemainingSeconds),
                manager.StageTotalSeconds,
                manager.CurrentPhaseNumber,
                stage,
                manager.IsFinalPhase
            );
        }

        private void HandleLocalZoneStatusChanged(bool isOutside, Vector3 directionToSafeZone, float distanceOutsideMeters, float damagePerInterval)
        {
            _isOutside = isOutside;
            SetOutsideWarningVisible(isOutside);

            if (!isOutside)
            {
                StopVignettePulse();
                return;
            }

            if (outsideWarningText != null)
            {
                outsideWarningText.text = "OUTSIDE SAFE ZONE";
            }

            if (outsideDistanceText != null)
            {
                outsideDistanceText.text = $"SAFE ZONE: {Mathf.CeilToInt(distanceOutsideMeters)}m  (-{damagePerInterval:0.#} HP)";
            }

            UpdateDirectionArrow(directionToSafeZone);
            EnsureVignettePulseRunning();
        }

        private void HandleLocalPlayerDamaged(float damageAmount, int phaseNumber)
        {
            _damageFlashBoost = 0.28f;
        }

        public void RefreshCountdownDisplay(int remainingWholeSeconds, float totalStageSeconds, int phaseNumber, SafeZoneLifecycleStage stage, bool isFinalPhase)
        {
            string formattedTime = SafeZoneTimer.FormatCountdown(remainingWholeSeconds);

            if (stage == SafeZoneLifecycleStage.FinalZoneHold)
            {
                LastPhaseLabel = "FINAL ZONE";
                LastCountdownLabel = "FINAL ZONE ACTIVE";
                LastCountdownColor = redTimerColor;
            }
            else if (stage == SafeZoneLifecycleStage.Shrinking)
            {
                LastPhaseLabel = isFinalPhase ? "FINAL ZONE" : $"ZONE PHASE {phaseNumber}";
                LastCountdownLabel = $"SHRINKING: {formattedTime}";
                LastCountdownColor = redTimerColor;
            }
            else if (stage == SafeZoneLifecycleStage.Countdown)
            {
                LastPhaseLabel = $"SAFE ZONE · ZONE PHASE {phaseNumber}";
                LastCountdownLabel = $"NEXT SHRINK: {formattedTime}";

                if (remainingWholeSeconds <= Mathf.RoundToInt(criticalRedSeconds))
                {
                    LastCountdownColor = redTimerColor;
                }
                else if (remainingWholeSeconds <= Mathf.RoundToInt(warningYellowSeconds))
                {
                    LastCountdownColor = yellowTimerColor;
                }
                else
                {
                    LastCountdownColor = normalTimerColor;
                }
            }
            else
            {
                LastPhaseLabel = "SAFE ZONE";
                LastCountdownLabel = "NEXT SHRINK: --:--";
                LastCountdownColor = normalTimerColor;
            }

            if (phaseHeaderText != null)
            {
                phaseHeaderText.text = LastPhaseLabel;
            }

            if (countdownText != null)
            {
                countdownText.text = LastCountdownLabel;
                countdownText.color = LastCountdownColor;
            }
        }

        private void UpdateDirectionArrow(Vector3 worldDirToSafeZone)
        {
            if (directionArrowRect == null || worldDirToSafeZone.sqrMagnitude <= 1e-4f) return;

            Transform referenceTransform = localPlayerTransform;
            if (referenceTransform == null && damageSystem != null)
            {
                referenceTransform = damageSystem.LocalPlayerTransform;
            }
            if (referenceTransform == null && Camera.main != null)
            {
                referenceTransform = Camera.main.transform;
            }

            float angleDeg = 0f;
            if (referenceTransform != null)
            {
                Vector3 flatForward = referenceTransform.forward;
                flatForward.y = 0f;
                if (flatForward.sqrMagnitude <= 1e-4f) flatForward = Vector3.forward;
                flatForward.Normalize();

                Vector3 flatTarget = new Vector3(worldDirToSafeZone.x, 0f, worldDirToSafeZone.z).normalized;
                angleDeg = -Vector3.SignedAngle(flatForward, flatTarget, Vector3.up);
            }
            else
            {
                angleDeg = -Mathf.Atan2(worldDirToSafeZone.x, worldDirToSafeZone.z) * Mathf.Rad2Deg;
            }

            directionArrowRect.localRotation = Quaternion.Euler(0f, 0f, angleDeg);
        }

        private void SetOutsideWarningVisible(bool visible)
        {
            if (outsideWarningGroup != null)
            {
                outsideWarningGroup.SetActive(visible);
            }
            if (dangerEdgeVignette != null)
            {
                dangerEdgeVignette.gameObject.SetActive(visible);
                if (!visible)
                {
                    Color c = dangerEdgeVignette.color;
                    c.a = 0f;
                    dangerEdgeVignette.color = c;
                }
            }
        }

        private void EnsureVignettePulseRunning()
        {
            if (_vignettePulseCoroutine == null && gameObject.activeInHierarchy)
            {
                _vignettePulseCoroutine = StartCoroutine(RunOutsideVignettePulse());
            }
        }

        private void StopVignettePulse()
        {
            if (_vignettePulseCoroutine != null)
            {
                StopCoroutine(_vignettePulseCoroutine);
                _vignettePulseCoroutine = null;
            }
        }

        private IEnumerator RunOutsideVignettePulse()
        {
            float elapsed = 0f;
            while (_isOutside && dangerEdgeVignette != null)
            {
                elapsed += Time.unscaledDeltaTime * 3.8f;
                _damageFlashBoost = Mathf.Max(0f, _damageFlashBoost - Time.unscaledDeltaTime * 1.4f);

                float baseAlpha = 0.24f + 0.16f * (0.5f + 0.5f * Mathf.Sin(elapsed));
                Color c = redTimerColor;
                c.a = Mathf.Clamp01(baseAlpha + _damageFlashBoost);
                dangerEdgeVignette.color = c;

                yield return null;
            }

            _vignettePulseCoroutine = null;
        }

        private void EnsureHudBuilt()
        {
            if (phaseHeaderText != null && countdownText != null && outsideWarningGroup != null)
            {
                return;
            }

            Canvas targetCanvas = GetComponentInParent<Canvas>();
            if (targetCanvas == null)
            {
                targetCanvas = FindObjectOfType<Canvas>();
            }

            if (targetCanvas == null)
            {
                var canvasGo = new GameObject("SafeZoneHudCanvas");
                canvasGo.transform.SetParent(transform, false);
                _autoCanvas = canvasGo.AddComponent<Canvas>();
                _autoCanvas.renderMode = RenderMode.ScreenSpaceOverlay;
                _autoCanvas.sortingOrder = 50;
                var scaler = canvasGo.AddComponent<CanvasScaler>();
                scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
                scaler.referenceResolution = new Vector2(1280f, 720f);
                targetCanvas = _autoCanvas;
            }

            Font uiFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");

            // Red edge warning vignette
            if (dangerEdgeVignette == null)
            {
                var vigGo = new GameObject("SafeZoneDangerVignette");
                vigGo.transform.SetParent(targetCanvas.transform, false);
                dangerEdgeVignette = vigGo.AddComponent<Image>();
                dangerEdgeVignette.raycastTarget = false;
                dangerEdgeVignette.sprite = GetOrCreateVignetteSprite();
                dangerEdgeVignette.color = new Color(redTimerColor.r, redTimerColor.g, redTimerColor.b, 0f);
                RectTransform rt = dangerEdgeVignette.rectTransform;
                rt.anchorMin = Vector2.zero;
                rt.anchorMax = Vector2.one;
                rt.offsetMin = Vector2.zero;
                rt.offsetMax = Vector2.zero;
                vigGo.SetActive(false);
            }

            // Top-center Safe Zone panel
            if (phaseHeaderText == null || countdownText == null)
            {
                var panelGo = new GameObject("SafeZoneTopCountdownPanel");
                panelGo.transform.SetParent(targetCanvas.transform, false);
                var panelImg = panelGo.AddComponent<Image>();
                panelImg.raycastTarget = false;
                panelImg.color = new Color(0.05f, 0.08f, 0.12f, 0.78f);
                RectTransform panelRt = panelGo.GetComponent<RectTransform>();
                panelRt.anchorMin = new Vector2(0.5f, 1f);
                panelRt.anchorMax = new Vector2(0.5f, 1f);
                panelRt.pivot = new Vector2(0.5f, 1f);
                panelRt.anchoredPosition = new Vector2(0f, -12f);
                panelRt.sizeDelta = new Vector2(290f, 60f);

                if (phaseHeaderText == null)
                {
                    phaseHeaderText = CreateText(panelGo.transform, "SafeZonePhaseLabel", new Vector2(0f, -14f), new Vector2(270f, 22f), uiFont, 14, FontStyle.Bold, new Color(0.75f, 0.86f, 0.98f, 1f));
                    phaseHeaderText.text = "SAFE ZONE";
                }

                if (countdownText == null)
                {
                    countdownText = CreateText(panelGo.transform, "SafeZoneCountdownLabel", new Vector2(0f, -38f), new Vector2(270f, 28f), uiFont, 19, FontStyle.Bold, normalTimerColor);
                    countdownText.text = "NEXT SHRINK: 03:00";
                }
            }

            // Outside Safe Zone alert & direction indicator
            if (outsideWarningGroup == null)
            {
                outsideWarningGroup = new GameObject("OutsideSafeZoneAlert");
                outsideWarningGroup.transform.SetParent(targetCanvas.transform, false);
                var bg = outsideWarningGroup.AddComponent<Image>();
                bg.raycastTarget = false;
                bg.color = new Color(0.38f, 0.04f, 0.05f, 0.84f);
                RectTransform rt = outsideWarningGroup.GetComponent<RectTransform>();
                rt.anchorMin = new Vector2(0.5f, 1f);
                rt.anchorMax = new Vector2(0.5f, 1f);
                rt.pivot = new Vector2(0.5f, 1f);
                rt.anchoredPosition = new Vector2(0f, -80f);
                rt.sizeDelta = new Vector2(310f, 68f);

                outsideWarningText = CreateText(outsideWarningGroup.transform, "OutsideAlertTitle", new Vector2(-14f, -16f), new Vector2(236f, 24f), uiFont, 15, FontStyle.Bold, new Color(1f, 0.92f, 0.92f, 1f));
                outsideWarningText.text = "OUTSIDE SAFE ZONE";

                outsideDistanceText = CreateText(outsideWarningGroup.transform, "OutsideDistanceText", new Vector2(-14f, -42f), new Vector2(236f, 20f), uiFont, 12, FontStyle.Normal, new Color(1f, 0.78f, 0.74f, 1f));
                outsideDistanceText.text = "SAFE ZONE: 0m";

                var arrowGo = new GameObject("SafeZoneDirectionArrow");
                arrowGo.transform.SetParent(outsideWarningGroup.transform, false);
                var arrowImg = arrowGo.AddComponent<Image>();
                arrowImg.raycastTarget = false;
                arrowImg.sprite = GetOrCreateArrowSprite();
                arrowImg.color = new Color(1f, 0.84f, 0.2f, 1f);
                directionArrowRect = arrowImg.rectTransform;
                directionArrowRect.anchorMin = new Vector2(1f, 0.5f);
                directionArrowRect.anchorMax = new Vector2(1f, 0.5f);
                directionArrowRect.pivot = new Vector2(0.5f, 0.5f);
                directionArrowRect.anchoredPosition = new Vector2(-28f, 0f);
                directionArrowRect.sizeDelta = new Vector2(30f, 30f);

                outsideWarningGroup.SetActive(false);
            }
        }

        private static Text CreateText(Transform parent, string name, Vector2 anchoredPos, Vector2 size, Font font, int fontSize, FontStyle style, Color color)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var txt = go.AddComponent<Text>();
            txt.raycastTarget = false;
            txt.font = font;
            txt.fontSize = fontSize;
            txt.fontStyle = style;
            txt.alignment = TextAnchor.MiddleCenter;
            txt.color = color;

            RectTransform rt = txt.rectTransform;
            rt.anchorMin = new Vector2(0.5f, 1f);
            rt.anchorMax = new Vector2(0.5f, 1f);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.anchoredPosition = anchoredPos;
            rt.sizeDelta = size;
            return txt;
        }

        private Sprite GetOrCreateVignetteSprite()
        {
            if (_vignetteSprite != null) return _vignetteSprite;

            const int size = 64;
            _vignetteTexture = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear
            };

            Color[] pixels = new Color[size * size];
            for (int y = 0; y < size; y++)
            {
                float ny = Mathf.Abs((y / (float)(size - 1)) * 2f - 1f);
                for (int x = 0; x < size; x++)
                {
                    float nx = Mathf.Abs((x / (float)(size - 1)) * 2f - 1f);
                    float edge = Mathf.Max(nx, ny);
                    float alpha = Mathf.Pow(Mathf.Clamp01((edge - 0.52f) / 0.48f), 1.6f);
                    pixels[y * size + x] = new Color(1f, 1f, 1f, alpha);
                }
            }

            _vignetteTexture.SetPixels(pixels);
            _vignetteTexture.Apply();
            _vignetteSprite = Sprite.Create(_vignetteTexture, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f));
            return _vignetteSprite;
        }

        private Sprite GetOrCreateArrowSprite()
        {
            if (_arrowSprite != null) return _arrowSprite;

            const int size = 32;
            _arrowTexture = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear
            };

            Color[] pixels = new Color[size * size];
            for (int y = 0; y < size; y++)
            {
                float ny = y / (float)(size - 1);
                for (int x = 0; x < size; x++)
                {
                    float nx = Mathf.Abs((x / (float)(size - 1)) * 2f - 1f);
                    bool insideTriangle = ny >= 0.15f && nx <= (1f - ny) * 0.85f;
                    pixels[y * size + x] = insideTriangle ? Color.white : Color.clear;
                }
            }

            _arrowTexture.SetPixels(pixels);
            _arrowTexture.Apply();
            _arrowSprite = Sprite.Create(_arrowTexture, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f));
            return _arrowSprite;
        }
    }
}
