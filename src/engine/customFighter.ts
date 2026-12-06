import { CustomFighterSpec, WeaponArchetype } from './types';

export const DEFAULT_CUSTOM_FIGHTER: CustomFighterSpec = {
  name: 'SUMI-RONIN',
  katakana: 'スミロウニン',
  weaponType: 'sabre',
  stanceWidthScale: 1.08,
  torsoLeanDeg: 22,
  cogHeightRatio: 0.96,
  limbBulkScale: 1.0,
  bobSpeed: 0.08,
  inkTone: 'light',
  accentColor: '#C8232C',
  styleSummary: 'Balanced sketch stance · Curved blade · Adaptive footwork',
};

function sanitizeFighterName(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9\s_-]/g, ' ').trim();
  const clean = base.replace(/[_-]+/g, ' ').trim().slice(0, 14).toUpperCase();
  return clean || 'INK RONIN';
}

/**
 * Analyzes an uploaded hand-drawn character sketch image on an offscreen canvas
 * to derive silhouette proportions, center-of-gravity, ink density, and weapon archetype.
 */
export async function analyzeCustomSketchImage(file: File): Promise<CustomFighterSpec> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image format'));
    el.src = dataUrl;
  });

  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) {
    return { ...DEFAULT_CUSTOM_FIGHTER, name: sanitizeFighterName(file.name) };
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  const scale = Math.min(size / img.width, size / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (size - dw) * 0.5, (size - dh) * 0.5, dw, dh);

  const pixels = ctx.getImageData(0, 0, size, size).data;

  let minX = size;
  let maxX = 0;
  let minY = size;
  let maxY = 0;
  let inkCount = 0;
  let darkInkCount = 0;
  let sumX = 0;
  let sumY = 0;
  let upperInk = 0;
  let lowerInk = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const lum = (pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114);
      const alpha = pixels[idx + 3];
      if (alpha > 40 && lum < 210) {
        inkCount++;
        if (lum < 95) darkInkCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumX += x;
        sumY += y;
        if (y < size * 0.45) upperInk++;
        else lowerInk++;
      }
    }
  }

  if (inkCount < 25) {
    return {
      ...DEFAULT_CUSTOM_FIGHTER,
      name: sanitizeFighterName(file.name),
      katakana: 'カゲムシャ',
    };
  }

  const bboxW = Math.max(12, maxX - minX + 1);
  const bboxH = Math.max(16, maxY - minY + 1);
  const aspect = bboxW / bboxH; // wide > 0.8, tall < 0.55
  const centroidX = sumX / inkCount;
  const centroidY = sumY / inkCount;
  const normCogY = (centroidY - minY) / bboxH; // smaller = top-heavy, larger = low stance
  const fillDensity = inkCount / (bboxW * bboxH);
  const darkRatio = darkInkCount / inkCount;

  // Determine weapon archetype from silhouette distribution
  let weaponType: WeaponArchetype = 'sabre';
  if (upperInk > lowerInk * 1.15 && aspect > 0.72) {
    weaponType = 'scythe';
  } else if (bboxH > bboxW * 1.65 && fillDensity < 0.22) {
    weaponType = 'naginata';
  } else if (fillDensity > 0.34 || darkRatio > 0.72) {
    weaponType = 'odachi';
  }

  const stanceWidthScale = Math.max(0.84, Math.min(1.32, 0.8 + aspect * 0.52));
  const cogHeightRatio = Math.max(0.78, Math.min(1.18, 1.24 - normCogY * 0.65));
  const torsoLeanDeg = Math.max(-6, Math.min(34, Math.round(((centroidX - (minX + bboxW * 0.5)) / bboxW) * 65 + (aspect > 0.75 ? 18 : 8))));
  const limbBulkScale = Math.max(0.86, Math.min(1.26, 0.84 + fillDensity * 0.9));
  const bobSpeed = Math.max(0.052, Math.min(0.105, 0.108 - limbBulkScale * 0.036));
  const inkTone: 'light' | 'charcoal' = darkRatio > 0.65 ? 'charcoal' : 'light';

  const styleParts: string[] = [];
  styleParts.push(stanceWidthScale > 1.1 ? 'Wide stance' : stanceWidthScale < 0.92 ? 'Narrow poise' : 'Balanced footing');
  styleParts.push(torsoLeanDeg > 16 ? 'Forward rush lean' : 'Upright guard');
  styleParts.push(
    weaponType === 'scythe'
      ? 'Crescent Scythe'
      : weaponType === 'naginata'
        ? 'Gale Naginata'
        : weaponType === 'odachi'
          ? 'Heavy Odachi'
          : 'Curved Sabre'
  );

  return {
    name: sanitizeFighterName(file.name),
    katakana: 'カスタム影武者',
    weaponType,
    stanceWidthScale: Number(stanceWidthScale.toFixed(2)),
    torsoLeanDeg,
    cogHeightRatio: Number(cogHeightRatio.toFixed(2)),
    limbBulkScale: Number(limbBulkScale.toFixed(2)),
    bobSpeed: Number(bobSpeed.toFixed(3)),
    inkTone,
    accentColor: inkTone === 'charcoal' ? '#3B82F6' : '#C8232C',
    styleSummary: styleParts.join(' · '),
  };
}
