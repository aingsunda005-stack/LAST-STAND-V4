import { useRef, useState } from 'react';
import {
  Backpack,
  Car,
  Crosshair,
  DoorOpen,
  HeartPulse,
  Package,
  RefreshCw,
  Repeat,
  Shield,
} from 'lucide-react';
import {
  ControlSettingsConfig,
  HudElementId,
} from '../game3d/hudLayoutConfig';
import { LootPickup3D, PlayerStance, VehicleEntity } from '../game3d/types3d';
import {
  BulletFireIcon,
  CrouchPoseIcon,
  GrenadeIcon,
  JumpPoseIcon,
  MeleeKnifeIcon,
  PronePoseIcon,
  SprintRunnerIcon,
} from './WeaponIcons';

interface MobileTouchControlsProps {
  controlSettings: ControlSettingsConfig;
  stance: PlayerStance;
  isAiming: boolean;
  isReloading: boolean;
  reloadProgress: number;
  medkitCount: number;
  medkitCooldown: number;
  medkitUseProgress: number;
  armorPlateCount: number;
  grenadeCount: number;
  grenadeCooldown: number;
  sprintLocked: boolean;
  canShoot: boolean;
  canJumpFromPlane: boolean;
  canDeployParachute: boolean;
  nearbyDoorLabel: string | null;
  nearbyLoot: LootPickup3D | null;
  nearbyVehicle: VehicleEntity | null;
  currentVehicle: VehicleEntity | null;
  isEditingHud: boolean;
  selectedHudElement: HudElementId | null;
  onSelectHudElement: (id: HudElementId) => void;
  onMoveHudElement: (id: HudElementId, xPct: number, yPct: number) => void;
  onJoystickMove: (dx: number, dy: number) => void;
  onLookDrag: (dx: number, dy: number) => void;
  onToggleSprintLock: () => void;
  onToggleAutoSprint: () => void;
  onFireStart: () => void;
  onFireEnd: () => void;
  onToggleAim: () => void;
  onJump: () => void;
  onCrouch: () => void;
  onProne: () => void;
  onReload: () => void;
  onGrenade: () => void;
  onMelee: () => void;
  onCycleWeapon: () => void;
  onOpenInventory: () => void;
  onUseMedkit: () => void;
  onUseArmorPlate: () => void;
  onInteract: () => void;
  onVehicleToggle: () => void;
}

