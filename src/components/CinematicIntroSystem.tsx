import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, LogOut, RefreshCw, Shield, SlidersHorizontal, User, Volume2, VolumeX } from 'lucide-react';
import { audioFx } from '../game/audioFx';
import { groundHeightAt } from '../game3d/terrain3d';
import { testFirestoreConnection } from '../services/firebase';
import { lobbyClient, SessionBootstrapResult } from '../services/lobbyClient';
import { PlayerAccountState } from '../shared/lobbyTypes';

export type IntroStage =
  | 'intro_logo'
  | 'loading_engine'
  | 'loading_first_blood'
  | 'login'
  | 'tap_to_start';

interface CinematicIntroSystemProps {
  initialStage?: IntroStage;
  initialAccount?: PlayerAccountState | null;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  onToggleMute: () => void;
  onChangeAudioVolumes: (patch: { musicVolume?: number; sfxVolume?: number }) => void;
  onAuthenticated: (result: SessionBootstrapResult) => void;
  onEnterLobby: () => void;
}

const LS_LOGO_SRC = '/assets/ls_logo_transparent.png';
const FIRST_BLOOD_IMG_SRC = '/assets/aistudio/1796313119675_cc36df13.jpg';
const FIRST_BLOOD_VIDEO_HD = '/assets/first_blood_loop_hd.mp4';
const FIRST_BLOOD_VIDEO_SD = '/assets/first_blood_loop_sd.mp4';

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  hue: 'orange' | 'amber' | 'red';
}

interface SmokeWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  tint: 'red' | 'charcoal';
}

function selectAdaptiveVideoSrc(): string {
  if (typeof window === 'undefined') return FIRST_BLOOD_VIDEO_HD;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  const lowMem = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 3;
  const saveData = Boolean(nav.connection?.saveData);
  const slowNet = nav.connection?.effectiveType === '2g' || nav.connection?.effectiveType === 'slow-2g';
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 500 || window.innerWidth < 960;
  return lowMem || saveData || slowNet || smallScreen ? FIRST_BLOOD_VIDEO_SD : FIRST_BLOOD_VIDEO_HD;
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

function prebufferVideo(src: string, timeoutMs = 4500): Promise<boolean> {
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      vid.oncanplay = null;
      vid.onerror = null;
      // Release probe element immediately
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.oncanplay = () => finish(true);
    vid.onerror = () => finish(false);
    vid.src = src;
  });
}

