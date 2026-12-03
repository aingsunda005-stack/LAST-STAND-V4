using UnityEngine;

namespace LastStand.MapLocation.SafeZone
{
    /// <summary>
    /// Orchestrates Safe Zone shrink interpolation on the server, smooth 3D boundary ring visuals on clients,
    /// and binds SafeZoneManager, SafeZoneTimer, SafeZoneDamage, SafeZoneUI, and SafeZoneMinimap cleanly.
    /// </summary>
    public sealed class SafeZoneController : MonoBehaviour
    {
        [Header("Module References")]
        [SerializeField] private SafeZoneManager manager;
        [SerializeField] private SafeZoneTimer timer;
        [SerializeField] private SafeZoneDamage damageSystem;
        [SerializeField] private SafeZoneUI safeZoneUi;
        [SerializeField] private SafeZoneMinimap safeZoneMinimap;

        [Header("3D Visual Zone Indicator")]
        [SerializeField] private bool createVisualBoundaryWall = true;
        [SerializeField] private float wallHeightMeters = 280f;
        [SerializeField] private Color normalWallColor = new Color(0.16f, 0.64f, 1.0f, 0.20f);
        [SerializeField] private Color shrinkingWallColor = new Color(0.95f, 0.24f, 0.22f, 0.26f);

        private Transform _zoneWallTransform;
        private Material _zoneWallMaterial;
        private bool _initialized;

        public SafeZoneManager Manager => manager;
        public SafeZoneTimer Timer => timer;
        public SafeZoneDamage DamageSystem => damageSystem;

        private void Awake()
        {
            ResolveComponents();
            if (createVisualBoundaryWall)
            {
                EnsureVisualBoundaryWall();
            }
        }

        private void Start()
        {
            if (!_initialized && manager != null && manager.IsServerAuthority && manager.CurrentStage == SafeZoneLifecycleStage.Inactive)
            {
                BeginSafeZoneMatch();
            }
        }

        private void Update()
        {
            if (manager == null || manager.CurrentStage == SafeZoneLifecycleStage.Inactive) return;

            if (manager.CurrentStage == SafeZoneLifecycleStage.Shrinking)
            {
                if (manager.IsServerAuthority)
                {
                    manager.AdvanceServerStep(Time.deltaTime);
                }
                else
                {
                    InterpolateClientVisualDuringShrink(Time.deltaTime);
                }
            }

            SyncVisualBoundaryWall();
        }

        private void OnDestroy()
        {
            if (_zoneWallMaterial != null)
            {
                Destroy(_zoneWallMaterial);
                _zoneWallMaterial = null;
            }
        }

        public void BeginSafeZoneMatch(int? seed = null)
        {
            ResolveComponents();
            _initialized = true;

            if (manager != null && manager.IsServerAuthority)
            {
                manager.StartMatchSafeZone(seed);
            }

            if (timer != null)
            {
                timer.StartTimer();
            }

            if (damageSystem != null)
            {
                damageSystem.StartDamageMonitor();
            }

            SyncVisualBoundaryWall();
        }

        public void EndSafeZoneMatch()
        {
            if (timer != null) timer.StopTimer();
            if (damageSystem != null) damageSystem.StopDamageMonitor();
        }

        private void ResolveComponents()
        {
            if (manager == null) manager = GetComponent<SafeZoneManager>() ?? gameObject.AddComponent<SafeZoneManager>();
            if (timer == null) timer = GetComponent<SafeZoneTimer>() ?? gameObject.AddComponent<SafeZoneTimer>();
            if (damageSystem == null) damageSystem = GetComponent<SafeZoneDamage>() ?? gameObject.AddComponent<SafeZoneDamage>();
            if (safeZoneUi == null) safeZoneUi = GetComponent<SafeZoneUI>();
            if (safeZoneMinimap == null) safeZoneMinimap = GetComponent<SafeZoneMinimap>();

            damageSystem.BindManager(manager);
            if (safeZoneUi != null) safeZoneUi.Bind(manager, timer, damageSystem);
            if (safeZoneMinimap != null) safeZoneMinimap.Bind(manager);
        }

        private void InterpolateClientVisualDuringShrink(float deltaTime)
        {
            // Purely visual interpolation toward the authoritative target synchronized by server
            float remaining = Mathf.Max(0.05f, manager.StageRemainingSeconds);
            float t = Mathf.Clamp01(deltaTime / remaining);
            Vector3 nextPos = Vector3.Lerp(
                new Vector3(manager.CurrentCenterXZ.x, 0f, manager.CurrentCenterXZ.y),
                new Vector3(manager.TargetCenterXZ.x, 0f, manager.TargetCenterXZ.y),
                t
            );
            float nextRadius = Mathf.Lerp(manager.CurrentRadiusMeters, manager.TargetRadiusMeters, t);
            ApplyWallTransform(new Vector2(nextPos.x, nextPos.z), nextRadius);
        }

        private void EnsureVisualBoundaryWall()
        {
            if (_zoneWallTransform != null) return;

            var wallGo = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            wallGo.name = "SafeZoneBoundaryWall";
            wallGo.transform.SetParent(transform, false);

            var collider = wallGo.GetComponent<Collider>();
            if (collider != null) Destroy(collider);

            var renderer = wallGo.GetComponent<Renderer>();
            if (renderer != null)
            {
                Shader shader = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color") ?? Shader.Find("Sprites/Default") ?? Shader.Find("Standard");
                _zoneWallMaterial = new Material(shader);
                ConfigureTransparentMaterial(_zoneWallMaterial, normalWallColor);
                renderer.sharedMaterial = _zoneWallMaterial;
                renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                renderer.receiveShadows = false;
            }

            _zoneWallTransform = wallGo.transform;
        }

        private void SyncVisualBoundaryWall()
        {
            if (_zoneWallTransform == null || manager == null) return;
            ApplyWallTransform(manager.CurrentCenterXZ, manager.CurrentRadiusMeters);

            if (_zoneWallMaterial != null)
            {
                _zoneWallMaterial.color = manager.CurrentStage == SafeZoneLifecycleStage.Shrinking
                    ? shrinkingWallColor
                    : normalWallColor;
            }
        }

        private void ApplyWallTransform(Vector2 centerXZ, float radiusMeters)
        {
            float safeRadius = Mathf.Max(0.5f, radiusMeters);
            _zoneWallTransform.position = new Vector3(centerXZ.x, wallHeightMeters * 0.5f, centerXZ.y);
            _zoneWallTransform.localScale = new Vector3(safeRadius * 2f, wallHeightMeters * 0.5f, safeRadius * 2f);
        }

        private static void ConfigureTransparentMaterial(Material mat, Color color)
        {
            mat.color = color;
            if (mat.HasProperty("_Surface")) mat.SetFloat("_Surface", 1f);
            if (mat.HasProperty("_Mode")) mat.SetFloat("_Mode", 3f);
            mat.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
            mat.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
            mat.SetInt("_ZWrite", 0);
            mat.renderQueue = 3000;
        }
    }
}
