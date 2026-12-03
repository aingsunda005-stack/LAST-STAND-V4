export type GameModeId = 'battle_royale' | 'clash_squad' | 'training_ground' | 'custom_room';
export type TeamSizeId = 'solo' | 'duo' | 'squad';
export type MatchQueueType = 'ranked' | 'casual';
export type LobbyMapId = 'pulau_nawasena';

export type ShopCategory =
  | 'character'
  | 'outfit'
  | 'hair'
  | 'shoes'
  | 'accessory'
  | 'weapon_skin'
  | 'pet'
  | 'pet_skin'
  | 'emote'
  | 'parachute'
  | 'bundle';

export type CurrencyType = 'gold' | 'diamond';

export type CharacterId = 'ranger' | 'ghost' | 'jungle' | 'harbor' | 'valkyrie' | 'phantom';
export type OutfitId = 'tactical_helmet' | 'recon_hood' | 'beret_ops' | 'heavy_visor' | 'cyber_exo' | 'desert_cloak';
export type HairId = 'buzz_cut' | 'tactical_mohawk' | 'slick_back' | 'long_ponytail' | 'cyber_undercut';
export type ShoesId = 'combat_boots' | 'stealth_sneakers' | 'armored_greaves' | 'ranger_treads';
export type AccessoryId = 'none' | 'tactical_shades' | 'nvg_goggles' | 'radio_headset' | 'carbon_backpack' | 'gold_dogtags';
export type WeaponSkinId = 'std_matte' | 'amber_strike' | 'arctic_frost' | 'cyber_neon' | 'crimson_dragon';
export type PetId = 'none' | 'cyber_hound' | 'tactical_falcon' | 'mini_drone' | 'arctic_fox';
export type PetSkinId = 'pet_default' | 'pet_gold' | 'pet_crimson' | 'pet_neon';
export type EmoteId = 'salute' | 'victory_dance' | 'weapon_flex' | 'taunt_wave' | 'champion_pose';
export type ParachuteId = 'amber_chute' | 'sky_wing' | 'crimson_hawk' | 'stealth_black';

export interface CatalogItem {
  id: string;
  name: string;
  category: ShopCategory;
  currency: CurrencyType;
  price: number;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  description: string;
  previewColor: number;
  accentColor: number;
  bundleItems?: string[];
}

export interface PlayerLoadout {
  character: CharacterId;
  outfit: OutfitId;
  hair: HairId;
  shoes: ShoesId;
  accessory: AccessoryId;
  weaponSkin: WeaponSkinId;
  pet: PetId;
  petSkin: PetSkinId;
  parachute: ParachuteId;
  equippedEmote: EmoteId;
}

export interface PlayerStats {
  matchesPlayed: number;
  wins: number;
  kills: number;
  deaths: number;
  top10Count: number;
  damageDealt: number;
}

export interface FriendEntry {
  playerId: string;
  nickname: string;
  avatarId: string;
  level: number;
  rankTier: string;
  status: 'online' | 'in_match' | 'offline';
  loadout: PlayerLoadout;
}

export interface FriendRequestEntry {
  requestId: string;
  fromPlayerId: string;
  nickname: string;
  level: number;
  rankTier: string;
}

export interface MissionItem {
  id: string;
  kind: 'daily' | 'weekly' | 'achievement';
  title: string;
  progress: number;
  target: number;
  rewardCurrency: CurrencyType;
  rewardAmount: number;
  claimed: boolean;
}

export interface InboxMessage {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  rewardGold: number;
  rewardDiamond: number;
  claimed: boolean;
}

export interface AccountSettingsData {
  graphicsQuality: 'Low' | 'Medium' | 'High' | 'Ultra';
  targetFps: 30 | 60 | 90;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  cameraSensitivity: number;
  adsSensitivity: number;
  controlLayout: 'standard' | 'claw_3' | 'pro_4';
  language: 'en' | 'id';
  downloadedPacks: string[];
  lodBias: number;
  dynamicResolution: boolean;
  shadowsEnabled: boolean;
  occlusionCulling: boolean;
  textureCompression: boolean;
}

export type AuthProviderType = 'guest' | 'google' | 'facebook';

