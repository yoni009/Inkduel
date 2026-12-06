import { CustomFighterSpec, FighterId } from './types';

export type PodiumMood = 'select' | 'victory' | 'defeat';

export function getFighterPodiumPalette(
  id: FighterId,
  customSpec?: CustomFighterSpec
): { primary: string; secondary: string; inkDark: string } {
  switch (id) {
    case 'kuroblade':
      return { primary: '#C8232C', secondary: '#FAF7F0', inkDark: '#0D0D0F' };
    case 'grimveil':
      return { primary: '#6D28D9', secondary: '#C4B5FD', inkDark: '#0F0B1A' };
    case 'onikaze':
      return { primary: '#DC2626', secondary: '#FDE68A', inkDark: '#141112' };
    case 'kagero':
      return { primary: '#D97706', secondary: '#FDE68A', inkDark: '#16120D' };
    case 'kard':
      return { primary: '#E11D48', secondary: '#F5F3EE', inkDark: '#141114' };
    case 'ignis':
      return { primary: '#EA580C', secondary: '#FDBA74', inkDark: '#1A0F0A' };
    case 'caliber':
      return { primary: '#2563EB', secondary: '#93C5FD', inkDark: '#0C1426' };
    case 'sledge':
      return { primary: '#B91C1C', secondary: '#F59E0B', inkDark: '#161312' };
    case 'custom':
    default:
      return {
        primary: customSpec?.accentColor ?? '#C8232C',
        secondary: '#FAF7F0',
        inkDark: '#0D0D0F',
      };
  }
}

/**
 * Custom Japanese manga tiered stone-and-lacquer presentation podium.
 * Drawn in local fighter showcase coordinates where (0, 0) is foot contact level.
 */
