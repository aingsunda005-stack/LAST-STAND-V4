import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  FolderGit2,
  Hourglass,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  BattleRoyaleEngine,
  MatchPhase,
  MatchResult,
  PlayerAgent,
  SafeZoneStage,
  vecDistance,
} from '../game/battleRoyaleEngine';
import {
  ControlSettingsConfig,
  HudElementId,
  HudPresetId,
} from '../game3d/hudLayoutConfig';
import { TpsHudState, WeaponSlotIndex } from '../game3d/types3d';
import { PartyRoomState } from '../shared/lobbyTypes';
import { HudLayoutEditorBar } from './HudLayoutEditorBar';
import { MobileTouchControls } from './MobileTouchControls';
import { RadarMapCanvas } from './RadarMapCanvas';
import { WeaponSilhouetteIcon } from './WeaponIcons';

export interface HudSnapshot {
  matchPhase: MatchPhase;
  prepRemaining: number;
  elapsedSeconds: number;
  aliveCount: number;
  totalPlayers: number;
  localHuman: PlayerAgent | null;
  spectatedPlayer: PlayerAgent | null;
  canJump: boolean;
  canDeployParachute: boolean;
  planeProgress: number;
  safeZonePhase: number;
  safeZoneStage: SafeZoneStage;
  safeZoneTimer: number;
  safeZoneWarning: string;
  isOutsideSafeZone: boolean;
  distanceToZoneEdge: number;
  recentEliminations: BattleRoyaleEngine['recentEliminations'];
  result: MatchResult | null;
}

interface GameHudProps {
  engineRef: React.MutableRefObject<BattleRoyaleEngine>;
  hud: HudSnapshot;
  tpsHud: TpsHudState;
  gameState: 'playing' | 'paused' | 'gameover';
  playerNickname: string;
  party: PartyRoomState;
  serverPingMs: number | null;
  voiceActive: boolean;
  isFullMapOpen: boolean;
  isSpectating: boolean;
  spectateSpeed: 1 | 4;
  muted: boolean;
  controlSettings: ControlSettingsConfig;
  sprintLocked: boolean;
  isEditingHud: boolean;
  selectedHudElement: HudElementId | null;
  onSelectHudElement: (id: HudElementId) => void;
  onMoveHudElement: (id: HudElementId, xPct: number, yPct: number) => void;
  onUpdateHudElement: (id: HudElementId, patch: Partial<{ scale: number; opacity: number; visible: boolean }>) => void;
  onSelectHudPreset: (preset: HudPresetId) => void;
  onResetHudDefaults: () => void;
  onSaveHudEditor: () => void;
  onJump: () => void;
  onDeployParachute: () => void;
  onSkipPrep: () => void;
  onToggleMap: () => void;
  onPlacePin: (x: number, z: number) => void;
  onClearPin: () => void;
  onPingAhead: () => void;
  onToggleVoice: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenCSharpModal: () => void;
  onOpenSettings: () => void;
  onOpenInventory: () => void;
  onStartSpectate: () => void;
  onToggleSpectateSpeed: () => void;
  onRespawn: () => void;
  onJoystickMove: (dx: number, dy: number) => void;
  onLookDrag: (dx: number, dy: number) => void;
  onToggleSprintLock: () => void;
  onToggleAutoSprint: () => void;
  onFireStart: () => void;
  onFireEnd: () => void;
  onToggleAim: () => void;
  onCrouch: () => void;
  onProne: () => void;
  onReload: () => void;
  onGrenade: () => void;
  onMelee: () => void;
  onInteract: () => void;
  onVehicleToggle: () => void;
  onSelectWeapon: (slot: WeaponSlotIndex) => void;
  onCycleWeapon: () => void;
  onCycleScope: () => void;
  onCycleMuzzle: () => void;
  onUseMedkit: () => void;
  onUseArmorPlate: () => void;
  onUseAdrenaline: () => void;
  onSendQuickMessage: (text: string) => void;
}

const SQUAD_COLORS = ['#F5B700', '#A855F7', '#38BDF8', '#34D399'];