export interface PlayerAccountState {
  playerId: string;
  nickname: string;
  avatarId: string;
  authProvider?: AuthProviderType;
  email?: string;
  photoUrl?: string;
  linkedProviders?: AuthProviderType[];
  firebaseUid?: string;
  facebookId?: string;
  level: number;
  exp: number;
  nextLevelExp: number;
  rankTier: string;
  rankPoints: number;
  gold: number;
  diamond: number;
  stats: PlayerStats;
  loadout: PlayerLoadout;
  ownedIds: string[];
  friends: FriendEntry[];
  friendRequests: FriendRequestEntry[];
  guild: {
    name: string;
    tag: string;
    level: number;
    membersOnline: number;
    motto: string;
  };
  dailyLoginDay: number;
  lastDailyClaimDate: string;
  battlePassLevel: number;
  battlePassExp: number;
  battlePassPremium: boolean;
  claimedBattlePassTiers: number[];
  missions: MissionItem[];
  inbox: InboxMessage[];
  settings: AccountSettingsData;
}

export interface PartyMemberState {
  playerId: string;
  nickname: string;
  level: number;
  rankTier: string;
  isLeader: boolean;
  isReady: boolean;
  isSpeaking: boolean;
  loadout: PlayerLoadout;
}

export interface PartyChatMessage {
  id: string;
  channel: 'party' | 'world' | 'guild' | 'private';
  senderId: string;
  senderName: string;
  recipientId?: string;
  recipientName?: string;
  text: string;
  timestamp: string;
}

export interface PartyRoomState {
  partyCode: string;
  leaderId: string;
  mode: GameModeId;
  teamSize: TeamSizeId;
  queueType: MatchQueueType;
  mapId: LobbyMapId;
  members: PartyMemberState[];
  maxMembers: 4;
}

export interface MatchmakingState {
  status: 'idle' | 'validating' | 'searching' | 'found' | 'failed';
  playersFound: number;
  playersRequired: number;
  elapsedSeconds: number;
  errorMessage?: string;
}

export const GAME_MODES: Array<{
  id: GameModeId;
  name: string;
  shortDesc: string;
  maxPlayers: number;
}> = [
  { id: 'battle_royale', name: 'Battle Royale', shortDesc: '50-player island survival drop', maxPlayers: 50 },
  { id: 'clash_squad', name: 'Clash Squad', shortDesc: '4v4 fast tactical combat rounds', maxPlayers: 8 },
  { id: 'training_ground', name: 'Training Ground', shortDesc: 'Free weapon, vehicle & parkour practice', maxPlayers: 20 },
  { id: 'custom_room', name: 'Custom Room', shortDesc: 'Private lobby rules & custom drop', maxPlayers: 50 },
];

export const LOBBY_MAPS: Array<{
  id: LobbyMapId;
  name: string;
  subtitle: string;
  sizeLabel: string;
  worldType: string;
  locationsCountLabel: string;
}> = [
  {
    id: 'pulau_nawasena',
    name: 'Pulau Nawasena',
    subtitle: '3D Open World · 12 Major Locations connected across one seamless island: Nawasena City, Black Harbor, Rust Factory, Frost Peak, Echo Ridge, Green Valley, Shadow Forest, Sky Terminal, Crystal Lake, Red Canyon, Iron Base & Sunset Beach.',
    sizeLabel: '4000m × 4000m',
    worldType: '3D Open World',
    locationsCountLabel: '12 Major Locations',
  },
];