export function drawPodiumBackdropLayer(
  ctx: CanvasRenderingContext2D,
  id: FighterId,
  facing: 1 | -1,
  slotAccent: string,
  timeSec: number,
  mood: PodiumMood,
  enterProgress: number,
  customSpec?: CustomFighterSpec
): void {
  const pal = getFighterPodiumPalette(id, customSpec);
  const effectiveAccent = mood === 'defeat' ? '#57534E' : pal.primary;
  const effectiveSecondary = mood === 'defeat' ? '#A8A29E' : pal.secondary;

  ctx.save();

  // 1. Subtle Atmospheric Backdrop Halo (hand-inked arch & directional wash — not a flat circle)
  const auraAlpha = mood === 'victory' ? 0.24 : mood === 'defeat' ? 0.08 : 0.16;
  const backGrad = ctx.createRadialGradient(0, -68, 8, 0, -64, 112);
  backGrad.addColorStop(0, mood === 'defeat' ? 'rgba(41, 37, 36, 0.22)' : `${effectiveAccent}32`);
  backGrad.addColorStop(0.6, mood === 'defeat' ? 'rgba(28, 25, 23, 0.08)' : 'rgba(244, 239, 230, 0.12)');
  backGrad.addColorStop(1, 'rgba(13, 13, 15, 0)');
  ctx.fillStyle = backGrad;
  ctx.beginPath();
  ctx.ellipse(0, -62, 98, 84, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted Tori-inspired ink arch line behind fighter
  ctx.save();
  ctx.globalAlpha = mood === 'defeat' ? 0.28 : 0.65;
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -54, 72, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  ctx.strokeStyle = effectiveAccent;
  ctx.globalAlpha = mood === 'defeat' ? 0.2 : 0.72;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -54, 77, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.restore();

  // 2. Character-Specific Presentation Effects (behind character)
  if (mood !== 'defeat') {
    drawCharacterAuraBehind(ctx, id, facing, effectiveAccent, effectiveSecondary, timeSec, mood, enterProgress);
  } else {
    // Cool subdued ash haze & falling embers on defeat
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#44403C';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) {
      const x = -56 + i * 36;
      const y = -82 + Math.sin(timeSec * 1.1 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 22);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Tiered 2.5D Japanese Stone & Lacquer Podium Platform
  // Upper stone bevel slab
  ctx.save();
  // Soft drop shadow beneath entire tiered dais
  const underShadow = ctx.createRadialGradient(0, 17, 14, 0, 17, 94);
  underShadow.addColorStop(0, 'rgba(13, 13, 15, 0.52)');
  underShadow.addColorStop(0.65, 'rgba(13, 13, 15, 0.22)');
  underShadow.addColorStop(1, 'rgba(13, 13, 15, 0)');
  ctx.fillStyle = underShadow;
  ctx.beginPath();
  ctx.ellipse(0, 17, 94, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lower tier pedestal plinth
  ctx.fillStyle = '#181617';
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-78, 8);
  ctx.lineTo(78, 8);
  ctx.lineTo(88, 17);
  ctx.lineTo(54, 24);
  ctx.lineTo(-54, 24);
  ctx.lineTo(-88, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lacquer crimson/slot trim band between lower plinth & upper slab
  ctx.fillStyle = mood === 'defeat' ? '#57534E' : slotAccent;
  ctx.fillRect(-74, 6, 148, 3.2);

  // Upper chamfered octagonal stone deck (top plane in warm slate-washi contrast)
  const topGrad = ctx.createLinearGradient(0, -10, 0, 12);
  topGrad.addColorStop(0, '#E5DFD2');
  topGrad.addColorStop(0.55, '#CFC7B7');
  topGrad.addColorStop(1, '#A69D8E');
  ctx.fillStyle = topGrad;
  ctx.strokeStyle = '#0D0D0F';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-64, -7);
  ctx.lineTo(64, -7);
  ctx.lineTo(78, 3);
  ctx.lineTo(50, 11);
  ctx.lineTo(-50, 11);
  ctx.lineTo(-78, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front stone fascia bevel
  ctx.fillStyle = '#2B2825';
  ctx.beginPath();
  ctx.moveTo(-78, 3);
  ctx.lineTo(-50, 11);
  ctx.lineTo(50, 11);
  ctx.lineTo(78, 3);
  ctx.lineTo(76, 8);
  ctx.lineTo(49, 15.5);
  ctx.lineTo(-49, 15.5);
  ctx.lineTo(-76, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stone hatching & subtle key rim highlight on podium deck
  ctx.strokeStyle = 'rgba(255, 252, 245, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-58, -5.5);
  ctx.lineTo(58, -5.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(13, 13, 15, 0.25)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-46, -1.5);
  ctx.lineTo(46, -1.5);
  ctx.moveTo(-56, 3.5);
  ctx.lineTo(56, 3.5);
  ctx.stroke();

  // Engraved hanko corner brackets
  ctx.strokeStyle = mood === 'defeat' ? 'rgba(68, 64, 60, 0.45)' : effectiveAccent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-48, -3);
  ctx.lineTo(-56, 2.5);
  ctx.lineTo(-42, 7.5);
  ctx.moveTo(48, -3);
  ctx.lineTo(56, 2.5);
  ctx.lineTo(42, 7.5);
  ctx.stroke();

  // 4. Dedicated Foot Contact Ground Shadow
  const contactAO = ctx.createRadialGradient(0, 1.5, 3, 0, 1.5, 42);
  contactAO.addColorStop(0, 'rgba(13, 13, 15, 0.68)');
  contactAO.addColorStop(0.55, 'rgba(13, 13, 15, 0.3)');
  contactAO.addColorStop(1, 'rgba(13, 13, 15, 0)');
  ctx.fillStyle = contactAO;
  ctx.beginPath();
  ctx.ellipse(0, 1.5, 42, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle ink meridian accent streak below feet (anchored to podium bevel, not a generic ring)
  ctx.globalAlpha = auraAlpha + 0.45;
  ctx.strokeStyle = effectiveAccent;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, 4.5);
  ctx.quadraticCurveTo(0, 7.5, 34, 4.5);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

export function drawPodiumForegroundAccents(
  ctx: CanvasRenderingContext2D,
  id: FighterId,
  facing: 1 | -1,
  timeSec: number,
  mood: PodiumMood,
  customSpec?: CustomFighterSpec
): void {
  if (mood === 'defeat') return;
  const pal = getFighterPodiumPalette(id, customSpec);
  ctx.save();

  if (mood === 'victory') {
    // Crisp celebratory rim sparkles drifting upward along outer edges
    for (let i = 0; i < 6; i++) {
      const frac = (timeSec * 0.48 + i * 0.17) % 1;
      const sx = Math.sin(i * 2.1 + timeSec * 1.4) * 58;
      const sy = -10 - frac * 110;
      const alpha = (1 - frac) * 0.72;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 2 === 0 ? pal.primary : '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4);
      ctx.lineTo(sx + 2.5, sy);
      ctx.lineTo(sx, sy + 4);
      ctx.lineTo(sx - 2.5, sy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Subtle foreground ink motes specific to fighter silhouette
  if (id === 'kard') {
    for (let c = 0; c < 3; c++) {
      const ang = timeSec * 1.35 + c * 2.09;
      const cx = Math.cos(ang) * 54;
      const cy = -54 + Math.sin(ang * 1.4) * 14;
      if (Math.sin(ang) > -0.1) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang * 0.6);
        ctx.fillStyle = '#FAF7F0';
        ctx.strokeStyle = '#0D0D0F';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5, -7, 10, 14);
        ctx.strokeRect(-5, -7, 10, 14);
        ctx.fillStyle = c % 2 === 0 ? '#C8232C' : '#0D0D0F';
        ctx.fillRect(-2, -2, 4, 4);
        ctx.restore();
      }
    }
  } else if (id === 'ignis') {
    for (let e = 0; e < 5; e++) {
      const p = (timeSec * 0.85 + e * 0.21) % 1;
      const ex = (e - 2) * 20 + Math.sin(timeSec * 4 + e) * 6;
      const ey = -12 - p * 86;
      ctx.globalAlpha = (1 - p) * 0.75;
      ctx.fillStyle = e % 2 === 0 ? '#FB923C' : '#DC2626';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 5);
      ctx.lineTo(ex + 2.5, ey);
      ctx.lineTo(ex, ey + 3);
      ctx.lineTo(ex - 2.5, ey);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === 'caliber') {
    // Crisp corner ballistic ticks near muzzle side
    ctx.strokeStyle = '#2563EB';
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.4;
    const tx = facing * 60;
    const ty = -64;
    ctx.beginPath();
    ctx.moveTo(tx - 8, ty);
    ctx.lineTo(tx - 3, ty);
    ctx.moveTo(tx + 3, ty);
    ctx.lineTo(tx + 8, ty);
    ctx.moveTo(tx, ty - 8);
    ctx.lineTo(tx, ty - 3);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCharacterAuraBehind(
  ctx: CanvasRenderingContext2D,
  id: FighterId,
  facing: 1 | -1,
  accent: string,
  secondary: string,
  timeSec: number,
  mood: PodiumMood,
  enterProgress: number
): void {
  const pulse = mood === 'victory' ? 1.25 : 0.9 + Math.sin(timeSec * 2.2) * 0.1;
  ctx.save();

  switch (id) {
    case 'kuroblade': {
      // Crisp diagonal crimson iaido slash ribbons behind silhouette
      ctx.globalAlpha = 0.55 * enterProgress;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const yOff = -36 - i * 24;
        const shift = Math.sin(timeSec * 2 + i) * 4;
        ctx.beginPath();
        ctx.moveTo(-58 * facing, yOff + 18 + shift);
        ctx.quadraticCurveTo(0, yOff - 10, 62 * facing, yOff - 22 - shift);
        ctx.stroke();
      }
      break;
    }
    case 'grimveil': {
      // Pale crescent moon + drifting abyssal shadow tendrils
      ctx.globalAlpha = 0.28 * enterProgress;
      ctx.fillStyle = '#0D0D0F';
      for (let i = 0; i < 4; i++) {
        const x = -38 + i * 25;
        const sway = Math.sin(timeSec * 1.8 + i * 1.1) * 8;
        ctx.beginPath();
        ctx.moveTo(x - 6, 0);
        ctx.quadraticCurveTo(x + sway, -54, x + sway * 1.4, -95 - (i % 2) * 18);
        ctx.quadraticCurveTo(x + sway * 0.6 + 6, -45, x + 7, 0);
        ctx.fill();
      }
      ctx.globalAlpha = 0.7 * enterProgress;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -78, 36 * pulse, -0.5, Math.PI + 0.4, true);
      ctx.stroke();
      break;
    }
    case 'onikaze': {
      // Swirling temple wind vortices & gale arcs
      ctx.globalAlpha = 0.58 * enterProgress;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const y = -40 - i * 32;
        const phase = timeSec * 2.8 + i * Math.PI;
        ctx.beginPath();
        ctx.moveTo(-64, y + Math.sin(phase) * 8);
        ctx.bezierCurveTo(-20, y - 16, 20, y + 16, 64, y - Math.sin(phase) * 8);
        ctx.stroke();
      }
      break;
    }
    case 'kagero': {
      // Shrine shide lightning paper zigzag seals flanking the titan
      ctx.globalAlpha = 0.72 * enterProgress;
      for (const side of [-1, 1]) {
        const sx = side * 66;
        const sway = Math.sin(timeSec * 1.6 + side) * 3;
        ctx.fillStyle = '#FAF7F0';
        ctx.strokeStyle = '#0D0D0F';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx, -104);
        ctx.lineTo(sx + 8 * side, -92);
        ctx.lineTo(sx + sway, -84);
        ctx.lineTo(sx + 9 * side + sway, -72);
        ctx.lineTo(sx + sway * 1.3, -62);
        ctx.lineTo(sx - 6 * side, -74);
        ctx.lineTo(sx - 1 * side, -84);
        ctx.lineTo(sx - 7 * side, -94);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'kard': {
      // Fanned arcana card aura arch behind waist/torso
      ctx.globalAlpha = 0.72 * enterProgress;
      for (let c = -2; c <= 2; c++) {
        const ang = c * 0.28 + Math.sin(timeSec * 1.4 + c) * 0.04;
        ctx.save();
        ctx.translate(Math.sin(ang) * 58, -64 - Math.cos(ang) * 26);
        ctx.rotate(ang);
        ctx.fillStyle = '#FAF7F0';
        ctx.strokeStyle = '#0D0D0F';
        ctx.lineWidth = 1.3;
        ctx.fillRect(-7, -10, 14, 20);
        ctx.strokeRect(-7, -10, 14, 20);
        ctx.fillStyle = Math.abs(c) % 2 === 0 ? accent : '#0D0D0F';
        ctx.fillRect(-2.5, -2.5, 5, 5);
        ctx.restore();
      }
      break;
    }
    case 'ignis': {
      // Twin rising ember flame tongues behind shoulders
      ctx.globalAlpha = 0.45 * enterProgress;
      for (const side of [-1, 1]) {
        const fx = side * 34;
        const flicker = Math.sin(timeSec * 6 + side) * 6;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(fx - 12, -26);
        ctx.quadraticCurveTo(fx - 18, -72, fx + flicker * 0.5, -112);
        ctx.quadraticCurveTo(fx + 16, -68, fx + 12, -26);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'caliber': {
      // Angular cobalt crosshair & muzzle stream geometry
      ctx.globalAlpha = 0.62 * enterProgress;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -64, 52, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-66, -64);
      ctx.lineTo(-42, -64);
      ctx.moveTo(42, -64);
      ctx.lineTo(66, -64);
      ctx.stroke();
      break;
    }
    case 'sledge': {
      // Radial forged-iron shock chisel ticks rising from stone base
      ctx.globalAlpha = 0.68 * enterProgress;
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 2.2;
      for (let i = -2; i <= 2; i++) {
        if (i === 0) continue;
        const angle = -Math.PI * 0.5 + i * 0.28;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 34, -8 + Math.sin(angle) * 34);
        ctx.lineTo(Math.cos(angle) * 68, -8 + Math.sin(angle) * 68);
        ctx.stroke();
      }
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-58, -14);
      ctx.lineTo(-42, -32);
      ctx.moveTo(58, -14);
      ctx.lineTo(42, -32);
      ctx.stroke();
      break;
    }
    case 'custom':
    default: {
      ctx.globalAlpha = 0.52 * enterProgress;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-54, -36);
      ctx.quadraticCurveTo(0, -98, 54, -42);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
