import { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Coins,
  Crosshair,
  Gem,
  Layers,
  PawPrint,
  ShoppingBag,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CatalogItem,
  PlayerAccountState,
  PlayerLoadout,
  SHOP_CATALOG,
  ShopCategory,
  stripCategoryPrefix,
} from '../shared/lobbyTypes';
import { ItemPreview3DCanvas } from './ItemPreview3DCanvas';

export type WardrobeModalMode =
  | 'shop'
  | 'character'
  | 'vault'
  | 'pet'
  | 'collection'
  | 'weapon'
  | 'inventory';

interface LobbyShopAndWardrobeModalProps {
  isOpen: boolean;
  mode: WardrobeModalMode;
  account: PlayerAccountState;
  busy: boolean;
  statusMessage: string | null;
  onClose: () => void;
  onChangeMode: (next: WardrobeModalMode) => void;
  onPurchaseItem: (itemId: string) => void;
  onEquipLoadout: (patch: Partial<PlayerLoadout>) => void;
  onTestEmote: (emoteId: PlayerLoadout['equippedEmote']) => void;
}

const SHOP_TABS: Array<{ id: ShopCategory; label: string }> = [
  { id: 'character', label: 'Characters' },
  { id: 'outfit', label: 'Outfits' },
  { id: 'hair', label: 'Hair' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'accessory', label: 'Accessories' },
  { id: 'weapon_skin', label: 'Weapons' },
  { id: 'pet', label: 'Pets' },
  { id: 'pet_skin', label: 'Pet Skins' },
  { id: 'emote', label: 'Emotes' },
  { id: 'parachute', label: 'Parachutes' },
  { id: 'bundle', label: 'Bundles' },
];

const MODE_BUTTONS: Array<{ id: WardrobeModalMode; label: string }> = [
  { id: 'shop', label: 'Shop' },
  { id: 'character', label: 'Character' },
  { id: 'vault', label: 'Vault' },
  { id: 'pet', label: 'Pet' },
  { id: 'collection', label: 'Collection' },
  { id: 'weapon', label: 'Weapon' },
];

function isItemOwned(account: PlayerAccountState, item: CatalogItem): boolean {
  if (item.id === 'acc_none') return true;
  if (item.category === 'bundle' && item.bundleItems) {
    return item.bundleItems.every((id) => account.ownedIds.includes(id));
  }
  return account.ownedIds.includes(item.id);
}

function isItemEquipped(loadout: PlayerLoadout, item: CatalogItem): boolean {
  const s = stripCategoryPrefix(item.id);
  switch (item.category) {
    case 'character':
      return loadout.character === s;
    case 'outfit':
      return loadout.outfit === s;
    case 'hair':
      return loadout.hair === s;
    case 'shoes':
      return loadout.shoes === s;
    case 'accessory':
      return loadout.accessory === s;
    case 'weapon_skin':
      return loadout.weaponSkin === s;
    case 'pet':
      return loadout.pet === item.id.replace(/^pet_/, '');
    case 'pet_skin':
      return loadout.petSkin === s;
    case 'emote':
      return loadout.equippedEmote === s;
    case 'parachute':
      return loadout.parachute === s;
    default:
      return false;
  }
}

function toLoadoutPatch(item: CatalogItem): Partial<PlayerLoadout> {
  const s = stripCategoryPrefix(item.id);
  switch (item.category) {
    case 'character':
      return { character: s as PlayerLoadout['character'] };
    case 'outfit':
      return { outfit: s as PlayerLoadout['outfit'] };
    case 'hair':
      return { hair: s as PlayerLoadout['hair'] };
    case 'shoes':
      return { shoes: s as PlayerLoadout['shoes'] };
    case 'accessory':
      return { accessory: s as PlayerLoadout['accessory'] };
    case 'weapon_skin':
      return { weaponSkin: s as PlayerLoadout['weaponSkin'] };
    case 'pet':
      return { pet: item.id.replace(/^pet_/, '') as PlayerLoadout['pet'] };
    case 'pet_skin':
      return { petSkin: s as PlayerLoadout['petSkin'] };
    case 'emote':
      return { equippedEmote: s as PlayerLoadout['equippedEmote'] };
    case 'parachute':
      return { parachute: s as PlayerLoadout['parachute'] };
    default:
      return {};
  }
}