export const SHOP_CATALOG: CatalogItem[] = [
  // Characters
  { id: 'char_ranger', name: 'Tactical Ranger', category: 'character', currency: 'gold', price: 0, rarity: 'Common', description: 'Standard airborne assault operator.', previewColor: 0x2f3e4e, accentColor: 0x38bdf8 },
  { id: 'char_ghost', name: 'Urban Ghost', category: 'character', currency: 'gold', price: 2500, rarity: 'Rare', description: 'Close-quarters recon specialist.', previewColor: 0x475569, accentColor: 0xf59e0b },
  { id: 'char_jungle', name: 'Jungle Recon', category: 'character', currency: 'gold', price: 3200, rarity: 'Rare', description: 'Woodland camouflage tracker.', previewColor: 0x2d4a34, accentColor: 0x84cc16 },
  { id: 'char_harbor', name: 'Harbor Spec-Ops', category: 'character', currency: 'diamond', price: 180, rarity: 'Epic', description: 'Maritime boarding operative.', previewColor: 0x1e3a5f, accentColor: 0x22d3ee },
  { id: 'char_valkyrie', name: 'Valkyrie Prime', category: 'character', currency: 'diamond', price: 320, rarity: 'Legendary', description: 'High-altitude airborne commander.', previewColor: 0x581c87, accentColor: 0xf472b6 },
  { id: 'char_phantom', name: 'Phantom Crimson', category: 'character', currency: 'diamond', price: 420, rarity: 'Legendary', description: 'Elite night-ops striker.', previewColor: 0x450a0a, accentColor: 0xef4444 },

  // Outfits
  { id: 'outfit_tactical_helmet', name: 'Ballistic Plate Set', category: 'outfit', currency: 'gold', price: 0, rarity: 'Common', description: 'Standard ballistic vest & plate carrier.', previewColor: 0x334155, accentColor: 0x1e293b },
  { id: 'outfit_recon_hood', name: 'Stealth Hood Rig', category: 'outfit', currency: 'gold', price: 1800, rarity: 'Rare', description: 'Lightweight urban stealth rig.', previewColor: 0x1f2937, accentColor: 0x374151 },
  { id: 'outfit_beret_ops', name: 'Commando Beret Set', category: 'outfit', currency: 'gold', price: 2400, rarity: 'Rare', description: 'Crimson tactical beret & field harness.', previewColor: 0x991b1b, accentColor: 0x292524 },
  { id: 'outfit_heavy_visor', name: 'Juggernaut Armor', category: 'outfit', currency: 'diamond', price: 140, rarity: 'Epic', description: 'Reinforced visor helmet & heavy chest armor.', previewColor: 0x475569, accentColor: 0x0f172a },
  { id: 'outfit_cyber_exo', name: 'Cyber Exo-Suit', category: 'outfit', currency: 'diamond', price: 290, rarity: 'Legendary', description: 'Powered carbon-fiber tactical exoskeleton.', previewColor: 0x0f172a, accentColor: 0x38bdf8 },
  { id: 'outfit_desert_cloak', name: 'Nomad Trench Coat', category: 'outfit', currency: 'diamond', price: 220, rarity: 'Epic', description: 'Sandstorm-grade armored tactical cloak.', previewColor: 0x78350f, accentColor: 0xd97706 },

  // Hair
  { id: 'hair_buzz_cut', name: 'Tactical Buzz', category: 'hair', currency: 'gold', price: 0, rarity: 'Common', description: 'Regulation military cut.', previewColor: 0x1e293b, accentColor: 0x475569 },
  { id: 'hair_tactical_mohawk', name: 'Apex Mohawk', category: 'hair', currency: 'gold', price: 950, rarity: 'Rare', description: 'High-contrast combat mohawk.', previewColor: 0xf59e0b, accentColor: 0x1e293b },
  { id: 'hair_slick_back', name: 'Commander Slick', category: 'hair', currency: 'gold', price: 1100, rarity: 'Rare', description: 'Swept-back officer style.', previewColor: 0x0f172a, accentColor: 0x94a3b8 },
  { id: 'hair_long_ponytail', name: 'Striker Ponytail', category: 'hair', currency: 'diamond', price: 90, rarity: 'Epic', description: 'Aerodynamic high ponytail.', previewColor: 0x991b1b, accentColor: 0xfca5a5 },
  { id: 'hair_cyber_undercut', name: 'Neon Undercut', category: 'hair', currency: 'diamond', price: 120, rarity: 'Epic', description: 'Cyber-dyed cyan undercut.', previewColor: 0x0284c7, accentColor: 0x38bdf8 },

  // Shoes
  { id: 'shoes_combat_boots', name: 'Standard Combat Boots', category: 'shoes', currency: 'gold', price: 0, rarity: 'Common', description: 'All-terrain leather combat boots.', previewColor: 0x1e293b, accentColor: 0x475569 },
  { id: 'shoes_stealth_sneakers', name: 'Shadow Runners', category: 'shoes', currency: 'gold', price: 850, rarity: 'Rare', description: 'Low-noise urban parkour sneakers.', previewColor: 0x18181b, accentColor: 0x38bdf8 },
  { id: 'shoes_armored_greaves', name: 'Titan Greaves', category: 'shoes', currency: 'diamond', price: 110, rarity: 'Epic', description: 'Titanium shin-plated shock boots.', previewColor: 0x334155, accentColor: 0xf59e0b },
  { id: 'shoes_ranger_treads', name: 'Alpine Treads', category: 'shoes', currency: 'gold', price: 1200, rarity: 'Rare', description: 'Reinforced mountain grip boots.', previewColor: 0x3f2e21, accentColor: 0x84cc16 },

  // Accessories
  { id: 'acc_none', name: 'No Accessory', category: 'accessory', currency: 'gold', price: 0, rarity: 'Common', description: 'Clean silhouette.', previewColor: 0x334155, accentColor: 0x64748b },
  { id: 'acc_tactical_shades', name: 'Amber Ballistic Shades', category: 'accessory', currency: 'gold', price: 700, rarity: 'Rare', description: 'Polarized anti-glare combat glasses.', previewColor: 0xf59e0b, accentColor: 0x0f172a },
  { id: 'acc_nvg_goggles', name: 'Quad-NVG Goggles', category: 'accessory', currency: 'diamond', price: 150, rarity: 'Epic', description: 'Four-tube night vision mount.', previewColor: 0x22c55e, accentColor: 0x1e293b },
  { id: 'acc_radio_headset', name: 'Squad Comms Headset', category: 'accessory', currency: 'gold', price: 900, rarity: 'Rare', description: 'Dual-ear tactical radio comms.', previewColor: 0x38bdf8, accentColor: 0x1e293b },
  { id: 'acc_carbon_backpack', name: 'Spec-Ops Carbon Pack', category: 'accessory', currency: 'diamond', price: 130, rarity: 'Epic', description: 'Streamlined tactical assault pack.', previewColor: 0x0f172a, accentColor: 0x38bdf8 },
  { id: 'acc_gold_dogtags', name: 'Champion Dogtags', category: 'accessory', currency: 'gold', price: 1500, rarity: 'Rare', description: 'Engraved gold survivor tags.', previewColor: 0xfbbf24, accentColor: 0xf59e0b },

  // Weapon Skins
  { id: 'wskin_std_matte', name: 'Factory Matte', category: 'weapon_skin', currency: 'gold', price: 0, rarity: 'Common', description: 'Matte anodized steel finish.', previewColor: 0x334155, accentColor: 0x94a3b8 },
  { id: 'wskin_amber_strike', name: 'Amber Strike', category: 'weapon_skin', currency: 'gold', price: 2000, rarity: 'Rare', description: 'High-vis gold & slate tactical stripe.', previewColor: 0xd97706, accentColor: 0xfbbf24 },
  { id: 'wskin_arctic_frost', name: 'Arctic Frost', category: 'weapon_skin', currency: 'gold', price: 2400, rarity: 'Rare', description: 'Winter glacier white & cobalt trim.', previewColor: 0xe2e8f0, accentColor: 0x38bdf8 },
  { id: 'wskin_cyber_neon', name: 'Cyber Volt', category: 'weapon_skin', currency: 'diamond', price: 210, rarity: 'Epic', description: 'Illuminated cyan energy rails.', previewColor: 0x0ea5e9, accentColor: 0x22d3ee },
  { id: 'wskin_crimson_dragon', name: 'Crimson Dragon', category: 'weapon_skin', currency: 'diamond', price: 340, rarity: 'Legendary', description: 'Forged obsidian & glowing crimson core.', previewColor: 0xb91c1c, accentColor: 0xf59e0b },

  // Pets & Pet Skins
  { id: 'pet_cyber_hound', name: 'K-9 Cyber Hound', category: 'pet', currency: 'gold', price: 1500, rarity: 'Epic', description: 'Loyal armored tactical quadruped companion.', previewColor: 0x334155, accentColor: 0x38bdf8 },
  { id: 'pet_tactical_falcon', name: 'Skyhawk Falcon', category: 'pet', currency: 'diamond', price: 190, rarity: 'Epic', description: 'Hovering robotic recon bird.', previewColor: 0x78350f, accentColor: 0xf59e0b },
  { id: 'pet_mini_drone', name: 'Aegis Recon Drone', category: 'pet', currency: 'gold', price: 1200, rarity: 'Rare', description: 'Quad-rotor tactical support drone.', previewColor: 0x1e293b, accentColor: 0x22d3ee },
  { id: 'pet_arctic_fox', name: 'Frost Fox', category: 'pet', currency: 'diamond', price: 220, rarity: 'Legendary', description: 'Agile alpine companion unit.', previewColor: 0xf1f5f9, accentColor: 0x38bdf8 },

  { id: 'pskin_pet_default', name: 'Standard Coat', category: 'pet_skin', currency: 'gold', price: 0, rarity: 'Common', description: 'Factory companion finish.', previewColor: 0x334155, accentColor: 0x38bdf8 },
  { id: 'pskin_pet_gold', name: 'Royal Gold Coat', category: 'pet_skin', currency: 'diamond', price: 110, rarity: 'Epic', description: 'Gilded championship plating.', previewColor: 0xd97706, accentColor: 0xfef08a },
  { id: 'pskin_pet_crimson', name: 'Crimson Fury Coat', category: 'pet_skin', currency: 'gold', price: 1400, rarity: 'Rare', description: 'Battle-red carbon finish.', previewColor: 0x991b1b, accentColor: 0xf87171 },
  { id: 'pskin_pet_neon', name: 'Cyber Neon Coat', category: 'pet_skin', currency: 'diamond', price: 140, rarity: 'Legendary', description: 'Electric cyan trim coating.', previewColor: 0x0f172a, accentColor: 0x22d3ee },

  // Emotes
  { id: 'emote_salute', name: 'Tactical Salute', category: 'emote', currency: 'gold', price: 0, rarity: 'Common', description: 'Crisp airborne salute.', previewColor: 0x38bdf8, accentColor: 0xf8fafc },
  { id: 'emote_victory_dance', name: 'Booyah Victory Step', category: 'emote', currency: 'gold', price: 1600, rarity: 'Rare', description: 'Energetic celebratory victory rhythm.', previewColor: 0xf59e0b, accentColor: 0xfef08a },
  { id: 'emote_weapon_flex', name: 'Weapon Inspect', category: 'emote', currency: 'gold', price: 1300, rarity: 'Rare', description: 'Showcase equipped firearm in lobby.', previewColor: 0x64748b, accentColor: 0x38bdf8 },
  { id: 'emote_taunt_wave', name: 'Bring It Wave', category: 'emote', currency: 'diamond', price: 85, rarity: 'Epic', description: 'Confident squad challenge gesture.', previewColor: 0xef4444, accentColor: 0xfca5a5 },
  { id: 'emote_champion_pose', name: 'Last Stand Crown', category: 'emote', currency: 'diamond', price: 160, rarity: 'Legendary', description: 'Raised-fist Last Stand champion stance.', previewColor: 0xa855f7, accentColor: 0xfbbf24 },

  // Parachutes
  { id: 'chute_amber_chute', name: 'Last Stand Amber', category: 'parachute', currency: 'gold', price: 0, rarity: 'Common', description: 'Signature amber combat canopy.', previewColor: 0xf59e0b, accentColor: 0x0f172a },
  { id: 'chute_sky_wing', name: 'Cobalt Sky Wing', category: 'parachute', currency: 'gold', price: 1200, rarity: 'Rare', description: 'High-altitude azure glide canopy.', previewColor: 0x0284c7, accentColor: 0xe0f2fe },
  { id: 'chute_crimson_hawk', name: 'Crimson Hawk', category: 'parachute', currency: 'diamond', price: 120, rarity: 'Epic', description: 'Scarlet predator drop chute.', previewColor: 0xb91c1c, accentColor: 0xfbbf24 },
  { id: 'chute_stealth_black', name: 'Nightwing Matte', category: 'parachute', currency: 'diamond', price: 150, rarity: 'Legendary', description: 'Zero-glare black ops chute.', previewColor: 0x0f172a, accentColor: 0x38bdf8 },

  // Bundles
  {
    id: 'bundle_apex',
    name: 'Cyber Vanguard Bundle',
    category: 'bundle',
    currency: 'diamond',
    price: 450,
    rarity: 'Legendary',
    description: 'Includes Cyber Exo-Suit, Neon Undercut, Titan Greaves & Cyber Volt weapon skin.',
    previewColor: 0x0284c7,
    accentColor: 0x22d3ee,
    bundleItems: ['outfit_cyber_exo', 'hair_cyber_undercut', 'shoes_armored_greaves', 'wskin_cyber_neon'],
  },
  {
    id: 'bundle_crimson',
    name: 'Crimson Ops Bundle',
    category: 'bundle',
    currency: 'diamond',
    price: 520,
    rarity: 'Legendary',
    description: 'Includes Phantom Crimson, Nomad Trench Coat, Quad-NVG & Crimson Hawk chute.',
    previewColor: 0x991b1b,
    accentColor: 0xf59e0b,
    bundleItems: ['char_phantom', 'outfit_desert_cloak', 'acc_nvg_goggles', 'chute_crimson_hawk'],
  },
];

