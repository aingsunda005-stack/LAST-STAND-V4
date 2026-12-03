using LastStand.MapLocation.CameraSystem;
using LastStand.MapLocation.Player;
using UnityEngine;

namespace LastStand.MapLocation.UI
{
    /// <summary>
    /// Mobile Android Touch Controls bridge: Left Virtual Joystick, Right Camera Look Zone,
    /// and action callbacks (Fire, Aim, Jump, Crouch, Prone, Reload, Inventory, Interact, Vehicle).
    /// </summary>
    public sealed class MobileTouchControls : MonoBehaviour
    {
        [SerializeField] private PlayerMapMovementController playerMovement;
        [SerializeField] private HumanoidCharacterAnimator characterAnimator;
        [SerializeField] private ThirdPersonCameraController cameraController;

        public Vector2 JoystickAxis { get; private set; }

        public void SetJoystickInput(Vector2 axis)
        {
            JoystickAxis = Vector2.ClampMagnitude(axis, 1f);
            if (playerMovement != null)
            {
                playerMovement.ExternalMoveInput = JoystickAxis;
            }
        }

        public void OnLookDragDelta(Vector2 delta)
        {
            if (cameraController != null)
            {
                cameraController.TouchLookDelta = delta;
            }
        }

        public void OnAimToggled()
        {
            if (cameraController != null)
            {
                cameraController.IsAiming = !cameraController.IsAiming;
            }
        }

        public void OnCrouchPressed()
        {
            if (characterAnimator == null) return;
            var next = characterAnimator.CurrentStance == PlayerStance.Crouch ? PlayerStance.Stand : PlayerStance.Crouch;
            characterAnimator.SetStance(next);
        }

        public void OnPronePressed()
        {
            if (characterAnimator == null) return;
            var next = characterAnimator.CurrentStance == PlayerStance.Prone ? PlayerStance.Stand : PlayerStance.Prone;
            characterAnimator.SetStance(next);
        }
    }
}
