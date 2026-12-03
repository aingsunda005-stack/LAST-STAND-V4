import { Check, Eye, EyeOff, RotateCcw } from 'lucide-react';
import {
  ControlSettingsConfig,
  HUD_ELEMENT_LABELS,
  HudElementId,
  HudPresetId,
} from '../game3d/hudLayoutConfig';

interface HudLayoutEditorBarProps {
  controlSettings: ControlSettingsConfig;
  selectedElement: HudElementId | null;
  onSelectPreset: (preset: HudPresetId) => void;
  onUpdateElement: (id: HudElementId, patch: Partial<{ scale: number; opacity: number; visible: boolean }>) => void;
  onResetDefault: () => void;
  onSaveAndClose: () => void;
}

export function HudLayoutEditorBar({
  controlSettings,
  selectedElement,
  onSelectPreset,
  onUpdateElement,
  onResetDefault,
  onSaveAndClose,
}: HudLayoutEditorBarProps) {
  const selectedCfg = selectedElement ? controlSettings.layout[selectedElement] : null;

  return (
    <div
      role="dialog"
      aria-label="Custom HUD Layout Editor"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-auto w-[94%] max-w-xl bg-[#0B1117]/95 border border-[#F5B700]/70 rounded-xl px-4 py-3 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div>
          <div className="font-display text-sm font-bold text-[#F5B700]">
            Custom HUD Layout Editor
          </div>
          <div className="text-[11px] text-slate-300">
            Drag any button to reposition · Tap to resize & adjust opacity
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Default
          </button>
          <button
            type="button"
            onClick={onSaveAndClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F5B700] hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Save Layout
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="flex items-center gap-1.5 mb-2.5">
        <span className="text-[11px] font-semibold text-slate-400 mr-1">Preset:</span>
        {(
          [
            { id: 'two_finger', label: 'Two Finger' },
            { id: 'three_finger', label: 'Three Finger' },
            { id: 'four_finger', label: 'Four Finger' },
          ] as const
        ).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPreset(p.id)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
              controlSettings.activePreset === p.id
                ? 'bg-[#F5B700] text-slate-950 border-[#F5B700]'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Selected Element Controls */}
      {selectedElement && selectedCfg ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800 items-center">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <span className="text-xs font-bold text-white truncate">
              {HUD_ELEMENT_LABELS[selectedElement]}
            </span>
            <button
              type="button"
              onClick={() => onUpdateElement(selectedElement, { visible: !selectedCfg.visible })}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 text-[11px] text-slate-200 cursor-pointer"
            >
              {selectedCfg.visible ? <Eye className="w-3 h-3 text-emerald-400" /> : <EyeOff className="w-3 h-3 text-red-400" />}
              {selectedCfg.visible ? 'Shown' : 'Hidden'}
            </button>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-slate-300">
            <span className="w-10">Size</span>
            <input
              type="range"
              min="0.7"
              max="1.45"
              step="0.05"
              value={selectedCfg.scale}
              onChange={(e) => onUpdateElement(selectedElement, { scale: Number(e.target.value) })}
              className="flex-1 accent-[#F5B700]"
            />
            <span className="w-9 text-right font-mono-tabular">{Math.round(selectedCfg.scale * 100)}%</span>
          </label>

          <label className="flex items-center gap-2 text-[11px] text-slate-300">
            <span className="w-12">Opacity</span>
            <input
              type="range"
              min="0.3"
              max="1"
              step="0.05"
              value={selectedCfg.opacity}
              onChange={(e) => onUpdateElement(selectedElement, { opacity: Number(e.target.value) })}
              className="flex-1 accent-[#F5B700]"
            />
            <span className="w-9 text-right font-mono-tabular">{Math.round(selectedCfg.opacity * 100)}%</span>
          </label>
        </div>
      ) : (
        <div className="text-[11px] text-slate-400 pt-1.5 border-t border-slate-800">
          Select any button on the HUD to adjust its size, transparency, or visibility.
        </div>
      )}
    </div>
  );
}