export function stripCategoryPrefix(itemId: string): string {
  return itemId
    .replace(/^(char_|outfit_|hair_|shoes_|acc_|wskin_|pskin_|emote_|chute_)/, '');
}

export function computeRankTier(points: number): string {
  if (points >= 3200) return 'Grandmaster';
  if (points >= 2600) return 'Heroic';
  if (points >= 2100) return 'Diamond';
  if (points >= 1650) return 'Platinum';
  if (points >= 1250) return 'Gold';
  if (points >= 900) return 'Silver';
  return 'Bronze';
}

export type LuckRoyalePoolId = 'gold_royale' | 'diamond_royale';

export interface LuckRoyalePoolMeta {
  id: LuckRoyalePoolId;
  name: string;
  subtitle: string;
  currency: CurrencyType;
  cost1: number;
  cost5: number;
  featuredItemIds: string[];
}

export const LUCK_ROYALE_POOLS: LuckRoyalePoolMeta[] = [
  {
    id: 'gold_royale',
    name: 'Gold Supply Royale',
    subtitle: 'Spin with Gold for tactical outfits, hairstyles, pets & combat skins.',
    currency: 'gold',
    cost1: 300,
    cost5: 1350,
    featuredItemIds: [
      'outfit_beret_ops',
      'outfit_recon_hood',
      'char_ghost',
      'wskin_amber_strike',
      'wskin_arctic_frost',
      'pet_cyber_hound',
      'emote_victory_dance',
      'hair_tactical_mohawk',
    ],
  },
  {
    id: 'diamond_royale',
    name: 'Apex Diamond Royale',
    subtitle: 'Guaranteed Rare+ drop pool featuring Legendary operators, cyber exo-suits & dragon skins.',
    currency: 'diamond',
    cost1: 45,
    cost5: 200,
    featuredItemIds: [
      'char_valkyrie',
      'char_phantom',
      'outfit_cyber_exo',
      'outfit_heavy_visor',
      'wskin_crimson_dragon',
      'wskin_cyber_neon',
      'pet_arctic_fox',
      'emote_champion_pose',
      'chute_crimson_hawk',
    ],
  },
];

