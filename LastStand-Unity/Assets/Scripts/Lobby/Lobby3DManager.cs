using UnityEngine;

namespace LastStand.MapLocation.Lobby
{
    /// <summary>
    /// Controls the 3D Military Base Island Lobby: 360-degree character orbit camera,
    /// pinch/scroll zoom in and out, smooth entrance glide, 3-point shadow lighting,
    /// spinning radar dish, and 4-player squad formation slots.
    /// </summary>
    public sealed class Lobby3DManager : MonoBehaviour
    {
        [Header("Camera Orbit & Zoom")]
        [SerializeField] private Transform cameraTarget;
        [SerializeField] private Camera lobbyCamera;
        [SerializeField] private float minZoom = 2.4f;
        [SerializeField] private float maxZoom = 6.2f;
        [SerializeField] private float defaultZoom = 3.9f;
        [SerializeField] private float orbitSensitivity = 0.25f;
        [SerializeField] private float pitchMin = -8f;
        [SerializeField] private float pitchMax = 38f;
        [SerializeField] private float entranceDuration = 1.35f;

        [Header("Base Environment")]
        [SerializeField] private Transform radarDishTransform;
        [SerializeField] private float radarSpinSpeed = 28f;
        [SerializeField] private Transform[] squadSlots = new Transform[4];
        [SerializeField] private AudioSource lobbyMusicSource;

        private float _yaw = 18f;
        private float _pitch = 10f;
        private float _targetDistance;
        private float _currentDistance;
        private float _entranceTimer;
        private Vector2 _lastPointerPos;
        private bool _dragging;

        private void Awake()
        {
            _targetDistance = defaultZoom;
            _currentDistance = maxZoom + 1.8f;
            if (lobbyCamera == null) lobbyCamera = Camera.main;
            if (lobbyMusicSource != null && !lobbyMusicSource.isPlaying)
            {
                lobbyMusicSource.loop = true;
                lobbyMusicSource.Play();
            }
        }

        private void Update()
        {
            HandlePointerOrbitAndZoom();
            UpdateCameraTransform();

            if (radarDishTransform != null)
            {
                radarDishTransform.Rotate(Vector3.up, radarSpinSpeed * Time.deltaTime, Space.Self);
            }
        }

        private void HandlePointerOrbitAndZoom()
        {
            if (Input.touchCount == 1)
            {
                Touch touch = Input.GetTouch(0);
                if (touch.phase == TouchPhase.Began)
                {
                    _dragging = true;
                    _lastPointerPos = touch.position;
                }
                else if (touch.phase == TouchPhase.Moved && _dragging)
                {
                    Vector2 delta = touch.position - _lastPointerPos;
                    _lastPointerPos = touch.position;
                    _yaw += delta.x * orbitSensitivity;
                    _pitch = Mathf.Clamp(_pitch - delta.y * orbitSensitivity * 0.6f, pitchMin, pitchMax);
                }
                else if (touch.phase == TouchPhase.Ended || touch.phase == TouchPhase.Canceled)
                {
                    _dragging = false;
                }
            }
            else if (Input.touchCount == 2)
            {
                Touch t0 = Input.GetTouch(0);
                Touch t1 = Input.GetTouch(1);
                float prevDist = ((t0.position - t0.deltaPosition) - (t1.position - t1.deltaPosition)).magnitude;
                float currDist = (t0.position - t1.position).magnitude;
                _targetDistance = Mathf.Clamp(_targetDistance - (currDist - prevDist) * 0.01f, minZoom, maxZoom);
            }
            else
            {
                if (Input.GetMouseButtonDown(0))
                {
                    _dragging = true;
                    _lastPointerPos = Input.mousePosition;
                }
                else if (Input.GetMouseButtonUp(0))
                {
                    _dragging = false;
                }
                else if (_dragging)
                {
                    Vector2 curr = Input.mousePosition;
                    Vector2 delta = curr - _lastPointerPos;
                    _lastPointerPos = curr;
                    _yaw += delta.x * orbitSensitivity;
                    _pitch = Mathf.Clamp(_pitch - delta.y * orbitSensitivity * 0.6f, pitchMin, pitchMax);
                }

                float scroll = Input.GetAxis("Mouse ScrollWheel");
                if (Mathf.Abs(scroll) > 0.001f)
                {
                    _targetDistance = Mathf.Clamp(_targetDistance - scroll * 2.2f, minZoom, maxZoom);
                }
            }
        }

        private void UpdateCameraTransform()
        {
            if (lobbyCamera == null || cameraTarget == null) return;

            if (_entranceTimer < entranceDuration)
            {
                _entranceTimer += Time.deltaTime;
                float t = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01(_entranceTimer / entranceDuration));
                _currentDistance = Mathf.Lerp(maxZoom + 1.8f, _targetDistance, t);
            }
            else
            {
                _currentDistance = Mathf.Lerp(_currentDistance, _targetDistance, Time.deltaTime * 8f);
            }

            Quaternion rot = Quaternion.Euler(_pitch, _yaw, 0f);
            Vector3 pivot = cameraTarget.position + Vector3.up * 1.15f;
            Vector3 desiredPos = pivot - rot * Vector3.forward * _currentDistance;
            lobbyCamera.transform.position = desiredPos;
            lobbyCamera.transform.LookAt(pivot);
        }

        public void SetZoomDistance(float zoom)
        {
            _targetDistance = Mathf.Clamp(zoom, minZoom, maxZoom);
        }

        public void ResetOrbitCamera()
        {
            _yaw = 18f;
            _pitch = 10f;
            _targetDistance = defaultZoom;
        }

        public Transform GetSquadSlot(int index)
        {
            if (squadSlots == null || index < 0 || index >= squadSlots.Length) return null;
            return squadSlots[index];
        }
    }
}
