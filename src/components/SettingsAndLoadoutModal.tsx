import { useState } from 'react';
import { Gamepad2, Monitor, Move, Palette, RotateCcw, Sliders, X } from 'lucide-react';
import {
  ControlSettingsConfig,
  HudPresetId,
} from '../game3d/hudLayoutConfig';
import {
  CHARACTER_SKINS,
  CharacterCustomization,
  COSTUME_GEARS,
  GraphicsQuality,
  GraphicsSettings,
  TargetFps,
} from '../game3d/types3d';

interface SettingsAndLoadoutModalProps {
  isOpen: boolean;
  graphics: GraphicsSettings;
  customization: CharacterCustomization;
  controlSettings: ControlSettingsConfig;
  onChangeGraphics: (next: GraphicsSettings) => void;
  onChangeCustomization: (next: CharacterCustomization) => void;
  onChangeControlSettings: (next: ControlSettingsConfig) => void;
  onSelectHudPreset: (preset: HudPresetId) => void;
  onResetControlDefaults: () => void;
  onOpenHudEditor: () => void;
  onClose: () => void;
}

const QUALITIES: GraphicsQuality[] = ['Low', 'Medium', 'High', 'Ultra'];
const FPS_OPTIONS: TargetFps[] = [30, 60, 90];

export function SettingsAndLoadoutModal({
  isOpen,
  graphics,
  customization,
  controlSettings,
  onChangeGraphics,
  onChangeCustomization,
  onChangeControlSettings,
  onSelectHudPreset,
  onResetControlDefaults,
  onOpenHudEditor,
  onClose,
}: SettingsAndLoadoutModalProps) {
  const [tab, setTab] = useState<'controls' | 'graphics' | 'loadout'>('controls');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Control Settings, Graphics and Loadout"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-xl bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B1117] border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#F5B700]" />
            <h2 className="font-display text-lg font-bold text-slate-100">Control, Graphics &amp; HUD Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 px-5 pt-3 bg-[#0D141D] border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setTab('controls')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'controls' ? 'bg-[#F5B700] text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            Controls &amp; Sensitivity
          </button>
          <button
            type="button"
            onClick={() => setTab('graphics')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'graphics' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Monitor className="w-4 h-4" />
            Graphics &amp; FPS
          </button>
          <button
            type="button"
            onClick={() => setTab('loadout')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'loadout' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:text-white'
            }`}
          >
            <Palette className="w-4 h-4" />
            Skin &amp; Costume
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {tab === 'controls' ? (
            <>
              {/* Control Presets */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">HUD Control Preset</span>
                  <button
                    type="button"
                    onClick={onResetControlDefaults}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Default
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'two_finger', label: 'Two Finger', desc: 'Thumb Ergonomic' },
                      { id: 'three_finger', label: 'Three Finger', desc: 'Left Claw Fire' },
                      { id: 'four_finger', label: 'Four Finger', desc: 'Pro Claw Aim+Fire' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectHudPreset(p.id)}
                      className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                        controlSettings.activePreset === p.id
                          ? 'bg-[#F5B700]/15 border-[#F5B700] text-[#F5B700]'
                          : 'bg-[#0B1117] border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-xs font-bold">{p.label}</div>
                      <div className="text-[10px] text-slate-400">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom HUD Layout Trigger */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-[#0B1117] border border-slate-800">
                <div>
                  <div className="text-xs font-bold text-slate-100">Custom HUD Layout</div>
                  <div className="text-[11px] text-slate-400">
                    Move, resize, and adjust opacity of every combat button on screen.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHudEditor();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F5B700] hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Move className="w-3.5 h-3.5" />
                  Customize HUD
                </button>
              </div>

              {/* Sensitivity Sliders */}
              <div className="space-y-3 pt-1 border-t border-slate-800">
                <div className="text-xs font-semibold text-slate-300">Camera &amp; Aim Sensitivity</div>

                {(
                  [
                    { key: 'cameraSensitivity', label: 'Camera Sensitivity', min: 0.4, max: 2.5 },
                    { key: 'aimSensitivity', label: 'Aim (ADS) Sensitivity', min: 0.3, max: 2.0 },
                    { key: 'scopeSensitivity', label: 'Scope (2x / 4x) Sensitivity', min: 0.2, max: 2.0 },
                    { key: 'joystickSensitivity', label: 'Joystick Sensitivity', min: 0.5, max: 1.8 },
                  ] as const
                ).map((item) => (
                  <label key={item.key} className="flex items-center justify-between gap-3 text-xs text-slate-200">
                    <span className="w-44">{item.label}</span>
                    <input
                      type="range"
                      min={item.min}
                      max={item.max}
                      step="0.05"
                      value={controlSettings[item.key]}
                      onChange={(e) =>
                        onChangeControlSettings({ ...controlSettings, [item.key]: Number(e.target.value) })
                      }
                      className="flex-1 accent-[#F5B700]"
                    />
                    <span className="w-12 text-right font-mono-tabular text-[#F5B700]">
                      {Math.round(controlSettings[item.key] * 100)}%
                    </span>
                  </label>
                ))}
              </div>

              {/* Button Scale, Opacity, Spacing & Auto Sprint */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="text-xs font-semibold text-slate-300">Button Layout &amp; Ergonomics</div>

                {(
                  [
                    { key: 'joystickSize', label: 'Joystick Size', min: 0.75, max: 1.4 },
                    { key: 'buttonSize', label: 'Global Button Size', min: 0.75, max: 1.4 },
                    { key: 'buttonOpacity', label: 'Button Opacity', min: 0.3, max: 1.0 },
                    { key: 'buttonSpacing', label: 'Button Spacing', min: 0.8, max: 1.35 },
                  ] as const
                ).map((item) => (
                  <label key={item.key} className="flex items-center justify-between gap-3 text-xs text-slate-200">
                    <span className="w-44">{item.label}</span>
                    <input
                      type="range"
                      min={item.min}
                      max={item.max}
                      step="0.05"
                      value={controlSettings[item.key]}
                      onChange={(e) =>
                        onChangeControlSettings({ ...controlSettings, [item.key]: Number(e.target.value) })
                      }
                      className="flex-1 accent-sky-400"
                    />
                    <span className="w-12 text-right font-mono-tabular text-sky-300">
                      {Math.round(controlSettings[item.key] * 100)}%
                    </span>
                  </label>
                ))}

                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer pt-1">
                  <span>Auto Sprint when joystick pushed full forward</span>
                  <input
                    type="checkbox"
                    checked={controlSettings.autoSprint}
                    onChange={(e) =>
                      onChangeControlSettings({ ...controlSettings, autoSprint: e.target.checked })
                    }
                    className="accent-[#F5B700] w-4 h-4"
                  />
                </label>
              </div>
            </>
          ) : tab === 'graphics' ? (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Graphics Preset (LOD, Shadows, Render Scale)</div>
                <div className="grid grid-cols-4 gap-2">
                  {QUALITIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() =>
                        onChangeGraphics({
                          ...graphics,
                          quality: q,
                          shadowsEnabled: q !== 'Low',
                          lodBias: q === 'Low' ? 0.65 : q === 'Medium' ? 0.85 : q === 'High' ? 1.05 : 1.35,
                        })
                      }
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        graphics.quality === q
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-[#0B1117] text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Frame Rate Limit</div>
                <div className="grid grid-cols-3 gap-2">
                  {FPS_OPTIONS.map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => onChangeGraphics({ ...graphics, targetFps: fps })}
                      className={`py-2 rounded-lg text-xs font-bold font-mono-tabular border cursor-pointer ${
                        graphics.targetFps === fps
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#0B1117] text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {fps} FPS
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-1 border-t border-slate-800">
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>Occlusion &amp; Distance Culling</span>
                  <input
                    type="checkbox"
                    checked={graphics.occlusionCulling}
                    onChange={(e) => onChangeGraphics({ ...graphics, occlusionCulling: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>Dynamic Resolution Scaling</span>
                  <input
                    type="checkbox"
                    checked={graphics.dynamicResolution}
                    onChange={(e) => onChangeGraphics({ ...graphics, dynamicResolution: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>3D Dynamic Sun Shadows</span>
                  <input
                    type="checkbox"
                    checked={graphics.shadowsEnabled}
                    onChange={(e) => onChangeGraphics({ ...graphics, shadowsEnabled: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>Texture Compression &amp; Object Pooling</span>
                  <input
                    type="checkbox"
                    checked={graphics.textureCompression}
                    onChange={(e) => onChangeGraphics({ ...graphics, textureCompression: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">3D Character Skin</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {CHARACTER_SKINS.map((skin) => (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => onChangeCustomization({ ...customization, skin: skin.id })}
                      className={`flex items-center gap-3 p-3 rounded-lg border text-left cursor-pointer ${
                        customization.skin === skin.id
                          ? 'bg-sky-500/15 border-sky-400 text-slate-50'
                          : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: `#${skin.accent.toString(16).padStart(6, '0')}` }}
                      />
                      <span className="text-xs font-semibold">{skin.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Tactical Costume &amp; Helmet</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {COSTUME_GEARS.map((cost) => (
                    <button
                      key={cost.id}
                      type="button"
                      onClick={() => onChangeCustomization({ ...customization, costume: cost.id })}
                      className={`p-3 rounded-lg border text-left text-xs font-semibold cursor-pointer ${
                        customization.costume === cost.id
                          ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                          : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      {cost.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
