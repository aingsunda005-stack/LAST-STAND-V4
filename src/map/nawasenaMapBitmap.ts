import {
  CRYSTAL_LAKE_CENTER,
  CRYSTAL_LAKE_RADIUS,
  groundHeightAt,
  MAP_SIZE_METERS,
  NAWASENA_BRIDGES,
  NAWASENA_ROADS,
  WATER_LEVEL_Y,
} from './nawasenaConfig';

let cachedMapBitmap: HTMLCanvasElement | null = null;

export function getNawasenaMapBitmap(): HTMLCanvasElement {
  if (cachedMapBitmap) return cachedMapBitmap;

  const res = 400;
  const canvas = document.createElement('canvas');
  canvas.width = res;
  canvas.height = res;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(res, res);
  const data = img.data;

  const step = MAP_SIZE_METERS / res;
  for (let py = 0; py < res; py++) {
    const wz = (py + 0.5) * step;
    for (let px = 0; px < res; px++) {
      const wx = (px + 0.5) * step;
      const h = groundHeightAt(wx, wz);
      const idx = (py * res + px) * 4;

      if (h < WATER_LEVEL_Y) {
        const depth = Math.min(1, (WATER_LEVEL_Y - h) / 6);
        data[idx] = Math.round(14 - depth * 6);
        data[idx + 1] = Math.round(52 - depth * 22);
        data[idx + 2] = Math.round(88 - depth * 30);
        data[idx + 3] = 255;
      } else if (h < WATER_LEVEL_Y + 2.4) {
        // Beach sand
        data[idx] = 178;
        data[idx + 1] = 152;
        data[idx + 2] = 104;
        data[idx + 3] = 255;
      } else {
        const inCity = Math.hypot(wx - 1320, wz - 1450) < 380;
        const inHarbor = Math.hypot(wx - 3050, wz - 3250) < 360;
        const inAirport = Math.hypot(wx - 1720, wz - 3240) < 380;
        const inFactory = Math.hypot(wx - 3280, wz - 2140) < 320;
        const inCanyon = Math.hypot(wx - 680, wz - 1680) < 420;
        const inIron = Math.hypot(wx - 2460, wz - 1660) < 320;

        if (h > 64) {
          // Frost Peak snow
          data[idx] = 216;
          data[idx + 1] = 226;
          data[idx + 2] = 238;
        } else if (h > 36) {
          // Alpine granite
          data[idx] = 104;
          data[idx + 1] = 114;
          data[idx + 2] = 128;
        } else if (inCanyon) {
          data[idx] = 152;
          data[idx + 1] = 74;
          data[idx + 2] = 52;
        } else if (inCity || inHarbor || inAirport || inFactory || inIron) {
          data[idx] = 70;
          data[idx + 1] = 84;
          data[idx + 2] = 96;
        } else {
          // Lush tropical jungle & meadow shaded by elevation
          const shade = Math.min(1, h / 35);
          data[idx] = Math.round(34 + shade * 24);
          data[idx + 1] = Math.round(78 + shade * 22);
          data[idx + 2] = Math.round(48 + shade * 16);
        }
        data[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  const scale = res / MAP_SIZE_METERS;

  // Crystal Lake highlight
  ctx.fillStyle = 'rgba(20, 128, 168, 0.55)';
  ctx.beginPath();
  ctx.arc(CRYSTAL_LAKE_CENTER.x * scale, CRYSTAL_LAKE_CENTER.z * scale, CRYSTAL_LAKE_RADIUS * scale * 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Road network
  for (const road of NAWASENA_ROADS) {
    ctx.beginPath();
    road.points.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x * scale, pt.z * scale);
      else ctx.lineTo(pt.x * scale, pt.z * scale);
    });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle =
      road.kind === 'runway'
        ? '#CBD5E1'
        : road.kind === 'main'
          ? 'rgba(226, 232, 240, 0.72)'
          : road.kind === 'mountain'
            ? 'rgba(148, 163, 184, 0.65)'
            : 'rgba(217, 179, 122, 0.55)';
    ctx.lineWidth = Math.max(1.2, road.width * scale);
    ctx.stroke();
  }

  // Bridges
  for (const br of NAWASENA_BRIDGES) {
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect((br.cx - br.length * 0.5) * scale, (br.cz - br.width * 0.5) * scale, br.length * scale, br.width * scale);
  }

  cachedMapBitmap = canvas;
  return canvas;
}
