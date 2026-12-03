export type HudPresetId = 'two_finger' | 'three_finger' | 'four_finger';

export type HudElementId =
  | 'joystick'
  | 'auto_sprint'
  | 'sprint_lock'
  | 'backpack'
  | 'medkit'
  | 'armor_quick'
  | 'fire'
  | 'fire_left'
  | 'aim'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'reload'
  | 'grenade'
  | 'melee'
  | 'weapon_switch'
  | 'interact';

export interface HudElementTransform {
  xPct: number; // 0..100 viewport width percentage (center of element)
  yPct: number; // 0..100 viewport height percentage (center of element)
  scale: number; // 0.7..1.5
  opacity: number; // 0.3..1.0
  visible: boolean;
}

export interface ControlSettingsConfig {
  cameraSensitivity: number; // 0.4..2.5
  aimSensitivity: number; // 0.3..2.0
  scopeSensitivity: number; // 0.2..2.0
  joystickSensitivity: number; // 0.5..1.8
  autoSprint: boolean;
  joystickSize: number; // 0.75..1.4
  buttonSize: number; // 0.75..1.4
  buttonOpacity: number; // 0.3..1.0
  buttonSpacing: number; // 0.8..1.35
  activePreset: HudPresetId;
  layout: Record<HudElementId, HudElementTransform>;
}

export const HUD_ELEMENT_LABELS: Record<HudElementId, string> = {
  joystick: 'Movement Joystick',
  auto_sprint: 'Auto Sprint',
  sprint_lock: 'Sprint Toggle',
  backpack: 'Backpack',
  medkit: 'Medkit',
  armor_quick: 'Armor / Supply',
  fire: 'Fire (Right)',
  fire_left: 'Fire (Left Claw)',
  aim: 'Aim / Scope',
  jump: 'Jump',
  crouch: 'Crouch',
  prone: 'Prone',
  reload: 'Reload',
  grenade: 'Grenade',
  melee: 'Melee Attack',
  weapon_switch: 'Switch Weapon',
  interact: 'Interact Prompt',
};

