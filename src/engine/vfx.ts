import { FighterId, FighterRuntime, InkParticle, SmearPoint } from './types';

export interface TrailPalette {
  outerInk: string;
  midAccent: string;
  innerCore: string;
  inkOutline: boolean;
}

export function getFighterTrailPalette(f: FighterRuntime): TrailPalette {
  const vfx = f.cosmetics?.specialVfx ?? 'sumi_brush';
  if (vfx === 'gold_leaf_arc') {
    return {
      outerInk: 'rgba(13, 13, 15, 0.92)',
      midAccent: 'rgba(245, 158, 11, 0.9)',
      innerCore: '#FEF3C7',
      inkOutline: true,
    };
  }
  if (vfx === 'blood_moon_flare') {
    return {
      outerInk: 'rgba(42, 8, 16, 0.94)',
      midAccent: 'rgba(220, 38, 38, 0.92)',
      innerCore: '#FEE2E2',
      inkOutline: true,
    };
  }

  switch (f.id) {
    case 'kuroblade':
      return {
        outerInk: 'rgba(13, 13, 15, 0.94)',
        midAccent: 'rgba(200, 35, 44, 0.92)',
        innerCore: '#FDFBF7',
        inkOutline: true,
      };
    case 'onikaze':
      return {
        outerInk: 'rgba(16, 20, 24, 0.9)',
        midAccent: 'rgba(200, 35, 44, 0.84)',
        innerCore: '#F4EFE6',
        inkOutline: true,
      };
    case 'kagero':
      return {
        outerInk: 'rgba(13, 13, 15, 0.96)',
        midAccent: 'rgba(120, 113, 108, 0.88)',
        innerCore: '#EFECE4',
        inkOutline: true,
      };
    case 'grimveil':
      return {
        outerInk: 'rgba(13, 13, 15, 0.95)',
        midAccent: 'rgba(107, 33, 168, 0.78)',
        innerCore: '#EFECE4',
        inkOutline: true,
      };
    case 'sledge':
      return {
        outerInk: 'rgba(24, 22, 20, 0.95)',
        midAccent: 'rgba(217, 119, 6, 0.88)',
        innerCore: '#FEF3C7',
        inkOutline: true,
      };
    case 'ignis':
      return {
        outerInk: 'rgba(154, 52, 18, 0.92)',
        midAccent: 'rgba(249, 115, 22, 0.94)',
        innerCore: '#FEF08A',
        inkOutline: false,
      };
    case 'caliber':
      return {
        outerInk: 'rgba(15, 23, 42, 0.92)',
        midAccent: 'rgba(59, 130, 246, 0.92)',
        innerCore: '#EFF6FF',
        inkOutline: true,
      };
    case 'kard':
      return {
        outerInk: 'rgba(13, 13, 15, 0.9)',
        midAccent: 'rgba(200, 35, 44, 0.86)',
        innerCore: '#FAF7F0',
        inkOutline: true,
      };
    default:
      return {
        outerInk: 'rgba(13, 13, 15, 0.92)',
        midAccent: f.customSpec?.accentColor ?? 'rgba(200, 35, 44, 0.88)',
        innerCore: '#FDFBF7',
        inkOutline: true,
      };
  }
}