export function MobileTouchControls({
  controlSettings,
  stance,
  isAiming,
  isReloading,
  reloadProgress,
  medkitCount,
  medkitCooldown,
  medkitUseProgress,
  armorPlateCount,
  grenadeCount,
  grenadeCooldown,
  sprintLocked,
  canShoot,
  canJumpFromPlane,
  canDeployParachute,
  nearbyDoorLabel,
  nearbyLoot,
  nearbyVehicle,
  currentVehicle,
  isEditingHud,
  selectedHudElement,
  onSelectHudElement,
  onMoveHudElement,
  onJoystickMove,
  onLookDrag,
  onToggleSprintLock,
  onToggleAutoSprint,
  onFireStart,
  onFireEnd,
  onToggleAim,
  onJump,
  onCrouch,
  onProne,
  onReload,
  onGrenade,
  onMelee,
  onCycleWeapon,
  onOpenInventory,
  onUseMedkit,
  onUseArmorPlate,
  onInteract,
  onVehicleToggle,
}: MobileTouchControlsProps) {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isFiringVis, setIsFiringVis] = useState(false);

  const lookPointerIdRef = useRef<number | null>(null);
  const lastLookPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const dragEditRef = useRef<{ id: HudElementId; pointerId: number } | null>(null);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(20, rect.width * 0.38);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    const sens = controlSettings.joystickSensitivity;
    const nx = Math.max(-1, Math.min(1, (dx / maxR) * sens));
    const ny = Math.max(-1, Math.min(1, (dy / maxR) * sens));
    onJoystickMove(nx, ny);
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const getTransformStyle = (id: HudElementId, isJoystick = false): React.CSSProperties => {
    const t = controlSettings.layout[id];
    const spacing = controlSettings.buttonSpacing;
    // Apply subtle spacing adjustment around quadrant anchor (left < 50, right > 50)
    const xOffset = t.xPct < 50 ? t.xPct : 100 - (100 - t.xPct) * spacing;
    const yOffset = t.yPct < 50 ? t.yPct : 100 - (100 - t.yPct) * spacing;
    const clampedX = Math.max(4, Math.min(96, xOffset));
    const clampedY = Math.max(12, Math.min(93, yOffset));
    const scale = t.scale * (isJoystick ? controlSettings.joystickSize : controlSettings.buttonSize);
    const opacity = isEditingHud ? 0.98 : Math.max(0.25, Math.min(1, t.opacity * controlSettings.buttonOpacity));
    return {
      left: `${clampedX}%`,
      top: `${clampedY}%`,
      transform: `translate(-50%, -50%) scale(${scale})`,
      opacity,
    };
  };

  const handleEditPointerDown = (id: HudElementId, e: React.PointerEvent<HTMLElement>) => {
    if (!isEditingHud) return false;
    e.stopPropagation();
    e.preventDefault();
    onSelectHudElement(id);
    dragEditRef.current = { id, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    return true;
  };

  const handleEditPointerMove = (id: HudElementId, e: React.PointerEvent<HTMLElement>) => {
    if (!isEditingHud || !dragEditRef.current) return;
    if (dragEditRef.current.id !== id || dragEditRef.current.pointerId !== e.pointerId) return;
    const xPct = Math.max(4, Math.min(96, (e.clientX / Math.max(1, window.innerWidth)) * 100));
    const yPct = Math.max(12, Math.min(93, (e.clientY / Math.max(1, window.innerHeight)) * 100));
    onMoveHudElement(id, xPct, yPct);
  };

  const handleEditPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (dragEditRef.current && dragEditRef.current.pointerId === e.pointerId) {
      dragEditRef.current = null;
    }
  };

  const editRingClass = (id: HudElementId) =>
    isEditingHud
      ? selectedHudElement === id
        ? 'ring-2 ring-[#F5B700] ring-offset-2 ring-offset-black/60 cursor-move'
        : 'ring-1 ring-white/50 cursor-move'
      : '';

  const baseCircleBtn =
    'fixed z-20 pointer-events-auto rounded-full flex items-center justify-center touch-none select-none transition-transform duration-75 active:scale-90';

  const hasInteractObj = Boolean(nearbyDoorLabel || nearbyLoot || nearbyVehicle || currentVehicle);

  const interactLabel = currentVehicle
    ? 'Keluar Kendaraan'
    : nearbyVehicle
      ? `Naik ${nearbyVehicle.label}`
      : nearbyLoot
        ? `Ambil ${nearbyLoot.label}`
        : nearbyDoorLabel ?? '';

  const triggerInteractAction = () => {
    if (currentVehicle || nearbyVehicle) onVehicleToggle();
    else onInteract();
  };

  const joyCfg = controlSettings.layout.joystick;
  const fireCfg = controlSettings.layout.fire;
  const fireLeftCfg = controlSettings.layout.fire_left;
  const aimCfg = controlSettings.layout.aim;
  const jumpCfg = controlSettings.layout.jump;
  const crouchCfg = controlSettings.layout.crouch;
  const proneCfg = controlSettings.layout.prone;
  const reloadCfg = controlSettings.layout.reload;
  const grenadeCfg = controlSettings.layout.grenade;
  const meleeCfg = controlSettings.layout.melee;
  const switchCfg = controlSettings.layout.weapon_switch;

  return (
    <>
      {/* Right-side invisible touch camera look pad */}
      {!isEditingHud && (
        <div
          className="fixed right-0 top-16 bottom-16 w-[54%] z-10 pointer-events-auto touch-none"
          aria-label="Touch Camera Look Area"
          onPointerDown={(e) => {
            if (lookPointerIdRef.current === null) {
              lookPointerIdRef.current = e.pointerId;
              lastLookPosRef.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }}
          onPointerMove={(e) => {
            if (lookPointerIdRef.current === e.pointerId) {
              const dx = e.clientX - lastLookPosRef.current.x;
              const dy = e.clientY - lastLookPosRef.current.y;
              lastLookPosRef.current = { x: e.clientX, y: e.clientY };
              onLookDrag(dx, dy);
            }
          }}
          onPointerUp={(e) => {
            if (lookPointerIdRef.current === e.pointerId) {
              lookPointerIdRef.current = null;
            }
          }}
          onPointerCancel={(e) => {
            if (lookPointerIdRef.current === e.pointerId) {
              lookPointerIdRef.current = null;
            }
          }}
        />
      )}

      {/* 1. Virtual 360° Analog Movement Joystick (Bottom-Left) */}
      {joyCfg.visible && (
        <div
          ref={joyRef}
          aria-label="Movement Joystick"
          style={getTransformStyle('joystick', true)}
          onPointerDown={(e) => {
            if (handleEditPointerDown('joystick', e)) return;
            joyPointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (isEditingHud) {
              handleEditPointerMove('joystick', e);
              return;
            }
            if (joyPointerIdRef.current === e.pointerId) {
              updateJoystick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={(e) => {
            handleEditPointerUp(e);
            if (!isEditingHud) resetJoystick();
          }}
          onPointerCancel={(e) => {
            handleEditPointerUp(e);
            if (!isEditingHud) resetJoystick();
          }}
          className={`fixed z-20 pointer-events-auto w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-black/35 border border-white/25 touch-none select-none flex items-center justify-center shadow-[0_0_24px_rgba(0,0,0,0.45)] ${editRingClass('joystick')}`}
        >
          {/* Directional chevrons inside joystick */}
          <span className="absolute top-2 text-[10px] text-white/55 font-bold pointer-events-none">^</span>
          <span className="absolute bottom-2 text-[10px] text-white/55 font-bold pointer-events-none rotate-180">^</span>
          <span className="absolute left-2.5 text-[10px] text-white/55 font-bold pointer-events-none -rotate-90">^</span>
          <span className="absolute right-2.5 text-[10px] text-white/55 font-bold pointer-events-none rotate-90">^</span>

          <div className="w-12 h-12 rounded-full border border-white/20 bg-white/5 pointer-events-none" />
          <div
            className="absolute w-11 h-11 rounded-full bg-white/25 border-2 border-white/75 shadow-lg pointer-events-none"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            }}
          />
        </div>
      )}

      {/* 2. Auto-Sprint & Sprint Lock Buttons (Left-Upper-Mid like reference) */}
      {controlSettings.layout.auto_sprint.visible && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle Auto Sprint"
          title="Auto Sprint"
          style={getTransformStyle('auto_sprint')}
          onPointerDown={(e) => handleEditPointerDown('auto_sprint', e)}
          onPointerMove={(e) => handleEditPointerMove('auto_sprint', e)}
          onPointerUp={handleEditPointerUp}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!isEditingHud) onToggleAutoSprint();
          }}
          className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 border ${
            controlSettings.autoSprint
              ? 'bg-black/55 border-[#F5B700] text-[#F5B700]'
              : 'bg-black/45 border-white/35 text-white'
          } ${editRingClass('auto_sprint')}`}
        >
          <SprintRunnerIcon className="w-6 h-6" />
        </button>
      )}

      {controlSettings.layout.sprint_lock.visible && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Sprint Lock"
          title="Sprint Lock"
          style={getTransformStyle('sprint_lock')}
          onPointerDown={(e) => handleEditPointerDown('sprint_lock', e)}
          onPointerMove={(e) => handleEditPointerMove('sprint_lock', e)}
          onPointerUp={handleEditPointerUp}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!isEditingHud) onToggleSprintLock();
          }}
          className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 border ${
            sprintLocked
              ? 'bg-[#F5B700]/85 border-white text-slate-950'
              : 'bg-black/45 border-white/35 text-white'
          } ${editRingClass('sprint_lock')}`}
        >
          <SprintRunnerIcon className="w-6 h-6" />
          <span className="absolute -bottom-1 px-1 rounded bg-black/75 text-[8px] font-mono text-white border border-white/25">
            {sprintLocked ? 'ON' : 'RUN'}
          </span>
        </button>
      )}

      {/* 3. Left Edge Utility Column: Backpack (gold ring), Medkit (cooldown), Armor Quick */}
      {controlSettings.layout.backpack.visible && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Open Backpack Inventory"
          title="Inventory [I]"
          style={getTransformStyle('backpack')}
          onPointerDown={(e) => handleEditPointerDown('backpack', e)}
          onPointerMove={(e) => handleEditPointerMove('backpack', e)}
          onPointerUp={handleEditPointerUp}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!isEditingHud) onOpenInventory();
          }}
          className={`${baseCircleBtn} w-12 h-12 sm:w-13 sm:h-13 bg-black/50 border-2 border-[#F5B700] text-white shadow-lg ${editRingClass('backpack')}`}
        >
          <Backpack className="w-6 h-6" />
        </button>
      )}

      {controlSettings.layout.medkit.visible && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Use Medkit"
          title="Medkit [Q]"
          style={getTransformStyle('medkit')}
          onPointerDown={(e) => handleEditPointerDown('medkit', e)}
          onPointerMove={(e) => handleEditPointerMove('medkit', e)}
          onPointerUp={handleEditPointerUp}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!isEditingHud) onUseMedkit();
          }}
          className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 bg-black/48 border border-white/40 text-white ${
            medkitCount <= 0 && !isEditingHud ? 'opacity-45' : ''
          } ${editRingClass('medkit')}`}
        >
          <HeartPulse className="w-5 h-5" />
          <span className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-black/80 border border-white/40 text-[10px] font-mono-tabular font-bold text-white flex items-center justify-center">
            {medkitCount}
          </span>
          {(medkitCooldown > 0 || medkitUseProgress > 0) && (
            <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="#34D399"
                strokeWidth="2.5"
                strokeDasharray="100"
                strokeDashoffset={Math.round(100 * (1 - Math.min(1, medkitCooldown / 3.2)))}
              />
            </svg>
          )}
        </button>
      )}

      {controlSettings.layout.armor_quick.visible && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Equip Armor Plate"
          title="Armor Plate [V]"
          style={getTransformStyle('armor_quick')}
          onPointerDown={(e) => handleEditPointerDown('armor_quick', e)}
          onPointerMove={(e) => handleEditPointerMove('armor_quick', e)}
          onPointerUp={handleEditPointerUp}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!isEditingHud) onUseArmorPlate();
          }}
          className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 bg-black/48 border border-white/35 text-white ${
            armorPlateCount <= 0 && !isEditingHud ? 'opacity-45' : ''
          } ${editRingClass('armor_quick')}`}
        >
          <Shield className="w-5 h-5 text-sky-300" />
          <span className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-black/80 border border-white/40 text-[10px] font-mono-tabular font-bold text-white flex items-center justify-center">
            {armorPlateCount}
          </span>
        </button>
      )}

      {/* 4. Optional Left-Claw Fire Button (3-Finger / 4-Finger Presets) */}
      {(fireLeftCfg.visible || isEditingHud) && (canShoot || isEditingHud) && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Secondary Fire Button"
          style={getTransformStyle('fire_left')}
          onPointerDown={(e) => {
            if (handleEditPointerDown('fire_left', e)) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setIsFiringVis(true);
            onFireStart();
          }}
          onPointerMove={(e) => handleEditPointerMove('fire_left', e)}
          onPointerUp={(e) => {
            handleEditPointerUp(e);
            if (!isEditingHud) {
              setIsFiringVis(false);
              onFireEnd();
            }
          }}
          onPointerCancel={(e) => {
            handleEditPointerUp(e);
            if (!isEditingHud) {
              setIsFiringVis(false);
              onFireEnd();
            }
          }}
          className={`${baseCircleBtn} w-14 h-14 border-2 ${
            fireLeftCfg.visible ? '' : 'opacity-40 border-dashed'
          } ${
            isFiringVis
              ? 'bg-[#F5B700]/80 border-white text-slate-950 scale-95'
              : 'bg-black/45 border-white/55 text-white'
          } ${editRingClass('fire_left')}`}
        >
          <BulletFireIcon className="w-7 h-7" />
        </button>
      )}

      {/* 5. Contextual Interaction Prompt (Only visible when near Door/Loot/Vehicle or editing) */}
      {(hasInteractObj || isEditingHud) && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Interact"
          style={getTransformStyle('interact')}
          onPointerDown={(e) => handleEditPointerDown('interact', e)}
          onPointerMove={(e) => handleEditPointerMove('interact', e)}
          onPointerUp={handleEditPointerUp}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!isEditingHud) triggerInteractAction();
          }}
          className={`fixed z-20 pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/65 border border-[#F5B700] text-white text-xs font-bold shadow-lg active:scale-95 transition-transform whitespace-nowrap cursor-pointer ${editRingClass('interact')}`}
        >
          {currentVehicle || nearbyVehicle ? (
            <Car className="w-4 h-4 text-[#F5B700]" />
          ) : nearbyLoot ? (
            <Package className="w-4 h-4 text-[#F5B700]" />
          ) : (
            <DoorOpen className="w-4 h-4 text-[#F5B700]" />
          )}
          <span>{isEditingHud ? 'Interact Prompt' : interactLabel}</span>
        </button>
      )}

      {/* 6. Right Side Ergonomic Combat Cluster */}
      {(canShoot || canJumpFromPlane || canDeployParachute || isEditingHud) && (
        <>
          {/* Large Primary FIRE Button */}
          {fireCfg.visible && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Fire Weapon"
              title="Fire [Left Click]"
              style={getTransformStyle('fire')}
              onPointerDown={(e) => {
                if (handleEditPointerDown('fire', e)) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setIsFiringVis(true);
                onFireStart();
              }}
              onPointerMove={(e) => handleEditPointerMove('fire', e)}
              onPointerUp={(e) => {
                handleEditPointerUp(e);
                if (!isEditingHud) {
                  setIsFiringVis(false);
                  onFireEnd();
                }
              }}
              onPointerCancel={(e) => {
                handleEditPointerUp(e);
                if (!isEditingHud) {
                  setIsFiringVis(false);
                  onFireEnd();
                }
              }}
              className={`${baseCircleBtn} w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] border-2 shadow-xl ${
                isFiringVis
                  ? 'bg-[#F5B700]/85 border-white text-slate-950 scale-95'
                  : 'bg-black/48 border-white/60 text-white'
              } ${editRingClass('fire')}`}
            >
              <div className="w-[58px] h-[58px] sm:w-[62px] sm:h-[62px] rounded-full border border-white/25 flex items-center justify-center">
                <BulletFireIcon className="w-9 h-9" />
              </div>
            </button>
          )}

          {/* AIM / SCOPE Button */}
          {aimCfg.visible && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Aim / Scope"
              title="Aim / Scope [Right Click]"
              style={getTransformStyle('aim')}
              onPointerDown={(e) => handleEditPointerDown('aim', e)}
              onPointerMove={(e) => handleEditPointerMove('aim', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onToggleAim();
              }}
              className={`${baseCircleBtn} w-13 h-13 sm:w-14 sm:h-14 border-2 ${
                isAiming
                  ? 'bg-[#F5B700]/85 border-white text-slate-950'
                  : 'bg-black/48 border-white/50 text-white'
              } ${editRingClass('aim')}`}
            >
              <Crosshair className="w-6 h-6" />
            </button>
          )}

          {/* JUMP Button (also works during Airplane Drop / Parachute) */}
          {jumpCfg.visible && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Jump"
              title="Jump [Space]"
              style={getTransformStyle('jump')}
              onPointerDown={(e) => handleEditPointerDown('jump', e)}
              onPointerMove={(e) => handleEditPointerMove('jump', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onJump();
              }}
              className={`${baseCircleBtn} w-12 h-12 sm:w-13 sm:h-13 bg-black/48 border border-white/45 text-white ${editRingClass('jump')}`}
            >
              <JumpPoseIcon className="w-6 h-6" />
            </button>
          )}

          {/* CROUCH Button */}
          {crouchCfg.visible && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Crouch"
              title="Crouch [C]"
              style={getTransformStyle('crouch')}
              onPointerDown={(e) => handleEditPointerDown('crouch', e)}
              onPointerMove={(e) => handleEditPointerMove('crouch', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onCrouch();
              }}
              className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 border ${
                stance === 'CROUCH'
                  ? 'bg-[#F5B700]/85 border-white text-slate-950'
                  : 'bg-black/48 border-white/40 text-white'
              } ${editRingClass('crouch')}`}
            >
              <CrouchPoseIcon className="w-6 h-6" />
            </button>
          )}

          {/* PRONE Button */}
          {proneCfg.visible && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Prone"
              title="Prone [Z]"
              style={getTransformStyle('prone')}
              onPointerDown={(e) => handleEditPointerDown('prone', e)}
              onPointerMove={(e) => handleEditPointerMove('prone', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onProne();
              }}
              className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 border ${
                stance === 'PRONE'
                  ? 'bg-[#F5B700]/85 border-white text-slate-950'
                  : 'bg-black/48 border-white/40 text-white'
              } ${editRingClass('prone')}`}
            >
              <PronePoseIcon className="w-7 h-5" />
            </button>
          )}

          {/* RELOAD Button (with SVG progress ring) */}
          {reloadCfg.visible && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Reload Weapon"
              title="Reload [R]"
              style={getTransformStyle('reload')}
              onPointerDown={(e) => handleEditPointerDown('reload', e)}
              onPointerMove={(e) => handleEditPointerMove('reload', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onReload();
              }}
              className={`${baseCircleBtn} w-12 h-12 sm:w-13 sm:h-13 bg-black/48 border ${
                isReloading ? 'border-[#F5B700]' : 'border-white/45'
              } text-white ${editRingClass('reload')}`}
            >
              <RefreshCw className={`w-5 h-5 ${isReloading ? 'animate-spin text-[#F5B700]' : ''}`} />
              {isReloading && (
                <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 36 36">
                  <circle
                    cx="18"
                    cy="18"
                    r="16"
                    fill="none"
                    stroke="#F5B700"
                    strokeWidth="2.6"
                    strokeDasharray="100"
                    strokeDashoffset={Math.round(100 * (1 - reloadProgress))}
                  />
                </svg>
              )}
            </button>
          )}

          {/* GRENADE Button */}
          {grenadeCfg.visible && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Throw Grenade"
              title="Throw Frag Grenade"
              style={getTransformStyle('grenade')}
              onPointerDown={(e) => handleEditPointerDown('grenade', e)}
              onPointerMove={(e) => handleEditPointerMove('grenade', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onGrenade();
              }}
              className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 bg-black/48 border border-white/40 text-white ${
                (grenadeCount <= 0 || grenadeCooldown > 0) && !isEditingHud ? 'opacity-45' : ''
              } ${editRingClass('grenade')}`}
            >
              <GrenadeIcon className="w-5 h-5" />
              <span className="absolute -bottom-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-black/80 border border-white/40 text-[10px] font-mono-tabular font-bold text-white flex items-center justify-center">
                {grenadeCount}
              </span>
            </button>
          )}

          {/* MELEE Button */}
          {meleeCfg.visible && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Melee Attack"
              title="Melee Slash"
              style={getTransformStyle('melee')}
              onPointerDown={(e) => handleEditPointerDown('melee', e)}
              onPointerMove={(e) => handleEditPointerMove('melee', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onMelee();
              }}
              className={`${baseCircleBtn} w-11 h-11 sm:w-12 sm:h-12 bg-black/48 border border-white/40 text-white ${editRingClass('melee')}`}
            >
              <MeleeKnifeIcon className="w-5 h-5" />
            </button>
          )}

          {/* Optional Quick Weapon Switch Button */}
          {(switchCfg.visible || isEditingHud) && (canShoot || isEditingHud) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Switch Weapon"
              title="Switch Weapon"
              style={getTransformStyle('weapon_switch')}
              onPointerDown={(e) => handleEditPointerDown('weapon_switch', e)}
              onPointerMove={(e) => handleEditPointerMove('weapon_switch', e)}
              onPointerUp={handleEditPointerUp}
              onClick={(e) => {
                e.currentTarget.blur();
                if (!isEditingHud) onCycleWeapon();
              }}
              className={`${baseCircleBtn} w-10 h-10 bg-black/48 border border-white/40 text-white ${
                switchCfg.visible ? '' : 'opacity-40 border-dashed'
              } ${editRingClass('weapon_switch')}`}
            >
              <Repeat className="w-4 h-4" />
            </button>
          )}
        </>
      )}
    </>
  );
}
