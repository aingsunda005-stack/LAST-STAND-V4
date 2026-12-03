using UnityEngine;

namespace LastStand.MapLocation.Core
{
    public enum RegionType
    {
        Kota = 0,
        Desa = 1,
        Hutan = 2,
        Pelabuhan = 3
    }

    public enum BuildingArchetype
    {
        RumahKecil = 0,
        RumahBesar = 1,
        Apartemen = 2,
        GedungPerkantoran = 3,
        Gudang = 4,
        RumahSakit = 5,
        Sekolah = 6,
        Toko = 7,
        Pabrik = 8,
        MenaraKomunikasi = 9
    }

    [System.Serializable]
    public sealed class RegionDefinition
    {
        public RegionType Type;
        public string DisplayName;
        public Vector2 CenterXZ;
        public float RadiusMeters;
        public Color MapColor;
        public string Description;
    }

    [System.Serializable]
    public sealed class NawasenaLocation
    {
        public string Id;
        public string Name;
        public RegionType Region;
        public Vector2 CenterXZ;
        public float RadiusMeters;
        public float BaseElevation;
        public Color MapColor;
        public string Description;
    }

    public static class MapWorldConstants
    {
        public const float MapSizeMeters = 4000f;
        public const float ChunkSizeMeters = 500f;
        public const int ChunkGridCount = 8;

        public static readonly NawasenaLocation[] NawasenaLocations =
        {
            new NawasenaLocation { Id = "nawasena_city", Name = "Nawasena City", Region = RegionType.Kota, CenterXZ = new Vector2(1320f, 1450f), RadiusMeters = 360f, BaseElevation = 4.5f, MapColor = new Color(0.38f, 0.65f, 0.98f), Description = "Kota besar dengan gedung bertingkat, rumah sakit, dan sekolah." },
            new NawasenaLocation { Id = "black_harbor", Name = "Black Harbor", Region = RegionType.Pelabuhan, CenterXZ = new Vector2(3050f, 3250f), RadiusMeters = 340f, BaseElevation = 2.0f, MapColor = new Color(0.22f, 0.74f, 0.97f), Description = "Pelabuhan kargo, dermaga, kapal, dan yard kontainer." },
            new NawasenaLocation { Id = "green_valley", Name = "Green Valley", Region = RegionType.Desa, CenterXZ = new Vector2(960f, 2720f), RadiusMeters = 320f, BaseElevation = 5.0f, MapColor = new Color(0.98f, 0.75f, 0.14f), Description = "Desa asri dan persawahan terasering." },
            new NawasenaLocation { Id = "iron_base", Name = "Iron Base", Region = RegionType.Kota, CenterXZ = new Vector2(2460f, 1660f), RadiusMeters = 300f, BaseElevation = 11.0f, MapColor = new Color(0.58f, 0.64f, 0.72f), Description = "Kompleks militer, helipad, barak, dan menara komunikasi." },
            new NawasenaLocation { Id = "shadow_forest", Name = "Shadow Forest", Region = RegionType.Hutan, CenterXZ = new Vector2(2850f, 1080f), RadiusMeters = 380f, BaseElevation = 14.0f, MapColor = new Color(0.20f, 0.83f, 0.60f), Description = "Hutan hujan tropis lebat dengan pohon ber-LOD." },
            new NawasenaLocation { Id = "frost_peak", Name = "Frost Peak", Region = RegionType.Hutan, CenterXZ = new Vector2(2040f, 620f), RadiusMeters = 340f, BaseElevation = 74.0f, MapColor = new Color(0.89f, 0.91f, 0.94f), Description = "Pegunungan tinggi bersalju dan tebing berbatu." },
            new NawasenaLocation { Id = "rust_factory", Name = "Rust Factory", Region = RegionType.Pelabuhan, CenterXZ = new Vector2(3280f, 2140f), RadiusMeters = 310f, BaseElevation = 7.5f, MapColor = new Color(0.98f, 0.57f, 0.24f), Description = "Kawasan industri berat dengan pabrik dan gudang." },
            new NawasenaLocation { Id = "sunset_beach", Name = "Sunset Beach", Region = RegionType.Desa, CenterXZ = new Vector2(780f, 3400f), RadiusMeters = 330f, BaseElevation = 1.8f, MapColor = new Color(0.96f, 0.45f, 0.71f), Description = "Pantai pasir keemasan dan resort tropis." },
            new NawasenaLocation { Id = "red_canyon", Name = "Red Canyon", Region = RegionType.Desa, CenterXZ = new Vector2(680f, 1680f), RadiusMeters = 330f, BaseElevation = 18.0f, MapColor = new Color(0.94f, 0.27f, 0.27f), Description = "Tambang terbuka dan tebing ngarai merah." },
            new NawasenaLocation { Id = "sky_terminal", Name = "Sky Terminal", Region = RegionType.Kota, CenterXZ = new Vector2(1720f, 3240f), RadiusMeters = 360f, BaseElevation = 3.5f, MapColor = new Color(0.51f, 0.55f, 0.97f), Description = "Bandara pulau, landasan pacu, hanggar, dan ATC." },
            new NawasenaLocation { Id = "crystal_lake", Name = "Crystal Lake", Region = RegionType.Hutan, CenterXZ = new Vector2(2050f, 2320f), RadiusMeters = 340f, BaseElevation = 3.0f, MapColor = new Color(0.18f, 0.83f, 0.75f), Description = "Danau kawah jernih dan permukiman tepi danau." },
            new NawasenaLocation { Id = "echo_ridge", Name = "Echo Ridge", Region = RegionType.Hutan, CenterXZ = new Vector2(3360f, 1380f), RadiusMeters = 310f, BaseElevation = 42.0f, MapColor = new Color(0.65f, 0.55f, 0.98f), Description = "Bukit tinggi timur dengan observatorium dan menara radio." }
        };

