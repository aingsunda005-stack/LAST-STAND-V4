#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.Rendering;

namespace LastStand.MapLocation.Editor
{
    /// <summary>
    /// Enforces Android 5.0 Lollipop (API 21) through API 34 compatibility, ARM64 + ARMv7 support,
    /// OpenGL ES 3.0 + 2.0 graphics APIs, ETC2 texture compression, Landscape Fullscreen,
    /// and release keystore signing on every Unity Android APK build (CLI, GameCI, or Editor UI).
    /// </summary>
    public sealed class AndroidBuildCommand : IPreprocessBuildWithReport
    {
        public int callbackOrder => 0;

        public void OnPreprocessBuild(BuildReport report)
        {
            if (report != null && report.summary.platform == BuildTarget.Android)
            {
                ConfigureAndroid5CompatibilitySettings();
            }
        }

        public static void ConfigureAndroid5CompatibilitySettings()
        {
            // 1. Minimum Android 5.0 Lollipop (API 21) and latest Unity 2022.3 target SDK (API 34)
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel21;
            PlayerSettings.Android.targetSdkVersion = (AndroidSdkVersions)34;
            PlayerSettings.Android.preferredInstallLocation = AndroidPreferredInstallLocation.Auto;

            // 2. Support both 64-bit (ARM64) and 32-bit (ARMv7) Android 5.0+ smartphones & tablets
            PlayerSettings.SetScriptingBackend(BuildTargetGroup.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64 | AndroidArchitecture.ARMv7;
            PlayerSettings.Android.buildApkPerCpuArchitecture = false;

            // 3. Landscape Fullscreen across phones & tablets
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToPortrait = false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
            PlayerSettings.allowedAutorotateToLandscapeLeft = true;
            PlayerSettings.allowedAutorotateToLandscapeRight = true;
            PlayerSettings.fullScreenMode = FullScreenMode.FullScreenWindow;

            // 4. Graphics APIs compatible with Android 5.0+ (OpenGL ES 3.0 with OpenGL ES 2.0 fallback; avoid Vulkan API 24 requirement)
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android, new[]
            {
                GraphicsDeviceType.OpenGLES3,
                GraphicsDeviceType.OpenGLES2
            });

            // 5. ETC2 Texture Compression & Gradle APK build
            EditorUserBuildSettings.androidBuildSubtarget = MobileTextureSubtarget.ETC2;
            EditorUserBuildSettings.androidBuildSystem = AndroidBuildSystem.Gradle;
            EditorUserBuildSettings.androidCreateSymbols = AndroidCreateSymbols.Disabled;
            EditorUserBuildSettings.development = false;

            // 6. Release Keystore signing via CI / environment variables when provided
            string keystorePath = Environment.GetEnvironmentVariable("LASTSTAND_KEYSTORE_PATH");
            string keystorePass = Environment.GetEnvironmentVariable("LASTSTAND_KEYSTORE_PASS");
            string keyAlias = Environment.GetEnvironmentVariable("LASTSTAND_KEY_ALIAS");
            string keyPass = Environment.GetEnvironmentVariable("LASTSTAND_KEY_PASS");

            if (!string.IsNullOrEmpty(keystorePath) && File.Exists(keystorePath) &&
                !string.IsNullOrEmpty(keystorePass) && !string.IsNullOrEmpty(keyAlias))
            {
                PlayerSettings.Android.useCustomKeystore = true;
                PlayerSettings.Android.keystoreName = keystorePath;
                PlayerSettings.Android.keystorePass = keystorePass;
                PlayerSettings.Android.keyaliasName = keyAlias;
                PlayerSettings.Android.keyaliasPass = string.IsNullOrEmpty(keyPass) ? keystorePass : keyPass;
            }
        }

        public static void BuildAndroidApk()
        {
            ConfigureAndroid5CompatibilitySettings();

            string[] scenes = { "Assets/Scenes/LastStandMap.unity" };
            string outputPath = "build/Android/LastStand-MapLocation.apk";

            var options = new BuildPlayerOptions
            {
                scenes = scenes,
                locationPathName = outputPath,
                target = BuildTarget.Android,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new Exception($"Unity Android APK build failed: {report.summary.result} ({report.summary.totalErrors} errors)");
            }
        }
    }
}
#endif
