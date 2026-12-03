import { Backpack, HeartPulse, Shield, Syringe, X } from 'lucide-react';
import { TpsHudState, WeaponSlotIndex } from '../game3d/types3d';
import { GrenadeIcon, WeaponSilhouetteIcon } from './WeaponIcons';

interface InventoryDrawerModalProps {
  isOpen: boolean;
  tpsHud: TpsHudState;
  onSelectWeapon: (slot: WeaponSlotIndex) => void;
  onCycleScope: () => void;
  onCycleMuzzle: () => void;
  onCycleMag: () => void;
  onUseMedkit: () => void;
  onUseArmorPlate: () => void;
  onUseAdrenaline: () => void;
  onClose: () => void;
}

const SLOT_LABELS = ['PRIMARY', 'SECONDARY', 'PISTOL', 'MELEE'] as const;

export function InventoryDrawerModal({
  isOpen,
  tpsHud,
  onSelectWeapon,
  onCycleScope,
  onCycleMuzzle,
  onCycleMag,
  onUseMedkit,
  onUseArmorPlate,
  onUseAdrenaline,
  onClose,
}: InventoryDrawerModalProps) {
  if (!isOpen) return null;

  const activeW = tpsHud.weapons[tpsHud.activeSlot];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tactical Inventory and Attachments"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-2xl bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B1117] border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Backpack className="w-5 h-5 text-[#F5B700]" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-100">Tactical Inventory &amp; Loadout</h2>
              <div className="text-[11px] font-mono text-slate-400">
                Helmet Lv.{tpsHud.inventory.helmetLevel} · Backpack Lv.{tpsHud.inventory.backpackLevel} · Armor {tpsHud.armor}/{tpsHud.maxArmor}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inventory"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* 4 Weapon Slots */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {([0, 1, 2, 3] as const).map((slot) => {
              const w = tpsHud.weapons[slot];
              const isActive = tpsHud.activeSlot === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => onSelectWeapon(slot)}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#F5B700]/15 border-[#F5B700] text-slate-50'
                      : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                    <span>{SLOT_LABELS[slot]}</span>
                    <span>{w.spec.ammoType}</span>
                  </div>
                  <WeaponSilhouetteIcon weaponId={w.spec.id} className="w-full h-7 text-white my-1" />
                  <div className="font-display text-xs font-bold truncate">{w.spec.name}</div>
                  <div className="text-xs font-mono-tabular text-[#F5B700] mt-0.5">
                    {w.spec.id === 'melee' ? 'READY' : `${w.ammoInMag} / ${w.reserveAmmo}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Attachments Switcher for Active Weapon */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-lg bg-[#0B1117] border border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-400">Optic / Scope</div>
                <div className="text-xs font-bold text-slate-100 uppercase">{activeW.scope.replace('_', ' ')}</div>
              </div>
              <button
                type="button"
                onClick={onCycleScope}
                className="px-2.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                Switch
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-400">Muzzle</div>
                <div className="text-xs font-bold text-slate-100 uppercase">{activeW.muzzle}</div>
              </div>
              <button
                type="button"
                disabled={!tpsHud.inventory.hasCompensator}
                onClick={onCycleMuzzle}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-[11px] font-bold cursor-pointer"
              >
                Toggle
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-400">Magazine</div>
                <div className="text-xs font-bold text-slate-100 uppercase">{activeW.mag}</div>
              </div>
              <button
                type="button"
                disabled={!tpsHud.inventory.hasExtendedMag}
                onClick={onCycleMag}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-[11px] font-bold cursor-pointer"
              >
                Toggle
              </button>
            </div>
          </div>

          {/* Medical, Armor, Adrenaline & Grenades */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={tpsHud.inventory.medkits <= 0}
              onClick={onUseMedkit}
              className="p-3 rounded-lg bg-[#0B1117] border border-slate-800 hover:border-emerald-500/60 disabled:opacity-45 text-left cursor-pointer"
            >
              <HeartPulse className="w-4 h-4 text-emerald-400 mb-1" />
              <div className="text-xs font-semibold text-slate-100">Medkit ({tpsHud.inventory.medkits})</div>
              <div className="text-[11px] text-slate-400">Heal +45 HP</div>
            </button>

            <button
              type="button"
              disabled={tpsHud.inventory.armorPlates <= 0}
              onClick={onUseArmorPlate}
              className="p-3 rounded-lg bg-[#0B1117] border border-slate-800 hover:border-sky-500/60 disabled:opacity-45 text-left cursor-pointer"
            >
              <Shield className="w-4 h-4 text-sky-400 mb-1" />
              <div className="text-xs font-semibold text-slate-100">Armor ({tpsHud.inventory.armorPlates})</div>
              <div className="text-[11px] text-slate-400">Shield +50</div>
            </button>

            <button
              type="button"
              disabled={tpsHud.inventory.adrenaline <= 0}
              onClick={onUseAdrenaline}
              className="p-3 rounded-lg bg-[#0B1117] border border-slate-800 hover:border-teal-400/60 disabled:opacity-45 text-left cursor-pointer"
            >
              <Syringe className="w-4 h-4 text-teal-400 mb-1" />
              <div className="text-xs font-semibold text-slate-100">Stim ({tpsHud.inventory.adrenaline})</div>
              <div className="text-[11px] text-slate-400">+18% Speed</div>
            </button>

            <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
              <GrenadeIcon className="w-4 h-4 text-[#F5B700] mb-1" />
              <div className="text-xs font-semibold text-slate-100">Grenades: {tpsHud.inventory.grenades}</div>
              <div className="text-[11px] text-slate-400">Beacons: {tpsHud.inventory.respawnTokens}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
