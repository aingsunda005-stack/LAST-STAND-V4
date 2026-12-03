using UnityEngine;

namespace LastStand.MapLocation.CameraSystem
{
    /// <summary>
    /// 360-degree Third-Person Shooter camera with smooth follow, scroll zoom,
    /// Aim/ADS FOV zoom, mobile touch-drag look, and SphereCast wall-collision clamping.
    /// </summary>
    public sealed class ThirdPersonCameraController : MonoBehaviour
    {
        [Header("Target & Offsets")]
        [SerializeField] private Transform target;
        [SerializeField] private Vector3 shoulderOffset = new Vector3(0.65f, 1.7f, 0f);
        [SerializeField] private float defaultDistance = 5.6f;
        [SerializeField] private float aimDistance = 2.4f;
        [SerializeField] private float minZoom = 2.5f;
        [SerializeField] private float maxZoom = 11.0f;

        [Header("Rotation & Smoothing")]
        [SerializeField] private float sensitivityX = 2.6f;
        [SerializeField] private float sensitivityY = 2.0f;
        [SerializeField] private float minPitch = -35f;
        [SerializeField] private float maxPitch = 65f;
        [SerializeField] private float followDamp = 14f;

        [Header("Collision & ADS")]
        [SerializeField] private LayerMask wallCollisionMask = ~0;
        [SerializeField] private float collisionRadius = 0.28f;
        [SerializeField] private float normalFov = 62f;
        [SerializeField] private float adsFov = 40f;

        private Camera _cam;
        private float _yaw;
        private float _pitch = 16f;
        private float _zoomDistance;
        private float _recoilPitch;
        public bool IsAiming { get; set; }
        public Vector2 TouchLookDelta { get; set; }

        public float YawDegrees => _yaw;

        private void Awake()
        {
            _cam = GetComponent<Camera>();
            _zoomDistance = defaultDistance;
        }

        public void SetTarget(Transform newTarget)
        {
            target = newTarget;
        }

        public void AddRecoil(float pitchKick)
        {
            _recoilPitch = Mathf.Clamp(_recoilPitch + pitchKick, 0f, 12f);
        }

        private void LateUpdate()
        {
            if (target == null) return;

            float lookX = Input.GetAxis("Mouse X") * sensitivityX + TouchLookDelta.x * 0.22f;
            float lookY = Input.GetAxis("Mouse Y") * sensitivityY - TouchLookDelta.y * 0.18f;
            TouchLookDelta = Vector2.zero;

            float aimScale = IsAiming ? 0.58f : 1f;
            _yaw += lookX * aimScale;
            _pitch = Mathf.Clamp(_pitch - lookY * aimScale, minPitch, maxPitch);
            _recoilPitch = Mathf.Lerp(_recoilPitch, 0f, Time.deltaTime * 10f);

            float scroll = Input.GetAxis("Mouse ScrollWheel");
            if (Mathf.Abs(scroll) > 0.001f)
            {
                _zoomDistance = Mathf.Clamp(_zoomDistance - scroll * 3.5f, minZoom, maxZoom);
            }

            if (_cam != null)
            {
                float targetFov = IsAiming ? adsFov : normalFov;
                _cam.fieldOfView = Mathf.Lerp(_cam.fieldOfView, targetFov, Time.deltaTime * 12f);
            }

            Quaternion orbitRot = Quaternion.Euler(_pitch - _recoilPitch, _yaw, 0f);
            Vector3 pivot = target.position + Vector3.up * shoulderOffset.y + (orbitRot * Vector3.right) * shoulderOffset.x;
            float desiredDist = IsAiming ? aimDistance : _zoomDistance;
            Vector3 desiredDir = orbitRot * Vector3.back;
            Vector3 desiredPos = pivot + desiredDir * desiredDist;

            if (Physics.SphereCast(pivot, collisionRadius, desiredDir, out RaycastHit hit, desiredDist, wallCollisionMask, QueryTriggerInteraction.Ignore))
            {
                desiredPos = pivot + desiredDir * Mathf.Max(0.45f, hit.distance - 0.18f);
            }

            transform.position = Vector3.Lerp(transform.position, desiredPos, Time.deltaTime * followDamp);
            transform.rotation = orbitRot;
        }
    }
}
