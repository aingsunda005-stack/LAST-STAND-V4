import { useState } from 'react';
import { Check, Coins, Flame, Gem, Gift, RotateCw, Sparkles, X, Zap } from 'lucide-react';
import {
  LUCK_ROYALE_POOLS,
  LuckRoyalePoolId,
  LuckRoyaleReward,
  PlayerAccountState,
  PlayerLoadout,
  SHOP_CATALOG,
  stripCategoryPrefix,
  TOPUP_PACKS,
} from '../shared/lobbyTypes';
import { ItemPreview3DCanvas } from './ItemPreview3DCanvas';

interface LuckRoyaleModalProps {
  isOpen: boolean;
  account: PlayerAccountState;
  busy: boolean;
  onClose: () => void;
  onSpin: (poolId: LuckRoyalePoolId, count: 1 | 5) => Promise<LuckRoyaleReward[] | null>;
  onEquipWonItem: (patch: Partial<PlayerLoadout>) => void;
}

function rewardToLoadoutPatch(itemId: string): Partial<PlayerLoadout> {
  const s = stripCategoryPrefix(itemId);
  if (itemId.startsWith('char_')) return { character: s as PlayerLoadout['character'] };
  if (itemId.startsWith('outfit_')) return { outfit: s as PlayerLoadout['outfit'] };
  if (itemId.startsWith('hair_')) return { hair: s as PlayerLoadout['hair'] };
  if (itemId.startsWith('shoes_')) return { shoes: s as PlayerLoadout['shoes'] };
  if (itemId.startsWith('acc_')) return { accessory: s as PlayerLoadout['accessory'] };
  if (itemId.startsWith('wskin_')) return { weaponSkin: s as PlayerLoadout['weaponSkin'] };
  if (itemId.startsWith('pet_')) return { pet: itemId.replace(/^pet_/, '') as PlayerLoadout['pet'] };
  if (itemId.startsWith('pskin_')) return { petSkin: s as PlayerLoadout['petSkin'] };
  if (itemId.startsWith('emote_')) return { equippedEmote: s as PlayerLoadout['equippedEmote'] };
  if (itemId.startsWith('chute_')) return { parachute: s as PlayerLoadout['parachute'] };
  return {};
}

