using UnityEngine;

namespace LastStand.MapLocation.Player
{
    public enum PlayerStance
    {
        Stand = 0,
        Crouch = 1,
        Prone = 2
    }

    /// <summary>
    /// Drives Humanoid Animator parameters (Idle, Walk, Run, Sprint, Jump, Crouch, Prone,
    /// Aim, Shoot, Reload) and supports runtime Skin + Costume material/gear swapping.
    /// </summary>
    public sealed class HumanoidCharacterAnimator : MonoBehaviour
    {
        [SerializeField] private Animator humanoidAnimator;
        [SerializeField] private SkinnedMeshRenderer bodyRenderer;
        [SerializeField] private Material[] skinMaterials;
        [SerializeField] private GameObject[] costumePrefabs;

        private static readonly int SpeedHash = Animator.StringToHash("MoveSpeed");
        private static readonly int StanceHash = Animator.StringToHash("Stance");
        private static readonly int GroundedHash = Animator.StringToHash("IsGrounded");
        private static readonly int AimingHash = Animator.StringToHash("IsAiming");
        private static readonly int ShootTriggerHash = Animator.StringToHash("Shoot");
        private static readonly int ReloadTriggerHash = Animator.StringToHash("Reload");

        public PlayerStance CurrentStance { get; private set; } = PlayerStance.Stand;

        public void UpdateLocomotion(float normalizedSpeed, bool isSprinting, bool isGrounded, bool isAiming)
        {
            if (humanoidAnimator == null) return;
            float animSpeed = isSprinting ? normalizedSpeed * 1.6f : normalizedSpeed;
            humanoidAnimator.SetFloat(SpeedHash, animSpeed, 0.08f, Time.deltaTime);
            humanoidAnimator.SetInteger(StanceHash, (int)CurrentStance);
            humanoidAnimator.SetBool(GroundedHash, isGrounded);
            humanoidAnimator.SetBool(AimingHash, isAiming);
        }

        public void SetStance(PlayerStance stance)
        {
            CurrentStance = stance;
        }

        public void TriggerShoot()
        {
            if (humanoidAnimator != null) humanoidAnimator.SetTrigger(ShootTriggerHash);
        }

        public void TriggerReload()
        {
            if (humanoidAnimator != null) humanoidAnimator.SetTrigger(ReloadTriggerHash);
        }

        public void ApplySkin(int skinIndex)
        {
            if (bodyRenderer == null || skinMaterials == null || skinMaterials.Length == 0) return;
            int idx = Mathf.Clamp(skinIndex, 0, skinMaterials.Length - 1);
            bodyRenderer.sharedMaterial = skinMaterials[idx];
        }

        public void ApplyCostume(int costumeIndex)
        {
            if (costumePrefabs == null) return;
            for (int i = 0; i < costumePrefabs.Length; i++)
            {
                if (costumePrefabs[i] != null)
                {
                    costumePrefabs[i].SetActive(i == costumeIndex);
                }
            }
        }
    }
}