export function drawSplineSmearTrail(
  ctx: CanvasRenderingContext2D,
  pts: SmearPoint[],
  palette: TrailPalette,
  isHeavy: boolean,
  isSuper: boolean,
  opacityScale = 1
): void {
  if (pts.length < 2) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacityScale));

  const traceSmoothRibbon = (outerBias: number, innerBiasStart: number, innerBiasEnd: number) => {
    ctx.beginPath();
    const ox0 = pts[0].baseX + (pts[0].tipX - pts[0].baseX) * outerBias;
    const oy0 = pts[0].baseY + (pts[0].tipY - pts[0].baseY) * outerBias;
    ctx.moveTo(ox0, oy0);

    for (let i = 1; i < pts.length; i++) {
      const prevX = pts[i - 1].baseX + (pts[i - 1].tipX - pts[i - 1].baseX) * outerBias;
      const prevY = pts[i - 1].baseY + (pts[i - 1].tipY - pts[i - 1].baseY) * outerBias;
      const currX = pts[i].baseX + (pts[i].tipX - pts[i].baseX) * outerBias;
      const currY = pts[i].baseY + (pts[i].tipY - pts[i].baseY) * outerBias;
      const midX = (prevX + currX) * 0.5;
      const midY = (prevY + currY) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
      if (i === pts.length - 1) ctx.lineTo(currX, currY);
    }

    for (let i = pts.length - 1; i >= 0; i--) {
      const t = i / (pts.length - 1);
      const frac = innerBiasStart + (innerBiasEnd - innerBiasStart) * t;
      const ix = pts[i].baseX + (pts[i].tipX - pts[i].baseX) * frac;
      const iy = pts[i].baseY + (pts[i].tipY - pts[i].baseY) * frac;
      if (i === pts.length - 1) {
        ctx.lineTo(ix, iy);
      } else {
        const nt = (i + 1) / (pts.length - 1);
        const nFrac = innerBiasStart + (innerBiasEnd - innerBiasStart) * nt;
        const nx = pts[i + 1].baseX + (pts[i + 1].tipX - pts[i + 1].baseX) * nFrac;
        const ny = pts[i + 1].baseY + (pts[i + 1].tipY - pts[i + 1].baseY) * nFrac;
        ctx.quadraticCurveTo(nx, ny, (nx + ix) * 0.5, (ny + iy) * 0.5);
        if (i === 0) ctx.lineTo(ix, iy);
      }
    }
    ctx.closePath();
  };

  // Layer 1: Outer bold sumi-ink brush sweep
  traceSmoothRibbon(1.03, 0.96, 0.16);
  ctx.fillStyle = palette.outerInk;
  ctx.fill();

  if (palette.inkOutline) {
    ctx.strokeStyle = 'rgba(13, 13, 15, 0.72)';
    ctx.lineWidth = isSuper ? 1.8 : 1.1;
    ctx.stroke();
  }

  // Layer 2: Signature fighter chromatic flare band
  if (isHeavy || isSuper || pts.length >= 3) {
    traceSmoothRibbon(0.98, 0.88, 0.52);
    ctx.fillStyle = palette.midAccent;
    ctx.fill();
  }

  // Layer 3: Razor-sharp paper-white cutting edge
  traceSmoothRibbon(0.95, 0.84, 0.62);
  ctx.fillStyle = palette.innerCore;
  ctx.fill();

  ctx.restore();
}

export function spawnSlashArc(
  particles: InkParticle[],
  x: number,
  y: number,
  angle: number,
  sweepAngle: number,
  radius: number,
  color: string,
  accentColor: string,
  thickness = 10,
  life = 11
): void {
  particles.push({
    x,
    y,
    vx: Math.cos(angle) * 1.4,
    vy: Math.sin(angle) * 1.4,
    size: radius,
    life,
    maxLife: life,
    color,
    accentColor,
    kind: 'slash_arc',
    angle,
    sweepAngle,
    length: thickness,
  });
}

export function spawnGroundCracks(
  particles: InkParticle[],
  x: number,
  y: number,
  spreadWidth: number,
  accentColor = '#C8232C',
  life = 28
): void {
  particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    size: spreadWidth,
    life,
    maxLife: life,
    color: '#0D0D0F',
    accentColor,
    kind: 'ground_crack',
    seed: Math.floor(Math.random() * 1000),
  });
}