export function LuckRoyaleModal({
  isOpen,
  account,
  busy,
  onClose,
  onSpin,
  onEquipWonItem,
}: LuckRoyaleModalProps) {
  const [poolId, setPoolId] = useState<LuckRoyalePoolId>('diamond_royale');
  const [spinning, setSpinning] = useState(false);
  const [rewards, setRewards] = useState<LuckRoyaleReward[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewIdx, setPreviewIdx] = useState(0);

  if (!isOpen) return null;

  const pool = LUCK_ROYALE_POOLS.find((p) => p.id === poolId) ?? LUCK_ROYALE_POOLS[0];
  const poolItems = pool.featuredItemIds
    .map((id) => SHOP_CATALOG.find((c) => c.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const activeItem = poolItems[previewIdx % Math.max(1, poolItems.length)] ?? SHOP_CATALOG[0];

  const handleSpin = async (count: 1 | 5) => {
    setErrorMsg(null);
    setSpinning(true);
    try {
      const res = await onSpin(pool.id, count);
      if (res) setRewards(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Spin failed');
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Luck Royale Supply"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="ls-panel-enter w-full max-w-5xl max-h-[92vh] bg-[#0B121D] border border-amber-500/40 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#070D16] border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#F5B700]" />
            <h2 className="font-display text-lg font-extrabold tracking-wide text-white uppercase">
              Luck Royale
            </h2>
            <div className="flex items-center gap-1.5 ml-2">
              {LUCK_ROYALE_POOLS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPoolId(p.id);
                    setPreviewIdx(0);
                    setRewards(null);
                    setErrorMsg(null);
                  }}
                  className={`ls-btn-press px-3 py-1 rounded-md text-xs font-display font-bold uppercase cursor-pointer ${
                    poolId === p.id
                      ? 'bg-[#F5B700] text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {p.id === 'diamond_royale' ? 'Diamond Royale' : 'Gold Royale'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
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
              aria-label="Close Luck Royale"
              className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* Left: 3D Grand Prize Preview + Spin Buttons */}
          <div className="lg:col-span-5 p-4 bg-[#080F18] border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col gap-3">
            <ItemPreview3DCanvas item={activeItem} baseLoadout={account.loadout} />

            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase font-bold text-[#F5B700]">
                  {activeItem.rarity} PRIZE
                </span>
                <span className="text-[11px] font-mono text-sky-300">
                  {account.ownedIds.includes(activeItem.id) ? 'OWNED' : 'IN POOL'}
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-white">{activeItem.name}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{pool.subtitle}</p>
            </div>

            {errorMsg && (
              <div className="px-3 py-2 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <div className="mt-auto grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy || spinning}
                onClick={() => handleSpin(1)}
                className="ls-btn-press flex flex-col items-center justify-center py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white cursor-pointer disabled:opacity-50"
              >
                <span className="font-display text-xs font-extrabold uppercase flex items-center gap-1">
                  <RotateCw className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`} />
                  1x Spin
                </span>
                <span className="text-xs font-mono-tabular font-bold text-[#F5B700] mt-0.5 inline-flex items-center gap-1">
                  {pool.currency === 'gold' ? <Coins className="w-3 h-3" /> : <Gem className="w-3 h-3 text-sky-300" />}
                  {pool.cost1.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                disabled={busy || spinning}
                onClick={() => handleSpin(5)}
                className="ls-btn-press ls-start-btn flex flex-col items-center justify-center py-2.5 px-3 rounded-lg bg-[#F5B700] hover:bg-amber-400 text-slate-950 cursor-pointer disabled:opacity-50"
              >
                <span className="font-display text-xs font-extrabold uppercase flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" />
                  5x Spin
                </span>
                <span className="text-xs font-mono-tabular font-extrabold mt-0.5 inline-flex items-center gap-1">
                  {pool.currency === 'gold' ? <Coins className="w-3 h-3" /> : <Gem className="w-3 h-3" />}
                  {pool.cost5.toLocaleString()}
                </span>
              </button>
            </div>
          </div>

          {/* Right: Spin Results + Prize Pool Grid */}
          <div className="lg:col-span-7 p-4 space-y-4 overflow-y-auto max-h-[65vh] lg:max-h-[75vh]">
            {rewards && rewards.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#111C2D] border border-[#F5B700]/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-[#F5B700] uppercase flex items-center gap-1.5">
                    <Gift className="w-4 h-4" />
                    Supply Drop Unlocked!
                  </span>
                  <span className="text-[11px] font-mono text-sky-300">+Battle Pass EXP</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {rewards.map((r, idx) => (
                    <div
                      key={`${r.itemId}_${idx}`}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#070D16] border border-slate-700"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono font-bold text-[#F5B700] uppercase">{r.rarity}</div>
                        <div className="text-xs font-bold text-white truncate">{r.name}</div>
                        {r.isDuplicate && (
                          <div className="text-[10px] font-mono text-amber-300">
                            Duplicate converted: +{r.refundGold} Gold
                          </div>
                        )}
                      </div>
                      {!r.isDuplicate && (
                        <button
                          type="button"
                          onClick={() => onEquipWonItem(rewardToLoadoutPatch(r.itemId))}
                          className="px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer"
                        >
                          Equip
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                {pool.name} · Prize Pool ({poolItems.length} Items)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {poolItems.map((it, idx) => {
                  const owned = account.ownedIds.includes(it.id);
                  const selected = idx === previewIdx;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => setPreviewIdx(idx)}
                      className={`ls-btn-press p-3 rounded-lg border text-left cursor-pointer flex flex-col gap-1.5 ${
                        selected
                          ? 'bg-amber-500/15 border-[#F5B700]'
                          : 'bg-[#121C2B] border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/25"
                          style={{ backgroundColor: `#${it.previewColor.toString(16).padStart(6, '0')}` }}
                        />
                        {owned ? (
                          <span className="text-[10px] font-mono font-bold text-emerald-400 inline-flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> OWNED
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-[#F5B700] uppercase">{it.rarity}</span>
                        )}
                      </div>
                      <div className="font-display text-xs font-bold text-white truncate">{it.name}</div>
                      <div className="text-[10px] text-slate-400 capitalize">{it.category.replace('_', ' ')}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TopUpModalProps {
  isOpen: boolean;
  account: PlayerAccountState;
  busy: boolean;
  onClose: () => void;
  onClaimPack: (packId: string) => Promise<void>;
}

export function TopUpModal({ isOpen, account, busy, onClose, onClaimPack }: TopUpModalProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const todayKey = `topup_vanguard_diamond_drop_${new Date().toISOString().slice(0, 10)}`;

  const handlePack = async (packId: string) => {
    setStatusMsg(null);
    try {
      await onClaimPack(packId);
      setStatusMsg('Supply pack credited to your account!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to process supply pack.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Top Up and Currency Exchange"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
    >
      <div className="ls-panel-enter w-full max-w-2xl bg-[#0B121D] border border-[#F5B700]/40 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#070D16] border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#F5B700]" />
            <h2 className="font-display text-lg font-extrabold text-white uppercase">
              Top-Up Bonus &amp; Currency Supply
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Top-Up"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#111B2B] border border-slate-800">
            <span className="text-xs font-semibold text-slate-300">Current Command Balance</span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-sm font-mono-tabular font-bold text-[#F5B700]">
                <Coins className="w-4 h-4" />
                {account.gold.toLocaleString()} Gold
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm font-mono-tabular font-bold text-sky-300">
                <Gem className="w-4 h-4" />
                {account.diamond.toLocaleString()} Diamonds
              </span>
            </div>
          </div>

          {statusMsg && (
            <div className="px-3 py-2 rounded-lg bg-sky-950/70 border border-sky-500/40 text-xs text-sky-200">
              {statusMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TOPUP_PACKS.map((pack) => {
              const claimedOneTime =
                (pack.id === 'starter_bonus' && account.ownedIds.includes('topup_starter_bonus')) ||
                (pack.id === 'vanguard_diamond_drop' && account.ownedIds.includes(todayKey));
              return (
                <div
                  key={pack.id}
                  className="p-4 rounded-xl bg-[#121D2D] border border-slate-700/80 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#F5B700]/20 text-[#F5B700] text-[10px] font-mono font-bold">
                        {pack.badge}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {pack.costCurrency === 'promo' ? 'FREE EVENT' : `${pack.costAmount} DIAMONDS`}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-white mt-2">{pack.name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{pack.description}</p>
                    <div className="flex items-center gap-3 mt-2.5 text-xs font-mono-tabular font-bold">
                      {pack.goldBonus > 0 && (
                        <span className="text-[#F5B700] inline-flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" />+{pack.goldBonus.toLocaleString()}
                        </span>
                      )}
                      {pack.diamondGrant > 0 && (
                        <span className="text-sky-300 inline-flex items-center gap-1">
                          <Gem className="w-3.5 h-3.5" />+{pack.diamondGrant.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy || claimedOneTime}
                    onClick={() => handlePack(pack.id)}
                    className={`ls-btn-press w-full py-2 rounded-lg font-display font-extrabold text-xs uppercase cursor-pointer ${
                      claimedOneTime
                        ? 'bg-slate-800 text-slate-500 cursor-default'
                        : 'bg-[#F5B700] hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {claimedOneTime
                      ? 'Claimed'
                      : pack.costCurrency === 'promo'
                        ? 'Claim Supply'
                        : `Exchange ${pack.costAmount} Diamonds`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