function renderModeIcon(mode: WardrobeModalMode) {
  switch (mode) {
    case 'shop':
      return <ShoppingBag className="w-3.5 h-3.5" />;
    case 'character':
      return <UserCheck className="w-3.5 h-3.5" />;
    case 'vault':
    case 'inventory':
      return <Archive className="w-3.5 h-3.5" />;
    case 'pet':
      return <PawPrint className="w-3.5 h-3.5" />;
    case 'collection':
      return <Layers className="w-3.5 h-3.5" />;
    case 'weapon':
      return <Crosshair className="w-3.5 h-3.5" />;
  }
}

export function LobbyShopAndWardrobeModal({
  isOpen,
  mode,
  account,
  busy,
  statusMessage,
  onClose,
  onChangeMode,
  onPurchaseItem,
  onEquipLoadout,
  onTestEmote,
}: LobbyShopAndWardrobeModalProps) {
  const [category, setCategory] = useState<ShopCategory>('character');
  const [selectedId, setSelectedId] = useState<string>('char_ghost');

  const tabs = useMemo(() => {
    if (mode === 'character') {
      return SHOP_TABS.filter((t) => ['character', 'outfit', 'hair', 'shoes', 'accessory'].includes(t.id));
    }
    if (mode === 'pet') {
      return SHOP_TABS.filter((t) => ['pet', 'pet_skin'].includes(t.id));
    }
    if (mode === 'weapon') {
      return SHOP_TABS.filter((t) => t.id === 'weapon_skin');
    }
    if (mode === 'collection') {
      return SHOP_TABS.filter((t) => ['emote', 'parachute', 'accessory', 'bundle'].includes(t.id));
    }
    if (mode === 'vault' || mode === 'inventory') {
      return SHOP_TABS.filter((t) => t.id !== 'bundle');
    }
    return SHOP_TABS;
  }, [mode]);

  const activeCategory = tabs.some((t) => t.id === category) ? category : tabs[0].id;

  const items = useMemo(() => {
    const byCat = SHOP_CATALOG.filter((i) => i.category === activeCategory);
    if (mode === 'vault' || mode === 'inventory') {
      return byCat.filter((i) => isItemOwned(account, i));
    }
    return byCat;
  }, [account, activeCategory, mode]);

  const selectedItem = items.find((i) => i.id === selectedId) ?? items[0] ?? SHOP_CATALOG[0];

  if (!isOpen) return null;

  const owned = isItemOwned(account, selectedItem);
  const equipped = isItemEquipped(account.loadout, selectedItem);
  const totalOwnedCount = SHOP_CATALOG.filter((it) => it.category !== 'bundle' && isItemOwned(account, it)).length;
  const totalCatalogCount = SHOP_CATALOG.filter((it) => it.category !== 'bundle').length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shop, Character, Vault, Pet, Collection & Weapons"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="ls-panel-enter w-full max-w-5xl max-h-[92vh] bg-[#0B121D] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#070D16] border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {MODE_BUTTONS.map((btn) => {
              const active = mode === btn.id || (btn.id === 'vault' && mode === 'inventory');
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onChangeMode(btn.id)}
                  className={`ls-btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-bold uppercase cursor-pointer ${
                    active
                      ? 'bg-[#F5B700] text-slate-950'
                      : 'bg-slate-800/80 text-slate-300 hover:text-white'
                  }`}
                >
                  {renderModeIcon(btn.id)}
                  {btn.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            {mode === 'collection' && (
              <span className="hidden md:inline-block px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-sky-300">
                Collected {totalOwnedCount}/{totalCatalogCount}
              </span>
            )}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-amber-500/40 text-xs font-mono-tabular font-bold text-[#F5B700]">
              <Coins className="w-3.5 h-3.5" />
              {account.gold.toLocaleString()}
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-sky-500/40 text-xs font-mono-tabular font-bold text-sky-300">
              <Gem className="w-3.5 h-3.5" />
              {account.diamond.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Wardrobe"
              className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-[#0E1624] border-b border-slate-800 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCategory(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                activeCategory === t.id
                  ? 'bg-sky-500/20 border border-sky-400 text-sky-200'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content Split: 3D Preview Left + Grid Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          <div className="lg:col-span-5 p-4 bg-[#070D16]/75 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col gap-3">
            <ItemPreview3DCanvas item={selectedItem} baseLoadout={account.loadout} />

            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono uppercase text-[#F5B700]">{selectedItem.rarity}</div>
                <h3 className="font-display text-lg font-bold text-slate-50">{selectedItem.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{selectedItem.description}</p>
              </div>
            </div>

            {statusMessage && (
              <div className="px-3 py-1.5 rounded bg-sky-950/70 border border-sky-500/40 text-xs text-sky-200">
                {statusMessage}
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-2">
              {owned ? (
                <>
                  {selectedItem.category !== 'bundle' && (
                    <button
                      type="button"
                      disabled={busy || equipped}
                      onClick={() => {
                        onEquipLoadout(toLoadoutPatch(selectedItem));
                        if (selectedItem.category === 'emote') {
                          onTestEmote(stripCategoryPrefix(selectedItem.id) as PlayerLoadout['equippedEmote']);
                        }
                      }}
                      className={`ls-btn-press flex-1 py-2.5 px-4 rounded-lg font-display font-bold text-sm cursor-pointer ${
                        equipped
                          ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 cursor-default'
                          : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                      }`}
                    >
                      {equipped ? 'Equipped' : 'Equip Item'}
                    </button>
                  )}
                  {selectedItem.category === 'pet' && account.loadout.pet !== 'none' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onEquipLoadout({ pet: 'none' })}
                      className="px-3 py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
                    >
                      Hide Pet
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPurchaseItem(selectedItem.id)}
                  className="ls-btn-press flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#F5B700] hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-display font-bold text-sm cursor-pointer"
                >
                  {selectedItem.currency === 'gold' ? <Coins className="w-4 h-4" /> : <Gem className="w-4 h-4" />}
                  Buy for {selectedItem.price.toLocaleString()} {selectedItem.currency === 'gold' ? 'Gold' : 'Diamonds'}
                </button>
              )}

              {selectedItem.category === 'emote' && owned && (
                <button
                  type="button"
                  onClick={() => onTestEmote(stripCategoryPrefix(selectedItem.id) as PlayerLoadout['equippedEmote'])}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-[#F5B700] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Play in Lobby
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5 content-start max-h-[55vh] lg:max-h-[72vh]">
            {items.length === 0 ? (
              <div className="col-span-full text-center py-10 text-sm text-slate-400">
                No owned items in this category yet. Visit the Shop or Luck Royale to unlock more!
              </div>
            ) : (
              items.map((it) => {
                const isSelected = it.id === selectedItem.id;
                const itOwned = isItemOwned(account, it);
                const itEquipped = isItemEquipped(account.loadout, it);
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setSelectedId(it.id)}
                    className={`ls-btn-press p-3 rounded-lg border text-left cursor-pointer flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-sky-500/15 border-sky-400'
                        : 'bg-[#121B28] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                        style={{ backgroundColor: `#${it.previewColor.toString(16).padStart(6, '0')}` }}
                      />
                      {itEquipped ? (
                        <span className="text-[10px] font-mono font-bold text-emerald-400 inline-flex items-center gap-0.5">
                          <Check className="w-3 h-3" /> EQUIPPED
                        </span>
                      ) : itOwned ? (
                        <span className="text-[10px] font-mono text-sky-300">OWNED</span>
                      ) : (
                        <span className="text-[10px] font-mono-tabular font-bold text-[#F5B700]">
                          {it.price} {it.currency === 'gold' ? 'G' : 'D'}
                        </span>
                      )}
                    </div>
                    <div className="font-display text-xs font-bold text-slate-100 truncate">{it.name}</div>
                    <div className="text-[10px] text-slate-400">{it.rarity}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
