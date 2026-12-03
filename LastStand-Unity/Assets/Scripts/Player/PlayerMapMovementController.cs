using LastStand.MapLocation.Core;
using LastStand.MapLocation.World;
using UnityEngine;

namespace LastStand.MapLocation.Player
{
    /// <summary>
    /// CharacterController movement for PC (WASD/Arrows + Mouse) and Android touch input,
    /// plus building door interaction ([E]).
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMapMovementController : MonoBehaviour
    {
        [SerializeField] private float moveSpeed = 12f;
        [SerializeField] private float turnSpeedDegrees = 160f;
        [SerializeField] private float doorInteractRange = 4.0f;

        private CharacterController _controller;
        private Camera _playerCamera;
        public Vector2 ExternalMoveInput { get; set; }
        public DoorController NearestDoor { get; private set; }

        private void Awake()
        {
            _controller = GetComponent<CharacterController>();
        }

        public void BindCamera(Camera cam)
        {
            _playerCamera = cam;
            PerformanceOptimizer.ConfigureCameraRenderDistances(cam);
        }

        private void Update()
        {
            float h = Input.GetAxisRaw("Horizontal");
            float v = Input.GetAxisRaw("Vertical");
            Vector2 move = new Vector2(h, v);
            if (ExternalMoveInput.sqrMagnitude > 0.01f)
            {
                move = ExternalMoveInput;
            }

            if (Input.GetKey(KeyCode.Q))
            {
                transform.Rotate(0f, -turnSpeedDegrees * Time.deltaTime, 0f);
            }
            else if (Input.GetKey(KeyCode.E) && NearestDoor == null)
            {
                // Door interact takes priority when near a doorway
            }

            Vector3 forwardMove = transform.forward * move.y + transform.right * move.x;
            if (forwardMove.sqrMagnitude > 1f) forwardMove.Normalize();

            Vector3 velocity = forwardMove * moveSpeed;
            if (!_controller.isGrounded)
            {
                velocity.y = -9.81f;
            }
            _controller.Move(velocity * Time.deltaTime);

            // Clamp inside 1000m x 1000m world bounds
            Vector3 clamped = transform.position;
            clamped.x = Mathf.Clamp(clamped.x, 8f, MapWorldConstants.MapSizeMeters - 8f);
            clamped.z = Mathf.Clamp(clamped.z, 8f, MapWorldConstants.MapSizeMeters - 8f);
            transform.position = clamped;

            if (move.sqrMagnitude > 0.04f)
            {
                Quaternion targetRot = Quaternion.LookRotation(new Vector3(forwardMove.x, 0f, forwardMove.z));
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, Time.deltaTime * 10f);
            }

            UpdateCameraFollow();
            DetectNearbyDoor();

            if (NearestDoor != null && Input.GetKeyDown(KeyCode.E))
            {
                NearestDoor.ToggleDoor();
            }
        }

        public void TryToggleNearestDoor()
        {
            if (NearestDoor != null)
            {
                NearestDoor.ToggleDoor();
            }
        }

        private void UpdateCameraFollow()
        {
            if (_playerCamera == null) return;
            Vector3 desired = transform.position - transform.forward * 11f + Vector3.up * 6.5f;
            _playerCamera.transform.position = Vector3.Lerp(_playerCamera.transform.position, desired, Time.deltaTime * 8f);
            _playerCamera.transform.LookAt(transform.position + Vector3.up * 1.5f);
        }

        private void DetectNearbyDoor()
        {
            Collider[] hits = Physics.OverlapSphere(transform.position, doorInteractRange);
            DoorController best = null;
            float bestDistSq = float.MaxValue;

            for (int i = 0; i < hits.Length; i++)
            {
                var door = hits[i].GetComponent<DoorController>();
                if (door == null) continue;
                float dSq = (door.transform.position - transform.position).sqrMagnitude;
                if (dSq < bestDistSq)
                {
                    bestDistSq = dSq;
                    best = door;
                }
            }
            NearestDoor = best;
        }
    }
}
