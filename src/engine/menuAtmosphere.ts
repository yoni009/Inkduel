import { StageWeatherKind } from './types';

export type MenuPulseKind = 'navigate' | 'focus' | 'select' | 'transition';

type LayerDepth = 'far' | 'mid' | 'near';
type AtmosphereKind =
  | 'ink_fragment'
  | 'washi_scrap'
  | 'dust_mote'
  | 'calligraphy_wisp'
  | 'ember_spark'
  | 'sakura_slip'
  | 'bamboo_sliver'
  | 'maple_leaf'
  | 'ink_rain';

interface AtmosphereMote {
  active: boolean;
  layer: LayerDepth;
  kind: AtmosphereKind;
  nx: number; // 0..1 normalized viewport coords
  ny: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  rot: number;
  vRot: number;
  alpha: number;
  baseAlpha: number;
  life: number;
  maxLife: number;
  phase: number;
  turbulence: number;
  shapeSeed: number;
  accentTint: boolean;
}

interface InkBrushStroke {
  active: boolean;
  nx: number;
  ny: number;
  angle: number;
  length: number;
  thickness: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  bend: number;
}

interface WashRibbon {
  nx: number;
  ny: number;
  widthRatio: number;
  height: number;
  speed: number;
  alpha: number;
  phase: number;
}

const POOL_SIZE = 76;
const STROKE_POOL_SIZE = 8;

function deterministicNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export class MenuAtmosphereSystem {
  private motes: AtmosphereMote[] = [];
  private strokes: InkBrushStroke[] = [];
  private washRibbons: WashRibbon[] = [];
  private initialized = false;
  private lastTimeSec = -1;

  // Subtle interaction state (decays cleanly every frame without allocation)
  private breezeImpulseX = 0;
  private breezeImpulseY = 0;
  private focalNx = 0.5;
  private focalNy = 0.5;
  private transitionVeilAlpha = 0;
  private transitionAccent = '#C8232C';
  private nextStrokeTimer = 2.6;

  constructor() {
    this.ensureInitialized();
  }

  private ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;

    for (let i = 0; i < 4; i++) {
      this.washRibbons.push({
        nx: i * 0.28,
        ny: 0.16 + i * 0.21,
        widthRatio: 0.42 + (i % 2) * 0.16,
        height: 70 + i * 18,
        speed: (i % 2 === 0 ? 1 : -1) * (0.008 + i * 0.002),
        alpha: 0.045 + (i % 2) * 0.02,
        phase: i * 1.4,
      });
    }

    for (let i = 0; i < STROKE_POOL_SIZE; i++) {
      this.strokes.push({
        active: false,
        nx: 0.5,
        ny: 0.5,
        angle: -0.35,
        length: 140,
        thickness: 4,
        life: 0,
        maxLife: 2.2,
        color: '#0D0D0F',
        alpha: 0.12,
        bend: 12,
      });
    }

    for (let i = 0; i < POOL_SIZE; i++) {
      const mote: AtmosphereMote = {
        active: true,
        layer: 'mid',
        kind: 'ink_fragment',
        nx: 0,
        ny: 0,
        vx: 0,
        vy: 0,
        size: 4,
        aspect: 1,
        rot: 0,
        vRot: 0,
        alpha: 0,
        baseAlpha: 0.3,
        life: 0,
        maxLife: 10,
        phase: i * 0.91,
        turbulence: 0.5,
        shapeSeed: i + 1,
        accentTint: false,
      };
      this.respawnMote(mote, i, 'petals', true);
      this.motes.push(mote);
    }
  }

  private pickKind(idx: number, weather: StageWeatherKind, layer: LayerDepth): AtmosphereKind {
    if (layer === 'far') {
      return idx % 3 === 0 ? 'calligraphy_wisp' : 'dust_mote';
    }
    if (layer === 'near') {
      if (idx % 4 === 0) return 'washi_scrap';
      return 'ink_fragment';
    }

    // Midground weaves authentic sumi ink fragments + washi scraps + subtle stage element
    const mod = idx % 10;
    if (mod === 0 || mod === 4) return 'ink_fragment';
    if (mod === 2 || mod === 7) return 'washi_scrap';
    if (mod === 5 || mod === 9) return 'dust_mote';

    switch (weather) {
      case 'embers':
        return mod === 1 || mod === 6 ? 'ember_spark' : 'ink_fragment';
      case 'bamboo':
        return 'bamboo_sliver';
      case 'leaves':
        return 'maple_leaf';
      case 'rain':
        return 'ink_rain';
      case 'snow':
        return 'washi_scrap';
      case 'mist':
        return 'calligraphy_wisp';
      case 'petals':
      default:
        return 'sakura_slip';
    }
  }

  private respawnMote(
    m: AtmosphereMote,
    idx: number,
    weather: StageWeatherKind,
    randomPhase: boolean
  ): void {
    const r1 = deterministicNoise(idx * 17.3 + (randomPhase ? 1 : m.phase * 13));
    const r2 = deterministicNoise(idx * 31.7 + (randomPhase ? 5 : m.maxLife * 7));
    const r3 = deterministicNoise(idx * 53.1 + 11);

    const layer: LayerDepth = idx < 16 ? 'far' : idx < 60 ? 'mid' : 'near';
    const kind = this.pickKind(idx, weather, layer);
    const depthSpeed = layer === 'far' ? 0.55 : layer === 'mid' ? 1.0 : 1.55;

    m.active = true;
    m.layer = layer;
    m.kind = kind;
    m.nx = randomPhase ? r1 : r1 < 0.5 ? -0.04 : r1;
    m.ny = randomPhase ? r2 : kind === 'ember_spark' ? 1.04 : -0.04;
    m.shapeSeed = idx + 1 + Math.floor(r3 * 100);
    m.accentTint = (idx % 7 === 0 && kind !== 'dust_mote') || kind === 'ember_spark';
    m.phase = r3 * Math.PI * 2;
    m.rot = r2 * Math.PI * 2;
    m.vRot = (r1 > 0.5 ? 1 : -1) * (0.28 + r2 * 0.75) * depthSpeed;
    m.turbulence = 0.006 + r3 * 0.011;

    if (kind === 'dust_mote') {
      m.size = layer === 'far' ? 1.4 + r1 * 1.1 : 1.8 + r1 * 1.4;
      m.aspect = 0.55 + r2 * 0.35;
      m.vx = (0.008 + r2 * 0.008) * depthSpeed;
      m.vy = (0.003 + r1 * 0.006) * depthSpeed;
      m.baseAlpha = layer === 'far' ? 0.16 : 0.28;
    } else if (kind === 'calligraphy_wisp') {
      m.size = 11 + r1 * 14;
      m.aspect = 0.18 + r2 * 0.12;
      m.vx = (0.011 + r2 * 0.009) * depthSpeed;
      m.vy = (-0.002 + r1 * 0.005) * depthSpeed;
      m.baseAlpha = 0.13 + r2 * 0.09;
    } else if (kind === 'ink_rain') {
      m.size = 8 + r1 * 8;
      m.aspect = 0.12;
      m.vx = -0.095 * depthSpeed;
      m.vy = 0.36 * depthSpeed;
      m.rot = 0.26;
      m.vRot = 0;
      m.baseAlpha = 0.22 + r2 * 0.16;
    } else if (kind === 'ember_spark') {
      m.size = 2.6 + r1 * 2.4;
      m.aspect = 0.32 + r2 * 0.25;
      m.vx = (r1 - 0.35) * 0.018 * depthSpeed;
      m.vy = -(0.024 + r2 * 0.022) * depthSpeed;
      m.baseAlpha = 0.42 + r3 * 0.3;
    } else if (kind === 'washi_scrap') {
      m.size = layer === 'near' ? 7.5 + r1 * 4.5 : 4.2 + r1 * 3.4;
      m.aspect = 0.62 + r2 * 0.35;
      m.vx = (0.01 + r1 * 0.012) * depthSpeed;
      m.vy = (0.014 + r2 * 0.015) * depthSpeed;
      m.baseAlpha = layer === 'near' ? 0.24 : 0.36;
    } else {
      // ink_fragment / sakura_slip / maple_leaf / bamboo_sliver
      m.size = layer === 'near' ? 6.5 + r1 * 4.5 : 3.6 + r1 * 3.2;
      m.aspect = kind === 'bamboo_sliver' ? 0.26 : 0.48 + r2 * 0.24;
      m.vx = (0.013 + r1 * 0.015) * depthSpeed;
      m.vy = (0.016 + r2 * 0.018) * depthSpeed;
      m.baseAlpha = layer === 'near' ? 0.34 : 0.46;
    }

    m.maxLife = 9 + r2 * 8;
    m.life = randomPhase ? r1 * m.maxLife : 0;
    m.alpha = 0;
  }

  public pulse(
    kind: MenuPulseKind,
    options?: { nx?: number; ny?: number; accentColor?: string }
  ): void {
    const nx = options?.nx ?? 0.5;
    const ny = options?.ny ?? 0.5;
    const accent = options?.accentColor ?? '#C8232C';
    this.focalNx = Math.max(0.05, Math.min(0.95, nx));
    this.focalNy = Math.max(0.05, Math.min(0.95, ny));

    if (kind === 'focus') {
      this.breezeImpulseX = Math.max(-0.08, Math.min(0.08, this.breezeImpulseX + (0.5 - nx) * 0.035));
      this.breezeImpulseY -= 0.012;
      this.spawnStroke(nx, ny, -0.22 + (nx - 0.5) * 0.4, 72, 2.2, 0.85, accent, 0.14);
      return;
    }

    if (kind === 'navigate') {
      this.breezeImpulseX += 0.045;
      this.breezeImpulseY -= 0.015;
      this.spawnStroke(0.5, 0.45, -0.18, 160, 3.2, 1.15, '#0D0D0F', 0.14);
      return;
    }

    if (kind === 'select') {
      this.breezeImpulseX += nx < 0.5 ? -0.075 : 0.075;
      this.breezeImpulseY -= 0.032;
      this.transitionAccent = accent;
      this.spawnStroke(nx, ny, nx < 0.5 ? -0.45 : 0.45, 190, 4.4, 1.3, accent, 0.24);
      this.spawnStroke(nx, Math.min(0.85, ny + 0.08), -0.15, 140, 2.5, 1.1, '#0D0D0F', 0.18);
      return;
    }

    if (kind === 'transition') {
      this.transitionVeilAlpha = 0.18;
      this.transitionAccent = accent;
      this.breezeImpulseX += 0.095;
      this.breezeImpulseY -= 0.025;
      this.spawnStroke(0.28, 0.34, -0.24, 240, 5.2, 1.45, '#0D0D0F', 0.18);
      this.spawnStroke(0.72, 0.62, -0.2, 210, 3.6, 1.35, accent, 0.16);
    }
  }

  private spawnStroke(
    nx: number,
    ny: number,
    angle: number,
    length: number,
    thickness: number,
    maxLife: number,
    color: string,
    alpha: number
  ): void {
    const slot = this.strokes.find((s) => !s.active) ?? this.strokes[0];
    slot.active = true;
    slot.nx = nx;
    slot.ny = ny;
    slot.angle = angle;
    slot.length = length;
    slot.thickness = thickness;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.color = color;
    slot.alpha = alpha;
    slot.bend = (deterministicNoise(nx * 91 + ny * 37) - 0.5) * 32;
  }

  public reset(): void {
    this.lastTimeSec = -1;
    this.breezeImpulseX = 0;
    this.breezeImpulseY = 0;
    this.transitionVeilAlpha = 0;
    for (const s of this.strokes) s.active = false;
  }

  public getActiveCount(): number {
    let count = 0;
    for (const m of this.motes) {
      if (m.active) count++;
    }
    return count;
  }

  public update(
    timeSec: number,
    weather: StageWeatherKind,
    reducedMotion: boolean
  ): void {
    this.ensureInitialized();
    const rawDt =
      this.lastTimeSec < 0
        ? 0.016
        : Math.min(0.05, Math.max(0.001, timeSec - this.lastTimeSec));
    this.lastTimeSec = timeSec;
    const dt = reducedMotion ? rawDt * 0.14 : rawDt;

    // Gentle decay of interaction impulses
    const decay = Math.pow(0.08, rawDt);
    this.breezeImpulseX *= decay;
    this.breezeImpulseY *= decay;
    this.transitionVeilAlpha = Math.max(0, this.transitionVeilAlpha - rawDt * 0.34);

    if (!reducedMotion) {
      this.nextStrokeTimer -= rawDt;
      if (this.nextStrokeTimer <= 0) {
        this.nextStrokeTimer = 3.2 + deterministicNoise(timeSec * 3.1) * 3.4;
        const rx = 0.18 + deterministicNoise(timeSec * 7.7) * 0.64;
        const ry = 0.18 + deterministicNoise(timeSec * 5.3) * 0.58;
        this.spawnStroke(rx, ry, -0.3 + (rx - 0.5) * 0.35, 130 + rx * 90, 2.8, 2.2, '#0D0D0F', 0.11);
      }
    }

    for (const r of this.washRibbons) {
      r.nx = (r.nx + r.speed * dt + 1.4) % 1.4;
    }

    for (const s of this.strokes) {
      if (!s.active) continue;
      s.life += rawDt;
      if (s.life >= s.maxLife) {
        s.active = false;
      }
    }

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        this.respawnMote(m, i, weather, false);
        continue;
      }

      const depthFactor = m.layer === 'far' ? 0.45 : m.layer === 'mid' ? 1.0 : 1.45;
      const swayX = Math.sin(timeSec * 0.72 + m.phase) * m.turbulence;
      const swayY = Math.cos(timeSec * 0.56 + m.phase * 1.3) * m.turbulence * 0.45;

      // Subtle localized wind swirl around the most recent UI focus/selection point
      const dx = m.nx - this.focalNx;
      const dy = m.ny - this.focalNy;
      const distSq = dx * dx + dy * dy + 0.025;
      const focalInfluence = Math.min(1.6, 0.045 / distSq) * depthFactor;

      m.nx += (m.vx + swayX + this.breezeImpulseX * focalInfluence) * dt;
      m.ny += (m.vy + swayY + this.breezeImpulseY * focalInfluence) * dt;
      m.rot += m.vRot * dt;

      if (m.nx > 1.06) m.nx -= 1.12;
      if (m.nx < -0.06) m.nx += 1.12;
      if (m.ny > 1.06) m.ny -= 1.12;
      if (m.ny < -0.06) m.ny += 1.12;

      const lifeT = m.life / m.maxLife;
      const envelope =
        lifeT < 0.15
          ? lifeT / 0.15
          : lifeT > 0.8
            ? (1 - lifeT) / 0.2
            : 1;
      m.alpha = m.baseAlpha * Math.max(0, Math.min(1, envelope));
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    pointerParallaxX: number,
    weather: StageWeatherKind,
    timeSec: number,
    reducedMotion: boolean
  ): void {
    this.update(timeSec, weather, reducedMotion);

    ctx.save();

    // Layer A: Far Background Ink Wash Mist & Occasional Calligraphy Brush Strokes
    for (const r of this.washRibbons) {
      const px = ((r.nx - 0.2) + pointerParallaxX * 0.018) * width;
      const py = (r.ny + Math.sin(timeSec * 0.22 + r.phase) * 0.015) * height;
      const rw = width * r.widthRatio;
      const g = ctx.createLinearGradient(px, py, px + rw, py);
      g.addColorStop(0, 'rgba(13, 13, 15, 0)');
      g.addColorStop(0.5, `rgba(22, 20, 18, ${r.alpha})`);
      g.addColorStop(1, 'rgba(13, 13, 15, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + rw * 0.5, py - r.height * 0.45, px + rw, py + r.height * 0.12);
      ctx.quadraticCurveTo(px + rw * 0.5, py + r.height * 0.55, px, py + r.height * 0.18);
      ctx.closePath();
      ctx.fill();
    }

    for (const s of this.strokes) {
      if (!s.active) continue;
      const t = s.life / s.maxLife;
      const fade = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
      const drawFrac = Math.min(1, t * 2.4);
      const sx = s.nx * width + pointerParallaxX * 14;
      const sy = s.ny * height;
      const ex = sx + Math.cos(s.angle) * s.length * drawFrac;
      const ey = sy + Math.sin(s.angle) * s.length * drawFrac;
      const mx = (sx + ex) * 0.5 - Math.sin(s.angle) * s.bend;
      const my = (sy + ey) * 0.5 + Math.cos(s.angle) * s.bend;

      ctx.save();
      ctx.globalAlpha = s.alpha * Math.max(0, fade);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
      ctx.restore();
    }

    // Layer B & C: Depth-Sorted Motes (far -> mid -> near)
    this.drawLayer(ctx, width, height, pointerParallaxX * 10, 'far');
    this.drawLayer(ctx, width, height, pointerParallaxX * 22, 'mid');
    this.drawLayer(ctx, width, height, pointerParallaxX * 38, 'near');

    if (this.transitionVeilAlpha > 0.004) {
      ctx.save();
      ctx.globalAlpha = this.transitionVeilAlpha;
      const veil = ctx.createLinearGradient(0, 0, width, height);
      veil.addColorStop(0, 'rgba(13, 13, 15, 0.35)');
      veil.addColorStop(0.55, this.transitionAccent);
      veil.addColorStop(1, 'rgba(13, 13, 15, 0)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawLayer(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    parallaxPx: number,
    layer: LayerDepth
  ): void {
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      if (!m.active || m.layer !== layer || m.alpha <= 0.01) continue;

      // Foreground layer softly favors outer framing edges so central interactive text stays sharp
      let alpha = m.alpha;
      if (layer === 'near') {
        const edgeDist = Math.abs(m.nx - 0.5) * 2;
        alpha *= 0.35 + edgeDist * 0.65;
      }

      const x = ((m.nx * width + parallaxPx) % (width + 60) + (width + 60)) % (width + 60) - 30;
      const y = m.ny * height;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(m.rot);
      ctx.globalAlpha = alpha;

      switch (m.kind) {
        case 'ink_fragment': {
          const s = m.size;
          ctx.fillStyle = m.accentTint ? '#3A1518' : '#0D0D0F';
          ctx.beginPath();
          ctx.moveTo(-s * 0.9, -s * 0.25);
          ctx.lineTo(s * 0.35, -s * 0.55);
          ctx.lineTo(s * 1.05, s * 0.12);
          ctx.lineTo(-s * 0.15, s * 0.58);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'washi_scrap': {
          const s = m.size;
          const w = s * m.aspect;
          ctx.fillStyle = '#FAF7F0';
          ctx.strokeStyle = 'rgba(13, 13, 15, 0.28)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-s, -w * 0.55);
          ctx.lineTo(s * 0.45, -w * 0.75);
          ctx.lineTo(s * 0.92, w * 0.45);
          ctx.lineTo(-s * 0.4, w * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'calligraphy_wisp': {
          const len = m.size;
          ctx.strokeStyle = 'rgba(13, 13, 15, 0.55)';
          ctx.lineWidth = Math.max(1, len * m.aspect * 0.45);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-len * 0.5, 0);
          ctx.quadraticCurveTo(0, -len * 0.16, len * 0.5, len * 0.06);
          ctx.stroke();
          break;
        }
        case 'dust_mote': {
          const s = m.size;
          ctx.fillStyle = m.accentTint ? 'rgba(200, 35, 44, 0.65)' : 'rgba(28, 25, 23, 0.7)';
          ctx.fillRect(-s * 0.5, -s * m.aspect * 0.5, s * 1.4, s * m.aspect);
          break;
        }
        case 'ember_spark': {
          const s = m.size;
          ctx.fillStyle = m.shapeSeed % 2 === 0 ? '#F59E0B' : '#C8232C';
          ctx.beginPath();
          ctx.moveTo(-s * 1.2, 0);
          ctx.lineTo(0, -s * 0.42);
          ctx.lineTo(s * 1.35, 0);
          ctx.lineTo(0, s * 0.42);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'sakura_slip': {
          const s = m.size;
          ctx.fillStyle = m.accentTint ? '#C8232C' : '#352C2B';
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.55);
          ctx.quadraticCurveTo(s * 0.85, -s * 0.25, s * 0.65, s * 0.45);
          ctx.lineTo(0, s * 0.2);
          ctx.lineTo(-s * 0.65, s * 0.45);
          ctx.quadraticCurveTo(-s * 0.85, -s * 0.25, 0, -s * 0.55);
          ctx.fill();
          break;
        }
        case 'bamboo_sliver': {
          const s = m.size;
          ctx.fillStyle = m.accentTint ? '#1E3A2F' : '#181617';
          ctx.beginPath();
          ctx.moveTo(-s * 1.5, 0);
          ctx.quadraticCurveTo(0, -s * 0.42, s * 1.5, 0);
          ctx.quadraticCurveTo(0, s * 0.42, -s * 1.5, 0);
          ctx.fill();
          break;
        }
        case 'maple_leaf': {
          const s = m.size;
          ctx.fillStyle = m.accentTint ? '#C8232C' : '#261C1A';
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.35, -s * 0.25);
          ctx.lineTo(s * 0.95, -s * 0.1);
          ctx.lineTo(s * 0.35, s * 0.35);
          ctx.lineTo(0, s * 0.85);
          ctx.lineTo(-s * 0.35, s * 0.35);
          ctx.lineTo(-s * 0.95, -s * 0.1);
          ctx.lineTo(-s * 0.35, -s * 0.25);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'ink_rain': {
          ctx.strokeStyle = 'rgba(13, 13, 15, 0.55)';
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(0, -m.size);
          ctx.lineTo(0, m.size);
          ctx.stroke();
          break;
        }
      }

      ctx.restore();
    }
  }
}

export const menuAtmosphere = new MenuAtmosphereSystem();
