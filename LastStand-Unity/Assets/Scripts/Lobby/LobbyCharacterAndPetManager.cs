using System;
using UnityEngine;

namespace LastStand.MapLocation.Lobby
{
    [Serializable]
    public sealed class LobbyLoadoutState
    {
        public string characterId = "vanguard";
        public string outfitId = "tactical_vest";
        public string hairId = "buzz_cut";
        public string shoesId = "combat_boots";
        public string accessoryId = "none";
        public string weaponSkinId = "standard_matte";
        public string petId = "none";
        public string petSkinId = "default";
        public string emoteId = "salute";
        public string parachuteId = "standard_od";
    }

    /// <summary>
    /// Handles 3D Humanoid Lobby animations (Idle, Walk, Run, Emote, Victory),
    /// modular Character/Outfit/Hair/Shoes/Accessory switching, and 3D Pet companion follow & skin swap.
    /// </summary>
    public sealed class LobbyCharacterAndPetManager : MonoBehaviour
    {
        [Header("Humanoid Character Rig")]
        [SerializeField] private Animator characterAnimator;
        [SerializeField] private GameObject[] outfitVariants;
        [SerializeField] private GameObject[] hairVariants;
        [SerializeField] private GameObject[] shoeVariants;
        [SerializeField] private GameObject[] accessoryVariants;

        [Header("3D Pet Companion")]
        [SerializeField] private Transform petAnchor;
        [SerializeField] private GameObject[] petModelPrefabs;
        [SerializeField] private Renderer petSkinRenderer;
        [SerializeField] private Material[] petSkinMaterials;
        [SerializeField] private float petFollowSpeed = 5.5f;
        [SerializeField] private float petHoverAmplitude = 0.08f;

        private static readonly int AnimStateHash = Animator.StringToHash("LobbyState");
        private static readonly int EmoteTriggerHash = Animator.StringToHash("PlayEmote");
        private static readonly int VictoryTriggerHash = Animator.StringToHash("PlayVictory");

        private LobbyLoadoutState _loadout = new LobbyLoadoutState();
        private Vector3 _petBaseLocalOffset = new Vector3(0.75f, 0.2f, 0.25f);
        private float _hoverTime;

        public LobbyLoadoutState CurrentLoadout => _loadout;

        private void Update()
        {
            UpdatePetFollowMotion();
        }

        public void ApplyLoadout(LobbyLoadoutState loadout)
        {
            if (loadout == null) return;
            _loadout = loadout;

            ToggleVariantByName(outfitVariants, loadout.outfitId);
            ToggleVariantByName(hairVariants, loadout.hairId);
            ToggleVariantByName(shoeVariants, loadout.shoesId);
            ToggleVariantByName(accessoryVariants, loadout.accessoryId);
            ApplyPet(loadout.petId, loadout.petSkinId);
        }

        public void SetLocomotionPreview(int stateIndex)
        {
            // 0 = Idle, 1 = Walk, 2 = Run
            if (characterAnimator != null)
            {
                characterAnimator.SetInteger(AnimStateHash, Mathf.Clamp(stateIndex, 0, 2));
            }
        }

        public void TriggerEmote(string emoteId)
        {
            _loadout.emoteId = emoteId;
            if (characterAnimator != null)
            {
                characterAnimator.SetTrigger(EmoteTriggerHash);
            }
        }

        public void TriggerVictoryPose()
        {
            if (characterAnimator != null)
            {
                characterAnimator.SetTrigger(VictoryTriggerHash);
            }
        }

        public void ApplyPet(string petId, string petSkinId)
        {
            if (petModelPrefabs != null)
            {
                for (int i = 0; i < petModelPrefabs.Length; i++)
                {
                    if (petModelPrefabs[i] == null) continue;
                    bool active = !string.IsNullOrEmpty(petId) && petId != "none" &&
                                  petModelPrefabs[i].name.IndexOf(petId, StringComparison.OrdinalIgnoreCase) >= 0;
                    petModelPrefabs[i].SetActive(active);
                }
            }

            if (petSkinRenderer != null && petSkinMaterials != null && petSkinMaterials.Length > 0)
            {
                for (int i = 0; i < petSkinMaterials.Length; i++)
                {
                    if (petSkinMaterials[i] != null &&
                        petSkinMaterials[i].name.IndexOf(petSkinId ?? "", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        petSkinRenderer.sharedMaterial = petSkinMaterials[i];
                        break;
                    }
                }
            }
        }

        private void UpdatePetFollowMotion()
        {
            if (petAnchor == null || _loadout.petId == "none") return;
            _hoverTime += Time.deltaTime;
            Vector3 desiredLocal = _petBaseLocalOffset + new Vector3(
                Mathf.Sin(_hoverTime * 1.4f) * 0.08f,
                Mathf.Sin(_hoverTime * 2.6f) * petHoverAmplitude,
                Mathf.Cos(_hoverTime * 1.1f) * 0.06f
            );
            petAnchor.localPosition = Vector3.Lerp(petAnchor.localPosition, desiredLocal, Time.deltaTime * petFollowSpeed);
        }

        private static void ToggleVariantByName(GameObject[] variants, string targetId)
        {
            if (variants == null || variants.Length == 0) return;
            int matched = -1;
            for (int i = 0; i < variants.Length; i++)
            {
                if (variants[i] != null && !string.IsNullOrEmpty(targetId) &&
                    variants[i].name.IndexOf(targetId, StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    matched = i;
                    break;
                }
            }
            for (int i = 0; i < variants.Length; i++)
            {
                if (variants[i] != null)
                {
                    variants[i].SetActive(matched >= 0 ? i == matched : i == 0 && targetId != "none");
                }
            }
        }
    }
}
