import { useEffect, useRef } from 'react';
import { BattleRoyaleEngine } from '../game/battleRoyaleEngine';
import { DangerBlip, VehicleEntity } from '../game3d/types3d';
import { NAWASENA_LOCATIONS } from '../map/nawasenaConfig';
import { getNawasenaMapBitmap } from '../map/nawasenaMapBitmap';

interface SquadMapMarker {
  index: number;
  nickname: string;
  x: number;
  z: number;
  color: string;
}

interface RadarMapCanvasProps {
  engineRef: React.MutableRefObject<BattleRoyaleEngine>;
  size: number;
  shape?: 'circle' | 'square';
  zoomLevel?: number; // 1 = full island, 2.5 / 4 = local player-centered zoom
  camYaw?: number;
  vehicles?: VehicleEntity[];
  dangerBlips?: DangerBlip[];
  squadMarkers?: SquadMapMarker[];
  showGridLabels?: boolean;
  showCardinalRing?: boolean;
  className?: string;
  activePin?: { x: number; z: number } | null;
  onPlacePin?: (x: number, z: number) => void;
}

export function RadarMapCanvas({
  engineRef,
  size,
  shape = 'square',
  zoomLevel = 1,
  camYaw = 0,
  vehicles = [],
  dangerBlips = [],
  squadMarkers = [],
  showGridLabels = false,
  showCardinalRing = false,
  className = '',
  activePin = null,
  onPlacePin,
}: RadarMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dynamicPropsRef = useRef({ camYaw, vehicles, dangerBlips, squadMarkers, activePin, zoomLevel });
  dynamicPropsRef.current = { camYaw, vehicles, dangerBlips, squadMarkers, activePin, zoomLevel };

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
      const arena = eng.config.arenaSizeMeters;
      const dyn = dynamicPropsRef.current;
      const zLvl = Math.max(1, dyn.zoomLevel);

      const human = eng.getLocalHumanPlayer();
      const focusX = human ? human.position.x : arena * 0.5;
      const focusZ = human ? human.position.y : arena * 0.5;

      // View window in world meters
      const viewSpan = arena / zLvl;
      const halfSpan = viewSpan * 0.5;
      const viewMinX = zLvl <= 1.01 ? 0 : Math.max(0, Math.min(arena - viewSpan, focusX - halfSpan));
      const viewMinZ = zLvl <= 1.01 ? 0 : Math.max(0, Math.min(arena - viewSpan, focusZ - halfSpan));
      const scale = size / viewSpan;
      const toPxX = (wx: number) => (wx - viewMinX) * scale;
      const toPxZ = (wz: number) => (wz - viewMinZ) * scale;

      ctx.save();
      ctx.scale(dpr, dpr);

      if (shape === 'circle') {
        ctx.beginPath();
        ctx.arc(size * 0.5, size * 0.5, size * 0.5 - 1, 0, Math.PI * 2);
        ctx.clip();
      }

      // Draw Pulau Nawasena terrain slice
      const srcScale = mapBitmap.width / arena;
      ctx.drawImage(
        mapBitmap,
        viewMinX * srcScale,
        viewMinZ * srcScale,
        viewSpan * srcScale,
        viewSpan * srcScale,
        0,
        0,
        size,
        size,
      );

      // Subtle tactical grid
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.12)';
      ctx.lineWidth = 0.8;
      const gridStep = zLvl > 1.5 ? 250 : 500;
      const startGridX = Math.ceil(viewMinX / gridStep) * gridStep;
      const startGridZ = Math.ceil(viewMinZ / gridStep) * gridStep;
      for (let gx = startGridX; gx < viewMinX + viewSpan; gx += gridStep) {
        const px = toPxX(gx);
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, size);
        ctx.stroke();
      }
      for (let gz = startGridZ; gz < viewMinZ + viewSpan; gz += gridStep) {
        const pz = toPxZ(gz);
        ctx.beginPath();
        ctx.moveTo(0, pz);
        ctx.lineTo(size, pz);
        ctx.stroke();
      }

      if (showGridLabels) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
        cols.forEach((c, idx) => {
          ctx.fillText(c, (size / 8) * idx + 4, 11);
        });
      }

      // Danger / Storm Zone Red Tint outside Safe Zone (even-odd fill)
      ctx.save();
      ctx.fillStyle = eng.safeZone.stage === 'SHRINKING' ? 'rgba(220, 38, 38, 0.24)' : 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.arc(
        toPxX(eng.safeZone.currentCenter.x),
        toPxZ(eng.safeZone.currentCenter.y),
        Math.max(1, eng.safeZone.currentRadius * scale),
        0,
        Math.PI * 2,
        true,
      );
      ctx.fill('evenodd');
      ctx.restore();

      // 12 Pulau Nawasena Locations
      ctx.textBaseline = 'middle';
      for (const loc of NAWASENA_LOCATIONS) {
        const lx = toPxX(loc.center.x);
        const lz = toPxZ(loc.center.z);
        if (lx < -24 || lx > size + 24 || lz < -24 || lz > size + 24) continue;
        ctx.fillStyle = loc.color;
        ctx.beginPath();
        ctx.arc(lx, lz, showGridLabels ? 3.2 : 1.9, 0, Math.PI * 2);
        ctx.fill();

        if (showGridLabels || zLvl >= 2.2) {
          ctx.textAlign = 'center';
          ctx.font = showGridLabels ? '700 9px "Outfit", sans-serif' : '600 7.5px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = 'rgba(7, 11, 16, 0.85)';
          ctx.fillText(loc.name, lx + 0.6, lz - 6.5);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(loc.name, lx, lz - 7);
        }
      }

      // Next Target Safe Zone (white dashed)
      if (eng.safeZone.stage !== 'FINALIZED') {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = showGridLabels ? 1.8 : 1.25;
        ctx.beginPath();
        ctx.arc(
          toPxX(eng.safeZone.targetCenter.x),
          toPxZ(eng.safeZone.targetCenter.y),
          Math.max(1, eng.safeZone.targetRadius * scale),
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.restore();
      }

      // Current Safe Zone Circle (animated pulse during shrink)
      const pulse = eng.safeZone.stage === 'SHRINKING' ? 0.65 + 0.35 * Math.sin(performance.now() * 0.008) : 1;
      ctx.strokeStyle =
        eng.safeZone.stage === 'SHRINKING'
          ? `rgba(245, 183, 0, ${pulse})`
          : 'rgba(56, 189, 248, 0.92)';
      ctx.lineWidth = showGridLabels ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(
        toPxX(eng.safeZone.currentCenter.x),
        toPxZ(eng.safeZone.currentCenter.y),
        Math.max(1, eng.safeZone.currentRadius * scale),
        0,
        Math.PI * 2,
      );
      ctx.stroke();

      // Vehicles
      for (const v of dyn.vehicles) {
        const vx = toPxX(v.x);
        const vz = toPxZ(v.z);
        if (vx < -6 || vx > size + 6 || vz < -6 || vz > size + 6) continue;
        ctx.fillStyle = v.occupantPlayerId !== null ? '#F5B700' : '#E2E8F0';
        ctx.fillRect(vx - 2.2, vz - 1.5, 4.4, 3);
      }

      // Danger / Gunfire Blips (red pulsing dots)
      const now = performance.now();
      for (const blip of dyn.dangerBlips) {
        const bx = toPxX(blip.x);
        const bz = toPxZ(blip.z);
        if (bx < -8 || bx > size + 8 || bz < -8 || bz > size + 8) continue;
        const r = 3.2 + Math.sin(now * 0.015) * 1.1;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.92)';
        ctx.beginPath();
        ctx.arc(bx, bz, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(254, 202, 202, 0.9)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Airplane Flight Path & Plane Marker
      if (eng.airplane.isActive || eng.matchPhase === 'PREPARATION') {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(245, 183, 0, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(toPxX(eng.airplane.startPosition.x), toPxZ(eng.airplane.startPosition.y));
        ctx.lineTo(toPxX(eng.airplane.endPosition.x), toPxZ(eng.airplane.endPosition.y));
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#F5B700';
        ctx.beginPath();
        ctx.arc(
          toPxX(eng.airplane.currentPosition.x),
          toPxZ(eng.airplane.currentPosition.y),
          showGridLabels ? 5 : 3.6,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      // Squadmate Markers
      for (const sm of dyn.squadMarkers) {
        const sx = toPxX(sm.x);
        const sz = toPxZ(sm.z);
        if (sx < -6 || sx > size + 6 || sz < -6 || sz > size + 6) continue;
        ctx.fillStyle = sm.color;
        ctx.beginPath();
        ctx.arc(sx, sz, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#070B10';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Active Waypoint / Ping Pin
      if (dyn.activePin) {
        const px = toPxX(dyn.activePin.x);
        const pz = toPxZ(dyn.activePin.z);
        ctx.strokeStyle = '#F5B700';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, pz, showGridLabels ? 8 : 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(px, pz, showGridLabels ? 4 : 2.6, 0, Math.PI * 2);
        ctx.fill();

        if (human && human.state !== 'ELIMINATED') {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(245, 183, 0, 0.68)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(toPxX(human.position.x), toPxZ(human.position.y));
          ctx.lineTo(px, pz);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Local Player Directional Marker + Camera FOV Cone
      if (human && human.state !== 'ELIMINATED') {
        const hx = toPxX(human.position.x);
        const hy = toPxZ(human.position.y);

        // Camera FOV Cone (cyan translucent wedge like reference)
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(dyn.camYaw);
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, showGridLabels ? 32 : 28);
        grad.addColorStop(0, 'rgba(34, 211, 238, 0.42)');
        grad.addColorStop(1, 'rgba(34, 211, 238, 0.0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, showGridLabels ? 32 : 28, -Math.PI * 0.5 - 0.5, -Math.PI * 0.5 + 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Player Arrow
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(dyn.camYaw);
        const r = showGridLabels ? 6 : 4.5;
        ctx.fillStyle = '#22D3EE';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(-r * 0.72, r * 0.8);
        ctx.lineTo(0, r * 0.4);
        ctx.lineTo(r * 0.72, r * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#070B10';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // Guide line to safe zone when outside
        if (!eng.isInsideSafeZone(human.position)) {
          ctx.save();
          ctx.setLineDash([2, 3]);
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(toPxX(eng.safeZone.targetCenter.x), toPxZ(eng.safeZone.targetCenter.y));
          ctx.stroke();
          ctx.restore();
        }
      }

      // Circular Bezel + Cardinal N/E/S/W Markers
      if (shape === 'circle') {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(size * 0.5, size * 0.5, size * 0.5 - 1, 0, Math.PI * 2);
        ctx.stroke();

        if (showCardinalRing) {
          ctx.font = '700 9px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const cx = size * 0.5;
          const cy = size * 0.5;
          const drawDir = (label: string, x: number, y: number, color = '#F8FAFC') => {
            ctx.fillStyle = 'rgba(7,11,16,0.85)';
            ctx.fillText(label, x + 0.6, y + 0.6);
            ctx.fillStyle = color;
            ctx.fillText(label, x, y);
          };
          drawDir('N', cx, 9, '#F5B700');
          drawDir('S', cx, size - 9);
          drawDir('E', size - 9, cy);
          drawDir('W', 9, cy);
        }
      }

      ctx.restore();
    };

    render();
    const timer = window.setInterval(render, 120);
    return () => window.clearInterval(timer);
  }, [engineRef, size, shape, showGridLabels, showCardinalRing]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onPlacePin) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const nz = (e.clientY - rect.top) / rect.height;
    const arena = engineRef.current.config.arenaSizeMeters;
    const zLvl = Math.max(1, dynamicPropsRef.current.zoomLevel);
    const human = engineRef.current.getLocalHumanPlayer();
    const focusX = human ? human.position.x : arena * 0.5;
    const focusZ = human ? human.position.y : arena * 0.5;
    const viewSpan = arena / zLvl;
    const viewMinX = zLvl <= 1.01 ? 0 : Math.max(0, Math.min(arena - viewSpan, focusX - viewSpan * 0.5));
    const viewMinZ = zLvl <= 1.01 ? 0 : Math.max(0, Math.min(arena - viewSpan, focusZ - viewSpan * 0.5));
    onPlacePin(viewMinX + nx * viewSpan, viewMinZ + nz * viewSpan);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      style={{ width: size, height: size }}
      className={`block ${shape === 'circle' ? 'rounded-full' : ''} ${onPlacePin ? 'cursor-crosshair' : ''} ${className}`}
      aria-label={showGridLabels ? 'Full Tactical Arena Map' : 'Arena Minimap'}
    />
  );
}