        public static readonly RegionDefinition[] Regions =
        {
            new RegionDefinition
            {
                Type = RegionType.Kota,
                DisplayName = "Nawasena City & Terminal",
                CenterXZ = new Vector2(1320f, 1450f),
                RadiusMeters = 560f,
                MapColor = new Color(0.28f, 0.52f, 0.85f),
                Description = "Gedung perkantoran, rumah sakit, sekolah, bandara, dan pangkalan militer."
            },
            new RegionDefinition
            {
                Type = RegionType.Desa,
                DisplayName = "Green Valley & Coast",
                CenterXZ = new Vector2(960f, 2720f),
                RadiusMeters = 540f,
                MapColor = new Color(0.76f, 0.58f, 0.32f),
                Description = "Desa asri, persawahan, pantai Sunset Beach, dan ngarai Red Canyon."
            },
            new RegionDefinition
            {
                Type = RegionType.Hutan,
                DisplayName = "Shadow Forest & Peaks",
                CenterXZ = new Vector2(2850f, 1080f),
                RadiusMeters = 620f,
                MapColor = new Color(0.18f, 0.58f, 0.34f),
                Description = "Hutan hujan tropis ber-LOD, pegunungan Frost Peak, Crystal Lake, dan Echo Ridge."
            },
            new RegionDefinition
            {
                Type = RegionType.Pelabuhan,
                DisplayName = "Black Harbor & Factory",
                CenterXZ = new Vector2(3050f, 3250f),
                RadiusMeters = 560f,
                MapColor = new Color(0.22f, 0.72f, 0.80f),
                Description = "Kapal kargo, gudang, dermaga, kontainer, dan kawasan industri Rust Factory."
            }
        };

        public static NawasenaLocation GetLocationAt(Vector3 worldPos)
        {
            NawasenaLocation closest = NawasenaLocations[0];
            float bestDistSq = float.MaxValue;
            Vector2 p = new(worldPos.x, worldPos.z);

            for (int i = 0; i < NawasenaLocations.Length; i++)
            {
                float dSq = (p - NawasenaLocations[i].CenterXZ).sqrMagnitude;
                if (dSq < bestDistSq)
                {
                    bestDistSq = dSq;
                    closest = NawasenaLocations[i];
                }
            }
            return closest;
        }

        public static RegionDefinition GetRegionAt(Vector3 worldPos)
        {
            RegionType r = GetLocationAt(worldPos).Region;
            for (int i = 0; i < Regions.Length; i++)
            {
                if (Regions[i].Type == r) return Regions[i];
            }
            return Regions[0];
        }
    }
}