export function createPresetLayout(preset: HudPresetId): Record<HudElementId, HudElementTransform> {
  if (preset === 'three_finger') {
    return {
      joystick: { xPct: 14, yPct: 76, scale: 1.0, opacity: 0.9, visible: true },
      auto_sprint: { xPct: 15, yPct: 45, scale: 0.95, opacity: 0.88, visible: true },
      sprint_lock: { xPct: 22.5, yPct: 45, scale: 0.95, opacity: 0.88, visible: true },
      backpack: { xPct: 4.5, yPct: 51, scale: 0.95, opacity: 0.9, visible: true },
      medkit: { xPct: 4.5, yPct: 64, scale: 0.95, opacity: 0.9, visible: true },
      armor_quick: { xPct: 4.5, yPct: 77, scale: 0.95, opacity: 0.9, visible: true },
      fire_left: { xPct: 11, yPct: 33, scale: 1.08, opacity: 0.92, visible: true },
      fire: { xPct: 84, yPct: 71, scale: 1.05, opacity: 0.9, visible: true },
      aim: { xPct: 93, yPct: 53, scale: 1.0, opacity: 0.9, visible: true },
      jump: { xPct: 93, yPct: 68, scale: 1.0, opacity: 0.9, visible: true },
      crouch: { xPct: 92, yPct: 84, scale: 1.0, opacity: 0.9, visible: true },
      prone: { xPct: 83, yPct: 87, scale: 1.0, opacity: 0.9, visible: true },
      reload: { xPct: 74, yPct: 76, scale: 1.0, opacity: 0.9, visible: true },
      grenade: { xPct: 73, yPct: 88, scale: 0.95, opacity: 0.9, visible: true },
      melee: { xPct: 67, yPct: 79, scale: 0.92, opacity: 0.88, visible: true },
      weapon_switch: { xPct: 85, yPct: 54, scale: 0.92, opacity: 0.88, visible: true },
      interact: { xPct: 63, yPct: 61, scale: 1.0, opacity: 0.95, visible: true },
    };
  }

  if (preset === 'four_finger') {
    return {
      joystick: { xPct: 14, yPct: 77, scale: 1.0, opacity: 0.88, visible: true },
      auto_sprint: { xPct: 15, yPct: 49, scale: 0.92, opacity: 0.86, visible: true },
      sprint_lock: { xPct: 22.5, yPct: 49, scale: 0.92, opacity: 0.86, visible: true },
      backpack: { xPct: 4.5, yPct: 54, scale: 0.92, opacity: 0.88, visible: true },
      medkit: { xPct: 4.5, yPct: 67, scale: 0.92, opacity: 0.88, visible: true },
      armor_quick: { xPct: 4.5, yPct: 80, scale: 0.92, opacity: 0.88, visible: true },
      fire_left: { xPct: 11, yPct: 33, scale: 1.12, opacity: 0.92, visible: true },
      fire: { xPct: 83, yPct: 74, scale: 0.95, opacity: 0.88, visible: true },
      aim: { xPct: 88, yPct: 41, scale: 1.08, opacity: 0.92, visible: true },
      jump: { xPct: 93, yPct: 62, scale: 1.0, opacity: 0.9, visible: true },
      crouch: { xPct: 92, yPct: 79, scale: 1.0, opacity: 0.9, visible: true },
      prone: { xPct: 84, yPct: 88, scale: 1.0, opacity: 0.9, visible: true },
      reload: { xPct: 74, yPct: 74, scale: 1.0, opacity: 0.9, visible: true },
      grenade: { xPct: 74, yPct: 88, scale: 0.95, opacity: 0.9, visible: true },
      melee: { xPct: 66, yPct: 79, scale: 0.92, opacity: 0.88, visible: true },
      weapon_switch: { xPct: 80, yPct: 54, scale: 0.92, opacity: 0.88, visible: true },
      interact: { xPct: 63, yPct: 60, scale: 1.0, opacity: 0.95, visible: true },
    };
  }

  // Default: Two Finger (Ergonomic thumb layout matching reference screenshot)
  return {
    joystick: { xPct: 14.5, yPct: 75, scale: 1.0, opacity: 0.9, visible: true },
    auto_sprint: { xPct: 14.8, yPct: 43, scale: 0.95, opacity: 0.9, visible: true },
    sprint_lock: { xPct: 22.8, yPct: 43, scale: 0.95, opacity: 0.9, visible: true },
    backpack: { xPct: 4.5, yPct: 50, scale: 0.98, opacity: 0.92, visible: true },
    medkit: { xPct: 4.5, yPct: 64, scale: 0.96, opacity: 0.92, visible: true },
    armor_quick: { xPct: 4.5, yPct: 78, scale: 0.96, opacity: 0.92, visible: true },
    fire_left: { xPct: 11, yPct: 33, scale: 1.0, opacity: 0.85, visible: false },
    fire: { xPct: 84, yPct: 71, scale: 1.1, opacity: 0.92, visible: true },
    aim: { xPct: 93.5, yPct: 53, scale: 1.02, opacity: 0.92, visible: true },
    jump: { xPct: 93.5, yPct: 69, scale: 1.0, opacity: 0.9, visible: true },
    crouch: { xPct: 92, yPct: 85, scale: 1.0, opacity: 0.9, visible: true },
    prone: { xPct: 83, yPct: 87.5, scale: 1.0, opacity: 0.9, visible: true },
    reload: { xPct: 74.5, yPct: 76.5, scale: 0.98, opacity: 0.9, visible: true },
    grenade: { xPct: 73.5, yPct: 88, scale: 0.95, opacity: 0.9, visible: true },
    melee: { xPct: 67.5, yPct: 79.5, scale: 0.95, opacity: 0.9, visible: true },
    weapon_switch: { xPct: 84.5, yPct: 55, scale: 0.9, opacity: 0.88, visible: false },
    interact: { xPct: 64, yPct: 62, scale: 1.0, opacity: 0.95, visible: true },
  };
}

export const DEFAULT_CONTROL_SETTINGS: ControlSettingsConfig = {
  cameraSensitivity: 1.0,
  aimSensitivity: 0.75,
  scopeSensitivity: 0.55,
  joystickSensitivity: 1.0,
  autoSprint: true,
  joystickSize: 1.0,
  buttonSize: 1.0,
  buttonOpacity: 0.9,
  buttonSpacing: 1.0,
  activePreset: 'two_finger',
  layout: createPresetLayout('two_finger'),
};

const STORAGE_KEY = 'laststand_control_hud_v2';

export function loadControlSettings(): ControlSettingsConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONTROL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ControlSettingsConfig>;
    const preset: HudPresetId =
      parsed.activePreset === 'three_finger' || parsed.activePreset === 'four_finger'
        ? parsed.activePreset
        : 'two_finger';
    const baseLayout = createPresetLayout(preset);
    const mergedLayout = { ...baseLayout };
    if (parsed.layout) {
      for (const k of Object.keys(baseLayout) as HudElementId[]) {
        if (parsed.layout[k]) {
          mergedLayout[k] = { ...baseLayout[k], ...parsed.layout[k] };
        }
      }
    }
    return {
      ...DEFAULT_CONTROL_SETTINGS,
      ...parsed,
      activePreset: preset,
      layout: mergedLayout,
    };
  } catch {
    return DEFAULT_CONTROL_SETTINGS;
  }
}

export function saveControlSettings(cfg: ControlSettingsConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetControlSettings(): ControlSettingsConfig {
  const fresh: ControlSettingsConfig = {
    ...DEFAULT_CONTROL_SETTINGS,
    layout: createPresetLayout('two_finger'),
  };
  saveControlSettings(fresh);
  return fresh;
}
