import { useCallback, useEffect, useRef, useState } from 'react';
import { BattleRoyale3DCanvas } from './components/BattleRoyale3DCanvas';
import { CinematicIntroSystem, IntroStage } from './components/CinematicIntroSystem';
import { CSharpProjectModal } from './components/CSharpProjectModal';
import { computeZoneDistance, GameHud, HudSnapshot } from './components/GameHud';
import { InventoryDrawerModal } from './components/InventoryDrawerModal';
import { Lobby3DCanvas, LobbyPoseMode } from './components/Lobby3DCanvas';
import { EventsAndInboxModal, EventsModalTab, LobbySettingsModal } from './components/LobbyEventsAndSettingsModals';
import { BottomNavId, LeftMenuId, LobbyHudOverlay } from './components/LobbyHudOverlay';
import { LobbyShopAndWardrobeModal, WardrobeModalMode } from './components/LobbyShopAndWardrobeModal';
import {
  ChatAndGuildModal,
  FriendsAndPartyModal,
  ModeAndMapModal,
  ProfileModal,
} from './components/LobbySocialAndProfileModals';
import { LuckRoyaleModal, TopUpModal } from './components/LuckRoyaleAndTopUpModals';
import { MapExplorerHud } from './components/MapMiniAndFullOverlay';
import { MatchmakingOverlay, RealLoadingScreen } from './components/MatchmakingAndLoadingOverlay';
import { SettingsAndLoadoutModal } from './components/SettingsAndLoadoutModal';
import { audioFx } from './game/audioFx';
import { BattleRoyaleEngine } from './game/battleRoyaleEngine';
import { groundHeightAt } from './game3d/terrain3d';
import {
  ControlSettingsConfig,
  HudElementId,
  HudPresetId,
  createPresetLayout,
  loadControlSettings,
  resetControlSettings,
  saveControlSettings,
} from './game3d/hudLayoutConfig';
import { LocalTpsInput, TpsSimulationController } from './game3d/tpsController';
import {
  CharacterCustomization,
  DEFAULT_GRAPHICS_SETTINGS,
  GraphicsSettings,
  TpsHudState,
  WeaponSlotIndex,
} from './game3d/types3d';
import { MapLocationEngine } from './map/mapLocationEngine';
import { lobbyClient, SessionBootstrapResult } from './services/lobbyClient';
import {
  AccountSettingsData,
  EmoteId,
  GAME_MODES,
  LOBBY_MAPS,
  MatchmakingState,
  PartyChatMessage,
  PartyRoomState,
  PlayerAccountState,
  PlayerLoadout,
} from './shared/lobbyTypes';

type AppState = 'title' | 'playing' | 'paused' | 'gameover' | 'map';

const FALLBACK_LOADOUT: PlayerLoadout = {
  character: 'ranger',
  outfit: 'tactical_helmet',
  hair: 'buzz_cut',
  shoes: 'combat_boots',
  accessory: 'none',
  weaponSkin: 'std_matte',
  pet: 'mini_drone',
  petSkin: 'pet_default',
  parachute: 'amber_chute',
  equippedEmote: 'salute',
};

const FALLBACK_SETTINGS: AccountSettingsData = {
  graphicsQuality: 'High',
  targetFps: 60,
  masterVolume: 0.85,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  cameraSensitivity: 1.0,
  adsSensitivity: 0.7,
  controlLayout: 'standard',
  language: 'en',
  downloadedPacks: ['core_island', 'hd_textures', 'audio_hq'],
  lodBias: 1.0,
  dynamicResolution: true,
  shadowsEnabled: true,
  occlusionCulling: true,
  textureCompression: true,
};

const INITIAL_ACCOUNT: PlayerAccountState = {
  playerId: 'OFFLINE-LOCAL',
  nickname: 'STRIKER-01',
  avatarId: 'ranger',
  level: 5,
  exp: 320,
  nextLevelExp: 1000,
  rankTier: 'Gold',
  rankPoints: 1320,
  gold: 5200,
  diamond: 420,
  stats: { matchesPlayed: 12, wins: 3, kills: 28, deaths: 9, top10Count: 8, damageDealt: 6420 },
  loadout: FALLBACK_LOADOUT,
  ownedIds: [
    'char_ranger',
    'outfit_tactical_helmet',
    'hair_buzz_cut',
    'shoes_combat_boots',
    'acc_none',
    'wskin_std_matte',
    'pet_mini_drone',
    'pskin_pet_default',
    'emote_salute',
    'chute_amber_chute',
  ],
  friends: [],
  friendRequests: [],
  guild: { name: 'APEX VANGUARD', tag: 'APEX', level: 7, membersOnline: 14, motto: 'Drop together. Survive the zone.' },
  dailyLoginDay: 1,
  lastDailyClaimDate: '',
  battlePassLevel: 4,
  battlePassExp: 45,
  battlePassPremium: false,
  claimedBattlePassTiers: [1, 2],
  missions: [],
  inbox: [],
  settings: FALLBACK_SETTINGS,
};

const INITIAL_PARTY: PartyRoomState = {
  partyCode: 'LS-1000',
  leaderId: INITIAL_ACCOUNT.playerId,
  mode: 'battle_royale',
  teamSize: 'squad',
  queueType: 'ranked',
  mapId: 'pulau_nawasena',
  maxMembers: 4,
  members: [
    {
      playerId: INITIAL_ACCOUNT.playerId,
      nickname: INITIAL_ACCOUNT.nickname,
      level: INITIAL_ACCOUNT.level,
      rankTier: INITIAL_ACCOUNT.rankTier,
      isLeader: true,
      isReady: true,
      isSpeaking: false,
      loadout: FALLBACK_LOADOUT,
    },
  ],
};

const LOADING_TIPS = [
  'Pulau Nawasena spans 4000 × 4000 meters across 12 distinct locations including Nawasena City, Frost Peak, and Sky Terminal.',
  'Press [G] near a Jeep 4x4, Sedan, or Motorbike along Pulau Nawasena highways and parking bays to outrun the shrinking Safe Zone.',
  'Place a landing pin on the Full Tactical Map [M] to light up a skybeam guide before jumping from the C-130 transport plane.',
  'Explore multi-story buildings with staircases, interior rooms, and 8 loot categories including Helmets, Backpacks, and Adrenaline Stims.',
];

function buildSnapshot(engine: BattleRoyaleEngine, followId: number): HudSnapshot {
  const localHuman = engine.getLocalHumanPlayer();
  const spectatedPlayer =
    engine.players.find((p) => p.id === followId && p.state !== 'ELIMINATED') ??
    engine.players.find((p) => p.state !== 'ELIMINATED') ??
    null;
  const activeActor = localHuman && localHuman.state !== 'ELIMINATED' ? localHuman : spectatedPlayer;

  return {
    matchPhase: engine.matchPhase,
    prepRemaining: engine.prepRemaining,
    elapsedSeconds: engine.elapsedSeconds,
    aliveCount: engine.aliveCount,
    totalPlayers: engine.players.length,
    localHuman,
    spectatedPlayer,
    canJump: engine.canLocalPlayerJump(),
    canDeployParachute: engine.canLocalPlayerDeployParachute(),
    planeProgress: engine.airplane.flightProgress,
    safeZonePhase: engine.safeZone.phaseIndex + 1,
    safeZoneStage: engine.safeZone.stage,
    safeZoneTimer: engine.safeZone.stageTimer,
    safeZoneWarning: engine.safeZone.warningMessage,
    isOutsideSafeZone:
      activeActor !== null &&
      activeActor.state === 'ON_GROUND' &&
      !engine.isInsideSafeZone(activeActor.position),
    distanceToZoneEdge: computeZoneDistance(engine, activeActor),
    recentEliminations: [...engine.recentEliminations],
    result: engine.result,
  };
}

