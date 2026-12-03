using LastStand.MapLocation.Core;
using UnityEngine;

namespace LastStand.MapLocation.Loot
{
    public enum LootCategory
    {
        SupplyCrate = 0,
        Medkit = 1,
        ArmorPlate = 2,
        AmmoPack = 3,
        TacticalGear = 4
    }

    /// <summary>
    /// Individual loot entity with atomic non-recollectable lock and distance visibility toggle.
    /// </summary>
    public sealed class LootItem : MonoBehaviour
    {
        public int LootId { get; private set; }
        public string ItemName { get; private set; } = string.Empty;
        public LootCategory Category { get; private set; }
        public RegionType Region { get; private set; }
        public bool IsIndoor { get; private set; }
        public bool IsCollected { get; private set; }

        private Renderer _renderer;

        public void Initialize(int id, string itemName, LootCategory category, RegionType region, bool isIndoor, Renderer rend)
        {
            LootId = id;
            ItemName = itemName;
            Category = category;
            Region = region;
            IsIndoor = isIndoor;
            IsCollected = false;
            _renderer = rend;
            gameObject.tag = "LootItem";
            gameObject.layer = 11; // Loot layer
            gameObject.SetActive(true);
        }

        public bool TryCollect()
        {
            if (IsCollected)
            {
                return false;
            }

            IsCollected = true;
            gameObject.SetActive(false);
            return true;
        }

        public void SetRenderVisible(bool visible)
        {
            if (_renderer != null && _renderer.enabled != visible)
            {
                _renderer.enabled = visible;
            }
        }
    }
}