export function spawnDustCloud(
  particles: InkParticle[],
  x: number,
  y: number,
  dir: number,
  count = 5,
  scale = 1
): void {
  for (let i = 0; i < count; i++) {
    const spread = (i / Math.max(1, count - 1) - 0.5) * 1.1;
    particles.push({
      x: x + spread * 14 * scale,
      y: y - 4 - Math.random() * 6,
      vx: dir * (1.2 + Math.random() * 2.2) * scale + spread * 1.6,
      vy: -0.7 - Math.random() * 1.4,
      size: (8 + Math.random() * 7) * scale,
      life: 16 + Math.floor(Math.random() * 8),
      maxLife: 24,
      color: '#EFECE4',
      accentColor: '#0D0D0F',
      kind: 'dust_cloud',
    });
  }
}

export function spawnDistortionRing(
  particles: InkParticle[],
  x: number,
  y: number,
  radius: number,
  accentColor = '#C8232C',
  life = 16
): void {
  particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    size: radius,
    life,
    maxLife: life,
    color: '#0D0D0F',
    accentColor,
    kind: 'distortion_ring',
  });
}

export function spawnFlamePlume(
  particles: InkParticle[],
  x: number,
  y: number,
  vx: number,
  vy: number,
  count = 6,
  scale = 1
): void {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 16 * scale,
      y: y + (Math.random() - 0.5) * 12 * scale,
      vx: vx + (Math.random() - 0.5) * 2.4,
      vy: vy - 1.2 - Math.random() * 2.6,
      size: (9 + Math.random() * 7) * scale,
      life: 14 + Math.floor(Math.random() * 8),
      maxLife: 22,
      color: '#F97316',
      accentColor: '#FEF08A',
      kind: 'flame_plume',
      angle: Math.atan2(vy - 2, vx) + (Math.random() - 0.5) * 0.4,
    });
  }
}

export function spawnMuzzleFlash(
  particles: InkParticle[],
  x: number,
  y: number,
  angle: number,
  length = 42,
  accentColor = '#3B82F6',
  life = 9
): void {
  particles.push({
    x,
    y,
    vx: Math.cos(angle) * 2.5,
    vy: Math.sin(angle) * 2.5,
    size: 16,
    life,
    maxLife: life,
    color: '#FAF7F0',
    accentColor,
    kind: 'muzzle_flash',
    angle,
    length,
  });
}

export function spawnCardShard(
  particles: InkParticle[],
  x: number,
  y: number,
  vx: number,
  vy: number,
  rank: string,
  suit: string,
  isRed: boolean,
  life = 22
): void {
  particles.push({
    x,
    y,
    vx,
    vy,
    size: 13,
    life,
    maxLife: life,
    color: '#FAF7F0',
    accentColor: isRed ? '#C8232C' : '#0D0D0F',
    kind: 'card_shard',
    angle: Math.atan2(vy, vx),
    rank,
    suit,
  });
}

export function spawnSpeedStreaks(
  particles: InkParticle[],
  x: number,
  y: number,
  angle: number,
  count = 6,
  length = 85,
  color = '#0D0D0F'
): void {
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  for (let i = 0; i < count; i++) {
    const offset = (i / Math.max(1, count - 1) - 0.5) * 64;
    particles.push({
      x: x + perpX * offset,
      y: y + perpY * offset,
      vx: Math.cos(angle) * 4.2,
      vy: Math.sin(angle) * 4.2,
      size: 2.2 + (i % 2) * 1.2,
      life: 10,
      maxLife: 10,
      color,
      kind: 'speed_streak',
      angle,
      length: length * (0.7 + (i % 3) * 0.2),
    });
  }
}

