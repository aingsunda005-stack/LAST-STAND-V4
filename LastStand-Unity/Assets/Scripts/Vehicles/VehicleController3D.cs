using UnityEngine;

namespace LastStand.MapLocation.Vehicles
{
    public enum VehicleKind3D { Sedan, Motorbike, Jeep }

    /// <summary>
    /// Drivable 3D Vehicle controller supporting Sedan, Motorbike, and Jeep 4x4
    /// with player enter/exit seat binding and wheel spin animation.
    /// </summary>
    [RequireComponent(typeof(Rigidbody))]
    public sealed class VehicleController3D : MonoBehaviour
    {
        [SerializeField] private VehicleKind3D vehicleKind = VehicleKind3D.Jeep;
        [SerializeField] private float acceleration = 22f;
        [SerializeField] private float maxSpeed = 32f;
        [SerializeField] private float turnTorqueDegrees = 88f;
        [SerializeField] private Transform seatPoint;
        [SerializeField] private Transform exitPoint;
        [SerializeField] private Transform[] wheels;

        private Rigidbody _rb;
        private GameObject _driver;
        public bool HasDriver => _driver != null;
        public VehicleKind3D VehicleKind => vehicleKind;

        private void Awake()
        {
            _rb = GetComponent<Rigidbody>();
            _rb.centerOfMass = new Vector3(0f, -0.45f, 0f);
        }

        public bool TryEnter(GameObject player)
        {
            if (_driver != null || player == null) return false;
            _driver = player;
            player.transform.SetParent(seatPoint != null ? seatPoint : transform);
            player.transform.localPosition = Vector3.zero;
            player.transform.localRotation = Quaternion.identity;
            return true;
        }

        public void ExitVehicle()
        {
            if (_driver == null) return;
            _driver.transform.SetParent(null);
            _driver.transform.position = exitPoint != null ? exitPoint.position : transform.position + transform.right * 2.4f;
            _driver = null;
        }

        private void FixedUpdate()
        {
            if (_driver == null) return;
            float throttle = Input.GetAxis("Vertical");
            float steer = Input.GetAxis("Horizontal");

            Vector3 forwardVel = transform.forward * (throttle * acceleration);
            _rb.AddForce(forwardVel, ForceMode.Acceleration);
            if (_rb.linearVelocity.magnitude > maxSpeed)
            {
                _rb.linearVelocity = _rb.linearVelocity.normalized * maxSpeed;
            }

            float speedFactor = Mathf.Clamp01(_rb.linearVelocity.magnitude / 6f);
            float reverseSign = Vector3.Dot(_rb.linearVelocity, transform.forward) >= 0f ? 1f : -1f;
            transform.Rotate(0f, steer * turnTorqueDegrees * speedFactor * reverseSign * Time.fixedDeltaTime, 0f);

            if (wheels != null)
            {
                float wheelAngle = _rb.linearVelocity.magnitude * Time.fixedDeltaTime * 75f * reverseSign;
                for (int i = 0; i < wheels.Length; i++)
                {
                    if (wheels[i] != null) wheels[i].Rotate(wheelAngle, 0f, 0f);
                }
            }
        }
    }
}