export interface LuckRoyaleReward {
  itemId: string;
  name: string;
  rarity: CatalogItem['rarity'];
  isDuplicate: boolean;
  refundGold: number;
  previewColor: number;
}

export interface TopUpPack {
  id: string;
  name: string;
  badge: string;
  goldBonus: number;
  diamondGrant: number;
  costCurrency: 'promo' | 'diamond';
  costAmount: number;
  description: string;
}

export const TOPUP_PACKS: TopUpPack[] = [
  {
    id: 'starter_bonus',
    name: 'Top-Up Season Bonus',
    badge: 'LIMITED',
    goldBonus: 2500,
    diamondGrant: 180,
    costCurrency: 'promo',
    costAmount: 0,
    description: 'One-time tactical welcome supply boost for new Island Vanguard commanders.',
  },
  {
    id: 'diamond_to_gold_sm',
    name: 'Tactical Gold Crate',
    badge: 'POPULAR',
    goldBonus: 2400,
    diamondGrant: 0,
    costCurrency: 'diamond',
    costAmount: 50,
    description: 'Convert 50 Diamonds into 2,400 Gold immediately.',
  },
  {
    id: 'diamond_to_gold_lg',
    name: 'Commander Gold Vault',
    badge: '+25% VALUE',
    goldBonus: 6250,
    diamondGrant: 0,
    costCurrency: 'diamond',
    costAmount: 100,
    description: 'Convert 100 Diamonds into 6,250 Gold for shop & Luck Royale.',
  },
  {
    id: 'vanguard_diamond_drop',
    name: 'Vanguard Diamond Supply',
    badge: 'BONUS',
    goldBonus: 1200,
    diamondGrant: 120,
    costCurrency: 'promo',
    costAmount: 0,
    description: 'Daily Tactical Reserve claim: +120 Diamonds & +1,200 Gold.',
  },
];