export function drawExtendedVfxParticle(ctx: CanvasRenderingContext2D, p: InkParticle): boolean {
  const alpha = Math.max(0, p.life / Math.max(1, p.maxLife));
  const prog = 1 - alpha;

  switch (p.kind) {
    case 'slash_arc': {
      const ang = p.angle ?? 0;
      const sweep = p.sweepAngle ?? 1.4;
      const rad = p.size * (0.85 + prog * 0.28);
      const thick = (p.length ?? 10) * alpha;
      const a0 = ang - sweep * 0.5;
      const a1 = ang + sweep * 0.5;
      const aMid = ang;

      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, rad + thick * 0.4, a0, a1);
      ctx.quadraticCurveTo(
        Math.cos(aMid) * (rad - thick * 1.05),
        Math.sin(aMid) * (rad - thick * 1.05),
        Math.cos(a0) * (rad + thick * 0.4),
        Math.sin(a0) * (rad + thick * 0.4)
      );
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = p.accentColor ?? '#C8232C';
      ctx.lineWidth = Math.max(1.5, thick * 0.36);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, rad + thick * 0.12, a0 + 0.12, a1 - 0.12);
      ctx.stroke();

      ctx.strokeStyle = '#FAF7F0';
      ctx.lineWidth = Math.max(1, thick * 0.18);
      ctx.beginPath();
      ctx.arc(0, 0, rad + thick * 0.2, a0 + 0.22, a1 - 0.22);
      ctx.stroke();
      return true;
    }

    case 'ground_crack': {
      const span = p.size;
      const seed = p.seed ?? 17;
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let b = -2; b <= 2; b++) {
        const dir = b === 0 ? 1 : Math.sign(b);
        const branchLen = span * (0.35 + (Math.abs(b) === 1 ? 0.45 : 0.25));
        ctx.lineWidth = (3.4 - Math.abs(b) * 0.6) * alpha;
        ctx.beginPath();
        ctx.moveTo(b * 8, 0);
        const mx = b * 8 + dir * branchLen * 0.48;
        const my = 4 + ((seed + b * 13) % 7);
        const ex = b * 8 + dir * branchLen;
        const ey = 2 + ((seed + b * 29) % 10);
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Highlight fissure edge
        ctx.strokeStyle = p.accentColor ?? '#C8232C';
        ctx.lineWidth = 1.2 * alpha;
        ctx.beginPath();
        ctx.moveTo(b * 8, -1);
        ctx.lineTo(mx, my - 1.2);
        ctx.stroke();
        ctx.strokeStyle = '#0D0D0F';
      }
      return true;
    }

    case 'dust_cloud': {
      const rad = p.size * (0.7 + prog * 0.65);
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.accentColor ?? '#0D0D0F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-rad * 0.35, 2, rad * 0.65, 0, Math.PI * 2);
      ctx.arc(rad * 0.32, 1, rad * 0.58, 0, Math.PI * 2);
      ctx.arc(0, -rad * 0.28, rad * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -rad * 0.15, rad * 0.78, Math.PI * 0.9, Math.PI * 2.1);
      ctx.stroke();
      return true;
    }

    case 'distortion_ring': {
      const r = p.size * (0.35 + prog * 0.9);
      ctx.translate(p.x, p.y);
      // Chromatic split outer arcs
      ctx.strokeStyle = p.accentColor ?? '#C8232C';
      ctx.lineWidth = 3.2 * alpha;
      ctx.beginPath();
      ctx.arc(-3, 0, r + 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(6, 182, 212, 0.72)';
      ctx.lineWidth = 2.6 * alpha;
      ctx.beginPath();
      ctx.arc(3, 0, r - 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FAF7F0';
      ctx.lineWidth = 2.0 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      return true;
    }

    case 'flame_plume': {
      const h = p.size * (1.25 - prog * 0.35);
      const w = h * 0.56;
      ctx.translate(p.x, p.y);
      ctx.rotate((p.angle ?? -Math.PI * 0.5) + Math.PI * 0.5);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.quadraticCurveTo(w, -h * 0.2, w * 0.55, h * 0.45);
      ctx.quadraticCurveTo(0, h * 0.7, -w * 0.55, h * 0.45);
      ctx.quadraticCurveTo(-w, -h * 0.2, 0, -h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.accentColor ?? '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(0, h * 0.1, w * 0.32, h * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }

    case 'muzzle_flash': {
      const len = (p.length ?? 40) * (0.65 + alpha * 0.55);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? 0);

      // Sharp azure/crimson ink blast star
      ctx.fillStyle = p.accentColor ?? '#3B82F6';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len * 0.35, -14 * alpha);
      ctx.lineTo(len * 0.24, -4 * alpha);
      ctx.lineTo(len, 0);
      ctx.lineTo(len * 0.24, 4 * alpha);
      ctx.lineTo(len * 0.35, 14 * alpha);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FAF7F0';
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(len * 0.68, -3 * alpha);
      ctx.lineTo(len * 0.82, 0);
      ctx.lineTo(len * 0.68, 3 * alpha);
      ctx.closePath();
      ctx.fill();
      return true;
    }

    case 'card_shard': {
      ctx.translate(p.x, p.y);
      ctx.rotate((p.angle ?? 0) + prog * 5.2);
      const w = 13;
      const h = 18;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);

      ctx.fillStyle = p.accentColor ?? '#C8232C';
      ctx.font = '800 6.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(p.rank ?? 'A', -w * 0.38, -h * 0.14);
      ctx.font = '700 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.suit ?? '♠', 0, 5);
      return true;
    }

    case 'speed_streak': {
      const len = (p.length ?? 80) * alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? 0);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * alpha;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, 0);
      ctx.lineTo(len * 0.5, 0);
      ctx.stroke();
      return true;
    }

    default:
      return false;
  }
}

