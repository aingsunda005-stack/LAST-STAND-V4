using System;
using System.Collections;
using System.IO;
using LastStand.MapLocation.Core;
using UnityEngine;
#if UNITY_ANDROID
using UnityEngine.Android;
#endif

namespace LastStand.MapLocation.Android
{
    /// <summary>
    /// Ensures full Android 5.0 Lollipop (API 21) through Android 15+ compatibility:
    /// - Safe API level detection without crashing on older or newer OS versions.
    /// - Landscape Fullscreen lock and resume black-screen prevention.
    /// - API-guarded runtime permissions (RECORD_AUDIO on API 23+, POST_NOTIFICATIONS on API 33+ only).
    /// - Audio latency & microphone fallback, Scoped-Storage/PlayerPrefs persistence fallback,
    ///   network reachability monitor, and non-fatal low-memory/feature error handling.
    /// </summary>
    public sealed class AndroidCompatibilityManager : MonoBehaviour
    {
        public const int MinimumSupportedApiLevel = 21; // Android 5.0 Lollipop

        [Header("Optional Integrations")]
        [SerializeField] private GraphicsSettingsManager graphicsSettings;
        [SerializeField] private float networkCheckIntervalSeconds = 5f;

        private WaitForSecondsRealtime _networkCheckWait;
        private Coroutine _networkMonitorCoroutine;
        private bool _audioConfigured;

        public int DetectedAndroidApiLevel { get; private set; } = MinimumSupportedApiLevel;
        public bool IsApi21Compatible => DetectedAndroidApiLevel >= MinimumSupportedApiLevel;
        public bool IsMicrophoneSupported { get; private set; }
        public bool IsMicrophonePermissionGranted { get; private set; }
        public bool IsNotificationSupported { get; private set; }
        public bool IsNetworkReachable { get; private set; } = true;
        public string LastCompatibilityNotice { get; private set; } = string.Empty;

        public event Action<string> OnCompatibilityNotice;
        public event Action<bool> OnNetworkReachabilityChanged;

        private void Awake()
        {
            if (graphicsSettings == null)
            {
                graphicsSettings = GetComponent<GraphicsSettingsManager>() ?? FindObjectOfType<GraphicsSettingsManager>();
            }

            DetectedAndroidApiLevel = DetectAndroidApiLevelSafe();
            _networkCheckWait = new WaitForSecondsRealtime(Mathf.Max(2f, networkCheckIntervalSeconds));

            EnforceLandscapeFullscreen();
            ConfigureAudioForAndroid(DetectedAndroidApiLevel);
            EvaluateFeatureSupport();

            Application.lowMemory += HandleLowMemory;
        }

        private void Start()
        {
            RequestNotificationPermissionIfSupported();
            IsNetworkReachable = Application.internetReachability != NetworkReachability.NotReachable;
            if (gameObject.activeInHierarchy)
            {
                _networkMonitorCoroutine = StartCoroutine(MonitorNetworkLoop());
            }
        }

        private void OnDestroy()
        {
            Application.lowMemory -= HandleLowMemory;
            if (_networkMonitorCoroutine != null)
            {
                StopCoroutine(_networkMonitorCoroutine);
                _networkMonitorCoroutine = null;
            }
        }

        private void OnApplicationPause(bool paused)
        {
            if (!paused)
            {
                RecoverFromResume();
            }
        }

        private void OnApplicationFocus(bool hasFocus)
        {
            if (hasFocus)
            {
                RecoverFromResume();
            }
        }

        public static int DetectAndroidApiLevelSafe()
        {
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                using (var version = new AndroidJavaClass("android.os.Build$VERSION"))
                {
                    int sdkInt = version.GetStatic<int>("SDK_INT");
                    return sdkInt >= 14 ? sdkInt : MinimumSupportedApiLevel;
                }
            }
            catch (Exception)
            {
                return MinimumSupportedApiLevel;
            }
#else
            return MinimumSupportedApiLevel;
#endif
        }

        public void EnforceLandscapeFullscreen()
        {
            Screen.orientation = ScreenOrientation.AutoRotation;
            Screen.autorotateToLandscapeLeft = true;
            Screen.autorotateToLandscapeRight = true;
            Screen.autorotateToPortrait = false;
            Screen.autorotateToPortraitUpsideDown = false;
            Screen.fullScreen = true;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
        }

        public void RequestVoiceChatMicrophonePermission(Action<bool, string> onResult = null)
        {
            if (!IsMicrophoneSupported)
            {
                const string msg = "Mikrofon tidak tersedia di perangkat ini. Game tetap berjalan tanpa voice chat.";
                EmitNotice(msg);
                onResult?.Invoke(false, msg);
                return;
            }

#if UNITY_ANDROID && !UNITY_EDITOR
            if (DetectedAndroidApiLevel < 23)
            {
                // Android 5.0 - 5.1 (API 21-22) grants manifest permissions at install time
                IsMicrophonePermissionGranted = true;
                onResult?.Invoke(true, string.Empty);
                return;
            }

            if (Permission.HasUserAuthorizedPermission(Permission.Microphone))
            {
                IsMicrophonePermissionGranted = true;
                onResult?.Invoke(true, string.Empty);
                return;
            }

            var callbacks = new PermissionCallbacks();
            callbacks.PermissionGranted += _ =>
            {
                IsMicrophonePermissionGranted = true;
                onResult?.Invoke(true, string.Empty);
            };
            callbacks.PermissionDenied += _ =>
            {
                IsMicrophonePermissionGranted = false;
                const string deniedMsg = "Izin mikrofon ditolak. Voice chat dinonaktifkan, gameplay tetap berjalan.";
                EmitNotice(deniedMsg);
                onResult?.Invoke(false, deniedMsg);
            };
            callbacks.PermissionDeniedAndDontAskAgain += _ =>
            {
                IsMicrophonePermissionGranted = false;
                const string blockedMsg = "Izin mikrofon diblokir. Aktifkan di Pengaturan jika ingin memakai voice chat.";
                EmitNotice(blockedMsg);
                onResult?.Invoke(false, blockedMsg);
            };

            Permission.RequestUserPermission(Permission.Microphone, callbacks);
#else
            IsMicrophonePermissionGranted = true;
            onResult?.Invoke(true, string.Empty);
#endif
        }

