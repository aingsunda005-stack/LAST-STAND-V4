using UnityEngine;

namespace LastStand.MapLocation.World
{
    /// <summary>
    /// Interactive building door with real BoxCollider that swings 90 degrees to open/close access.
    /// </summary>
    public sealed class DoorController : MonoBehaviour
    {
        [SerializeField] private float openAngle = 92f;
        [SerializeField] private float swingSpeed = 6f;

        private Transform _hingePivot;
        private Quaternion _closedRot;
        private Quaternion _openRot;
        private bool _isOpen;

        public bool IsOpen => _isOpen;

        public void Initialize(Transform hingePivot)
        {
            _hingePivot = hingePivot;
            _closedRot = hingePivot.localRotation;
            _openRot = Quaternion.Euler(0f, openAngle, 0f) * _closedRot;
            gameObject.tag = "BuildingDoor";
        }

        public void ToggleDoor()
        {
            _isOpen = !_isOpen;
        }

        public void SetOpen(bool open)
        {
            _isOpen = open;
        }

        private void Update()
        {
            if (_hingePivot == null) return;
            Quaternion target = _isOpen ? _openRot : _closedRot;
            _hingePivot.localRotation = Quaternion.Slerp(_hingePivot.localRotation, target, Time.deltaTime * swingSpeed);
        }
    }
}