export function getSuperBannerAccent(
  id: FighterId,
  customSpec?: { weaponType?: string; accentColor?: string } | null
): { primary: string; secondary: string; bgAlpha: string } {
  let effectiveId = id;
  if (id === 'custom' && customSpec?.weaponType) {
    switch (customSpec.weaponType) {
      case 'scythe':
        effectiveId = 'grimveil';
        break;
      case 'naginata':
        effectiveId = 'onikaze';
        break;
      case 'odachi':
        effectiveId = 'kagero';
        break;
      case 'cards':
        effectiveId = 'kard';
        break;
      case 'gauntlets':
        effectiveId = 'ignis';
        break;
      case 'gun':
        effectiveId = 'caliber';
        break;
      case 'sledge':
        effectiveId = 'sledge';
        break;
      default:
        effectiveId = 'kuroblade';
        break;
    }
  }
  switch (effectiveId) {
    case 'kuroblade':
      return { primary: '#C8232C', secondary: '#FAF7F0', bgAlpha: 'rgba(13, 13, 15, 0.88)' };
    case 'onikaze':
      return { primary: '#C8232C', secondary: '#93C5FD', bgAlpha: 'rgba(15, 20, 24, 0.85)' };
    case 'kagero':
      return { primary: '#D97706', secondary: '#EFECE4', bgAlpha: 'rgba(18, 16, 14, 0.90)' };
    case 'grimveil':
      return { primary: '#9333EA', secondary: '#EFECE4', bgAlpha: 'rgba(10, 8, 14, 0.92)' };
    case 'sledge':
      return { primary: '#F59E0B', secondary: '#DC2626', bgAlpha: 'rgba(20, 17, 15, 0.88)' };
    case 'ignis':
      return { primary: '#F97316', secondary: '#FDE047', bgAlpha: 'rgba(24, 10, 6, 0.88)' };
    case 'caliber':
      return { primary: '#3B82F6', secondary: '#EFF6FF', bgAlpha: 'rgba(10, 15, 28, 0.88)' };
    case 'kard':
      return { primary: '#C8232C', secondary: '#F59E0B', bgAlpha: 'rgba(16, 12, 16, 0.86)' };
    default:
      return {
        primary: customSpec?.accentColor ?? '#C8232C',
        secondary: '#FAF7F0',
        bgAlpha: 'rgba(13, 13, 15, 0.86)',
      };
  }
}
