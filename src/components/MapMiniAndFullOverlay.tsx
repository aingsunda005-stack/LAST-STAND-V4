import { useEffect, useRef } from 'react';
import {
  DoorOpen,
  FolderGit2,
  Map as MapIcon,
  MapPin,
  Package,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatWorldCoordinates,
  getLocationAt,
  MAP_SIZE_METERS,
  MapLocationEngine,
  NAWASENA_LOCATIONS,
} from '../map/mapLocationEngine';
import { getNawasenaMapBitmap } from '../map/nawasenaMapBitmap';

interface MapExplorerHudProps {
  engineRef: React.MutableRefObject<MapLocationEngine>;
  isFullMapOpen: boolean;
  tickVersion: number;
  onToggleFullMap: () => void;
  onToggleDoor: () => void;
  onPickupLoot: () => void;
  onPlacePin: (x: number, z: number) => void;
  onClearPin: () => void;
  onJumpToRegion: (x: number, z: number) => void;
  onOpenUnityRepo: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
  onJoystickMove: (dx: number, dy: number) => void;
  onLookDrag: (dx: number, dy: number) => void;
}

function RotatingMiniMap({ engineRef }: { engineRef: React.MutableRefObject<MapLocationEngine> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = 160;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const mapBitmap = getNawasenaMapBitmap();

    const render = () => {
      const eng = engineRef.current;
      const half = size * 0.5;
      const radarRange = 420;
      const scale = (half - 10) / radarRange;

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#0A131C';
      ctx.fillRect(0, 0, size, size);

      ctx.beginPath();
      ctx.arc(half, half, half - 4, 0, Math.PI * 2);
      ctx.clip();

      // Rotate world around player heading so player always faces UP on Mini Map
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(-eng.playerHeading - Math.PI * 0.5);
      ctx.scale(scale, scale);
      ctx.translate(-eng.playerPos.x, -eng.playerPos.z);

      ctx.drawImage(mapBitmap, 0, 0, MAP_SIZE_METERS, MAP_SIZE_METERS);

      // Draw nearby building footprints
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      for (const b of eng.buildings) {
        if (Math.abs(b.cx - eng.playerPos.x) > 520 || Math.abs(b.cz - eng.playerPos.z) > 520) continue;
        ctx.fillRect(b.cx - b.width * 0.5, b.cz - b.depth * 0.5, b.width, b.depth);
      }

      // Draw nearby uncollected loot dots
      for (const l of eng.lootItems) {
        if (l.collected) continue;
        if (Math.abs(l.position.x - eng.playerPos.x) > 450 || Math.abs(l.position.z - eng.playerPos.z) > 450) continue;
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.arc(l.position.x, l.position.z, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const rot = -eng.playerHeading - Math.PI * 0.5;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);

      const toRadarPos = (wx: number, wz: number, clampEdge: boolean) => {
        const dx = (wx - eng.playerPos.x) * scale;
        const dz = (wz - eng.playerPos.z) * scale;
        let rx = dx * cos - dz * sin;
        let ry = dx * sin + dz * cos;
        const dist = Math.hypot(rx, ry);
        const maxR = half - 14;
        if (clampEdge && dist > maxR) {
          rx = (rx / dist) * maxR;
          ry = (ry / dist) * maxR;
        }
        return { x: half + rx, y: half + ry, dist };
      };

      // Show nearest 4 Pulau Nawasena POIs around radar ring
      for (const loc of NAWASENA_LOCATIONS) {
        const pt = toRadarPos(loc.center.x, loc.center.z, true);
        if (pt.dist > half * 4.5) continue;
        ctx.fillStyle = loc.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0B1117';
        ctx.font = '700 7px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(loc.name[0], pt.x, pt.y + 0.5);
      }

      if (eng.activePin) {
        const pt = toRadarPos(eng.activePin.x, eng.activePin.z, true);
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Player Directional Arrow Icon at Center
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.moveTo(half, half - 7);
      ctx.lineTo(half - 5, half + 6);
      ctx.lineTo(half, half + 3);
      ctx.lineTo(half + 5, half + 6);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(half, half, half - 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    render();
    const id = window.setInterval(render, 80);
    return () => window.clearInterval(id);
  }, [engineRef]);

  return (
    <canvas
      ref={canvasRef}
      className="block rounded-full w-[104px] h-[104px] sm:w-[160px] sm:h-[160px]"
      aria-label="Rotating Player Mini Map"
    />
  );
}

function ClickableFullMap({
  engineRef,
  onPlacePin,
}: {
  engineRef: React.MutableRefObject<MapLocationEngine>;
  onPlacePin: (x: number, z: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = 440;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const mapBitmap = getNawasenaMapBitmap();

    const render = () => {
      const eng = engineRef.current;
      const scale = size / MAP_SIZE_METERS;

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.drawImage(mapBitmap, 0, 0, size, size);

      // 8x8 500m grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        const p = (size / 8) * i;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }

      // Buildings
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      for (const b of eng.buildings) {
        ctx.fillRect(
          (b.cx - b.width * 0.5) * scale,
          (b.cz - b.depth * 0.5) * scale,
          Math.max(1.8, b.width * scale),
          Math.max(1.8, b.depth * scale),
        );
      }

      // 12 Pulau Nawasena Location Labels
      for (const loc of NAWASENA_LOCATIONS) {
        const lx = loc.center.x * scale;
        const lz = loc.center.z * scale;
        ctx.fillStyle = loc.color;
        ctx.beginPath();
        ctx.arc(lx, lz, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '700 10px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(11, 17, 23, 0.88)';
        ctx.fillText(loc.name.toUpperCase(), lx + 0.8, lz - 7.2);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(loc.name.toUpperCase(), lx, lz - 8);
      }

      // Active Location Pin
      if (eng.activePin) {
        const px = eng.activePin.x * scale;
        const pz = eng.activePin.z * scale;
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, pz, 9, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(px, pz, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player Directional Arrow Marker
      const mx = eng.playerPos.x * scale;
      const mz = eng.playerPos.z * scale;
      ctx.save();
      ctx.translate(mx, mz);
      ctx.rotate(eng.playerHeading + Math.PI * 0.5);
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(-4.8, 5.5);
      ctx.lineTo(0, 3);
      ctx.lineTo(4.8, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0B1117';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    render();
    const id = window.setInterval(render, 120);
    return () => window.clearInterval(id);
  }, [engineRef]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normZ = (e.clientY - rect.top) / rect.height;
    onPlacePin(normX * MAP_SIZE_METERS, normZ * MAP_SIZE_METERS);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      style={{ width: '100%', maxWidth: size, aspectRatio: '1 / 1' }}
      className="block rounded-lg border border-slate-700 cursor-crosshair mx-auto"
      aria-label="Clickable Full Map to Place Location Pin"
    />
  );
}

export function MapExplorerHud({
  engineRef,
  isFullMapOpen,
  tickVersion: _tickVersion,
  onToggleFullMap,
  onToggleDoor,
  onPickupLoot,
  onPlacePin,
  onClearPin,
  onJumpToRegion,
  onOpenUnityRepo,
  onOpenSettings,
  onReturnTitle,
  onJoystickMove,
  onLookDrag,
}: MapExplorerHudProps) {
  const eng = engineRef.current;
  const location = getLocationAt(eng.playerPos);
  const lookPtrRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const joyPtrRef = useRef<number | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Right-Side Touch Camera Look Zone */}
      {!isFullMapOpen && (
        <div
          className="fixed top-28 bottom-28 right-0 w-[45%] pointer-events-auto touch-none z-10 sm:hidden"
          onPointerDown={(e) => {
            lookPtrRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!lookPtrRef.current || lookPtrRef.current.id !== e.pointerId) return;
            const dx = e.clientX - lookPtrRef.current.x;
            const dy = e.clientY - lookPtrRef.current.y;
            lookPtrRef.current.x = e.clientX;
            lookPtrRef.current.y = e.clientY;
            onLookDrag(dx, dy);
          }}
          onPointerUp={(e) => {
            if (lookPtrRef.current?.id === e.pointerId) lookPtrRef.current = null;
          }}
          onPointerCancel={() => {
            lookPtrRef.current = null;
          }}
        />
      )}
      {/* Top Perimeter */}
      <div className="flex items-start justify-between gap-3 p-3 sm:p-5">
        {/* Top-Left: Current Pulau Nawasena Location, Coordinates, Elevation, Loot, Pin, & LOD Stats */}
        <div className="pointer-events-auto flex flex-col gap-1.5 bg-[#0B1117]/92 border border-slate-700/75 rounded-lg px-3 py-2.5 sm:px-3.5 sm:py-3 max-w-[225px] sm:max-w-[290px] shadow-lg">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="font-display text-base sm:text-lg font-bold text-slate-50">{location.name}</span>
            <span className="text-[11px] font-mono-tabular text-sky-300 whitespace-nowrap">
              {formatWorldCoordinates(eng.playerPos)}
            </span>
          </div>
          <div className="text-[10px] font-mono text-amber-300">
            PULAU NAWASENA · {location.biomeLabel} · Y: {Math.round(eng.playerElevation)}m
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">{location.description}</p>
          {eng.currentInsideBuilding && (
            <div className="text-[11px] font-semibold text-amber-300">
              Inside: {eng.currentInsideBuilding.name} ({eng.currentInsideBuilding.archetype})
            </div>
          )}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800 text-[11px] font-mono-tabular text-slate-300">
            <span>Loot: {eng.collectedItems.length}/{eng.lootItems.length}</span>
            <span className="text-slate-400">
              LOD {eng.visibleLodCount}/{eng.visibleLodCount + eng.culledLodCount}
            </span>
          </div>
          {eng.activePin && (
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-orange-300">
              <span className="truncate">
                Pin ({eng.activePin.locationName}): {Math.round(eng.activePin.x)}, {Math.round(eng.activePin.z)}
              </span>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClearPin();
                }}
                aria-label="Clear location pin"
                className="p-1 rounded hover:bg-slate-800 text-orange-300 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Top-Right: Utility Actions + Rotating Mini Map */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Graphics and Skin Settings"
              className="p-2 rounded-lg bg-[#0B1117]/90 border border-slate-700/75 hover:bg-slate-800 text-slate-100 cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-sky-400" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullMap();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0B1117]/90 border border-slate-700/75 hover:bg-slate-800 text-slate-100 text-xs font-medium cursor-pointer"
            >
              <MapIcon className="w-4 h-4 text-sky-400" />
              <span className="hidden sm:inline">Map &amp; Pin [M]</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenUnityRepo();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0B1117]/90 border border-slate-700/75 hover:bg-slate-800 text-slate-100 text-xs font-medium cursor-pointer"
            >
              <FolderGit2 className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Unity C#</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className="px-2.5 py-2 rounded-lg bg-[#0B1117]/90 border border-slate-700/75 hover:bg-slate-800 text-slate-300 text-xs font-medium cursor-pointer"
            >
              Exit
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullMap();
            }}
            aria-label="Open full map to place pin"
            className="rounded-full border border-slate-700/80 shadow-xl cursor-pointer hover:border-sky-400 transition-colors"
          >
            <RotatingMiniMap engineRef={engineRef} />
          </button>
        </div>
      </div>

      {/* Bottom Controls: Virtual Analog Joystick + Contextual Door / Loot Actions + 12-Location Fast Travel */}
      <div className="fixed inset-x-0 bottom-0 flex items-end justify-between p-4 md:p-6 pointer-events-none gap-3">
        <div
          ref={joyBaseRef}
          aria-label="Movement Joystick"
          className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#0B1117]/75 border border-slate-600/80 touch-none flex items-center justify-center shadow-lg shrink-0"
          onPointerDown={(e) => {
            joyPtrRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            const rect = e.currentTarget.getBoundingClientRect();
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            const maxR = rect.width * 0.36;
            const dist = Math.hypot(dx, dy);
            const clamped = dist > maxR ? maxR / dist : 1;
            if (knobRef.current) {
              knobRef.current.style.transform = `translate(${dx * clamped}px, ${dy * clamped}px)`;
            }
            onJoystickMove(Math.max(-1, Math.min(1, dx / maxR)), Math.max(-1, Math.min(1, dy / maxR)));
          }}
          onPointerMove={(e) => {
            if (joyPtrRef.current !== e.pointerId || !joyBaseRef.current) return;
            const rect = joyBaseRef.current.getBoundingClientRect();
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            const maxR = rect.width * 0.36;
            const dist = Math.hypot(dx, dy);
            const clamped = dist > maxR ? maxR / dist : 1;
            if (knobRef.current) {
              knobRef.current.style.transform = `translate(${dx * clamped}px, ${dy * clamped}px)`;
            }
            onJoystickMove(Math.max(-1, Math.min(1, dx / maxR)), Math.max(-1, Math.min(1, dy / maxR)));
          }}
          onPointerUp={(e) => {
            if (joyPtrRef.current !== e.pointerId) return;
            joyPtrRef.current = null;
            if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
            onJoystickMove(0, 0);
          }}
          onPointerCancel={() => {
            joyPtrRef.current = null;
            if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
            onJoystickMove(0, 0);
          }}
        >
          <div
            ref={knobRef}
            className="w-11 h-11 rounded-full bg-sky-400/90 border-2 border-white/80 shadow pointer-events-none"
          />
        </div>

        {/* Center Contextual Door & Loot Buttons */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5">
          {eng.nearestDoor && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDoor();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm shadow-lg cursor-pointer whitespace-nowrap"
            >
              <DoorOpen className="w-4 h-4" />
              {eng.nearestDoor.isOpen ? 'Close Door [E]' : 'Open Door [E]'}
            </button>
          )}

          {eng.nearestLoot && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPickupLoot();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm shadow-lg cursor-pointer whitespace-nowrap"
            >
              <Package className="w-4 h-4" />
              Pick Up {eng.nearestLoot.category} [F]
            </button>
          )}
        </div>

        {/* Bottom-Right 12-Location Fast-Travel Selector */}
        <div className="pointer-events-auto hidden md:flex items-center gap-1 bg-[#0B1117]/92 border border-slate-700/75 rounded-lg p-1.5 max-w-[560px] overflow-x-auto">
          {NAWASENA_LOCATIONS.map((loc) => (
            <button
              key={loc.id}
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onJumpToRegion(loc.center.x, loc.center.z + 32);
              }}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                location.id === loc.id
                  ? 'bg-slate-800 text-sky-300 border border-slate-700'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {loc.name}
            </button>
          ))}
        </div>
      </div>

      {/* Clickable Full Tactical Map & Location Pin Overlay */}
      {isFullMapOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Map and Location Pin Placement"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-lg bg-[#0B1117] border border-slate-700 rounded-xl p-5 shadow-2xl flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-100">Pulau Nawasena (4000m × 4000m)</h2>
                <p className="text-xs text-slate-400">
                  Click anywhere on the map to place a location marker across 12 biomes.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleFullMap}
                aria-label="Close Full Map"
                className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ClickableFullMap engineRef={engineRef} onPlacePin={onPlacePin} />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs font-mono-tabular text-slate-200">
                <MapPin className="w-4 h-4 text-orange-400 shrink-0" />
                {eng.activePin ? (
                  <span>
                    {eng.activePin.locationName} · {formatWorldCoordinates(eng.activePin)}
                  </span>
                ) : (
                  <span className="text-slate-400">No pin placed yet</span>
                )}
              </div>

              {eng.activePin && (
                <button
                  type="button"
                  onClick={onClearPin}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-950/50 hover:bg-red-900/60 text-red-200 text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Pin
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