function AtmosphereCanvas({
  mode,
}: {
  mode: 'intro' | 'loading1' | 'first_blood' | 'video_overlay';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(320, Math.floor(window.innerWidth));
      height = Math.max(240, Math.floor(window.innerHeight));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const emberCount = mode === 'intro' ? 38 : mode === 'loading1' ? 32 : mode === 'first_blood' ? 58 : 34;
    const smokeCount = mode === 'first_blood' ? 14 : mode === 'video_overlay' ? 8 : 0;

    const makeEmber = (randomY = false): EmberParticle => {
      const hues: EmberParticle['hue'][] = mode === 'first_blood' || mode === 'video_overlay' ? ['red', 'orange', 'amber'] : ['orange', 'amber'];
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 10 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 0.65,
        vy: -(0.45 + Math.random() * 1.45),
        size: 1.2 + Math.random() * 2.6,
        alpha: 0.25 + Math.random() * 0.65,
        life: Math.random() * 120,
        maxLife: 130 + Math.random() * 160,
        hue: hues[Math.floor(Math.random() * hues.length)],
      };
    };

    const embers: EmberParticle[] = Array.from({ length: emberCount }, () => makeEmber(true));
    const smokes: SmokeWisp[] = Array.from({ length: smokeCount }, (_, idx) => ({
      x: (idx / Math.max(1, smokeCount)) * width + (Math.random() - 0.5) * 180,
      y: height * (0.35 + Math.random() * 0.65),
      vx: 0.16 + Math.random() * 0.35,
      vy: -(0.12 + Math.random() * 0.24),
      radius: 120 + Math.random() * 190,
      alpha: 0.06 + Math.random() * 0.1,
      tint: idx % 3 === 0 ? 'charcoal' : 'red',
    }));

    let lastTs = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      ctx.clearRect(0, 0, width, height);

      // Moving red smoke & drifting fog for First Blood
      for (const s of smokes) {
        if (!reducedMotion) {
          s.x += s.vx * 60 * dt;
          s.y += s.vy * 60 * dt;
          if (s.x - s.radius > width) s.x = -s.radius;
          if (s.y + s.radius < 0) {
            s.y = height + s.radius * 0.6;
            s.x = Math.random() * width;
          }
        }
        const grad = ctx.createRadialGradient(s.x, s.y, s.radius * 0.08, s.x, s.y, s.radius);
        if (s.tint === 'red') {
          grad.addColorStop(0, `rgba(185, 28, 28, ${s.alpha})`);
          grad.addColorStop(0.55, `rgba(127, 29, 29, ${s.alpha * 0.45})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          grad.addColorStop(0, `rgba(24, 24, 27, ${s.alpha * 0.9})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dynamic flickering firelight glow at bottom left/right during First Blood loading
      if (mode === 'first_blood') {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0032);
        const fireGrad = ctx.createRadialGradient(
          width * 0.22,
          height * 0.92,
          10,
          width * 0.22,
          height * 0.92,
          width * 0.42,
        );
        fireGrad.addColorStop(0, `rgba(239, 68, 68, ${0.14 + pulse * 0.1})`);
        fireGrad.addColorStop(0.5, `rgba(234, 88, 12, ${0.06 + pulse * 0.05})`);
        fireGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fireGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Rising embers
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        if (!reducedMotion) {
          e.x += e.vx * 60 * dt + Math.sin(now * 0.002 + i) * 0.18;
          e.y += e.vy * 60 * dt;
          e.life += 60 * dt;
          if (e.y < -16 || e.life >= e.maxLife) {
            embers[i] = makeEmber(false);
            continue;
          }
        }
        const fade = Math.sin(Math.min(1, e.life / e.maxLife) * Math.PI);
        const a = Math.max(0, Math.min(1, e.alpha * fade));
        const color =
          e.hue === 'amber'
            ? `rgba(251, 191, 36, ${a})`
            : e.hue === 'red'
              ? `rgba(248, 113, 113, ${a})`
              : `rgba(249, 115, 22, ${a})`;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />;
}

export function CinematicIntroSystem({
  initialStage = 'intro_logo',
  initialAccount = null,
  muted,
  musicVolume,
  sfxVolume,
  onToggleMute,
  onChangeAudioVolumes,
  onAuthenticated,
  onEnterLobby,
}: CinematicIntroSystemProps) {
  const [stage, setStage] = useState<IntroStage>(initialStage);
  const [introSubPhase, setIntroSubPhase] = useState<'black' | 'glow' | 'reveal' | 'fadeout'>('black');

  // Real Loading 1 & Loading 2 Progress
  const [loadProgress1, setLoadProgress1] = useState(0);
  const [loadStatus1, setLoadStatus1] = useState('Initializing Engine...');
  const [loadProgress2, setLoadProgress2] = useState(0);
  const [loadStatus2, setLoadStatus2] = useState('Loading Characters...');

  // First Blood Video & Parallax
  const videoSrc = useMemo(() => selectAdaptiveVideoSrc(), []);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Auth & Transition State
  const [authBusy, setAuthBusy] = useState<'guest' | 'google' | 'facebook' | null>(null);
  const [authError, setAuthError] = useState<{ message: string; callbackUrl?: string } | null>(null);
  const [authedAccount, setAuthedAccount] = useState<PlayerAccountState | null>(initialAccount);
  const [enteringLobby, setEnteringLobby] = useState(false);
  const [audioPopoverOpen, setAudioPopoverOpen] = useState(false);

  const autoSessionRef = useRef<SessionBootstrapResult | null>(null);
  const introStartedRef = useRef(false);

  // Unlock WebAudio on first user gesture anywhere during intro/loading/login
  useEffect(() => {
    const unlock = () => {
      audioFx.unlockAudio();
      if (stage === 'intro_logo') {
        audioFx.playIntroLogoSound();
        audioFx.startIntroMusic();
      } else if (stage === 'loading_engine') {
        audioFx.startLoadingAmbient();
      } else if (stage === 'loading_first_blood' || stage === 'login' || stage === 'tap_to_start') {
        audioFx.startFirstBloodMusic();
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [stage]);

  // Stage music transitions
  useEffect(() => {
    if (stage === 'intro_logo') {
      audioFx.startIntroMusic();
    } else if (stage === 'loading_engine') {
      audioFx.startLoadingAmbient();
    } else if (stage === 'loading_first_blood' || stage === 'login' || stage === 'tap_to_start') {
      audioFx.startFirstBloodMusic();
    }
  }, [stage]);

  // 1. INTRO LOGO ANIMATION (~3.6s total)
  useEffect(() => {
    if (stage !== 'intro_logo') return;
    if (!introStartedRef.current) {
      introStartedRef.current = true;
      audioFx.playIntroLogoSound();
    }
    setIntroSubPhase('black');
    const t1 = window.setTimeout(() => setIntroSubPhase('glow'), 260);
    const t2 = window.setTimeout(() => setIntroSubPhase('reveal'), 680);
    const t3 = window.setTimeout(() => setIntroSubPhase('fadeout'), 3050);
    const t4 = window.setTimeout(() => setStage('loading_engine'), 3650);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [stage]);

  // 2. LOADING SCREEN PERTAMA (Real staged initialization)
  useEffect(() => {
    if (stage !== 'loading_engine') return;
    let cancelled = false;

    const runEngineInit = async () => {
      // Step 1: Initializing Engine (WebGL probe + audio settings)
      setLoadStatus1('Initializing Engine...');
      setLoadProgress1(12);
      try {
        const probeCanvas = document.createElement('canvas');
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      } catch {
        // Fallback handled in renderer
      }
      await new Promise((r) => setTimeout(r, 280));
      if (cancelled) return;

      // Step 2: Loading Core Systems (Server health + Firebase connectivity check)
      setLoadStatus1('Loading Core Systems...');
      setLoadProgress1(42);
      await Promise.allSettled([lobbyClient.pingServer(), testFirestoreConnection()]);
      if (cancelled) return;

      // Step 3: Loading UI Assets (Preload transparent LS logo + First Blood art)
      setLoadStatus1('Loading UI Assets...');
      setLoadProgress1(72);
      await Promise.all([preloadImage(LS_LOGO_SRC), preloadImage(FIRST_BLOOD_IMG_SRC)]);
      if (cancelled) return;

      // Step 4: Preparing Authentication
      setLoadStatus1('Preparing Authentication...');
      setLoadProgress1(95);
      await new Promise((r) => setTimeout(r, 240));
      if (cancelled) return;

      setLoadProgress1(100);
      await new Promise((r) => setTimeout(r, 180));
      if (!cancelled) {
        setStage('loading_first_blood');
      }
    };

    runEngineInit();
    return () => {
      cancelled = true;
    };
  }, [stage]);

  // 3. LOADING SCREEN KEDUA — FIRST BLOOD (Real asset & auto-login verification)
  useEffect(() => {
    if (stage !== 'loading_first_blood') return;
    let cancelled = false;

    const runFirstBloodLoad = async () => {
      // Step 1: Loading Characters
      setLoadStatus2('Loading Characters...');
      setLoadProgress2(16);
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      await new Promise((r) => setTimeout(r, 260));
      if (cancelled) return;

      // Step 2: Loading Pulau Nawasena (sample terrain grid)
      setLoadStatus2('Loading Pulau Nawasena...');
      setLoadProgress2(38);
      for (let sx = 500; sx <= 3500; sx += 500) {
        for (let sz = 500; sz <= 3500; sz += 500) {
          groundHeightAt(sx, sz);
        }
      }
      await new Promise((r) => setTimeout(r, 220));
      if (cancelled) return;

      // Step 3: Loading Environment (pre-buffer adaptive First Blood video loop)
      setLoadStatus2('Loading Environment...');
      setLoadProgress2(62);
      const vidOk = await prebufferVideo(videoSrc, 4200);
      if (cancelled) return;
      if (!vidOk) setVideoFailed(true);

      // Step 4: Loading Game Data (check Auto-Login session)
      setLoadStatus2('Loading Game Data...');
      setLoadProgress2(84);
      const session = await lobbyClient.tryAutoLogin().catch(() => null);
      if (cancelled) return;
      autoSessionRef.current = session;

      // Step 5: Preparing Login / Tap Anywhere
      setLoadStatus2('Preparing Login...');
      setLoadProgress2(96);
      await new Promise((r) => setTimeout(r, 220));
      if (cancelled) return;
      setLoadProgress2(100);
      await new Promise((r) => setTimeout(r, 180));
      if (cancelled) return;

      if (session) {
        setAuthedAccount(session.account);
        onAuthenticated(session);
        setStage('tap_to_start');
      } else {
        setStage('login');
      }
    };

    runFirstBloodLoad();
    return () => {
      cancelled = true;
    };
  }, [onAuthenticated, stage, videoSrc]);

  // Pointer parallax for First Blood cinematic depth
  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    setParallax({ x: nx, y: ny });
  }, []);

  // Release video resources cleanly when leaving First Blood screens
  const releaseVideoResources = useCallback(() => {
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {
        // Ignore cleanup errors
      }
    }
  }, []);

  // Auth Actions
  const handleGuestLogin = async () => {
    if (authBusy) return;
    audioFx.unlockAudio();
    audioFx.playLoginButtonSound();
    setAuthBusy('guest');
    setAuthError(null);
    try {
      const res = await lobbyClient.loginAsGuest();
      audioFx.playAuthSuccessSound();
      setAuthedAccount(res.account);
      onAuthenticated(res);
      setStage('tap_to_start');
    } catch (err) {
      setAuthError({ message: err instanceof Error ? err.message : 'Guest login failed. Please retry.' });
    } finally {
      setAuthBusy(null);
    }
  };

  const handleGoogleLogin = async (upgradeGuest = false) => {
    if (authBusy) return;
    audioFx.unlockAudio();
    audioFx.playLoginButtonSound();
    setAuthBusy('google');
    setAuthError(null);
    try {
      const res = await lobbyClient.loginWithGoogle(upgradeGuest);
      audioFx.playAuthSuccessSound();
      setAuthedAccount(res.account);
      onAuthenticated(res);
      setStage('tap_to_start');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError({
        message: msg.includes('popup-closed-by-user')
          ? 'Google sign-in popup was closed. Tap Continue with Google to try again.'
          : msg,
      });
    } finally {
      setAuthBusy(null);
    }
  };

  const handleFacebookLogin = async () => {
    if (authBusy) return;
    audioFx.unlockAudio();
    audioFx.playLoginButtonSound();
    setAuthBusy('facebook');
    setAuthError(null);
    try {
      const res = await lobbyClient.loginWithFacebook();
      audioFx.playAuthSuccessSound();
      setAuthedAccount(res.account);
      onAuthenticated(res);
      setStage('tap_to_start');
    } catch (err) {
      const typed = err as Error & { callbackUrl?: string };
      setAuthError({
        message: typed?.message || 'Facebook sign-in failed.',
        callbackUrl: typed?.callbackUrl,
      });
    } finally {
      setAuthBusy(null);
    }
  };

  const handleSwitchAccount = async (e: React.MouseEvent) => {
    e.stopPropagation();
    audioFx.unlockAudio();
    audioFx.playLoginButtonSound();
    await lobbyClient.logout();
    setAuthedAccount(null);
    setAuthError(null);
    setStage('login');
  };

  // TAP ANYWHERE TO START -> Transition into Main Lobby
  const handleTapAnywhere = () => {
    if (stage !== 'tap_to_start' || enteringLobby) return;
    audioFx.unlockAudio();
    audioFx.playAuthSuccessSound();
    setEnteringLobby(true);
    audioFx.fadeOutMusic(550);
    window.setTimeout(() => {
      releaseVideoResources();
      onEnterLobby();
    }, 620);
  };

  const showFirstBloodVideo = (stage === 'login' || stage === 'tap_to_start') && !videoFailed;
  const showFirstBloodBackdrop = stage === 'loading_first_blood' || stage === 'login' || stage === 'tap_to_start';

  return (
    <div
      onPointerMove={handlePointerMove}
      className="fixed inset-0 z-50 overflow-hidden bg-black text-slate-50 select-none"
      style={{ height: '100dvh' }}
    >
      {/* Top-Right Persistent Audio Control (Available from Loading 1 onwards) */}
      {stage !== 'intro_logo' && (
        <div
          className="fixed top-3 right-3 sm:top-5 sm:right-6 z-40 flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              audioFx.unlockAudio();
              setAudioPopoverOpen((v) => !v);
            }}
            aria-label="Audio Settings"
            className="h-10 w-10 rounded-lg bg-black/65 hover:bg-black/85 border border-white/15 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              audioFx.unlockAudio();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="h-10 px-3 rounded-lg bg-black/65 hover:bg-black/85 border border-white/15 flex items-center gap-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
          </button>

          {audioPopoverOpen && (
            <div className="absolute top-12 right-0 w-60 p-3.5 rounded-xl bg-[#0B1117]/95 border border-slate-700/90 shadow-2xl space-y-3">
              <div className="text-xs font-semibold text-slate-200">Intro &amp; Lobby Audio</div>
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Music Volume</span>
                  <span className="font-mono-tabular">{Math.round(musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(musicVolume * 100)}
                  onChange={(e) => onChangeAudioVolumes({ musicVolume: Number(e.target.value) / 100 })}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>SFX Volume</span>
                  <span className="font-mono-tabular">{Math.round(sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => onChangeAudioVolumes({ sfxVolume: Number(e.target.value) / 100 })}
                  className="w-full accent-orange-500"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PHASE 1: INTRO LOGO ANIMATION (3.6s) */}
      {/* ===================================================================== */}
      {stage === 'intro_logo' && (
        <div className="relative w-full h-full bg-black flex flex-col items-center justify-center overflow-hidden">
          {/* Slow emerging warm orange core glow */}
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-1000"
            style={{
              opacity: introSubPhase === 'black' ? 0 : introSubPhase === 'fadeout' ? 0 : 1,
              background:
                'radial-gradient(circle at 50% 48%, rgba(249,115,22,0.28) 0%, rgba(234,88,12,0.10) 34%, rgba(0,0,0,0) 68%)',
            }}
          />

          <AtmosphereCanvas mode="intro" />

          <div
            className="relative z-10 flex flex-col items-center transition-all duration-700 ease-out"
            style={{
              opacity:
                introSubPhase === 'reveal'
                  ? 1
                  : introSubPhase === 'glow'
                    ? 0.25
                    : 0,
              transform:
                introSubPhase === 'reveal'
                  ? 'scale(1)'
                  : introSubPhase === 'fadeout'
                    ? 'scale(1.06)'
                    : 'scale(0.84)',
            }}
          >
            <div className="relative flex items-center justify-center">
              <div
                className="absolute -inset-6 rounded-full blur-2xl pointer-events-none transition-opacity duration-700"
                style={{
                  opacity: introSubPhase === 'reveal' ? 0.75 : 0,
                  background: 'radial-gradient(circle, rgba(251,146,60,0.55) 0%, rgba(239,68,68,0.18) 55%, transparent 75%)',
                }}
              />
              <img
                src={LS_LOGO_SRC}
                alt="LAST STAND Emblem"
                className="relative w-36 sm:w-48 md:w-56 h-auto object-contain ls-logo-glow"
              />
            </div>

            <div
              className="mt-4 text-center transition-all duration-700 delay-150"
              style={{
                opacity: introSubPhase === 'reveal' ? 1 : 0,
                transform: introSubPhase === 'reveal' ? 'translateY(0)' : 'translateY(10px)',
              }}
            >
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[0.28em] text-white drop-shadow-[0_4px_20px_rgba(249,115,22,0.55)]">
                LAST <span className="text-amber-400">STAND</span>
              </h1>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PHASE 2: FIRST LOADING SCREEN (Engine & Core Systems) */}
      {/* ===================================================================== */}
      {stage === 'loading_engine' && (
        <div
          role="status"
          aria-label="Initializing LAST STAND Engine"
          className="relative w-full h-full flex flex-col justify-between items-center px-6 py-8 sm:py-12 overflow-hidden"
          style={{
            background: 'radial-gradient(circle at 50% 24%, #1e2430 0%, #0d1117 52%, #05070a 100%)',
          }}
        >
          <AtmosphereCanvas mode="loading1" />

          {/* Top-center small LS transparent logo + LAST STAND */}
          <div className="relative z-10 flex flex-col items-center text-center pt-2">
            <img
              src={LS_LOGO_SRC}
              alt="LAST STAND"
              className="w-20 sm:w-24 h-auto object-contain drop-shadow-[0_0_22px_rgba(249,115,22,0.45)]"
            />
            <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-[0.22em] text-slate-50">
              LAST <span className="text-amber-400">STAND</span>
            </div>
          </div>

          {/* Center subtle tactical crest divider */}
          <div className="relative z-10 flex-1 flex items-center justify-center">
            <div className="w-56 sm:w-72 h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
          </div>

          {/* Bottom Progress Bar */}
          <div className="relative z-10 w-full max-w-2xl space-y-2.5">
            <div className="flex items-center justify-between text-xs sm:text-sm font-medium">
              <span className="text-slate-200 tracking-wide">{loadStatus1}</span>
              <span className="font-mono-tabular font-bold text-amber-400">{Math.round(loadProgress1)}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-zinc-800/90 border border-white/10 overflow-hidden shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-600 via-amber-500 to-yellow-400 transition-all duration-200 ease-out shadow-[0_0_16px_rgba(249,115,22,0.75)]"
                style={{ width: `${Math.min(100, Math.max(0, loadProgress1))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PHASES 3, 4, 5: FIRST BLOOD SHARED BACKDROP (Loading 2 -> Login -> Tap) */}
      {/* ===================================================================== */}
      {showFirstBloodBackdrop && (
        <div
          onClick={stage === 'tap_to_start' ? handleTapAnywhere : undefined}
          className={`relative w-full h-full overflow-hidden ${stage === 'tap_to_start' ? 'cursor-pointer' : ''} transition-transform duration-700 ease-out`}
          style={{
            transform: enteringLobby ? 'scale(1.12)' : 'scale(1)',
            opacity: enteringLobby ? 0 : 1,
          }}
        >
          {/* Animated Parallax Image Backdrop (Always rendered underneath for zero black-frame gap) */}
          <div
            className="absolute inset-[-3%] w-[106%] h-[106%] pointer-events-none transition-transform duration-300 ease-out"
            style={{
              transform: `translate3d(${parallax.x * -14}px, ${parallax.y * -10}px, 0)`,
            }}
          >
            <img
              src={FIRST_BLOOD_IMG_SRC}
              alt="LAST STAND FIRST BLOOD"
              className="w-full h-full object-cover object-center ls-first-blood-pan"
            />
          </div>

          {/* Optimized Adaptive Video Loop for Login & Tap Anywhere */}
          {showFirstBloodVideo && (
            <video
              ref={videoRef}
              src={videoSrc}
              poster={FIRST_BLOOD_IMG_SRC}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              onCanPlay={() => setVideoReady(true)}
              onError={() => setVideoFailed(true)}
              className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500 pointer-events-none ${
                videoReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}

          {/* Character rim-light pulse & measured contrast scrim */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 48% 42%, rgba(239,68,68,0.14) 0%, rgba(15,23,42,0.08) 42%, rgba(0,0,0,0.68) 100%)',
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/20 to-black/55 pointer-events-none" />

          {/* Moving Smoke, Fog & Fire Embers Canvas */}
          <AtmosphereCanvas mode={stage === 'loading_first_blood' ? 'first_blood' : 'video_overlay'} />

          {/* Foreground UI Overlay */}
          <div className="relative z-10 w-full h-full flex flex-col justify-between p-4 sm:p-7 md:p-9">
            {/* Top Brand Lockup (Logo LS + LAST STAND + FIRST BLOOD) */}
            <div className="flex items-start justify-between gap-4 pr-24 sm:pr-32">
              <div className="flex items-center gap-3 sm:gap-4">
                <img
                  src={LS_LOGO_SRC}
                  alt="LS Logo"
                  className="w-14 sm:w-18 md:w-20 h-auto object-contain drop-shadow-[0_0_16px_rgba(249,115,22,0.65)] shrink-0"
                />
                <div>
                  <div className="font-display text-xl sm:text-3xl font-extrabold tracking-[0.14em] text-white leading-none drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                    LAST <span className="text-amber-400">STAND</span>
                  </div>
                  <div className="mt-1 font-display text-xs sm:text-sm font-bold tracking-[0.28em] text-red-400 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                    FIRST BLOOD
                  </div>
                </div>
              </div>
            </div>

            {/* PHASE 3 FOOTER: Second Loading Progress */}
            {stage === 'loading_first_blood' && (
              <div className="w-full max-w-3xl mx-auto space-y-2 pb-1">
                <div className="flex items-center justify-between text-xs sm:text-sm font-medium">
                  <span className="text-slate-100 drop-shadow">{loadStatus2}</span>
                  <span className="font-mono-tabular font-bold text-amber-400">{Math.round(loadProgress2)}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-black/75 border border-red-500/35 overflow-hidden backdrop-blur-sm">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-200 ease-out shadow-[0_0_16px_rgba(239,68,68,0.85)]"
                    style={{ width: `${Math.min(100, Math.max(0, loadProgress2))}%` }}
                  />
                </div>
              </div>
            )}

            {/* PHASE 4 FOOTER / SIDE PANEL: Account Selection Login */}
            {stage === 'login' && (
              <div className="w-full flex justify-center md:justify-end items-end pb-1">
                <div className="w-full max-w-sm rounded-2xl bg-black/72 backdrop-blur-md border border-white/15 p-4 sm:p-5 shadow-2xl space-y-3 ls-panel-enter">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-white">
                        Sign In to Deploy
                      </h2>
                      <p className="text-xs text-slate-300">
                        Choose an account to sync your progress
                      </p>
                    </div>
                  </div>

                  {authError && (
                    <div className="rounded-lg bg-red-950/85 border border-red-500/50 p-3 text-xs text-red-100 space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <span>{authError.message}</span>
                      </div>
                      {authError.callbackUrl && (
                        <div className="text-[11px] font-mono text-amber-200 break-all bg-black/40 p-1.5 rounded">
                          Callback URI: {authError.callbackUrl}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setAuthError(null)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-500/25 hover:bg-red-500/40 text-red-100 font-semibold cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Try Again
                      </button>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {/* Google Login Button */}
                    <button
                      type="button"
                      disabled={authBusy !== null}
                      onClick={() => handleGoogleLogin(false)}
                      className="ls-btn-press w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60 cursor-pointer"
                    >
                      {authBusy === 'google' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                      )}
                      <span>CONTINUE WITH GOOGLE</span>
                    </button>

                    {/* Facebook Login Button */}
                    <button
                      type="button"
                      disabled={authBusy !== null}
                      onClick={handleFacebookLogin}
                      className="ls-btn-press w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60 cursor-pointer"
                    >
                      {authBusy === 'facebook' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                        </svg>
                      )}
                      <span>CONTINUE WITH FACEBOOK</span>
                    </button>

                    {/* Guest Login Button */}
                    <button
                      type="button"
                      disabled={authBusy !== null}
                      onClick={handleGuestLogin}
                      className="ls-btn-press w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-600/80 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60 cursor-pointer"
                    >
                      {authBusy === 'guest' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      ) : (
                        <User className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                      <span>CONTINUE AS GUEST</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PHASE 5 FOOTER: TAP ANYWHERE TO START */}
            {stage === 'tap_to_start' && (
              <div className="w-full flex flex-col items-center justify-end gap-4 pb-2 sm:pb-4">
                <div className="text-center pointer-events-none">
                  <div className="font-display text-xl sm:text-3xl font-extrabold tracking-[0.26em] text-amber-300 ls-tap-pulse">
                    TAP ANYWHERE TO START
                  </div>
                  <div className="mt-2 mx-auto w-48 h-0.5 bg-gradient-to-r from-transparent via-orange-400 to-transparent opacity-80" />
                </div>

                {/* Signed-in Operator Bar + Guest Upgrade + Switch Account */}
                {authedAccount && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-3.5 py-2 rounded-xl bg-black/70 border border-white/15 backdrop-blur-md text-xs text-slate-200"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      {authedAccount.nickname}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="font-mono-tabular text-slate-300">UID: {authedAccount.playerId}</span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="capitalize text-amber-300 font-medium">
                      {authedAccount.authProvider || 'guest'}
                    </span>

                    {authedAccount.authProvider === 'guest' && (
                      <button
                        type="button"
                        disabled={authBusy !== null}
                        onClick={() => handleGoogleLogin(true)}
                        className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 text-slate-900 font-semibold text-[11px] cursor-pointer"
                      >
                        <Shield className="w-3 h-3 text-sky-600" />
                        Link Google
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-slate-200 font-medium text-[11px] cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      Switch Account
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