export default function App() {
  const engineRef = useRef<BattleRoyaleEngine>(new BattleRoyaleEngine());
  const mapEngineRef = useRef<MapLocationEngine>(new MapLocationEngine(2026));
  const tpsRef = useRef<TpsSimulationController>(new TpsSimulationController());
  const followIdRef = useRef<number>(1);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const touchJoyRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const inputRef = useRef<LocalTpsInput>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    firing: false,
    aiming: false,
  });

  const prevWarningStageRef = useRef<string>('WAITING');
  const prevLandedRef = useRef<boolean>(false);
  const matchReportedRef = useRef<boolean>(false);
  const micStreamRef = useRef<MediaStream | null>(null);
  const zoomTargetRef = useRef<number>(5.3);

  const [gameState, setGameState] = useState<AppState>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'map') return 'map';
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });

  const [introActive, setIntroActive] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') !== 'map' && params.get('autostart') !== '1';
  });
  const [introInitialStage, setIntroInitialStage] = useState<IntroStage>('intro_logo');

  const [account, setAccount] = useState<PlayerAccountState>(() => {
    const cached = lobbyClient.getCachedSettings();
    return cached ? { ...INITIAL_ACCOUNT, settings: { ...INITIAL_ACCOUNT.settings, ...cached } } : INITIAL_ACCOUNT;
  });
  const [party, setParty] = useState<PartyRoomState>(INITIAL_PARTY);
  const [chatMessages, setChatMessages] = useState<PartyChatMessage[]>([]);
  const [matchmaking, setMatchmaking] = useState<MatchmakingState>({
    status: 'idle',
    playersFound: 0,
    playersRequired: 50,
    elapsedSeconds: 0,
  });

  // Real Staged Loading State
  const [loadingVisible, setLoadingVisible] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingStageLabel, setLoadingStageLabel] = useState('Initializing...');
  const [loadingResourceStatus, setLoadingResourceStatus] = useState('Verifying Resource Packs...');
  const [loadingTip, setLoadingTip] = useState(LOADING_TIPS[0]);

  // Lobby Visual Pose & Modals
  const [poseMode, setPoseMode] = useState<LobbyPoseMode>('IDLE');
  const [activeEmote, setActiveEmote] = useState<EmoteId>('salute');
  const [resetCameraNonce, setResetCameraNonce] = useState(0);
  const [serverPingMs, setServerPingMs] = useState<number | null>(null);
  const [wardrobeModal, setWardrobeModal] = useState<{ open: boolean; mode: WardrobeModalMode }>({
    open: false,
    mode: 'shop',
  });
  const [wardrobeBusy, setWardrobeBusy] = useState(false);
  const [wardrobeMsg, setWardrobeMsg] = useState<string | null>(null);
  const [isLuckRoyaleOpen, setIsLuckRoyaleOpen] = useState(false);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [chatModal, setChatModal] = useState<{
    open: boolean;
    tab: 'chat' | 'guild';
    channel: 'world' | 'party' | 'guild' | 'private';
  }>({ open: false, tab: 'chat', channel: 'world' });
  const [isModeModalOpen, setIsModeModalOpen] = useState(false);
  const [eventsModal, setEventsModal] = useState<{ open: boolean; tab: EventsModalTab }>({
    open: false,
    tab: 'events',
  });
  const [isLobbySettingsOpen, setIsLobbySettingsOpen] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [inviteBanner, setInviteBanner] = useState<{ partyCode: string; fromNickname: string } | null>(null);

  // In-Match Modals & Settings
  const [graphics, setGraphics] = useState<GraphicsSettings>(DEFAULT_GRAPHICS_SETTINGS);
  const [customization, setCustomization] = useState<CharacterCustomization>({
    skin: 'ranger',
    costume: 'tactical_helmet',
  });
  const [isFullMapOpen, setIsFullMapOpen] = useState(false);
  const [isCSharpOpen, setIsCSharpOpen] = useState(false);
  const [isMatchSettingsOpen, setIsMatchSettingsOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [controlSettings, setControlSettings] = useState<ControlSettingsConfig>(() => loadControlSettings());
  const [sprintLocked, setSprintLocked] = useState(false);
  const [isEditingHud, setIsEditingHud] = useState(false);
  const [selectedHudElement, setSelectedHudElement] = useState<HudElementId | null>('fire');
  const [csharpDefaultRepo, setCsharpDefaultRepo] = useState<'unity-map' | 'battle-royale'>('unity-map');
  const [isSpectating, setIsSpectating] = useState(false);
  const [spectateSpeed, setSpectateSpeed] = useState<1 | 4>(1);
  const [muted, setMuted] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>(() => buildSnapshot(engineRef.current, followIdRef.current));
  const [tpsHud, setTpsHud] = useState<TpsHudState>(() =>
    tpsRef.current.buildHudState(engineRef.current, mapEngineRef.current, false, 60),
  );
  const [mapTickVersion, setMapTickVersion] = useState(0);

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const graphicsRef = useRef(graphics);
  graphicsRef.current = graphics;
  const customizationRef = useRef(customization);
  customizationRef.current = customization;
  const loadoutRef = useRef<PlayerLoadout>(account.loadout);
  loadoutRef.current = account.loadout;
  const partyRef = useRef<PartyRoomState>(party);
  partyRef.current = party;
  const controlSettingsRef = useRef(controlSettings);
  controlSettingsRef.current = controlSettings;
  const sprintLockedRef = useRef(sprintLocked);
  sprintLockedRef.current = sprintLocked;
  const sensitivityRef = useRef({
    camera: controlSettings.cameraSensitivity,
    aim: controlSettings.aimSensitivity,
    scope: controlSettings.scopeSensitivity,
  });
  sensitivityRef.current = {
    camera: controlSettings.cameraSensitivity,
    aim: controlSettings.aimSensitivity,
    scope: controlSettings.scopeSensitivity,
  };
  const isSpectatingRef = useRef(isSpectating);
  isSpectatingRef.current = isSpectating;
  const spectateSpeedRef = useRef(spectateSpeed);
  spectateSpeedRef.current = spectateSpeed;
  const pausedRef = useRef(false);
  pausedRef.current =
    gameState === 'paused' ||
    gameState === 'gameover' ||
    isCSharpOpen ||
    isMatchSettingsOpen ||
    isInventoryOpen ||
    isEditingHud;

  useEffect(() => {
    document.body.dataset.state = introActive ? 'intro' : gameState;
    if (!introActive && gameState === 'title') {
      audioFx.startLobbyMusic();
    } else {
      audioFx.stopLobbyMusic();
    }
  }, [gameState, introActive]);

  // Sync audio & graphics settings whenever account.settings updates
  useEffect(() => {
    const s = account.settings;
    audioFx.applyVolumes(s.masterVolume, s.musicVolume, s.sfxVolume);
    setGraphics({
      quality: s.graphicsQuality,
      targetFps: s.targetFps,
      lodBias: s.lodBias,
      dynamicResolution: s.dynamicResolution,
      shadowsEnabled: s.shadowsEnabled,
      occlusionCulling: s.occlusionCulling,
      textureCompression: s.textureCompression,
    });
  }, [account.settings]);

  const recomputeMoveInput = useCallback(() => {
    const keys = keysPressedRef.current;
    let mx = touchJoyRef.current.x;
    let my = touchJoyRef.current.y;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;

    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    inputRef.current.moveX = mx;
    inputRef.current.moveY = my;
    const autoSprintTriggered = controlSettingsRef.current.autoSprint && my < -0.75 && mag >= 0.82;
    inputRef.current.sprint =
      keys.has('ShiftLeft') || keys.has('ShiftRight') || sprintLockedRef.current || autoSprintTriggered;
  }, []);

  const syncHudNow = useCallback((fps = 60) => {
    setHud(buildSnapshot(engineRef.current, followIdRef.current));
    setTpsHud(tpsRef.current.buildHudState(engineRef.current, mapEngineRef.current, inputRef.current.aiming, fps));
  }, []);

  // Real Staged Loading Pipeline -> Battle Royale Start
  const runRealMatchLoadSequence = useCallback(async () => {
    setLoadingTip(LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)]);
    setLoadingVisible(true);
    setLoadingProgress(10);
    setLoadingStageLabel('1/4 · Validating party & server match ticket...');
    setLoadingResourceStatus('Core Island Pack Ready');

    const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await nextFrame();

    // Stage 2: Build 4000m Pulau Nawasena Island Layout & Sample Terrain Chunks
    setLoadingProgress(35);
    setLoadingStageLabel('2/4 · Generating 4000m × 4000m Pulau Nawasena Terrain & 12 POIs...');
    const newMap = new MapLocationEngine(2026);
    for (let sx = 500; sx <= 3500; sx += 500) {
      for (let sz = 500; sz <= 3500; sz += 500) {
        groundHeightAt(sx, sz);
      }
    }
    mapEngineRef.current = newMap;
    await nextFrame();

    // Stage 3: Spawn Players, 3D Vehicles & Tactical World Loot
    setLoadingProgress(68);
    setLoadingStageLabel('3/4 · Initializing 50 Combatants, Vehicles & 3D Loot...');
    const activeMode = partyRef.current.mode;
    const playerCount = activeMode === 'clash_squad' ? 8 : activeMode === 'training_ground' ? 12 : 50;
    engineRef.current.startNewMatch(playerCount);
    tpsRef.current.resetForMatch(newMap);
    followIdRef.current = 1;
    prevWarningStageRef.current = 'WAITING';
    prevLandedRef.current = false;
    matchReportedRef.current = false;
    await nextFrame();

    // Stage 4: Preload Backdrop Artwork & Finalize Scene Hand-off
    setLoadingProgress(90);
    setLoadingStageLabel('4/4 · Mounting 3D Battle Royale Scene...');
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = '/src/assets/images/last_stand_hero_1796305112218.jpg';
    });

    setLoadingProgress(100);
    keysPressedRef.current.clear();
    touchJoyRef.current = { x: 0, y: 0 };
    inputRef.current = { moveX: 0, moveY: 0, sprint: false, firing: false, aiming: false };
    setIsFullMapOpen(false);
    setIsInventoryOpen(false);
    setIsMatchSettingsOpen(false);
    setIsEditingHud(false);
    setSprintLocked(false);
    setIsSpectating(false);
    setSpectateSpeed(1);
    setMatchmaking({ status: 'idle', playersFound: 0, playersRequired: 50, elapsedSeconds: 0 });
    setLoadingVisible(false);
    setGameState('playing');
    syncHudNow();
  }, [syncHudNow]);

  const applyAuthenticatedSession = useCallback(
    ({ account: acc, party: prt, chatHistory }: SessionBootstrapResult) => {
      setAccount(acc);
      setParty(prt);
      setChatMessages(chatHistory);

      lobbyClient.disconnectWebSocket();
      lobbyClient.connectWebSocket({
        onPartySync: (nextParty) => setParty(nextParty),
        onChatMessage: (msg) =>
          setChatMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev.slice(-60), msg])),
        onMatchmakingStatus: (status) => {
          setMatchmaking(status);
          if (status.status === 'found') {
            runRealMatchLoadSequence();
          }
        },
        onPartyInvite: (inv) => setInviteBanner({ partyCode: inv.partyCode, fromNickname: inv.fromNickname }),
        onKicked: (newParty) => setParty(newParty),
      });
    },
    [runRealMatchLoadSequence],
  );

  const handleUpgradeGuestToGoogle = useCallback(async () => {
    const res = await lobbyClient.loginWithGoogle(true);
    audioFx.playAuthSuccessSound();
    applyAuthenticatedSession(res);
  }, [applyAuthenticatedSession]);

  const handleLogoutToLogin = useCallback(async () => {
    audioFx.playClick();
    await lobbyClient.logout();
    setIsProfileOpen(false);
    setIsLobbySettingsOpen(false);
    setWardrobeModal((w) => ({ ...w, open: false }));
    setIsLuckRoyaleOpen(false);
    setIsTopUpOpen(false);
    setIsFriendsOpen(false);
    setChatModal((c) => ({ ...c, open: false }));
    setIsModeModalOpen(false);
    setEventsModal((ev) => ({ ...ev, open: false }));
    setIntroInitialStage('login');
    setIntroActive(true);
  }, []);

  // Bootstrap Express Account + Real WebSocket Connection (Immediate for direct ?autostart/?mode=map links)
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const bypassIntro = params.get('mode') === 'map' || params.get('autostart') === '1';

    if (bypassIntro) {
      lobbyClient
        .bootstrapSession()
        .then((res) => {
          if (active) applyAuthenticatedSession(res);
        })
        .catch(() => {
          // Keep local fallback account usable if server restarted momentarily
        });
    }

    tpsRef.current.spawnWorldLoot(mapEngineRef.current);

    let pingTimer: number | null = null;
    const refreshPing = () => {
      lobbyClient
        .pingServer()
        .then((ms) => {
          if (active) setServerPingMs(ms);
        })
        .catch(() => {});
    };
    refreshPing();
    pingTimer = window.setInterval(refreshPing, 15000);

    return () => {
      active = false;
      if (pingTimer !== null) window.clearInterval(pingTimer);
      lobbyClient.disconnectWebSocket();
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [applyAuthenticatedSession]);

  const startFreshMatchDirect = useCallback(() => {
    keysPressedRef.current.clear();
    touchJoyRef.current = { x: 0, y: 0 };
    inputRef.current = { moveX: 0, moveY: 0, sprint: false, firing: false, aiming: false };
    mapEngineRef.current = new MapLocationEngine(2026);
    engineRef.current.startNewMatch(50);
    tpsRef.current.resetForMatch(mapEngineRef.current);
    followIdRef.current = 1;
    prevWarningStageRef.current = 'WAITING';
    prevLandedRef.current = false;
    matchReportedRef.current = false;
    setIsFullMapOpen(false);
    setIsInventoryOpen(false);
    setIsMatchSettingsOpen(false);
    setIsEditingHud(false);
    setSprintLocked(false);
    setIsSpectating(false);
    setSpectateSpeed(1);
    setGameState('playing');
    syncHudNow();
  }, [syncHudNow]);

  const handleStartMatchmaking = useCallback(async () => {
    audioFx.unlockAudio();
    audioFx.playClick();
    setMatchmaking({
      status: 'validating',
      playersFound: partyRef.current.members.length,
      playersRequired: partyRef.current.mode === 'clash_squad' ? 8 : 50,
      elapsedSeconds: 0,
    });
    try {
      await lobbyClient.startMatchmaking(false);
    } catch (err) {
      setMatchmaking({
        status: 'failed',
        playersFound: partyRef.current.members.length,
        playersRequired: 50,
        elapsedSeconds: 0,
        errorMessage: err instanceof Error ? err.message : 'Matchmaking validation failed.',
      });
    }
  }, []);

  const startMapExplorer = useCallback(() => {
    audioFx.unlockAudio();
    audioFx.playClick();
    keysPressedRef.current.clear();
    touchJoyRef.current = { x: 0, y: 0 };
    inputRef.current = { moveX: 0, moveY: 0, sprint: false, firing: false, aiming: false };
    mapEngineRef.current = new MapLocationEngine(2026);
    tpsRef.current.resetForMatch(mapEngineRef.current);
    setIsFullMapOpen(false);
    setIsInventoryOpen(false);
    setIsMatchSettingsOpen(false);
    setGameState('map');
    setMapTickVersion((v) => v + 1);
  }, []);

  const handleJump = useCallback(() => {
    const br = engineRef.current;
    if (br.canLocalPlayerJump() && br.tryLocalPlayerJump()) {
      audioFx.playJump();
      syncHudNow();
      return;
    }
    const human = br.getLocalHumanPlayer();
    if (human && human.state === 'ON_GROUND') {
      tpsRef.current.tryJump();
      syncHudNow();
    }
  }, [syncHudNow]);

  const handleDeployParachute = useCallback(() => {
    if (engineRef.current.tryLocalPlayerDeployParachute()) {
      audioFx.playParachuteOpen();
      syncHudNow();
    }
  }, [syncHudNow]);

  const handleInteract = useCallback(() => {
    const br = engineRef.current;
    const mapEng = mapEngineRef.current;
    const tps = tpsRef.current;

    if (gameStateRef.current === 'map') {
      if (mapEng.toggleNearestDoor()) audioFx.playParachuteOpen();
      else if (mapEng.tryPickupNearestLoot()) audioFx.playLand();
      setMapTickVersion((v) => v + 1);
      return;
    }

    const human = br.getLocalHumanPlayer();
    if (!human || human.state !== 'ON_GROUND') return;
    if (mapEng.toggleNearestDoor()) {
      audioFx.playParachuteOpen();
      syncHudNow();
      return;
    }
    if (tps.pickupNearestLoot(human.position.x, human.position.y, br)) {
      syncHudNow();
    }
  }, [syncHudNow]);

  const handleVehicleToggle = useCallback(() => {
    const human = engineRef.current.getLocalHumanPlayer();
    if (!human) return;
    if (tpsRef.current.toggleVehicleEntry(human.position.x, human.position.y, human.state)) {
      audioFx.playParachuteOpen();
      syncHudNow();
    }
  }, [syncHudNow]);

  const handlePingAhead = useCallback(() => {
    const human = engineRef.current.getLocalHumanPlayer();
    const ox = human ? human.position.x : mapEngineRef.current.playerPos.x;
    const oz = human ? human.position.y : mapEngineRef.current.playerPos.z;
    const yaw = tpsRef.current.camYaw;
    const px = ox + Math.sin(yaw) * 55;
    const pz = oz - Math.cos(yaw) * 55;
    mapEngineRef.current.placePin(px, pz);
    audioFx.playEmoteChime();
    syncHudNow();
  }, [syncHudNow]);

  const handleRespawn = useCallback(() => {
    if (tpsRef.current.inventory.respawnTokens <= 0) return;
    if (engineRef.current.tryRespawnLocalPlayer()) {
      tpsRef.current.inventory.respawnTokens -= 1;
      prevLandedRef.current = false;
      audioFx.playParachuteOpen();
      setGameState('playing');
      syncHudNow();
    }
  }, [syncHudNow]);

  const reportMatchOutcomeOnce = useCallback((eng: BattleRoyaleEngine) => {
    if (matchReportedRef.current) return;
    const human = eng.getLocalHumanPlayer();
    if (!human) return;
    const won = eng.result !== null && eng.result.winnerPlayerId === human.id;
    const placement = eng.result?.localPlayerPlacement ?? human.finalPlacement ?? eng.aliveCount + 1;
    matchReportedRef.current = true;
    lobbyClient
      .recordMatchComplete(placement, human.kills ?? 0, won)
      .then((res) => setAccount(res.account))
      .catch(() => {});
  }, []);

  const onFrameHudSync = useCallback(
    (fps: number) => {
      if (gameStateRef.current === 'map') {
        setMapTickVersion((v) => v + 1);
        return;
      }
      if (gameStateRef.current !== 'playing') return;

      const eng = engineRef.current;
      if (isSpectatingRef.current && spectateSpeedRef.current === 4 && !pausedRef.current) {
        for (let s = 0; s < 3; s++) {
          eng.tick(0.03, { x: 0, y: 0 });
        }
      }

      if (prevWarningStageRef.current !== 'WARNING' && eng.safeZone.stage === 'WARNING') {
        audioFx.playZoneWarning();
      }
      prevWarningStageRef.current = eng.safeZone.stage;

      const human = eng.getLocalHumanPlayer();
      if (human && !prevLandedRef.current && human.state === 'ON_GROUND') {
        prevLandedRef.current = true;
        audioFx.playLand();
      }

      if (eng.result !== null) {
        audioFx.playWinnerFanfare();
        reportMatchOutcomeOnce(eng);
        setIsFullMapOpen(false);
        setIsInventoryOpen(false);
        setGameState('gameover');
      } else if (human && human.state === 'ELIMINATED' && !isSpectatingRef.current) {
        reportMatchOutcomeOnce(eng);
        setIsFullMapOpen(false);
        setIsInventoryOpen(false);
        setGameState('gameover');
      }

      syncHudNow(fps);
    },
    [reportMatchOutcomeOnce, syncHudNow],
  );

  // Toggle Voice Chat Microphone + WebSocket Speaking Status
  const handleToggleVoice = useCallback(async () => {
    audioFx.unlockAudio();
    if (voiceActive) {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setVoiceActive(false);
      lobbyClient.sendVoiceSpeaking(false);
      return;
    }
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        micStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    } catch {
      // Headless/denied mic gracefully falls back to push-to-talk channel indicator
    }
    setVoiceActive(true);
    lobbyClient.sendVoiceSpeaking(true);
  }, [voiceActive]);

  // Global keyboard & focus-loss handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (isCSharpOpen) {
        if (e.code === 'Escape') setIsCSharpOpen(false);
        return;
      }
      if (isMatchSettingsOpen) {
        if (e.code === 'Escape') setIsMatchSettingsOpen(false);
        return;
      }

      if (gameStateRef.current === 'title') {
        if (e.code === 'Escape') {
          setWardrobeModal((w) => ({ ...w, open: false }));
          setIsLuckRoyaleOpen(false);
          setIsTopUpOpen(false);
          setIsProfileOpen(false);
          setIsFriendsOpen(false);
          setChatModal((c) => ({ ...c, open: false }));
          setIsModeModalOpen(false);
          setEventsModal((ev) => ({ ...ev, open: false }));
          setIsLobbySettingsOpen(false);
        }
        return;
      }

      if (gameStateRef.current === 'map') {
        if (e.code === 'KeyM') {
          e.preventDefault();
          setIsFullMapOpen((v) => !v);
          return;
        }
        if (e.code === 'Escape') {
          e.preventDefault();
          if (isFullMapOpen) setIsFullMapOpen(false);
          else setGameState('title');
          return;
        }
        if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) {
          handleInteract();
          return;
        }
        keysPressedRef.current.add(e.code);
        recomputeMoveInput();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (isEditingHud) {
          saveControlSettings(controlSettingsRef.current);
          setIsEditingHud(false);
        } else if (isInventoryOpen) setIsInventoryOpen(false);
        else if (isFullMapOpen) setIsFullMapOpen(false);
        else if (gameStateRef.current === 'playing') {
          keysPressedRef.current.clear();
          inputRef.current.firing = false;
          inputRef.current.aiming = false;
          recomputeMoveInput();
          setGameState('paused');
        } else if (gameStateRef.current === 'paused') {
          setGameState('playing');
        }
        return;
      }

      if (gameStateRef.current !== 'playing') return;

      if (e.code === 'KeyM') {
        e.preventDefault();
        setIsFullMapOpen((v) => !v);
        return;
      }
      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        setIsInventoryOpen((v) => !v);
        return;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        tpsRef.current.toggleCrouch();
        syncHudNow();
        return;
      }
      if (e.code === 'KeyZ' && !e.repeat) {
        tpsRef.current.toggleProne();
        syncHudNow();
        return;
      }
      if (e.code === 'KeyR' && !e.repeat) {
        tpsRef.current.startReload();
        syncHudNow();
        return;
      }
      if (e.code === 'Digit1' && !e.repeat) {
        tpsRef.current.switchWeapon(0);
        syncHudNow();
        return;
      }
      if (e.code === 'Digit2' && !e.repeat) {
        tpsRef.current.switchWeapon(1);
        syncHudNow();
        return;
      }
      if (e.code === 'Digit3' && !e.repeat) {
        tpsRef.current.switchWeapon(2);
        syncHudNow();
        return;
      }
      if (e.code === 'Digit4' && !e.repeat) {
        tpsRef.current.switchWeapon(3);
        syncHudNow();
        return;
      }
      if (e.code === 'KeyX' && !e.repeat) {
        tpsRef.current.throwGrenade(engineRef.current, mapEngineRef.current);
        syncHudNow();
        return;
      }
      if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) {
        handleInteract();
        return;
      }
      if (e.code === 'KeyG' && !e.repeat) {
        handleVehicleToggle();
        return;
      }
      if (e.code === 'KeyB' && !e.repeat) {
        tpsRef.current.cycleScope();
        syncHudNow();
        return;
      }
      if (e.code === 'KeyQ' && !e.repeat) {
        tpsRef.current.useMedkit(engineRef.current);
        syncHudNow();
        return;
      }
      if (e.code === 'KeyV' && !e.repeat) {
        tpsRef.current.useArmorPlate(engineRef.current);
        syncHudNow();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          if (engineRef.current.canLocalPlayerJump()) handleJump();
          else if (engineRef.current.canLocalPlayerDeployParachute()) handleDeployParachute();
          else {
            tpsRef.current.tryJump();
            syncHudNow();
          }
        }
        return;
      }

      keysPressedRef.current.add(e.code);
      recomputeMoveInput();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
      recomputeMoveInput();
    };

    const clearHeld = () => {
      keysPressedRef.current.clear();
      touchJoyRef.current = { x: 0, y: 0 };
      inputRef.current.firing = false;
      inputRef.current.aiming = false;
      recomputeMoveInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', clearHeld);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', clearHeld);
    };
  }, [
    handleDeployParachute,
    handleInteract,
    handleJump,
    handleVehicleToggle,
    isCSharpOpen,
    isEditingHud,
    isFullMapOpen,
    isInventoryOpen,
    isMatchSettingsOpen,
    recomputeMoveInput,
    syncHudNow,
  ]);

  const activeMapMeta = LOBBY_MAPS.find((m) => m.id === party.mapId) ?? LOBBY_MAPS[0];

  const activeLeftMenu: LeftMenuId | null = wardrobeModal.open
    ? wardrobeModal.mode === 'inventory'
      ? 'vault'
      : wardrobeModal.mode
    : isLuckRoyaleOpen
      ? 'luck_royale'
      : eventsModal.open && eventsModal.tab !== 'inbox'
        ? 'event'
        : null;

  const activeBottomNav: BottomNavId = isProfileOpen
    ? 'profile'
    : isLobbySettingsOpen
      ? 'settings'
      : eventsModal.open && eventsModal.tab === 'inbox'
        ? 'messages'
        : chatModal.open && chatModal.tab === 'guild'
          ? 'guild'
          : 'home';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#070D16]">
      {introActive ? (
        <CinematicIntroSystem
          initialStage={introInitialStage}
          initialAccount={introInitialStage === 'login' ? null : account}
          muted={muted}
          musicVolume={account.settings.musicVolume}
          sfxVolume={account.settings.sfxVolume}
          onToggleMute={() => {
            audioFx.muted = !audioFx.muted;
            setMuted(audioFx.muted);
          }}
          onChangeAudioVolumes={(patch) => {
            setAccount((prev) => {
              const nextSettings = { ...prev.settings, ...patch };
              lobbyClient.cacheSettings(nextSettings);
              return { ...prev, settings: nextSettings };
            });
            if (account.playerId !== 'OFFLINE-LOCAL') {
              lobbyClient.saveSettings(patch).catch(() => {});
            }
          }}
          onAuthenticated={applyAuthenticatedSession}
          onEnterLobby={() => {
            setIntroActive(false);
            setGameState('title');
          }}
        />
      ) : gameState === 'title' ? (
        <>
          <Lobby3DCanvas
            localLoadout={account.loadout}
            partyMembers={party.members}
            settings={account.settings}
            poseMode={poseMode}
            activeEmote={activeEmote}
            zoomTargetRef={zoomTargetRef}
            resetCameraNonce={resetCameraNonce}
          />
          <LobbyHudOverlay
            account={account}
            party={party}
            latestChatMessage={chatMessages.length > 0 ? chatMessages[chatMessages.length - 1] : null}
            poseMode={poseMode}
            muted={muted}
            voiceActive={voiceActive}
            serverPingMs={serverPingMs}
            activeLeftMenu={activeLeftMenu}
            activeBottomNav={activeBottomNav}
            inviteBanner={inviteBanner}
            onSelectHome={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setWardrobeModal((w) => ({ ...w, open: false }));
              setIsLuckRoyaleOpen(false);
              setIsTopUpOpen(false);
              setIsProfileOpen(false);
              setIsFriendsOpen(false);
              setChatModal((c) => ({ ...c, open: false }));
              setIsModeModalOpen(false);
              setEventsModal((ev) => ({ ...ev, open: false }));
              setIsLobbySettingsOpen(false);
              setResetCameraNonce((n) => n + 1);
            }}
            onOpenProfile={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setIsProfileOpen(true);
            }}
            onOpenSettings={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setIsLobbySettingsOpen(true);
            }}
            onOpenInbox={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setEventsModal({ open: true, tab: 'inbox' });
            }}
            onOpenEvents={(initialTab = 'events') => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setEventsModal({ open: true, tab: initialTab });
            }}
            onOpenTopUp={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setIsTopUpOpen(true);
            }}
            onOpenLuckRoyale={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setIsLuckRoyaleOpen(true);
            }}
            onOpenFriends={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setIsFriendsOpen(true);
            }}
            onOpenChat={(initialChannel = 'world') => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setChatModal({ open: true, tab: 'chat', channel: initialChannel });
            }}
            onOpenGuild={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setChatModal({ open: true, tab: 'guild', channel: 'guild' });
            }}
            onOpenWardrobe={(mode) => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setWardrobeMsg(null);
              setWardrobeModal({ open: true, mode });
            }}
            onOpenModeSelect={() => {
              audioFx.unlockAudio();
              audioFx.playClick();
              setIsModeModalOpen(true);
            }}
            onQuickTeamSize={(teamSize) => {
              audioFx.unlockAudio();
              audioFx.playClick();
              lobbyClient
                .updatePartyMode({ teamSize })
                .then((r) => setParty(r.party))
                .catch(() => {});
            }}
            onOpenCSharp={() => {
              setCsharpDefaultRepo('unity-map');
              setIsCSharpOpen(true);
            }}
            onExploreIsland={startMapExplorer}
            onStartMatch={handleStartMatchmaking}
            onToggleReady={() => {
              const self = party.members.find((m) => m.playerId === account.playerId);
              lobbyClient.toggleReady(!(self?.isReady ?? false)).then((r) => setParty(r.party)).catch(() => {});
            }}
            onToggleMute={() => {
              audioFx.muted = !audioFx.muted;
              setMuted(audioFx.muted);
            }}
            onToggleVoice={handleToggleVoice}
            onZoomChange={(delta) => {
              zoomTargetRef.current = Math.max(2.8, Math.min(9.5, zoomTargetRef.current + delta));
            }}
            onSetPoseMode={(nextPose, emoteId) => {
              audioFx.unlockAudio();
              audioFx.playEmoteChime();
              if (emoteId) setActiveEmote(emoteId);
              setPoseMode(nextPose);
            }}
            onAcceptInvite={(code) => {
              lobbyClient
                .joinParty(code)
                .then((r) => {
                  setParty(r.party);
                  setInviteBanner(null);
                })
                .catch(() => {});
            }}
            onDismissInvite={() => setInviteBanner(null)}
          />
        </>
      ) : (
        <>
          <BattleRoyale3DCanvas
            mode={gameState === 'map' ? 'map-explorer' : 'battle-royale'}
            brEngineRef={engineRef}
            mapEngineRef={mapEngineRef}
            tpsRef={tpsRef}
            followPlayerIdRef={followIdRef}
            inputRef={inputRef}
            graphicsRef={graphicsRef}
            customizationRef={customizationRef}
            loadoutRef={loadoutRef}
            pausedRef={pausedRef}
            sensitivityRef={sensitivityRef}
            onFrameHudSync={onFrameHudSync}
          />

          {gameState === 'map' ? (
            <MapExplorerHud
              engineRef={mapEngineRef}
              isFullMapOpen={isFullMapOpen}
              tickVersion={mapTickVersion}
              onToggleFullMap={() => setIsFullMapOpen((v) => !v)}
              onToggleDoor={() => {
                if (mapEngineRef.current.toggleNearestDoor()) {
                  audioFx.playParachuteOpen();
                  setMapTickVersion((v) => v + 1);
                }
              }}
              onPickupLoot={() => {
                if (mapEngineRef.current.tryPickupNearestLoot()) {
                  audioFx.playLand();
                  setMapTickVersion((v) => v + 1);
                }
              }}
              onPlacePin={(x, z) => {
                mapEngineRef.current.placePin(x, z);
                setMapTickVersion((v) => v + 1);
              }}
              onClearPin={() => {
                mapEngineRef.current.clearPin();
                setMapTickVersion((v) => v + 1);
              }}
              onJumpToRegion={(x, z) => {
                mapEngineRef.current.playerPos = { x, z };
                mapEngineRef.current.tick(0.016, { x: 0, z: 0 });
                setMapTickVersion((v) => v + 1);
              }}
              onOpenUnityRepo={() => {
                setCsharpDefaultRepo('unity-map');
                setIsCSharpOpen(true);
              }}
              onOpenSettings={() => setIsMatchSettingsOpen(true)}
              onReturnTitle={() => {
                setIsFullMapOpen(false);
                setGameState('title');
              }}
              onJoystickMove={(dx, dy) => {
                touchJoyRef.current = { x: dx, y: dy };
                recomputeMoveInput();
              }}
              onLookDrag={(dx, dy) => {
                tpsRef.current.addCameraDelta(dx, dy, false, sensitivityRef.current);
              }}
            />
          ) : (
            <GameHud
              engineRef={engineRef}
              hud={hud}
              tpsHud={tpsHud}
              gameState={gameState}
              playerNickname={account.nickname}
              party={party}
              serverPingMs={serverPingMs}
              voiceActive={voiceActive}
              isFullMapOpen={isFullMapOpen}
              isSpectating={isSpectating}
              spectateSpeed={spectateSpeed}
              muted={muted}
              controlSettings={controlSettings}
              sprintLocked={sprintLocked}
              isEditingHud={isEditingHud}
              selectedHudElement={selectedHudElement}
              onSelectHudElement={setSelectedHudElement}
              onMoveHudElement={(id, xPct, yPct) => {
                setControlSettings((prev) => {
                  const next: ControlSettingsConfig = {
                    ...prev,
                    layout: {
                      ...prev.layout,
                      [id]: { ...prev.layout[id], xPct, yPct },
                    },
                  };
                  saveControlSettings(next);
                  return next;
                });
              }}
              onUpdateHudElement={(id, patch) => {
                setControlSettings((prev) => {
                  const next: ControlSettingsConfig = {
                    ...prev,
                    layout: {
                      ...prev.layout,
                      [id]: { ...prev.layout[id], ...patch },
                    },
                  };
                  saveControlSettings(next);
                  return next;
                });
              }}
              onSelectHudPreset={(preset: HudPresetId) => {
                setControlSettings((prev) => {
                  const next: ControlSettingsConfig = {
                    ...prev,
                    activePreset: preset,
                    layout: createPresetLayout(preset),
                  };
                  saveControlSettings(next);
                  return next;
                });
              }}
              onResetHudDefaults={() => {
                setControlSettings(resetControlSettings());
              }}
              onSaveHudEditor={() => {
                saveControlSettings(controlSettings);
                setIsEditingHud(false);
              }}
              onJump={handleJump}
              onDeployParachute={handleDeployParachute}
              onSkipPrep={() => {
                engineRef.current.skipPreparation();
                syncHudNow();
              }}
              onToggleMap={() => setIsFullMapOpen((v) => !v)}
              onPlacePin={(x, z) => {
                mapEngineRef.current.placePin(x, z);
                syncHudNow();
              }}
              onClearPin={() => {
                mapEngineRef.current.clearPin();
                syncHudNow();
              }}
              onPingAhead={handlePingAhead}
              onToggleVoice={handleToggleVoice}
              onTogglePause={() => {
                keysPressedRef.current.clear();
                inputRef.current.firing = false;
                inputRef.current.aiming = false;
                recomputeMoveInput();
                setGameState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
              }}
              onToggleMute={() => {
                audioFx.muted = !audioFx.muted;
                setMuted(audioFx.muted);
              }}
              onRestart={startFreshMatchDirect}
              onReturnTitle={() => {
                keysPressedRef.current.clear();
                inputRef.current.firing = false;
                inputRef.current.aiming = false;
                recomputeMoveInput();
                setIsSpectating(false);
                setIsFullMapOpen(false);
                setIsInventoryOpen(false);
                setIsEditingHud(false);
                setSprintLocked(false);
                setGameState('title');
              }}
              onOpenCSharpModal={() => {
                setCsharpDefaultRepo('battle-royale');
                setIsCSharpOpen(true);
              }}
              onOpenSettings={() => setIsMatchSettingsOpen(true)}
              onOpenInventory={() => setIsInventoryOpen((v) => !v)}
              onStartSpectate={() => {
                setIsSpectating(true);
                setGameState('playing');
                syncHudNow();
              }}
              onToggleSpectateSpeed={() => setSpectateSpeed((s) => (s === 1 ? 4 : 1))}
              onRespawn={handleRespawn}
              onJoystickMove={(dx, dy) => {
                touchJoyRef.current = { x: dx, y: dy };
                recomputeMoveInput();
              }}
              onLookDrag={(dx, dy) => {
                tpsRef.current.addCameraDelta(dx, dy, inputRef.current.aiming, sensitivityRef.current);
              }}
              onToggleSprintLock={() => {
                setSprintLocked((v) => {
                  const next = !v;
                  sprintLockedRef.current = next;
                  recomputeMoveInput();
                  return next;
                });
              }}
              onToggleAutoSprint={() => {
                setControlSettings((prev) => {
                  const next = { ...prev, autoSprint: !prev.autoSprint };
                  controlSettingsRef.current = next;
                  saveControlSettings(next);
                  recomputeMoveInput();
                  return next;
                });
              }}
              onFireStart={() => {
                inputRef.current.firing = true;
              }}
              onFireEnd={() => {
                inputRef.current.firing = false;
              }}
              onToggleAim={() => {
                inputRef.current.aiming = !inputRef.current.aiming;
                syncHudNow();
              }}
              onCrouch={() => {
                tpsRef.current.toggleCrouch();
                syncHudNow();
              }}
              onProne={() => {
                tpsRef.current.toggleProne();
                syncHudNow();
              }}
              onReload={() => {
                tpsRef.current.startReload();
                syncHudNow();
              }}
              onGrenade={() => {
                tpsRef.current.throwGrenade(engineRef.current, mapEngineRef.current);
                syncHudNow();
              }}
              onMelee={() => {
                tpsRef.current.triggerMeleeAttack(engineRef.current, mapEngineRef.current);
                syncHudNow();
              }}
              onInteract={handleInteract}
              onVehicleToggle={handleVehicleToggle}
              onSelectWeapon={(slot: WeaponSlotIndex) => {
                tpsRef.current.switchWeapon(slot);
                syncHudNow();
              }}
              onCycleWeapon={() => {
                tpsRef.current.cycleWeapon();
                syncHudNow();
              }}
              onCycleScope={() => {
                tpsRef.current.cycleScope();
                syncHudNow();
              }}
              onCycleMuzzle={() => {
                tpsRef.current.cycleMuzzle();
                syncHudNow();
              }}
              onUseMedkit={() => {
                tpsRef.current.useMedkit(engineRef.current);
                syncHudNow();
              }}
              onUseArmorPlate={() => {
                tpsRef.current.useArmorPlate(engineRef.current);
                syncHudNow();
              }}
              onUseAdrenaline={() => {
                tpsRef.current.useAdrenaline(engineRef.current);
                syncHudNow();
              }}
              onSendQuickMessage={(text) => {
                audioFx.playClick();
                lobbyClient.sendChat('party', text);
              }}
            />
          )}
        </>
      )}

      {/* Lobby Modals */}
      <LobbyShopAndWardrobeModal
        isOpen={wardrobeModal.open}
        mode={wardrobeModal.mode}
        account={account}
        busy={wardrobeBusy}
        statusMessage={wardrobeMsg}
        onClose={() => setWardrobeModal((w) => ({ ...w, open: false }))}
        onChangeMode={(mode) => {
          setWardrobeMsg(null);
          setWardrobeModal({ open: true, mode });
        }}
        onPurchaseItem={async (itemId) => {
          setWardrobeBusy(true);
          setWardrobeMsg(null);
          try {
            const res = await lobbyClient.purchaseItem(itemId, true);
            audioFx.playPurchase();
            setAccount(res.account);
            setParty(res.party);
            setWardrobeMsg('Purchased & equipped via verified server transaction!');
          } catch (err) {
            setWardrobeMsg(err instanceof Error ? err.message : 'Purchase failed.');
          } finally {
            setWardrobeBusy(false);
          }
        }}
        onEquipLoadout={async (patch) => {
          setWardrobeBusy(true);
          setWardrobeMsg(null);
          try {
            const res = await lobbyClient.equipLoadout(patch);
            audioFx.playClick();
            setAccount(res.account);
            setParty(res.party);
            setWardrobeMsg('Equipped to 3D Lobby & Match Loadout.');
          } catch (err) {
            setWardrobeMsg(err instanceof Error ? err.message : 'Failed to equip.');
          } finally {
            setWardrobeBusy(false);
          }
        }}
        onTestEmote={(emoteId) => {
          audioFx.playEmoteChime();
          setActiveEmote(emoteId);
          setPoseMode('EMOTE');
        }}
      />

      <ProfileModal
        isOpen={isProfileOpen}
        account={account}
        onClose={() => setIsProfileOpen(false)}
        onSaveProfile={async (nick, avatarId) => {
          try {
            const res = await lobbyClient.updateProfile(nick, avatarId);
            audioFx.playClick();
            setAccount(res.account);
            setParty(res.party);
            setIsProfileOpen(false);
          } catch {
            // Ignore invalid
          }
        }}
        onUpgradeGuestToGoogle={handleUpgradeGuestToGoogle}
        onLogout={handleLogoutToLogin}
      />

      <FriendsAndPartyModal
        isOpen={isFriendsOpen}
        account={account}
        party={party}
        voiceActive={voiceActive}
        onClose={() => setIsFriendsOpen(false)}
        onAddFriend={(nick) =>
          lobbyClient
            .addFriend(nick)
            .then((r) => {
              audioFx.playClick();
              setAccount(r.account);
            })
            .catch(() => {})
        }
        onAcceptRequest={(reqId) =>
          lobbyClient
            .acceptFriendRequest(reqId)
            .then((r) => {
              audioFx.playPurchase();
              setAccount(r.account);
            })
            .catch(() => {})
        }
        onInviteFriend={(fid) =>
          lobbyClient
            .inviteFriendToParty(fid)
            .then((r) => {
              audioFx.playClick();
              setParty(r.party);
            })
            .catch(() => {})
        }
        onJoinPartyCode={(code) =>
          lobbyClient
            .joinParty(code)
            .then((r) => {
              audioFx.playClick();
              setParty(r.party);
            })
            .catch(() => {})
        }
        onLeaveParty={() =>
          lobbyClient
            .leaveParty()
            .then((r) => setParty(r.party))
            .catch(() => {})
        }
        onKickMember={(pid) =>
          lobbyClient
            .kickPartyMember(pid)
            .then((r) => setParty(r.party))
            .catch(() => {})
        }
        onToggleReady={(ready) =>
          lobbyClient
            .toggleReady(ready)
            .then((r) => setParty(r.party))
            .catch(() => {})
        }
        onToggleVoice={handleToggleVoice}
      />

      <ChatAndGuildModal
        isOpen={chatModal.open}
        initialTab={chatModal.tab}
        initialChannel={chatModal.channel}
        account={account}
        messages={chatMessages}
        onClose={() => setChatModal((c) => ({ ...c, open: false }))}
        onSendChat={(ch, txt, recId, recName) => lobbyClient.sendChat(ch, txt, recId, recName)}
      />

      <LuckRoyaleModal
        isOpen={isLuckRoyaleOpen}
        account={account}
        busy={wardrobeBusy}
        onClose={() => setIsLuckRoyaleOpen(false)}
        onSpin={async (poolId, count) => {
          setWardrobeBusy(true);
          try {
            const res = await lobbyClient.spinLuckRoyale(poolId, count);
            audioFx.playPurchase();
            setAccount(res.account);
            return res.rewards;
          } finally {
            setWardrobeBusy(false);
          }
        }}
        onEquipWonItem={async (patch) => {
          try {
            const res = await lobbyClient.equipLoadout(patch);
            audioFx.playClick();
            setAccount(res.account);
            setParty(res.party);
          } catch {
            // Ignore
          }
        }}
      />

      <TopUpModal
        isOpen={isTopUpOpen}
        account={account}
        busy={wardrobeBusy}
        onClose={() => setIsTopUpOpen(false)}
        onClaimPack={async (packId) => {
          setWardrobeBusy(true);
          try {
            const res = await lobbyClient.topUpCurrency(packId);
            audioFx.playPurchase();
            setAccount(res.account);
          } finally {
            setWardrobeBusy(false);
          }
        }}
      />

      <ModeAndMapModal
        isOpen={isModeModalOpen}
        party={party}
        isLeader={party.leaderId === account.playerId}
        onClose={() => setIsModeModalOpen(false)}
        onUpdateMode={(patch) =>
          lobbyClient
            .updatePartyMode(patch)
            .then((r) => {
              audioFx.playClick();
              setParty(r.party);
            })
            .catch(() => {})
        }
      />

      <EventsAndInboxModal
        isOpen={eventsModal.open}
        initialTab={eventsModal.tab}
        account={account}
        onClose={() => setEventsModal((ev) => ({ ...ev, open: false }))}
        onClaim={(kind, id) =>
          lobbyClient
            .claimEvent(kind, id)
            .then((r) => {
              audioFx.playPurchase();
              setAccount(r.account);
            })
            .catch(() => {})
        }
      />

      <LobbySettingsModal
        isOpen={isLobbySettingsOpen}
        account={account}
        muted={muted}
        onToggleMute={() => {
          audioFx.muted = !audioFx.muted;
          setMuted(audioFx.muted);
        }}
        onClose={() => setIsLobbySettingsOpen(false)}
        onSaveSettings={(patch) =>
          lobbyClient
            .saveSettings(patch)
            .then((r) => setAccount(r.account))
            .catch(() => {
              setAccount((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
            })
        }
        onUpgradeGuestToGoogle={handleUpgradeGuestToGoogle}
        onLogout={handleLogoutToLogin}
      />

      <MatchmakingOverlay
        matchmaking={matchmaking}
        party={party}
        onCancel={() => {
          lobbyClient.cancelMatchmaking().catch(() => {});
          setMatchmaking({ status: 'idle', playersFound: 0, playersRequired: 50, elapsedSeconds: 0 });
        }}
        onRetry={handleStartMatchmaking}
      />

      <RealLoadingScreen
        visible={loadingVisible}
        progress={loadingProgress}
        stageLabel={loadingStageLabel}
        resourceStatus={loadingResourceStatus}
        mapName={activeMapMeta.name}
        tip={loadingTip}
      />

      {/* In-Match Inventory & Settings */}
      <InventoryDrawerModal
        isOpen={isInventoryOpen}
        tpsHud={tpsHud}
        onSelectWeapon={(slot) => {
          tpsRef.current.switchWeapon(slot);
          syncHudNow();
        }}
        onCycleScope={() => {
          tpsRef.current.cycleScope();
          syncHudNow();
        }}
        onCycleMuzzle={() => {
          tpsRef.current.cycleMuzzle();
          syncHudNow();
        }}
        onCycleMag={() => {
          tpsRef.current.cycleMag();
          syncHudNow();
        }}
        onUseMedkit={() => {
          tpsRef.current.useMedkit(engineRef.current);
          syncHudNow();
        }}
        onUseArmorPlate={() => {
          tpsRef.current.useArmorPlate(engineRef.current);
          syncHudNow();
        }}
        onUseAdrenaline={() => {
          tpsRef.current.useAdrenaline(engineRef.current);
          syncHudNow();
        }}
        onClose={() => setIsInventoryOpen(false)}
      />

      <SettingsAndLoadoutModal
        isOpen={isMatchSettingsOpen}
        graphics={graphics}
        customization={customization}
        controlSettings={controlSettings}
        onChangeGraphics={setGraphics}
        onChangeCustomization={setCustomization}
        onChangeControlSettings={(next) => {
          setControlSettings(next);
          saveControlSettings(next);
        }}
        onSelectHudPreset={(preset) => {
          setControlSettings((prev) => {
            const next: ControlSettingsConfig = {
              ...prev,
              activePreset: preset,
              layout: createPresetLayout(preset),
            };
            saveControlSettings(next);
            return next;
          });
        }}
        onResetControlDefaults={() => {
          setControlSettings(resetControlSettings());
        }}
        onOpenHudEditor={() => {
          setIsMatchSettingsOpen(false);
          setIsFullMapOpen(false);
          setIsInventoryOpen(false);
          if (gameStateRef.current === 'paused') {
            setGameState('playing');
          }
          setIsEditingHud(true);
        }}
        onClose={() => setIsMatchSettingsOpen(false)}
      />

      <CSharpProjectModal
        isOpen={isCSharpOpen}
        initialRepo={csharpDefaultRepo}
        onClose={() => setIsCSharpOpen(false)}
      />
    </main>
  );
}