        public void RequestNotificationPermissionIfSupported()
        {
            // Android 13 (API 33+) only; safely skipped on Android 5.0 - 12
            if (DetectedAndroidApiLevel < 33)
            {
                IsNotificationSupported = true;
                return;
            }

#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                const string postNotifications = "android.permission.POST_NOTIFICATIONS";
                if (!Permission.HasUserAuthorizedPermission(postNotifications))
                {
                    Permission.RequestUserPermission(postNotifications);
                }
                IsNotificationSupported = true;
            }
            catch (Exception)
            {
                IsNotificationSupported = false;
                EmitNotice("Notifikasi tidak didukung di perangkat ini; fitur utama tetap aktif.");
            }
#else
            IsNotificationSupported = true;
#endif
        }

        public bool SaveTextSafe(string fileName, string content)
        {
            if (string.IsNullOrEmpty(fileName)) return false;

            try
            {
                string dir = Application.persistentDataPath;
                if (!string.IsNullOrEmpty(dir))
                {
                    if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
                    File.WriteAllText(Path.Combine(dir, fileName), content ?? string.Empty);
                    return true;
                }
            }
            catch (Exception)
            {
                // Fallback to PlayerPrefs if filesystem is read-only or restricted
            }

            try
            {
                PlayerPrefs.SetString("ls_safe_file_" + fileName, content ?? string.Empty);
                PlayerPrefs.Save();
                return true;
            }
            catch (Exception)
            {
                EmitNotice("Penyimpanan lokal terbatas. Menggunakan memori sesi sementara.");
                return false;
            }
        }

        public string LoadTextSafe(string fileName, string fallback = "")
        {
            if (string.IsNullOrEmpty(fileName)) return fallback;

            try
            {
                string path = Path.Combine(Application.persistentDataPath ?? string.Empty, fileName);
                if (File.Exists(path))
                {
                    return File.ReadAllText(path);
                }
            }
            catch (Exception)
            {
                // Fallback to PlayerPrefs
            }

            return PlayerPrefs.GetString("ls_safe_file_" + fileName, fallback);
        }

        public void ReportNonFatalFeatureError(string featureName, string userMessage)
        {
            string msg = string.IsNullOrEmpty(userMessage)
                ? $"Fitur {featureName} tidak tersedia di perangkat ini. Mode kompatibel diaktifkan."
                : userMessage;
            EmitNotice(msg);
        }

        private void ConfigureAudioForAndroid(int apiLevel)
        {
            if (_audioConfigured) return;
            _audioConfigured = true;

            try
            {
                if (Application.isMobilePlatform && apiLevel < 26)
                {
                    // Prevent audio buffer underruns/crackling on Android 5.0 - 7.1 devices
                    AudioConfiguration cfg = AudioSettings.GetConfiguration();
                    if (cfg.dspBufferSize < 512)
                    {
                        cfg.dspBufferSize = 1024;
                        AudioSettings.Reset(cfg);
                    }
                }
            }
            catch (Exception)
            {
                // Continue safely with default audio device settings
            }
        }

        private void EvaluateFeatureSupport()
        {
            try
            {
                IsMicrophoneSupported = Microphone.devices != null && Microphone.devices.Length > 0;
            }
            catch (Exception)
            {
                IsMicrophoneSupported = false;
            }

            IsNotificationSupported = true;
        }

        private void RecoverFromResume()
        {
            EnforceLandscapeFullscreen();
            if (Time.timeScale <= 0f)
            {
                Time.timeScale = 1f;
            }

            // Prevent black screen on Android 5.0-8.0 after lock/unlock resume
            Camera mainCam = Camera.main;
            if (mainCam != null)
            {
                mainCam.enabled = true;
                if (mainCam.clearFlags == CameraClearFlags.Nothing)
                {
                    mainCam.clearFlags = CameraClearFlags.SolidColor;
                }
            }
        }

        private void HandleLowMemory()
        {
            if (graphicsSettings != null)
            {
                graphicsSettings.HandleLowMemoryEmergency();
            }

            PerformanceOptimizer.TrimUnusedMemory();
            GC.Collect();
            EmitNotice("Memori perangkat rendah. Kualitas grafis disesuaikan otomatis.");
        }

        private IEnumerator MonitorNetworkLoop()
        {
            while (enabled)
            {
                yield return _networkCheckWait;
                bool reachable = Application.internetReachability != NetworkReachability.NotReachable;
                if (reachable != IsNetworkReachable)
                {
                    IsNetworkReachable = reachable;
                    OnNetworkReachabilityChanged?.Invoke(reachable);
                    if (!reachable)
                    {
                        EmitNotice("Koneksi internet terputus. Menunggu jaringan kembali untuk multiplayer.");
                    }
                }
            }
        }

        private void EmitNotice(string message)
        {
            LastCompatibilityNotice = message;
            Debug.LogWarning("[AndroidCompatibility] " + message);
            OnCompatibilityNotice?.Invoke(message);
        }
    }
}
