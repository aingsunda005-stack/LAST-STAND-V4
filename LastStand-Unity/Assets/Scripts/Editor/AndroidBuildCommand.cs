#if UNITY_EDITOR
using System;
using UnityEditor;
using UnityEditor.Build.Reporting;

namespace LastStand.MapLocation.Editor
{
    public static class AndroidBuildCommand
    {
        public static void BuildAndroidApk()
        {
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