const QUICK_MESSAGES = [
  'Enemies Ahead!',
  'Need Medkit!',
  'Move to Safe Zone!',
  'Follow Me!',
  'Help! Low HP!',
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function normalizeDeg360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function cardinalForDeg(deg: number): string {
  const d = normalizeDeg360(deg);
  if (d === 0) return 'N';
  if (d === 45) return 'NE';
  if (d === 90) return 'E';
  if (d === 135) return 'SE';
  if (d === 180) return 'S';
  if (d === 225) return 'SW';
  if (d === 270) return 'W';
  if (d === 315) return 'NW';
  return String(d);
}

export function GameHud({
  engineRef,
  hud,
  tpsHud,
  gameState,
  playerNickname,
  party,
  serverPingMs,
  voiceActive,
  isFullMapOpen,
  isSpectating,
  spectateSpeed,
  muted,
  controlSettings,
  sprintLocked,
  isEditingHud,
  selectedHudElement,
  onSelectHudElement,
  onMoveHudElement,
  onUpdateHudElement,
  onSelectHudPreset,
  onResetHudDefaults,
  onSaveHudEditor,
  onJump,
  onDeployParachute,
  onSkipPrep,
  onToggleMap,
  onPlacePin,
  onClearPin,
  onPingAhead,
  onToggleVoice,
  onTogglePause,
  onToggleMute,
  onRestart,
  onReturnTitle,
  onOpenCSharpModal,
  onOpenSettings,
  onOpenInventory,
  onStartSpectate,
  onToggleSpectateSpeed,
  onRespawn,
  onJoystickMove,
  onLookDrag,
  onToggleSprintLock,
  onToggleAutoSprint,
  onFireStart,
  onFireEnd,
  onToggleAim,
  onCrouch,
  onProne,
  onReload,
  onGrenade,
  onMelee,
  onInteract,
  onVehicleToggle,
  onSelectWeapon,
  onCycleWeapon,
  onCycleScope,
  onCycleMuzzle,
  onUseMedkit,
  onUseArmorPlate,
  onUseAdrenaline,
  onSendQuickMessage,
}: GameHudProps) {
  const [minimapZoom, setMinimapZoom] = useState<1 | 2.5 | 4>(2.5);
  const [quickChatOpen, setQuickChatOpen] = useState(false);
  const [quickCalloutBanner, setQuickCalloutBanner] = useState<{ sender: string; text: string } | null>(null);
  const [elimToast, setElimToast] = useState<{ victim: string; weapon: string } | null>(null);
  const prevKillsRef = useRef<number>(tpsHud.kills);

  // Trigger brief Elimination notification banner when player gets a kill
  useEffect(() => {
    if (tpsHud.kills > prevKillsRef.current) {
      const latest = tpsHud.killFeed[0];
      setElimToast({
        victim: latest?.victim ?? 'TARGET',
        weapon: latest?.weapon ?? tpsHud.weapons[tpsHud.activeSlot].spec.name,
      });
      const t = window.setTimeout(() => setElimToast(null), 2600);
      prevKillsRef.current = tpsHud.kills;
      return () => window.clearTimeout(t);
    }
    prevKillsRef.current = tpsHud.kills;
  }, [tpsHud.kills, tpsHud.killFeed, tpsHud.weapons, tpsHud.activeSlot]);

  const activeActor = hud.localHuman && hud.localHuman.state !== 'ELIMINATED' ? hud.localHuman : hud.spectatedPlayer;
  const currentHp = Math.round(activeActor?.health ?? 0);
  const maxHp = Math.round(activeActor?.maxHealth ?? 100);
  const hpPct = activeActor ? Math.max(0, Math.min(100, Math.round((activeActor.health / Math.max(1, activeActor.maxHealth)) * 100))) : 0;
  const armorPct = Math.max(0, Math.min(100, Math.round((tpsHud.armor / Math.max(1, tpsHud.maxArmor)) * 100)));
  const expPct = Math.max(0, Math.min(100, Math.round((tpsHud.matchExp / Math.max(1, tpsHud.maxMatchExp)) * 100)));
  const isLowHp = activeActor !== null && activeActor.state === 'ON_GROUND' && hpPct > 0 && hpPct <= 30;

  const isLocalWinner =
    hud.result !== null && hud.localHuman !== null && hud.result.winnerPlayerId === hud.localHuman.id;

  const canGroundCombat =
    gameState === 'playing' &&
    !isSpectating &&
    hud.localHuman?.state === 'ON_GROUND' &&
    !tpsHud.currentVehicle;

  const activeWeapon = tpsHud.weapons[tpsHud.activeSlot];
  const headingDeg = normalizeDeg360((tpsHud.camYaw * 180) / Math.PI);

  // Compute distance to next safe zone center/edge
  const distToNextZone = activeActor
    ? Math.max(
        0,
        Math.round(
          vecDistance(activeActor.position, engineRef.current.safeZone.targetCenter) -
            engineRef.current.safeZone.targetRadius,
        ),
      )
    : 0;

  // Build real squad list (Slot 1 = Local Player, Slots 2..4 = Party Members or Squad Teammates)
  const squadRows = (() => {
    const members = party.members.slice(0, 4);
    if (members.length <= 1) {
      return [
        {
          index: 1,
          nickname: playerNickname,
          hpPct,
          armorPct,
          alive: activeActor?.state !== 'ELIMINATED',
          knocked: false,
          online: true,
          speaking: voiceActive,
          needsHelp: isLowHp,
          color: SQUAD_COLORS[0],
        },
      ];
    }
    return members.map((m, idx) => {
      const isSelf = idx === 0;
      const botMatch = !isSelf ? engineRef.current.players[idx + 1] : null;
      const mHp = isSelf
        ? hpPct
        : botMatch
          ? Math.max(0, Math.min(100, Math.round((botMatch.health / Math.max(1, botMatch.maxHealth)) * 100)))
          : 100;
      const mArmor = isSelf ? armorPct : botMatch ? Math.round(botMatch.armor) : 65;
      const alive = isSelf ? activeActor?.state !== 'ELIMINATED' : botMatch ? botMatch.state !== 'ELIMINATED' : true;
      return {
        index: idx + 1,
        nickname: isSelf ? playerNickname : m.nickname,
        hpPct: mHp,
        armorPct: mArmor,
        alive,
        knocked: alive && mHp > 0 && mHp <= 18,
        online: true,
        speaking: isSelf ? voiceActive : m.isSpeaking,
        needsHelp: alive && mHp <= 32,
        color: SQUAD_COLORS[idx] ?? '#38BDF8',
      };
    });
  })();

  const squadMarkers = squadRows
    .slice(1)
    .map((sr, idx) => {
      const bot = engineRef.current.players[idx + 2];
      if (!bot || bot.state === 'ELIMINATED') return null;
      return {
        index: sr.index,
        nickname: sr.nickname,
        x: bot.position.x,
        z: bot.position.y,
        color: sr.color,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  // Compass tick strip (-75° to +75° around current heading)
  const compassStep = 15;
  const baseTick = Math.floor(headingDeg / compassStep) * compassStep;
  const compassTicks: Array<{ deg: number; offsetPx: number; label: string; isCardinal: boolean }> = [];
  for (let delta = -75; delta <= 75; delta += compassStep) {
    const tDeg = baseTick + delta;
    const diff = ((tDeg - headingDeg + 540) % 360) - 180;
    if (Math.abs(diff) <= 75) {
      const norm = normalizeDeg360(tDeg);
      const label = cardinalForDeg(norm);
      compassTicks.push({
        deg: norm,
        offsetPx: diff * 1.9,
        label,
        isCardinal: norm % 90 === 0,
      });
    }
  }

  const slotTitles = ['PRIMARY', 'SECONDARY', 'PISTOL', 'MELEE'] as const;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Low HP / Outside Safe Zone Peripheral Vignette */}
      {(hud.isOutsideSafeZone || isLowHp) && hud.matchPhase !== 'PREPARATION' && gameState === 'playing' && (
        <div
          className={`fixed inset-0 pointer-events-none transition-opacity duration-200 ${
            isLowHp ? 'animate-pulse' : ''
          }`}
          style={{
            boxShadow: isLowHp
              ? 'inset 0 0 110px 36px rgba(220, 38, 38, 0.55)'
              : 'inset 0 0 85px 24px rgba(220, 38, 38, 0.42)',
          }}
        />
      )}

      {/* Damage Screen Flash */}
      {tpsHud.damageFlashAlpha > 0.04 && gameState === 'playing' && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: tpsHud.damageFlashAlpha * 0.45,
            boxShadow: 'inset 0 0 90px 30px rgba(239, 68, 68, 0.75)',
          }}
        />
      )}

      {/* Center Crosshair + Scope + Hitmarker + Directional Damage Arc */}
      {canGroundCombat && !isEditingHud && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          {/* Directional Red Damage Arc (like reference image) */}
          {tpsHud.damageDirectionDeg !== null && tpsHud.damageFlashAlpha > 0.05 && (
            <div
              className="absolute w-48 h-48 pointer-events-none"
              style={{
                transform: `rotate(${tpsHud.damageDirectionDeg}deg)`,
                opacity: Math.min(1, tpsHud.damageFlashAlpha * 1.25),
              }}
            >
              <svg viewBox="0 0 120 120" className="w-full h-full">
                <path
                  d="M 28 22 A 48 48 0 0 1 92 22"
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}

          {tpsHud.isAiming && (activeWeapon.scope === 'scope_2x' || activeWeapon.scope === 'scope_4x') ? (
            <div className="relative w-52 h-52 rounded-full border-2 border-[#F5B700]/80 shadow-[0_0_0_9999px_rgba(7,11,16,0.55)] flex items-center justify-center">
              <div className="w-full h-px bg-white/40 absolute" />
              <div className="h-full w-px bg-white/40 absolute" />
              <div className="w-2 h-2 rounded-full bg-red-500" />
            </div>
          ) : (
            <div
              className={`relative flex items-center justify-center transition-transform duration-75 ${
                tpsHud.isAiming ? 'scale-75' : 'scale-100'
              }`}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow" />
              <div className="absolute -top-3.5 w-0.5 h-2 bg-white/90" />
              <div className="absolute -bottom-3.5 w-0.5 h-2 bg-white/90" />
              <div className="absolute -left-3.5 h-0.5 w-2 bg-white/90" />
              <div className="absolute -right-3.5 h-0.5 w-2 bg-white/90" />
            </div>
          )}

          {tpsHud.hitmarkerActive && (
            <div className="absolute w-7 h-7 pointer-events-none">
              <span className="absolute inset-0 rotate-45 border-t-2 border-[#F5B700]" />
              <span className="absolute inset-0 -rotate-45 border-t-2 border-[#F5B700]" />
            </div>
          )}
        </div>
      )}

      {/* Elimination Toast Notification */}
      {elimToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none ls-panel-enter">
          <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/75 border border-[#F5B700] text-xs font-bold text-white shadow-xl">
            <Crosshair className="w-3.5 h-3.5 text-[#F5B700]" />
            <span className="text-[#F5B700]">ELIMINATED</span>
            <span>{elimToast.victim}</span>
            <span className="text-slate-400">[{elimToast.weapon}]</span>
          </div>
        </div>
      )}

      {/* Quick Chat Toast Banner */}
      {quickCalloutBanner && (
        <div className="fixed top-36 left-4 sm:left-6 z-30 pointer-events-none ls-panel-enter">
          <div className="px-3 py-1.5 rounded-lg bg-black/75 border border-[#F5B700]/70 text-xs text-white shadow-lg">
            <span className="font-bold text-[#F5B700]">{quickCalloutBanner.sender}: </span>
            <span>{quickCalloutBanner.text}</span>
          </div>
        </div>
      )}

      {/* Custom HUD Editor Bar */}
      {isEditingHud && (
        <HudLayoutEditorBar
          controlSettings={controlSettings}
          selectedElement={selectedHudElement}
          onSelectPreset={onSelectHudPreset}
          onUpdateElement={onUpdateHudElement}
          onResetDefault={onResetHudDefaults}
          onSaveAndClose={onSaveHudEditor}
        />
      )}

      {/* TOP HUD BAR: Left (Minimap + Comm + Squad) | Center (ALIVE/KILL + Zone + Compass) | Right (Settings/Ping + Weapon HUD) */}
      {!isEditingHud && (
        <div
          className="flex items-start justify-between gap-2 px-2.5 sm:px-4 pt-2 sm:pt-3"
          style={{
            paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
            paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          }}
        >
          {/* 1 & 3 & 10. TOP-LEFT: Circular Minimap + Comm Column + Squad Status */}
          <div className="pointer-events-auto flex items-start gap-2 shrink-0">
            {/* Circular Minimap + Zoom & World Map Buttons */}
            <div className="relative shrink-0">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMap();
                }}
                aria-label="Open Full World Map"
                className="block rounded-full overflow-hidden border-2 border-white/55 shadow-2xl cursor-pointer hover:border-[#F5B700] transition-colors"
              >
                <RadarMapCanvas
                  engineRef={engineRef}
                  size={118}
                  shape="circle"
                  showCardinalRing
                  zoomLevel={minimapZoom}
                  camYaw={tpsHud.camYaw}
                  vehicles={tpsHud.vehicles}
                  dangerBlips={tpsHud.dangerBlips}
                  squadMarkers={squadMarkers}
                  activePin={tpsHud.activePin}
                />
              </button>

              {/* Minimap Zoom Cycle Button */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  setMinimapZoom((z) => (z === 2.5 ? 4 : z === 4 ? 1 : 2.5));
                }}
                aria-label="Zoom Minimap"
                title="Zoom Minimap"
                className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-black/75 border border-white/45 text-white text-[9px] font-mono font-bold flex items-center justify-center hover:border-[#F5B700] cursor-pointer"
              >
                {minimapZoom}x
              </button>

              {/* Expand World Map Button */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onToggleMap();
                }}
                aria-label="Expand World Map"
                title="World Map [M]"
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-black/75 border border-white/45 text-white flex items-center justify-center hover:border-[#F5B700] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Vertical Communication Column (Mic, Speaker, Ping, Quick Chat) */}
            <div className="flex flex-col gap-1.5 pt-0.5 relative">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleVoice();
                }}
                aria-label={voiceActive ? 'Mute Microphone' : 'Enable Microphone'}
                title="Microphone ON/OFF"
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center cursor-pointer transition-transform active:scale-90 ${
                  voiceActive
                    ? 'bg-emerald-500/80 border-white text-slate-950 ring-2 ring-emerald-400/50'
                    : 'bg-black/48 border-white/35 text-white'
                }`}
              >
                {voiceActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={muted ? 'Enable Speaker' : 'Mute Speaker'}
                title="Speaker ON/OFF"
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center cursor-pointer transition-transform active:scale-90 ${
                  !muted ? 'bg-black/48 border-white/35 text-white' : 'bg-red-950/75 border-red-400/70 text-red-200'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPingAhead();
                  setQuickCalloutBanner({ sender: playerNickname, text: 'Pinged target location!' });
                  window.setTimeout(() => setQuickCalloutBanner(null), 2200);
                }}
                aria-label="Ping Location"
                title="Ping Location Ahead"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/48 border border-white/35 text-white hover:border-[#F5B700] flex items-center justify-center cursor-pointer transition-transform active:scale-90"
              >
                <MapPin className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setQuickChatOpen((v) => !v);
                }}
                aria-label="Quick Message"
                title="Quick Tactical Messages"
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center cursor-pointer transition-transform active:scale-90 ${
                  quickChatOpen ? 'bg-[#F5B700] border-white text-slate-950' : 'bg-black/48 border-white/35 text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
              </button>

              {/* Quick Tactical Messages Popover */}
              {quickChatOpen && (
                <div className="absolute left-9 top-16 z-40 w-44 bg-[#0B1117]/95 border border-white/25 rounded-lg p-1.5 shadow-2xl space-y-1">
                  {QUICK_MESSAGES.map((msg) => (
                    <button
                      key={msg}
                      type="button"
                      onClick={() => {
                        onSendQuickMessage(msg);
                        setQuickCalloutBanner({ sender: playerNickname, text: msg });
                        setQuickChatOpen(false);
                        window.setTimeout(() => setQuickCalloutBanner(null), 2500);
                      }}
                      className="w-full text-left px-2 py-1 rounded text-[11px] font-medium text-white hover:bg-[#F5B700]/25 hover:text-[#F5B700] cursor-pointer"
                    >
                      {msg}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Squad / Team Status Panel (1–4 members with HP, Armor, Status, Connection, Help Alert) */}
            <div className="hidden xs:flex sm:flex flex-col gap-1 min-w-[132px] max-w-[172px]">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-sky-300 px-1">
                <Wifi className="w-3 h-3" />
                <span>{serverPingMs ?? 30}ms</span>
                {voiceActive && <span className="text-emerald-400 font-bold">· MIC ON</span>}
              </div>

              {squadRows.map((member) => (
                <div
                  key={member.index}
                  className="bg-black/40 border border-white/15 rounded px-1.5 py-1 flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] leading-tight">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm text-[9px] font-extrabold text-slate-950 flex items-center justify-center shrink-0"
                        style={{ backgroundColor: member.color }}
                      >
                        {member.index}
                      </span>
                      <span
                        className={`truncate font-semibold ${
                          member.alive ? 'text-white' : 'text-slate-500 line-through'
                        }`}
                      >
                        {member.nickname}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {member.speaking && <Mic className="w-2.5 h-2.5 text-emerald-400 animate-pulse" />}
                      {member.needsHelp && (
                        <span
                          title="Teammate needs assistance"
                          className="inline-flex items-center text-[9px] font-bold text-red-400 animate-pulse"
                        >
                          <AlertTriangle className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {member.knocked ? (
                        <span className="text-[8px] font-bold text-amber-400">KNOCK</span>
                      ) : !member.alive ? (
                        <span className="text-[8px] font-bold text-red-400">OUT</span>
                      ) : null}
                    </div>
                  </div>

                  {/* HP Bar */}
                  <div className="h-1 w-full rounded-full bg-black/60 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        member.hpPct > 35 ? 'bg-white' : 'bg-red-500'
                      }`}
                      style={{ width: `${member.hpPct}%` }}
                    />
                  </div>
                  {/* Armor Mini Bar */}
                  <div className="h-0.5 w-full rounded-full bg-black/60 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-150"
                      style={{ width: `${member.armorPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. TOP-CENTER: ALIVE / KILL + Safe Zone Countdown + Compass Bar */}
          <div className="flex flex-col items-center gap-1 pointer-events-none flex-1 max-w-md px-1">
            {/* ALIVE & KILL Strip */}
            <div className="flex items-center gap-4 px-4 py-1 rounded bg-gradient-to-r from-transparent via-black/45 to-transparent">
              <div className="font-display text-sm sm:text-base font-extrabold tracking-wider text-white hud-text-stroke font-mono-tabular">
                ALIVE: <span className="text-white">{hud.aliveCount}</span>
              </div>
              <div className="font-display text-sm sm:text-base font-extrabold tracking-wider text-white hud-text-stroke font-mono-tabular">
                KILL: <span className="text-[#F5B700]">{tpsHud.kills}</span>
              </div>
            </div>

            {/* Safe Zone Banner */}
            {hud.matchPhase === 'PREPARATION' ? (
              <div className="pointer-events-auto flex items-center gap-2.5 bg-black/65 border border-[#F5B700]/70 rounded-full px-3.5 py-1 shadow">
                <span className="text-[11px] font-bold text-[#F5B700] font-mono-tabular">
                  Launch in {Math.ceil(hud.prepRemaining)}s
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSkipPrep();
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-[#F5B700] hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  Launch Plane
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold hud-text-stroke">
                <Hourglass className="w-3.5 h-3.5 text-[#F5B700]" />
                <span className="text-white">
                  {hud.safeZoneStage === 'SHRINKING'
                    ? 'Zona menyusut'
                    : hud.safeZoneStage === 'FINALIZED'
                      ? 'Zona akhir aktif'
                      : 'Zona aman berikutnya'}
                </span>
                <span className="text-[#F5B700] font-mono-tabular">
                  {String(distToNextZone).padStart(3, '0')}m
                </span>
                {hud.safeZoneStage !== 'FINALIZED' && (
                  <span className="text-slate-200 font-mono-tabular">
                    · {formatTime(hud.safeZoneTimer)}
                  </span>
                )}
              </div>
            )}

            {/* Real-Time Horizontal Compass Tape (N / E / S / W) */}
            <div className="relative w-56 sm:w-72 h-6 overflow-hidden flex items-center justify-center">
              <div className="absolute top-0 text-[9px] text-[#F5B700] leading-none">▼</div>
              <div className="relative w-full h-full">
                {compassTicks.map((t) => (
                  <div
                    key={t.deg}
                    style={{ left: `calc(50% + ${t.offsetPx}px)` }}
                    className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center"
                  >
                    <div className={`w-px ${t.isCardinal ? 'h-2 bg-[#F5B700]' : 'h-1.5 bg-white/55'}`} />
                    <span
                      className={`font-mono-tabular leading-none mt-0.5 hud-text-stroke ${
                        t.isCardinal ? 'text-[11px] font-extrabold text-white' : 'text-[9px] text-white/75'
                      }`}
                    >
                      {t.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Outside Zone Alert */}
            {hud.isOutsideSafeZone && hud.matchPhase !== 'PREPARATION' && (
              <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-red-950/85 border border-red-500/80 text-red-100 text-[10px] font-bold">
                <ShieldAlert className="w-3 h-3 text-red-400" />
                <span>Outside Safe Zone ({Math.round(hud.distanceToZoneEdge)}m)</span>
              </div>
            )}
          </div>

          {/* 6 & 11. TOP-RIGHT: Settings/Signal + Weapon HUD Panel */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
            {/* Top Utility Row: Settings Gear, Map/C#, Pause, Signal Bars + Ping */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenSettings();
                }}
                aria-label="Control and HUD Settings"
                title="Controls, Sensitivity & HUD Layout"
                className="w-8 h-8 rounded-full bg-black/48 border border-white/35 hover:border-[#F5B700] text-white flex items-center justify-center cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                aria-label="Pause Match"
                title="Pause [Esc]"
                className="w-8 h-8 rounded-full bg-black/48 border border-white/35 hover:border-[#F5B700] text-white flex items-center justify-center cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-1 px-2 py-1 rounded bg-black/35 text-[11px] font-mono-tabular font-bold text-emerald-400">
                <Wifi className="w-3.5 h-3.5" />
                <span>{serverPingMs ?? 52}ms</span>
              </div>
            </div>

            {/* Weapon HUD Panel (Matches reference top-right grid) */}
            <div className="flex flex-col gap-1 w-[178px] sm:w-[216px]">
              {/* Top Active Weapon Card */}
              <div
                onClick={onCycleWeapon}
                role="button"
                tabIndex={-1}
                title="Tap to switch weapon"
                className="relative bg-black/48 border border-white/30 hover:border-[#F5B700] rounded-md px-2.5 py-1.5 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold text-slate-200 truncate">
                    Ganti senjata · <span className="text-[#F5B700]">{activeWeapon.spec.name}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.currentTarget.blur();
                        onCycleScope();
                      }}
                      title="Switch Scope"
                      className="px-1 py-0.5 rounded bg-white/15 hover:bg-[#F5B700] hover:text-slate-950 text-[9px] font-mono font-bold text-white cursor-pointer"
                    >
                      {activeWeapon.scope.replace('scope_', '').toUpperCase()}
                    </button>
                    {tpsHud.inventory.hasCompensator && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onCycleMuzzle();
                        }}
                        title="Toggle Compensator"
                        className="px-1 py-0.5 rounded bg-white/15 hover:bg-[#F5B700] hover:text-slate-950 text-[9px] font-mono font-bold text-white cursor-pointer"
                      >
                        {activeWeapon.muzzle === 'compensator' ? 'COMP' : 'STD'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-center py-0.5">
                  <WeaponSilhouetteIcon weaponId={activeWeapon.spec.id} className="w-32 h-8 text-white" />
                </div>

                {/* Reload Progress Strip */}
                <div className="h-1 w-full rounded bg-white/20 overflow-hidden mt-0.5">
                  <div
                    className={`h-full transition-all duration-75 ${
                      tpsHud.isReloading ? 'bg-[#F5B700]' : 'bg-white/75'
                    }`}
                    style={{
                      width: tpsHud.isReloading
                        ? `${Math.round(tpsHud.reloadProgress * 100)}%`
                        : activeWeapon.spec.id === 'melee'
                          ? '100%'
                          : `${Math.min(100, Math.round((activeWeapon.ammoInMag / Math.max(1, activeWeapon.spec.magSize)) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Bottom 4-Slot Row: Primary, Secondary, Pistol, Melee */}
              <div className="grid grid-cols-4 gap-1">
                {([0, 1, 2, 3] as const).map((slot) => {
                  const w = tpsHud.weapons[slot];
                  const isAct = tpsHud.activeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectWeapon(slot);
                      }}
                      title={`${slotTitles[slot]}: ${w.spec.name}`}
                      className={`flex flex-col items-center justify-between py-1 px-1 rounded border cursor-pointer transition-colors ${
                        isAct
                          ? 'bg-[#F5B700]/25 border-[#F5B700] text-white'
                          : 'bg-black/48 border-white/25 text-white/80 hover:border-white/60'
                      }`}
                    >
                      <WeaponSilhouetteIcon weaponId={w.spec.id} className="w-9 h-4 text-white" />
                      <span className="text-[9px] font-mono-tabular font-bold leading-none mt-0.5">
                        {w.spec.id === 'melee' ? 'MELEE' : `${w.ammoInMag}/${w.reserveAmmo}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Kill Feed */}
            <div className="hidden md:flex flex-col items-end gap-1 max-w-[216px] pointer-events-none">
              {tpsHud.killFeed.slice(0, 2).map((kf) => (
                <div
                  key={kf.id}
                  className="px-2 py-0.5 rounded bg-black/55 border border-white/15 text-[10px] font-mono-tabular text-white truncate max-w-full"
                >
                  <span className="text-[#F5B700] font-bold">{kf.killer}</span> [{kf.weapon}] {kf.victim}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Touch Joystick, Camera Pad & Ergonomic Action Buttons */}
      {gameState === 'playing' && !isFullMapOpen && (
        <MobileTouchControls
          controlSettings={controlSettings}
          stance={tpsHud.stance}
          isAiming={tpsHud.isAiming}
          isReloading={tpsHud.isReloading}
          reloadProgress={tpsHud.reloadProgress}
          medkitCount={tpsHud.inventory.medkits}
          medkitCooldown={tpsHud.medkitCooldown}
          medkitUseProgress={tpsHud.medkitUseProgress}
          armorPlateCount={tpsHud.inventory.armorPlates}
          grenadeCount={tpsHud.inventory.grenades}
          grenadeCooldown={tpsHud.grenadeCooldown}
          sprintLocked={sprintLocked}
          canShoot={canGroundCombat}
          canJumpFromPlane={hud.canJump}
          canDeployParachute={hud.canDeployParachute}
          nearbyDoorLabel={tpsHud.nearbyDoorLabel}
          nearbyLoot={tpsHud.nearbyLoot}
          nearbyVehicle={tpsHud.nearbyVehicle}
          currentVehicle={tpsHud.currentVehicle}
          isEditingHud={isEditingHud}
          selectedHudElement={selectedHudElement}
          onSelectHudElement={onSelectHudElement}
          onMoveHudElement={onMoveHudElement}
          onJoystickMove={onJoystickMove}
          onLookDrag={onLookDrag}
          onToggleSprintLock={onToggleSprintLock}
          onToggleAutoSprint={onToggleAutoSprint}
          onFireStart={onFireStart}
          onFireEnd={onFireEnd}
          onToggleAim={onToggleAim}
          onJump={onJump}
          onCrouch={onCrouch}
          onProne={onProne}
          onReload={onReload}
          onGrenade={onGrenade}
          onMelee={onMelee}
          onCycleWeapon={onCycleWeapon}
          onOpenInventory={onOpenInventory}
          onUseMedkit={onUseMedkit}
          onUseArmorPlate={onUseArmorPlate}
          onInteract={onInteract}
          onVehicleToggle={onVehicleToggle}
        />
      )}

      {/* 7. BOTTOM-CENTER: Location + Nickname + Gear Badges + EXP / ARMOR / HP Bars */}
      {!isEditingHud && (
        <div
          className="fixed bottom-2.5 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 w-[250px] sm:w-[310px] pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {/* Airborne Drop / Parachute Prompts */}
          {hud.localHuman?.state === 'IN_AIRPLANE' && hud.matchPhase !== 'PREPARATION' && (
            <button
              type="button"
              tabIndex={-1}
              disabled={!hud.canJump}
              onClick={(e) => {
                e.currentTarget.blur();
                onJump();
              }}
              className={`pointer-events-auto px-5 py-2 rounded-full font-display font-bold text-xs sm:text-sm tracking-wide shadow-xl whitespace-nowrap cursor-pointer ${
                hud.canJump
                  ? 'bg-[#F5B700] hover:bg-amber-400 text-slate-950'
                  : 'bg-black/70 text-slate-300 border border-white/25 cursor-not-allowed'
              }`}
            >
              {hud.canJump ? 'JUMP FROM PLANE [Space]' : `Drop Corridor (${Math.round(hud.planeProgress * 100)}%)`}
            </button>
          )}

          {hud.canDeployParachute && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onDeployParachute();
              }}
              className="pointer-events-auto px-5 py-2 rounded-full bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs sm:text-sm tracking-wide shadow-xl whitespace-nowrap cursor-pointer"
            >
              DEPLOY PARACHUTE [Space]
            </button>
          )}

          {isSpectating && hud.result === null && (
            <div className="pointer-events-auto flex items-center gap-2 bg-black/75 border border-white/25 rounded-full px-3 py-1 shadow-lg">
              <span className="text-[11px] font-medium text-white">
                Spectating · {hud.aliveCount} left
              </span>
              <button
                type="button"
                tabIndex={-1}
                onClick={onToggleSpectateSpeed}
                className="px-2 py-0.5 rounded-full bg-[#F5B700] text-slate-950 text-[10px] font-bold cursor-pointer"
              >
                {spectateSpeed}x
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={onRestart}
                className="px-2 py-0.5 rounded-full border border-white/30 text-white text-[10px] cursor-pointer"
              >
                New
              </button>
            </div>
          )}

          {/* Player Name, Location & Gear Status Row */}
          <div className="w-full flex items-center justify-between px-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-extrabold text-[#F5B700] hud-text-stroke truncate">
                {playerNickname}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-black/50 border border-white/15 text-[9px] font-mono text-slate-200 truncate max-w-[110px]">
                {tpsHud.insideBuildingName ?? tpsHud.currentRegionName}
              </span>
            </div>

            <div className="flex items-center gap-1 text-[9px] font-mono font-bold text-white">
              <span className="px-1 rounded bg-black/55 border border-white/20">H{tpsHud.inventory.helmetLevel}</span>
              <span className="px-1 rounded bg-black/55 border border-white/20">B{tpsHud.inventory.backpackLevel}</span>
              {tpsHud.inventory.adrenaline > 0 && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUseAdrenaline();
                  }}
                  title="Use Adrenaline Stim"
                  className="pointer-events-auto px-1.5 rounded bg-teal-500/30 border border-teal-400/70 text-teal-200 cursor-pointer"
                >
                  STIM {tpsHud.inventory.adrenaline}
                </button>
              )}
            </div>
          </div>

          {/* EXP Bar (Yellow) */}
          <div className="w-full">
            <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold text-white hud-text-stroke leading-none mb-0.5">
              <span>EXP {tpsHud.matchExp}/{tpsHud.maxMatchExp}</span>
              <span className="text-sky-300">ARMOR {tpsHud.armor}/{tpsHud.maxArmor}</span>
            </div>
            <div className="h-1.5 w-full rounded-sm bg-black/65 border border-white/20 overflow-hidden mb-1">
              <div className="h-full bg-[#F5B700] transition-all duration-150" style={{ width: `${expPct}%` }} />
            </div>

            {/* ARMOR Bar (Blue) */}
            <div className="h-1.5 w-full rounded-sm bg-black/65 border border-white/20 overflow-hidden mb-1">
              <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${armorPct}%` }} />
            </div>

            {/* HP Bar (White / Emerald, Red Warning when <= 30%) */}
            <div className="relative h-3 w-full rounded-sm bg-black/70 border border-white/30 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hpPct > 50 ? 'bg-white' : hpPct > 30 ? 'bg-emerald-400' : 'bg-red-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono-tabular font-extrabold text-slate-950 mix-blend-normal drop-shadow">
                <span className={hpPct < 45 ? 'text-white' : 'text-slate-950'}>
                  HP {currentHp}/{maxHp}
                </span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Full Tactical Map Overlay */}
      {isFullMapOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full Arena Tactical Map"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
        >
          <div className="flex flex-col gap-3 bg-[#0B1117] border border-slate-700 rounded-xl p-4 shadow-2xl max-w-lg w-full">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-100">Pulau Nawasena World Map (4000m × 4000m)</h2>
                <p className="text-xs text-slate-400 font-mono-tabular">
                  Zone Phase {hud.safeZonePhase} · Radius {Math.round(engineRef.current.safeZone.currentRadius)}m · Alive{' '}
                  {hud.aliveCount}/{hud.totalPlayers}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleMap}
                aria-label="Close Tactical Map"
                className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center rounded-lg overflow-hidden border border-slate-800">
              <RadarMapCanvas
                engineRef={engineRef}
                size={420}
                showGridLabels
                camYaw={tpsHud.camYaw}
                vehicles={tpsHud.vehicles}
                dangerBlips={tpsHud.dangerBlips}
                squadMarkers={squadMarkers}
                activePin={tpsHud.activePin}
                onPlacePin={onPlacePin}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono">
              <span>Tap map to set Waypoint · Blue: Safe Zone · Cyan: You</span>
              {tpsHud.activePin && (
                <button
                  type="button"
                  onClick={onClearPin}
                  className="px-2 py-0.5 rounded border border-orange-500/40 bg-orange-950/40 text-orange-300 hover:bg-orange-900/50 cursor-pointer"
                >
                  Clear Pin ({Math.round(tpsHud.activePin.x)}, {Math.round(tpsHud.activePin.z)})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Match Paused"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-sm bg-[#0F1722] border border-slate-700 rounded-xl p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-slate-100 mb-1">Match Paused</h2>
            <p className="text-xs text-slate-400 mb-6 font-mono-tabular">
              Alive {hud.aliveCount}/{hud.totalPlayers} · Kills {tpsHud.kills} · Elapsed {formatTime(hud.elapsedSeconds)}
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-[#F5B700] hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Match
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#F5B700]" />
                Controls, Sensitivity &amp; HUD
              </button>
              <button
                type="button"
                onClick={onToggleMap}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium cursor-pointer"
              >
                <MapIcon className="w-4 h-4 text-sky-400" />
                World Map
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Match
              </button>
              <button
                type="button"
                onClick={onOpenCSharpModal}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-medium cursor-pointer"
              >
                <FolderGit2 className="w-4 h-4 text-amber-400" />
                Inspect C# Project
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full py-2.5 rounded-lg text-slate-400 hover:text-slate-200 text-sm font-medium cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory (LAST STAND WINNER) or Elimination Results Modal */}
      {gameState === 'gameover' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Match Results"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-md bg-[#0F1722] border border-slate-700 rounded-xl p-7 shadow-2xl">
            {hud.result ? (
              <>
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-400">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-mono text-amber-400 font-semibold tracking-wider">
                      MATCH COMPLETE
                    </div>
                    <h2 className="font-display text-2xl font-extrabold text-slate-50">
                      {hud.result.announcementText}
                    </h2>
                  </div>
                </div>

                <p className="text-sm text-slate-300 mb-6">
                  {isLocalWinner
                    ? `You outlasted all ${hud.result.totalParticipants} participants with ${tpsHud.kills} eliminations.`
                    : `${hud.result.winnerCallsign} claimed victory as the sole survivor of ${hud.result.totalParticipants} players.`}
                </p>

                <div className="grid grid-cols-3 gap-3 mb-6">
                  <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
                    <div className="text-[11px] text-slate-400">YOUR RANK</div>
                    <div className="font-display text-xl font-bold text-slate-50 font-mono-tabular">
                      #{hud.result.localPlayerPlacement}/{hud.result.totalParticipants}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
                    <div className="text-[11px] text-slate-400">KILLS</div>
                    <div className="font-display text-xl font-bold text-amber-400 font-mono-tabular">
                      {tpsHud.kills}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
                    <div className="text-[11px] text-slate-400">DURATION</div>
                    <div className="font-display text-xl font-bold text-slate-50 font-mono-tabular">
                      {formatTime(hud.result.matchDurationSeconds)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    data-start="true"
                    onClick={onRestart}
                    className="w-full py-3 rounded-lg bg-[#F5B700] hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={onReturnTitle}
                    className="w-full py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-medium cursor-pointer"
                  >
                    Return to Lobby
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-mono text-red-400 font-semibold mb-1">ELIMINATED</div>
                <h2 className="font-display text-2xl font-extrabold text-slate-50 mb-2">
                  Placed #{hud.localHuman?.finalPlacement ?? hud.aliveCount + 1} / {hud.totalPlayers}
                </h2>
                <p className="text-sm text-slate-300 mb-6">
                  {hud.localHuman?.eliminationReason || 'Eliminated in combat'}
                </p>

                <div className="grid grid-cols-3 gap-3 mb-6">
                  <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
                    <div className="text-[11px] text-slate-400">SURVIVAL</div>
                    <div className="font-display text-lg font-bold text-slate-50 font-mono-tabular">
                      {formatTime(hud.localHuman?.eliminationTimestamp ?? hud.elapsedSeconds)}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
                    <div className="text-[11px] text-slate-400">KILLS</div>
                    <div className="font-display text-lg font-bold text-amber-400 font-mono-tabular">
                      {tpsHud.kills}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800">
                    <div className="text-[11px] text-slate-400">ALIVE</div>
                    <div className="font-display text-lg font-bold text-sky-400 font-mono-tabular">
                      {hud.aliveCount}/{hud.totalPlayers}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  {tpsHud.inventory.respawnTokens > 0 && hud.aliveCount > 1 && (
                    <button
                      type="button"
                      onClick={onRespawn}
                      className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                    >
                      Redeploy via Respawn Beacon ({tpsHud.inventory.respawnTokens})
                    </button>
                  )}
                  <button
                    type="button"
                    data-start="true"
                    onClick={onRestart}
                    className="w-full py-3 rounded-lg bg-[#F5B700] hover:bg-amber-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={onStartSpectate}
                    className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium cursor-pointer"
                  >
                    Spectate Remaining Match
                  </button>
                  <button
                    type="button"
                    onClick={onReturnTitle}
                    className="w-full py-2.5 rounded-lg text-slate-400 hover:text-slate-200 text-sm font-medium cursor-pointer"
                  >
                    Return to Lobby
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Keep Shield import cleanly referenced */}
      <span className="hidden">
        <Shield />
      </span>
    </div>
  );
}

export function computeZoneDistance(engine: BattleRoyaleEngine, player: PlayerAgent | null): number {
  if (!player) return 0;
  return Math.max(0, vecDistance(player.position, engine.safeZone.currentCenter) - engine.safeZone.currentRadius);
}
