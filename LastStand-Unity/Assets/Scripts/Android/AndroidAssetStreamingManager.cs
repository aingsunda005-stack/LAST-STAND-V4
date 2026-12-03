using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace LastStand.MapLocation.Android
{
    /// <summary>
    /// Android 5.0+ compatible AssetBundle / StreamingAssets loader with automatic fallback to
    /// Resources or procedural scene content so low-end devices never freeze on missing bundles.
    /// </summary>
    public sealed class AndroidAssetStreamingManager : MonoBehaviour
    {
        private readonly Dictionary<string, AssetBundle> _loadedBundles = new Dictionary<string, AssetBundle>();

        private void OnDestroy()
        {
            UnloadAllBundles(false);
        }

        public void LoadLocalBundleOrFallback(
            string bundleFileName,
            Action<AssetBundle> onBundleReady,
            Action onFallbackUsed)
        {
            if (string.IsNullOrEmpty(bundleFileName))
            {
                onFallbackUsed?.Invoke();
                return;
            }

            if (_loadedBundles.TryGetValue(bundleFileName, out AssetBundle cached) && cached != null)
            {
                onBundleReady?.Invoke(cached);
                return;
            }

            string bundlePath = Path.Combine(Application.streamingAssetsPath ?? string.Empty, bundleFileName);
            if (!File.Exists(bundlePath))
            {
                onFallbackUsed?.Invoke();
                return;
            }

            StartCoroutine(LoadBundleFromFileCoroutine(bundleFileName, bundlePath, onBundleReady, onFallbackUsed));
        }

        public void UnloadAllBundles(bool unloadAllLoadedObjects)
        {
            foreach (var kvp in _loadedBundles)
            {
                if (kvp.Value != null)
                {
                    kvp.Value.Unload(unloadAllLoadedObjects);
                }
            }
            _loadedBundles.Clear();
        }

        private IEnumerator LoadBundleFromFileCoroutine(
            string bundleKey,
            string bundlePath,
            Action<AssetBundle> onBundleReady,
            Action onFallbackUsed)
        {
            AssetBundleCreateRequest request = null;
            try
            {
                request = AssetBundle.LoadFromFileAsync(bundlePath);
            }
            catch (Exception)
            {
                onFallbackUsed?.Invoke();
                yield break;
            }

            if (request == null)
            {
                onFallbackUsed?.Invoke();
                yield break;
            }

            yield return request;

            AssetBundle bundle = request.assetBundle;
            if (bundle == null)
            {
                onFallbackUsed?.Invoke();
                yield break;
            }

            _loadedBundles[bundleKey] = bundle;
            onBundleReady?.Invoke(bundle);
        }
    }
}
