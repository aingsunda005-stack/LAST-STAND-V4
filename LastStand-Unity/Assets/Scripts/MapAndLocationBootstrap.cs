using System.Collections.Generic;
using LastStand.MapLocation.Android;
using LastStand.MapLocation.Core;
using LastStand.MapLocation.Loot;
using LastStand.MapLocation.Player;
using LastStand.MapLocation.SafeZone;
using LastStand.MapLocation.UI;
using LastStand.MapLocation.World;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace LastStand.MapLocation
{
    /// <summary>
    /// Root bootstrap assembling the 4-region Map, Buildings/Doors, Auto Loot Spawner,
    /// Player Controller, Real-Time Mini Map, Safe Zone, and Android 5.0+ Optimization in LastStandMap.unity.
    /// </summary>
    public sealed class MapAndLocationBootstrap : MonoBehaviour
    {
        private void Start()
        {
            var compatRoot = new GameObject("AndroidCompatibilitySystem");
            var gfx = compatRoot.AddComponent<GraphicsSettingsManager>();
            var compat = compatRoot.AddComponent<AndroidCompatibilityManager>();
            compatRoot.AddComponent<ObjectPoolManager>();
            compatRoot.AddComponent<AndroidAssetStreamingManager>();
            gfx.ApplyAutoPreset(compat.DetectedAndroidApiLevel);

            var worldGen = new GameObject("MapWorldGenerator").AddComponent<MapWorldGenerator>();
            worldGen.GenerateWorld(2026);

            // Player rig with CharacterController & collision
            var playerGo = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            playerGo.name = "LocalPlayer";
            Destroy(playerGo.GetComponent<Collider>());
            var cc = playerGo.AddComponent<CharacterController>();
            cc.height = 2.0f;
            cc.radius = 0.45f;
            cc.center = new Vector3(0f, 1.0f, 0f);
            playerGo.transform.position = new Vector3(260f, 0.1f, 640f); // Starts near Kota plaza

            var camGo = new GameObject("PlayerFollowCamera");
            var cam = camGo.AddComponent<Camera>();
            cam.tag = "MainCamera";
            PerformanceOptimizer.ConfigureCameraRenderDistances(cam);

            var movement = playerGo.AddComponent<PlayerMapMovementController>();
            movement.BindCamera(cam);

            // Auto-spawn loot across Kota, Desa, Hutan, Pelabuhan (indoors & outdoors)
            var lootSpawner = new GameObject("LootSpawner").AddComponent<LootSpawner>();
            lootSpawner.SpawnAllRegionLoot(worldGen.GeneratedLootAnchors, playerGo.transform);

            var lootCollector = playerGo.AddComponent<PlayerLootCollector>();
            lootCollector.Initialize(lootSpawner);

            // Location Pin System
            var pinSystem = new GameObject("LocationPinSystem").AddComponent<LocationPinSystem>();

            BuildCanvasHud(playerGo.transform, movement, lootCollector, pinSystem);

            // Safe Zone 3-minute phase system integrated with HUD & MiniMap
            var safeZoneGo = new GameObject("SafeZoneSystem");
            safeZoneGo.AddComponent<SafeZoneManager>();
            safeZoneGo.AddComponent<SafeZoneTimer>();
            var szDamage = safeZoneGo.AddComponent<SafeZoneDamage>();
            safeZoneGo.AddComponent<SafeZoneUI>();
            safeZoneGo.AddComponent<SafeZoneMinimap>();
            var szController = safeZoneGo.AddComponent<SafeZoneController>();
            szDamage.SetLocalPlayer(playerGo.transform);
            szController.BeginSafeZoneMatch(2026);
        }

        private static void BuildCanvasHud(
            Transform player,
            PlayerMapMovementController movement,
            PlayerLootCollector lootCollector,
            LocationPinSystem pinSystem)
        {
            if (FindObjectOfType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem");
                es.AddComponent<EventSystem>();
                es.AddComponent<StandaloneInputModule>();
            }

            var canvasGo = new GameObject("MapLocationCanvas");
            var canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280f, 720f);
            canvasGo.AddComponent<GraphicRaycaster>();

            Font uiFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");

            // Top-Left Status Panel
            Text locText = CreateLabel(canvasGo.transform, "LocationText", new Vector2(18f, -18f), new Vector2(0f, 1f), new Vector2(0f, 1f), uiFont, 18);
            Text pinText = CreateLabel(canvasGo.transform, "PinCoordText", new Vector2(18f, -46f), new Vector2(0f, 1f), new Vector2(0f, 1f), uiFont, 15);
            Text lootText = CreateLabel(canvasGo.transform, "LootCountText", new Vector2(18f, -72f), new Vector2(0f, 1f), new Vector2(0f, 1f), uiFont, 15);

            // Top-Right Rotating Mini Map
            var radarBg = CreatePanel(canvasGo.transform, "MiniMapPanel", new Vector2(-115f, -115f), new Vector2(190f, 190f), new Vector2(1f, 1f), new Color(0.06f, 0.09f, 0.13f, 0.9f));
            var radarMask = radarBg.gameObject.AddComponent<RectMask2D>();
            _ = radarMask;

            var regionIcons = new List<(RegionDefinition, RectTransform)>();
            foreach (var region in MapWorldConstants.Regions)
            {
                var icon = CreateMarker(radarBg, $"RegionIcon_{region.DisplayName}", new Vector2(16f, 16f), region.MapColor);
                regionIcons.Add((region, icon));
            }

            var miniPinIcon = CreateMarker(radarBg, "MiniMapPin", new Vector2(14f, 14f), new Color(0.98f, 0.42f, 0.16f));
            miniPinIcon.gameObject.SetActive(false);

            var miniPlayerIcon = CreateMarker(radarBg, "MiniMapPlayer", new Vector2(12f, 12f), new Color(0.2f, 0.95f, 0.55f));

            var miniMapCtrl = radarBg.gameObject.AddComponent<MiniMapController>();
            miniMapCtrl.Initialize(player, pinSystem, radarBg, miniPlayerIcon, miniPinIcon, regionIcons);

            // Full Tactical Map Overlay
            var fullMapOverlay = CreatePanel(canvasGo.transform, "FullMapOverlay", Vector2.zero, new Vector2(540f, 540f), new Vector2(0.5f, 0.5f), new Color(0.05f, 0.08f, 0.12f, 0.96f));
            var mapSurface = CreatePanel(fullMapOverlay, "ClickableMapSurface", Vector2.zero, new Vector2(460f, 460f), new Vector2(0.5f, 0.5f), new Color(0.11f, 0.18f, 0.15f, 1f));

            foreach (var region in MapWorldConstants.Regions)
            {
                var rIcon = CreateMarker(mapSurface, $"FullMap_{region.DisplayName}", new Vector2(22f, 22f), region.MapColor);
                rIcon.anchoredPosition = MapCoordinateUtility.WorldToRectLocal(new Vector3(region.CenterXZ.x, 0f, region.CenterXZ.y), mapSurface);
            }

            var fullPinMarker = CreateMarker(mapSurface, "FullMapPin", new Vector2(16f, 16f), new Color(0.98f, 0.42f, 0.16f));
            fullPinMarker.gameObject.SetActive(false);
            var fullPlayerMarker = CreateMarker(mapSurface, "FullMapPlayer", new Vector2(14f, 14f), new Color(0.2f, 0.95f, 0.55f));

            var fullMapCtrl = mapSurface.gameObject.AddComponent<FullMapController>();

            // Buttons: Toggle Map, Clear Pin, Door Interact, Pickup Loot
            var toggleMapBtn = CreateButton(canvasGo.transform, "ToggleMapBtn", "MAP [M]", new Vector2(-115f, -230f), new Vector2(140f, 36f), new Vector2(1f, 1f), uiFont);
            toggleMapBtn.onClick.AddListener(fullMapCtrl.ToggleFullMap);

            var clearPinBtn = CreateButton(fullMapOverlay, "ClearPinBtn", "HAPUS PENANDA", new Vector2(0f, -248f), new Vector2(180f, 34f), new Vector2(0.5f, 0.5f), uiFont);
            clearPinBtn.onClick.AddListener(pinSystem.ClearPin);

            var doorBtn = CreateButton(canvasGo.transform, "DoorInteractBtn", "BUKA/TUTUP PINTU [E]", new Vector2(0f, 95f), new Vector2(220f, 42f), new Vector2(0.5f, 0f), uiFont);
            doorBtn.onClick.AddListener(movement.TryToggleNearestDoor);

            var lootBtn = CreateButton(canvasGo.transform, "PickupLootBtn", "AMBIL LOOT [F]", new Vector2(0f, 44f), new Vector2(200f, 42f), new Vector2(0.5f, 0f), uiFont);
            lootBtn.onClick.AddListener(() => lootCollector.TryPickupNearestLoot());

            fullMapCtrl.Bind(
                fullMapOverlay.gameObject,
                mapSurface,
                pinSystem,
                player,
                movement,
                lootCollector,
                fullPlayerMarker,
                fullPinMarker,
                locText,
                pinText,
                lootText,
                doorBtn,
                lootBtn
            );

            fullMapOverlay.gameObject.SetActive(false);
        }

        private static RectTransform CreatePanel(Transform parent, string name, Vector2 anchoredPos, Vector2 size, Vector2 anchor, Color color)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var img = go.AddComponent<Image>();
            img.color = color;
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = anchor;
            rt.anchoredPosition = anchoredPos;
            rt.sizeDelta = size;
            return rt;
        }

        private static RectTransform CreateMarker(Transform parent, string name, Vector2 size, Color color)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var img = go.AddComponent<Image>();
            img.color = color;
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = new Vector2(0.5f, 0.5f);
            rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            return rt;
        }

        private static Text CreateLabel(Transform parent, string name, Vector2 pos, Vector2 anchor, Vector2 pivot, Font font, int size)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var txt = go.AddComponent<Text>();
            txt.font = font;
            txt.fontSize = size;
            txt.color = Color.white;
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = pivot;
            rt.anchoredPosition = pos;
            rt.sizeDelta = new Vector2(520f, 28f);
            return txt;
        }

        private static Button CreateButton(Transform parent, string name, string label, Vector2 pos, Vector2 size, Vector2 anchor, Font font)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var img = go.AddComponent<Image>();
            img.color = new Color(0.14f, 0.22f, 0.32f, 0.95f);
            var btn = go.AddComponent<Button>();
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.anchoredPosition = pos;
            rt.sizeDelta = size;

            var lbl = CreateLabel(go.transform, "Label", Vector2.zero, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), font, 14);
            lbl.alignment = TextAnchor.MiddleCenter;
            lbl.text = label;
            lbl.rectTransform.sizeDelta = size;
            return btn;
        }
    }
}
