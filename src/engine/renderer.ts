import { getMoveData, getMovePhase } from './moves';
import { solveFighterSkeleton } from './poses';
import {
  drawExtendedVfxParticle,
  drawSplineSmearTrail,
  getFighterTrailPalette,
  getSuperBannerAccent,
} from './vfx';
import {
  AABB,
  ALL_JOINTS,
  CameraState,
  FighterId,
  FighterRuntime,
  InkParticle,
  Platform,
  ProjectedJoint,
  StageDefinition,
  StageWeatherKind,
  Vec2,
  VictoryPoseId,
  WeaponArchetype,
  WeaponSkinId,
} from './types';

export interface RenderContextData {
  fighters: [FighterRuntime, FighterRuntime];
  platforms: Platform[];
  particles: InkParticle[];
  camera: CameraState;
  blastBounds: { left: number; right: number; top: number; bottom: number };
  hurtboxes: [AABB[], AABB[]];
  hitboxes: [AABB | null, AABB | null];
  secondaryHitboxes?: [AABB[], AABB[]];
  debugMode: boolean;
  screenFlash: number;
  slowMoActive: boolean;
  superFlashActive?: boolean;
  superFlashCasterSlot?: 1 | 2 | null;
  stage?: StageDefinition | null;
  settings?: {
    environmentalParticles: boolean;
    backgroundParallax: boolean;
  };
}

interface WeatherParticle {
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  alpha: number;
  phase: number;
}

interface DrawPrimitive {
  z: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

interface VisualPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  kind: 'dust' | 'droplet';
  color: string;
}

function norm(x: number, y: number): Vec2 {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

function perp(v: Vec2): Vec2 {
  return { x: -v.y, y: v.x };
}

function traceClosedSmoothSpline(ctx: CanvasRenderingContext2D, pts: Vec2[]): void {
  const n = pts.length;
  if (n < 3) return;
  const startMidX = (pts[n - 1].x + pts[0].x) * 0.5;
  const startMidY = (pts[n - 1].y + pts[0].y) * 0.5;
  ctx.beginPath();
  ctx.moveTo(startMidX, startMidY);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }
  ctx.closePath();
}

export class MangaInkRenderer {
  private paperPattern: CanvasPattern | null = null;
  private halftonePattern: CanvasPattern | null = null;

  // Visual-only secondary cloth physics, dust puffs, and Kokusen impact frames
  private clothChains = new Map<string, Vec2[]>();
  private visualPuffs: VisualPuff[] = [];
  private prevGrounded = new Map<string, boolean>();
  private prevState = new Map<string, string>();
  private prevLastHitFrame = new Map<number, number>();
  private impactFramesLeft = 0;
  private impactWorldPt: Vec2 = { x: 0, y: -60 };
  private impactAccentColor = '#C8232C';
  private backdropImageCache = new Map<string, HTMLImageElement>();
  private weatherPool: WeatherParticle[] = [];
  private lastWeatherTimeSec = -1;

  private getBackdropImage(url: string): HTMLImageElement | null {
    let img = this.backdropImageCache.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      this.backdropImageCache.set(url, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  private ensureWeatherPool(): void {
    if (this.weatherPool.length > 0) return;
    for (let i = 0; i < 42; i++) {
      this.weatherPool.push({
        nx: ((i * 73 + 19) % 100) / 100,
        ny: ((i * 41 + 7) % 100) / 100,
        vx: 0.012 + (i % 5) * 0.004,
        vy: 0.018 + (i % 4) * 0.006,
        size: 3.5 + (i % 4) * 1.4,
        rot: i * 0.7,
        vRot: (i % 2 === 0 ? 1 : -1) * (0.9 + (i % 3) * 0.55),
        alpha: 0.28 + (i % 4) * 0.14,
        phase: i * 1.13,
      });
    }
  }

  private ensurePaperTexture(ctx: CanvasRenderingContext2D): void {
    if (!this.paperPattern) {
      const off = document.createElement('canvas');
      off.width = 128;
      off.height = 128;
      const octx = off.getContext('2d');
      if (octx) {
        octx.fillStyle = '#F4EFE6';
        octx.fillRect(0, 0, 128, 128);

        for (let i = 0; i < 620; i++) {
          const x = Math.random() * 128;
          const y = Math.random() * 128;
          const alpha = 0.014 + Math.random() * 0.025;
          octx.fillStyle =
            Math.random() > 0.5 ? `rgba(18, 16, 14, ${alpha})` : `rgba(255, 253, 248, ${alpha * 1.4})`;
          octx.fillRect(x, y, 1 + Math.random() * 2.4, 1);
        }
        octx.strokeStyle = 'rgba(55, 48, 38, 0.04)';
        octx.lineWidth = 0.65;
        for (let i = 0; i < 28; i++) {
          const x = Math.random() * 128;
          const y = Math.random() * 128;
          octx.beginPath();
          octx.moveTo(x, y);
          octx.lineTo(x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.5) * 11);
          octx.stroke();
        }
        this.paperPattern = ctx.createPattern(off, 'repeat');
      }
    }

    if (!this.halftonePattern) {
      const hOff = document.createElement('canvas');
      hOff.width = 10;
      hOff.height = 10;
      const hctx = hOff.getContext('2d');
      if (hctx) {
        hctx.fillStyle = 'rgba(13, 13, 15, 0.16)';
        hctx.beginPath();
        hctx.arc(2.5, 2.5, 1.45, 0, Math.PI * 2);
        hctx.arc(7.5, 7.5, 1.45, 0, Math.PI * 2);
        hctx.fill();
        this.halftonePattern = ctx.createPattern(hOff, 'repeat');
      }
    }
  }

  private trackVisualEvents(data: RenderContextData): void {
    for (const f of data.fighters) {
      const key = `match_${f.slot}`;
      const wasG = this.prevGrounded.get(key) ?? f.grounded;
      const prevSt = this.prevState.get(key) ?? f.state;

      // Landing dust puffs
      if (!wasG && f.grounded && f.state !== 'KO') {
        this.spawnDustBurst(f.x, f.y, 7, 2.6);
      }
      // Jump / Dash dust puffs
      if (
        (prevSt !== 'DASH' && f.state === 'DASH') ||
        (wasG && !f.grounded && f.vy < -3)
      ) {
        this.spawnDustBurst(f.x, f.y, 6, 2.2);
      }
      // Running dust
      if (f.state === 'WALK' && f.stateFrame % 8 === 0 && Math.abs(f.vx) > 2.8) {
        this.visualPuffs.push({
          x: f.x - f.facing * 12,
          y: f.y - 2,
          vx: -f.facing * (0.9 + Math.random() * 1.1),
          vy: -0.4 - Math.random() * 0.6,
          r: 4.5 + Math.random() * 3.5,
          life: 14,
          maxLife: 14,
          kind: 'dust',
          color: 'rgba(13, 13, 15, 0.28)',
        });
      }

      // Shed flying ink droplets off fast weapon smears
      if (f.smearTrail.length >= 2 && f.stateFrame % 2 === 0) {
        const tip = f.smearTrail[f.smearTrail.length - 1];
        const prev = f.smearTrail[f.smearTrail.length - 2];
        const dvx = (tip.tipX - prev.tipX) * 0.16;
        const dvy = (tip.tipY - prev.tipY) * 0.16;
        for (let d = 0; d < 2; d++) {
          this.visualPuffs.push({
            x: tip.tipX + (Math.random() - 0.5) * 8,
            y: tip.tipY + (Math.random() - 0.5) * 8,
            vx: dvx + (Math.random() - 0.5) * 2.5,
            vy: dvy + (Math.random() - 0.5) * 2.5,
            r: 1.8 + Math.random() * 2.4,
            life: 12 + Math.floor(Math.random() * 6),
            maxLife: 18,
            kind: 'droplet',
            color: f.state === 'ATTACK_SUPER' ? '#C8232C' : '#0D0D0F',
          });
        }
      }

      // Detect Heavy / Super Impact Frame trigger
      const prevHit = this.prevLastHitFrame.get(f.slot) ?? -1;
      if (f.lastHitFrame !== prevHit && f.lastHitFrame > 0) {
        this.prevLastHitFrame.set(f.slot, f.lastHitFrame);
        if (f.hitstopTimer >= 9 || data.screenFlash >= 0.2) {
          const attacker = data.fighters.find((other) => other.slot !== f.slot) ?? f;
          this.impactAccentColor = getSuperBannerAccent(attacker.id).primary;
          this.impactFramesLeft = attacker.state === 'ATTACK_SUPER' ? 3 : 2;
          this.impactWorldPt = {
            x: (f.joints.pelvis.worldX + f.joints.head.worldX) * 0.5,
            y: (f.joints.pelvis.worldY + f.joints.head.worldY) * 0.5,
          };
        }
      } else if (f.lastHitFrame < prevHit) {
        this.prevLastHitFrame.set(f.slot, f.lastHitFrame);
      }

      this.prevGrounded.set(key, f.grounded);
      this.prevState.set(key, f.state);
    }

    // Step visual puffs
    for (let i = this.visualPuffs.length - 1; i >= 0; i--) {
      const p = this.visualPuffs[i];
      p.life--;
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'dust') {
        p.vx *= 0.9;
        p.vy -= 0.03;
        p.r *= 1.03;
      } else {
        p.vy += 0.24;
        p.vx *= 0.94;
      }
      if (p.life <= 0) this.visualPuffs.splice(i, 1);
    }
  }

  private spawnDustBurst(x: number, y: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      this.visualPuffs.push({
        x: x + side * (4 + Math.random() * 14),
        y: y - 2 - Math.random() * 4,
        vx: side * speed * (0.4 + Math.random() * 0.9),
        vy: -0.5 - Math.random() * 1.4,
        r: 5 + Math.random() * 5,
        life: 16 + Math.floor(Math.random() * 6),
        maxLife: 22,
        kind: 'dust',
        color: i % 3 === 0 ? 'rgba(239, 236, 228, 0.55)' : 'rgba(13, 13, 15, 0.24)',
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number, data: RenderContextData): void {
    this.ensurePaperTexture(ctx);
    this.trackVisualEvents(data);
    const timeSec = performance.now() * 0.001;
    const isImpactFrame = this.impactFramesLeft > 0;
    const impactStage = this.impactFramesLeft;
    if (this.impactFramesLeft > 0) this.impactFramesLeft--;

    ctx.save();

    const envParticles = data.settings?.environmentalParticles ?? true;
    const bgParallax = data.settings?.backgroundParallax ?? true;
    const hasCustomPlate = Boolean(data.stage?.assetStatus === 'ready' && data.stage.backdropUrl);

    // LAYER 1 & 2: Active Illustrated Manga Stage OR Procedural Moonlit Shrine Backdrop
    this.drawActiveStageOrSky(ctx, width, height, data.camera, timeSec, data.stage ?? null, bgParallax);

    // Kokusen-Style Heavy Hit Impact Flash (behind characters, bursting from contact point)
    if (isImpactFrame) {
      ctx.save();
      ctx.fillStyle = impactStage >= 2 ? 'rgba(13, 13, 15, 0.92)' : 'rgba(200, 35, 44, 0.28)';
      ctx.fillRect(0, 0, width, height);
      const sx =
        width * 0.5 +
        data.camera.shakeX +
        (this.impactWorldPt.x - data.camera.x) * data.camera.zoom;
      const sy =
        height * 0.56 +
        data.camera.shakeY +
        (this.impactWorldPt.y - data.camera.y) * data.camera.zoom;
      this.drawFocusedImpactLines(
        ctx,
        sx,
        sy,
        width,
        height,
        impactStage >= 2 ? '#EFECE4' : '#0D0D0F',
        impactStage >= 2 ? this.impactAccentColor : '#FAF7F0'
      );
      ctx.restore();
    } else if (data.superFlashActive) {
      const caster = data.fighters.find((ft) => ft.slot === data.superFlashCasterSlot);
      const bannerAccent = caster ? getSuperBannerAccent(caster.id) : { primary: '#C8232C', secondary: '#EFECE4', bgAlpha: 'rgba(13, 13, 15, 0.84)' };
      ctx.fillStyle = bannerAccent.bgAlpha;
      ctx.fillRect(0, 0, width, height);
      this.drawMangaSpeedlines(ctx, width, height, bannerAccent.secondary);
    }

    // WORLD SPACE (LAYER 3: Rooftop Stage, Banners, Shadows, Fighters, World Particles)
    ctx.save();
    ctx.translate(width * 0.5 + data.camera.shakeX, height * 0.56 + data.camera.shakeY);
    ctx.scale(data.camera.zoom, data.camera.zoom);
    ctx.translate(-data.camera.x, -data.camera.y);

    if (data.debugMode) {
      ctx.save();
      ctx.strokeStyle = 'rgba(200, 35, 44, 0.35)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      const b = data.blastBounds;
      ctx.strokeRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
      ctx.restore();
    }

    if (!hasCustomPlate) {
      this.drawWeatheredBanners(ctx, timeSec);
    }
    this.drawPlatforms(ctx, data.platforms, timeSec, hasCustomPlate);

    // Ambient occlusion shadows under feet & Grimveil's idle planted scythe
    for (const f of data.fighters) {
      if (f.state !== 'KO') {
        this.drawFighterGroundShadow(ctx, f, data.platforms);
      }
    }

    // Visual dust puffs (under/around feet)
    this.drawVisualPuffs(ctx, 'dust');

    // Super Dash-Slash Ink Afterimages
    for (const f of data.fighters) {
      if (f.afterimages && f.afterimages.length > 0) {
        for (const ghost of f.afterimages) {
          ctx.save();
          ctx.globalAlpha = ghost.alpha * 0.65;
          const ghostRuntime: FighterRuntime = {
            ...f,
            joints: ghost.joints,
            weaponBase: ghost.weaponBase,
            weaponTip: ghost.weaponTip,
            facing: ghost.facing,
            id: ghost.id,
            invulnTimer: 0,
            flashTimer: 0,
            parrySuccessTimer: 0,
          };
          this.drawFighter25D(ctx, ghostRuntime, timeSec, `ghost_${f.slot}`, false);
          ctx.restore();
        }
      }
    }

    // Multi-layered tapered calligraphy smear trails
    for (const f of data.fighters) {
      this.drawSmearTrail(ctx, f);
    }

    for (const f of data.fighters) {
      if (f.state !== 'KO') {
        if (data.superFlashActive && data.superFlashCasterSlot === f.slot) {
          const superAcc = getSuperBannerAccent(f.id);
          ctx.save();
          const gx = f.x;
          const gy = f.y - 54;
          const flare = ctx.createRadialGradient(gx, gy, 10, gx, gy, 165);
          flare.addColorStop(0, 'rgba(255, 252, 245, 0.98)');
          flare.addColorStop(0.42, `${superAcc.primary}B0`);
          flare.addColorStop(1, 'rgba(13, 13, 15, 0)');
          ctx.fillStyle = flare;
          ctx.beginPath();
          ctx.arc(gx, gy, 165, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = superAcc.secondary;
          ctx.lineWidth = 2.4;
          for (let r = 0; r < 14; r++) {
            const ang = (r / 14) * Math.PI * 2 + (Date.now() % 400) * 0.002;
            ctx.beginPath();
            ctx.moveTo(gx + Math.cos(ang) * 32, gy + Math.sin(ang) * 32);
            ctx.lineTo(gx + Math.cos(ang) * 132, gy + Math.sin(ang) * 132);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Hit-Stop Chromatic Aberration Silhouette Offset during freeze vibration
        if (f.hitstopTimer > 0 && f.hitstunTimer > 0) {
          this.drawChromaticAberration(ctx, f, timeSec);
        }

        this.drawFighter25D(ctx, f, timeSec, `match_${f.slot}`, true);
      }
    }

    this.drawVisualPuffs(ctx, 'droplet');
    this.drawParticles(ctx, data.particles);

    if (data.debugMode) {
      this.drawDebugOverlays(ctx, data);
    }

    ctx.restore();

    // LAYER 4: Stage Weather Particles + Subtle Foreground Parallax Framing
    if (!hasCustomPlate) {
      this.drawForegroundParallaxFrame(ctx, width, height, bgParallax ? data.camera.x : 0, timeSec);
    }
    if (envParticles) {
      this.drawStageWeather(
        ctx,
        width,
        height,
        data.stage?.weather ?? 'petals',
        timeSec,
        bgParallax ? data.camera.x : 0
      );
    }

    if (data.slowMoActive) {
      this.drawMangaSpeedlines(ctx, width, height, 'rgba(13, 13, 15, 0.35)');
    }
    if (data.screenFlash > 0 && !isImpactFrame) {
      ctx.fillStyle = `rgba(255, 250, 240, ${Math.min(0.62, data.screenFlash)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle Warm Twilight Post-Process Vignette
    this.drawPostProcessVignette(ctx, width, height);

    ctx.restore();
  }

  /** Full-screen live animated Manga Stage backdrop for Menu, Fighters & Lobby */
  public renderMenuBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    timeSec: number,
    pointerParallaxX = 0,
    stage: StageDefinition | null = null,
    settings?: { environmentalParticles: boolean; backgroundParallax: boolean }
  ): void {
    this.ensurePaperTexture(ctx);
    const bgParallax = settings?.backgroundParallax ?? true;
    const envParticles = settings?.environmentalParticles ?? true;
    const cam: CameraState = {
      x: bgParallax ? Math.sin(timeSec * 0.2) * 26 + pointerParallaxX * 36 : 0,
      y: -70 + (bgParallax ? Math.cos(timeSec * 0.15) * 4 : 0),
      zoom: 1,
      shakeX: 0,
      shakeY: 0,
      shakeMag: 0,
    };

    ctx.save();
    this.drawActiveStageOrSky(ctx, width, height, cam, timeSec, stage, bgParallax);

    // Subtle ink courtyard ground strip along bottom edge to ground live menu showcases
    const horizonY = Math.round(height * 0.86);
    ctx.save();
    const deckGrad = ctx.createLinearGradient(0, horizonY - 10, 0, height);
    deckGrad.addColorStop(0, 'rgba(18, 16, 18, 0.08)');
    deckGrad.addColorStop(0.28, 'rgba(16, 14, 16, 0.78)');
    deckGrad.addColorStop(1, 'rgba(9, 9, 11, 0.96)');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(-10, horizonY, width + 20, height - horizonY + 12);

    ctx.strokeStyle = 'rgba(244, 239, 230, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 1);
    ctx.lineTo(width, horizonY + 1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(200, 35, 44, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    ctx.lineTo(width, horizonY + 4);
    ctx.stroke();
    ctx.restore();

    if (envParticles) {
      this.drawStageWeather(ctx, width, height, stage?.weather ?? 'petals', timeSec, cam.x * 0.35);
    }
    this.drawPostProcessVignette(ctx, width, height);
    ctx.restore();
  }

  public renderShowcaseFighter(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    fighter: FighterRuntime,
    transparentPedestal = true,
    accentColor = '#C8232C',
    victoryPose?: VictoryPoseId,
    frame = 0
  ): void {
    const timeSec = performance.now() * 0.001;
    if (victoryPose) {
      solveFighterSkeleton(fighter, () => 0, undefined, { id: victoryPose, frame });
    }

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    if (!transparentPedestal) {
      ctx.fillStyle = '#F4EFE6';
      ctx.fillRect(0, 0, width, height);
    }

    const scale = Math.max(0.58, Math.min(1.78, Math.min(width / 220, height / 195)));
    ctx.translate(width * 0.5, height * 0.85);
    ctx.scale(scale, scale);

    // Atmospheric grounded contact shadow + subtle ink meridian stroke beneath fighter boots
    ctx.save();
    const ao = ctx.createRadialGradient(0, 3, 4, 0, 3, 64);
    ao.addColorStop(0, 'rgba(13, 13, 15, 0.44)');
    ao.addColorStop(0.55, 'rgba(13, 13, 15, 0.18)');
    ao.addColorStop(1, 'rgba(13, 13, 15, 0)');
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.ellipse(0, 3, 64, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42, 6);
    ctx.quadraticCurveTo(0, 10, 44, 5);
    ctx.stroke();
    ctx.restore();

    this.drawFighter25D(ctx, fighter, timeSec, `showcase_${fighter.slot}_${fighter.id}`, true);
    ctx.restore();
  }

  private drawActiveStageOrSky(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cam: CameraState,
    timeSec: number,
    stage: StageDefinition | null,
    bgParallax: boolean
  ): void {
    if (stage?.assetStatus === 'ready' && stage.backdropUrl) {
      const img = this.getBackdropImage(stage.backdropUrl);
      if (img) {
        const coverScale = Math.max((width * 1.08) / img.naturalWidth, (height * 1.08) / img.naturalHeight);
        const drawW = img.naturalWidth * coverScale;
        const drawH = img.naturalHeight * coverScale;
        const maxShiftX = Math.max(0, (drawW - width) * 0.48);
        const maxShiftY = Math.max(0, (drawH - height) * 0.45);
        const shiftX = bgParallax ? Math.max(-maxShiftX, Math.min(maxShiftX, -cam.x * 0.05)) : 0;
        const shiftY = bgParallax ? Math.max(-maxShiftY, Math.min(maxShiftY, -cam.y * 0.025)) : 0;
        const dx = (width - drawW) * 0.5 + shiftX;
        const dy = (height - drawH) * 0.46 + shiftY;

        ctx.save();
        ctx.fillStyle = '#EFECE4';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, dx, dy, drawW, drawH);

        // Warm off-white Washi paper grain + combat-altitude readability wash
        if (this.paperPattern) {
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = this.paperPattern;
          ctx.fillRect(0, 0, width, height);
          ctx.globalAlpha = 1;
        }

        const combatWash = ctx.createLinearGradient(0, height * 0.12, 0, height * 0.85);
        combatWash.addColorStop(0, 'rgba(244, 239, 230, 0.04)');
        combatWash.addColorStop(0.55, 'rgba(244, 239, 230, 0.24)');
        combatWash.addColorStop(1, 'rgba(239, 236, 228, 0.08)');
        ctx.fillStyle = combatWash;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        return;
      }
    }
    this.drawSkyAndMoonlitBackdrop(ctx, width, height, cam, timeSec);
  }

  private drawStageWeather(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    weather: StageWeatherKind,
    timeSec: number,
    camX: number
  ): void {
    this.ensureWeatherPool();
    const dt = this.lastWeatherTimeSec < 0 ? 0.016 : Math.min(0.05, Math.max(0.001, timeSec - this.lastWeatherTimeSec));
    this.lastWeatherTimeSec = timeSec;

    const parallaxShift = (-camX * 0.00025) % 1;

    ctx.save();
    if (weather === 'mist') {
      for (let m = 0; m < 4; m++) {
        const drift = Math.sin(timeSec * (0.22 + m * 0.06) + m) * width * 0.08;
        const my = height * (0.48 + m * 0.1);
        const grad = ctx.createLinearGradient(0, my - 45, 0, my + 45);
        grad.addColorStop(0, 'rgba(244, 239, 230, 0)');
        grad.addColorStop(0.5, m % 2 === 0 ? 'rgba(244, 239, 230, 0.22)' : 'rgba(214, 207, 194, 0.16)');
        grad.addColorStop(1, 'rgba(244, 239, 230, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-40 + drift, my - 45, width + 80, 90);
      }
      ctx.restore();
      return;
    }

    for (let i = 0; i < this.weatherPool.length; i++) {
      const p = this.weatherPool[i];
      if (weather === 'embers') {
        p.nx = (p.nx + dt * p.vx * 0.35 + 1) % 1;
        p.ny = (p.ny - dt * p.vy * 1.45 + 1) % 1;
      } else if (weather === 'rain') {
        p.nx = (p.nx - dt * 0.24 + 1) % 1;
        p.ny = (p.ny + dt * 1.25) % 1;
      } else if (weather === 'snow') {
        p.nx = (p.nx + Math.sin(timeSec * 0.8 + p.phase) * dt * 0.025 + 1) % 1;
        p.ny = (p.ny + dt * p.vy * 0.85) % 1;
      } else {
        p.nx = (p.nx + dt * p.vx * 1.2 + Math.sin(timeSec * 0.9 + p.phase) * dt * 0.015 + 1) % 1;
        p.ny = (p.ny + dt * p.vy * 0.95) % 1;
      }
      p.rot += p.vRot * dt;

      const x = ((p.nx + parallaxShift + 1) % 1) * width;
      const y = p.ny * height;

      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = p.alpha;

      if (weather === 'rain') {
        ctx.strokeStyle = 'rgba(13, 13, 15, 0.42)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-5, 22);
        ctx.stroke();
      } else if (weather === 'snow') {
        ctx.fillStyle = '#FAF7F0';
        ctx.strokeStyle = 'rgba(13, 13, 15, 0.35)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (weather === 'embers') {
        const g = ctx.createRadialGradient(0, 0, 0.4, 0, 0, p.size * 1.6);
        g.addColorStop(0, 'rgba(254, 215, 170, 0.95)');
        g.addColorStop(0.45, 'rgba(200, 35, 44, 0.72)');
        g.addColorStop(1, 'rgba(200, 35, 44, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (weather === 'bamboo') {
        ctx.rotate(p.rot + 0.4);
        ctx.fillStyle = i % 3 === 0 ? '#181617' : '#3F3A34';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.7, p.size * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (weather === 'leaves') {
        ctx.rotate(p.rot);
        ctx.fillStyle = i % 3 === 0 ? '#C8232C' : '#181617';
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.65, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        // Petals (classic sakura / ink contrast petals)
        ctx.rotate(p.rot);
        ctx.fillStyle = i % 4 === 0 ? 'rgba(200, 35, 44, 0.78)' : 'rgba(13, 13, 15, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.05, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
    ctx.restore();
  }

  private drawSkyAndMoonlitBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cam: CameraState,
    timeSec: number
  ): void {
    // LAYER 1: Rich warm-to-cool twilight Washi sky (#F4EFE6 center -> #D8D0C1 outer edges)
    const skyGrad = ctx.createRadialGradient(
      width * 0.54,
      height * 0.34,
      width * 0.06,
      width * 0.5,
      height * 0.48,
      width * 0.86
    );
    skyGrad.addColorStop(0, '#F4EFE6');
    skyGrad.addColorStop(0.55, '#E9E2D4');
    skyGrad.addColorStop(1, '#D8D0C1');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    if (this.paperPattern) {
      ctx.save();
      ctx.globalAlpha = 0.48;
      // Subtle animated paper texture shimmer
      ctx.translate(Math.sin(timeSec * 0.4) * 1.5, Math.cos(timeSec * 0.3) * 1.5);
      ctx.fillStyle = this.paperPattern;
      ctx.fillRect(-4, -4, width + 8, height + 8);
      ctx.restore();
    }

    const px = -cam.x * 0.065;
    const py = -cam.y * 0.035;

    // Back clouds behind moon
    this.drawInkWashClouds(ctx, width, height, px, py, timeSec, 'back');

    // Giant Luminous Moon with Multi-Ring Atmospheric Halo & Ben-Day Halftone Crescent
    const moonX = width * 0.56 + px * 0.35;
    const moonY = height * 0.3 + py * 0.35;
    const moonR = Math.min(width, height) * 0.215;

    ctx.save();
    // Multi-ring atmospheric moon halo
    const outerHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.75, moonX, moonY, moonR * 2.05);
    outerHalo.addColorStop(0, 'rgba(245, 158, 11, 0.26)');
    outerHalo.addColorStop(0.45, 'rgba(200, 35, 44, 0.14)');
    outerHalo.addColorStop(1, 'rgba(216, 208, 193, 0)');
    ctx.fillStyle = outerHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 2.05, 0, Math.PI * 2);
    ctx.fill();

    // Inner warm luminous rim ring
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR + 12, 0.2, Math.PI * 1.6);
    ctx.stroke();

    const moonGrad = ctx.createRadialGradient(
      moonX - moonR * 0.22,
      moonY - moonR * 0.2,
      moonR * 0.1,
      moonX,
      moonY,
      moonR
    );
    moonGrad.addColorStop(0, 'rgba(255, 246, 214, 0.95)');
    moonGrad.addColorStop(0.55, 'rgba(235, 166, 98, 0.58)');
    moonGrad.addColorStop(0.88, 'rgba(200, 35, 44, 0.42)');
    moonGrad.addColorStop(1, 'rgba(200, 35, 44, 0.3)');

    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Ben-Day Halftone Shadow Crescent clipped inside moon
    ctx.save();
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.clip();

    if (this.halftonePattern) {
      ctx.fillStyle = this.halftonePattern;
      ctx.beginPath();
      ctx.arc(moonX + moonR * 0.26, moonY + moonR * 0.18, moonR * 1.02, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(200, 35, 44, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR + 4, -0.4, Math.PI * 1.35);
    ctx.stroke();

    // Front clouds drifting partially across moon
    this.drawInkWashClouds(ctx, width, height, px, py, timeSec, 'front');

    // Ink-brush bird flock gliding across upper moonlit sky
    ctx.save();
    ctx.strokeStyle = 'rgba(18, 16, 16, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let b = 0; b < 5; b++) {
      const bx = ((timeSec * (16 + b * 2.2) + b * 92 + px * 0.6) % (width + 180)) - 90;
      const by = height * (0.14 + (b % 3) * 0.04) + Math.sin(timeSec * 1.4 + b) * 7 + py * 0.4;
      const flap = Math.sin(timeSec * 6.5 + b * 1.3) * 3.5;
      const span = 7 + (b % 2) * 3;
      ctx.beginPath();
      ctx.moveTo(bx - span, by + flap);
      ctx.quadraticCurveTo(bx - span * 0.45, by - 3.5, bx, by);
      ctx.quadraticCurveTo(bx + span * 0.45, by - 3.5, bx + span, by + flap);
      ctx.stroke();
    }
    ctx.restore();

    // LAYER 2: 3-Depth Mountain Ridges, Pine Silhouettes, Pagoda, Torii Gate, Lantern Glow & Valley Mist
    // Depth 1: Distant hazy peak silhouette
    ctx.fillStyle = 'rgba(20, 18, 16, 0.055)';
    ctx.beginPath();
    ctx.moveTo(-60, height);
    ctx.lineTo(-60, height * 0.56 + py * 0.7);
    ctx.lineTo(width * 0.12 + px * 0.7, height * 0.39 + py * 0.7);
    ctx.lineTo(width * 0.36 + px * 0.7, height * 0.52 + py * 0.7);
    ctx.lineTo(width * 0.58 + px * 0.7, height * 0.34 + py * 0.7);
    ctx.lineTo(width * 0.84 + px * 0.7, height * 0.48 + py * 0.7);
    ctx.lineTo(width + 60, height * 0.42 + py * 0.7);
    ctx.lineTo(width + 60, height);
    ctx.closePath();
    ctx.fill();

    // Depth 2: Secondary ridge
    ctx.fillStyle = 'rgba(20, 18, 16, 0.085)';
    ctx.beginPath();
    ctx.moveTo(-60, height);
    ctx.lineTo(-60, height * 0.65 + py);
    ctx.lineTo(width * 0.16 + px, height * 0.48 + py);
    ctx.lineTo(width * 0.34 + px, height * 0.59 + py);
    ctx.lineTo(width * 0.54 + px, height * 0.42 + py);
    ctx.lineTo(width * 0.74 + px, height * 0.56 + py);
    ctx.lineTo(width * 0.92 + px, height * 0.45 + py);
    ctx.lineTo(width + 60, height * 0.57 + py);
    ctx.lineTo(width + 60, height);
    ctx.closePath();
    ctx.fill();

    // Valley mist band 1 between mountain ridges
    const mistDrift1 = Math.sin(timeSec * 0.28) * 42;
    const mistBand1 = ctx.createLinearGradient(0, height * 0.47, 0, height * 0.68);
    mistBand1.addColorStop(0, 'rgba(244, 239, 230, 0)');
    mistBand1.addColorStop(0.55, 'rgba(244, 239, 230, 0.48)');
    mistBand1.addColorStop(1, 'rgba(244, 239, 230, 0)');
    ctx.fillStyle = mistBand1;
    ctx.fillRect(-50 + mistDrift1 * 0.35, height * 0.47, width + 100, height * 0.22);

    // Mid-distance ridge + multi-tiered Pagoda & Torii silhouettes with warm flickering lanterns & pines
    const pxMid = px * 1.65;
    const pyMid = py * 1.4;
    ctx.fillStyle = 'rgba(16, 14, 15, 0.14)';
    ctx.beginPath();
    ctx.moveTo(-60, height);
    ctx.lineTo(-60, height * 0.74 + pyMid);
    ctx.lineTo(width * 0.20 + pxMid, height * 0.61 + pyMid);
    ctx.lineTo(width * 0.46 + pxMid, height * 0.72 + pyMid);
    ctx.lineTo(width * 0.76 + pxMid, height * 0.59 + pyMid);
    ctx.lineTo(width + 60, height * 0.70 + pyMid);
    ctx.lineTo(width + 60, height);
    ctx.closePath();
    ctx.fill();

    this.drawPineSilhouette(ctx, width * 0.12 + px * 2.0, height * 0.64 + pyMid, Math.min(width, height) * 0.085);
    this.drawPineSilhouette(ctx, width * 0.87 + px * 2.0, height * 0.65 + pyMid, Math.min(width, height) * 0.08);

    this.drawPagodaSilhouette(
      ctx,
      width * 0.2 + px * 2.1,
      height * 0.61 + pyMid,
      Math.min(width, height) * 0.12,
      timeSec
    );
    this.drawToriiSilhouette(
      ctx,
      width * 0.78 + px * 2.0,
      height * 0.60 + pyMid,
      Math.min(width, height) * 0.092,
      timeSec
    );

    // Drifting Valley Mist Band 2 separating mid-architecture from combat arena for crisp fighter readability
    const mistDrift2 = Math.cos(timeSec * 0.34) * 38;
    const mistGrad = ctx.createLinearGradient(0, height * 0.58, 0, height * 0.90);
    mistGrad.addColorStop(0, 'rgba(244, 239, 230, 0)');
    mistGrad.addColorStop(0.48, 'rgba(244, 239, 230, 0.52)');
    mistGrad.addColorStop(1, 'rgba(216, 208, 193, 0.14)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(-40 + mistDrift2 * 0.4, height * 0.58, width + 80, height * 0.34);

    ctx.restore();
  }

  private drawPineSilhouette(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    scale: number
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 15, 16, 0.22)';
    ctx.strokeStyle = 'rgba(16, 15, 16, 0.22)';
    ctx.lineWidth = Math.max(2, scale * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx - scale * 0.12, baseY - scale * 0.55, cx + scale * 0.08, baseY - scale * 0.95);
    ctx.stroke();

    const puffs = [
      { dx: -scale * 0.28, dy: -scale * 0.68, rx: scale * 0.26, ry: scale * 0.1 },
      { dx: scale * 0.22, dy: -scale * 0.85, rx: scale * 0.28, ry: scale * 0.11 },
      { dx: -scale * 0.04, dy: -scale * 1.05, rx: scale * 0.32, ry: scale * 0.12 },
    ];
    for (const pf of puffs) {
      ctx.beginPath();
      ctx.ellipse(cx + pf.dx, baseY + pf.dy, pf.rx, pf.ry, -0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawInkWashClouds(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    px: number,
    py: number,
    timeSec: number,
    layer: 'back' | 'front'
  ): void {
    const startIdx = layer === 'back' ? 0 : 2;
    const endIdx = layer === 'back' ? 2 : 5;
    for (let i = startIdx; i < endIdx; i++) {
      const speed = 7 + i * 3.1;
      const span = width + 480;
      const cx = ((timeSec * speed + i * 310) % span) - 240 + px * (layer === 'back' ? 0.32 : 0.55);
      const cy = height * (0.16 + (i % 3) * 0.095) + py * 0.4;
      const cw = 210 + (i % 2) * 95;

      ctx.save();
      ctx.globalAlpha = layer === 'back' ? 0.42 : 0.52;
      const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, cw * 0.58);
      if (layer === 'back') {
        grad.addColorStop(0, 'rgba(24, 22, 20, 0.16)');
        grad.addColorStop(1, 'rgba(24, 22, 20, 0)');
      } else {
        grad.addColorStop(0, i % 2 === 0 ? 'rgba(20, 18, 18, 0.14)' : 'rgba(244, 239, 230, 0.65)');
        grad.addColorStop(1, 'rgba(244, 239, 230, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.52, cy + 4);
      ctx.quadraticCurveTo(cx - cw * 0.22, cy - 24, cx + cw * 0.14, cy - 10);
      ctx.quadraticCurveTo(cx + cw * 0.38, cy - 22, cx + cw * 0.56, cy + 3);
      ctx.quadraticCurveTo(cx + cw * 0.18, cy + 16, cx - cw * 0.52, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPaperLanternGlow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    timeSec: number,
    phase: number,
    crimsonTint = false
  ): void {
    const flicker = 0.85 + Math.sin(timeSec * 6.4 + phase) * 0.1 + Math.sin(timeSec * 14.2 + phase) * 0.05;
    const r = radius * flicker;
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, 1, x, y, r);
    if (crimsonTint) {
      glow.addColorStop(0, 'rgba(254, 243, 199, 0.92)');
      glow.addColorStop(0.28, 'rgba(200, 35, 44, 0.62)');
      glow.addColorStop(1, 'rgba(200, 35, 44, 0)');
    } else {
      glow.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
      glow.addColorStop(0.32, 'rgba(245, 158, 11, 0.56)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Small lantern body silhouette
    ctx.fillStyle = crimsonTint ? '#C8232C' : '#F59E0B';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, 2.8, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawPagodaSilhouette(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    scale: number,
    timeSec: number
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 15, 16, 0.24)';
    const tiers = 3;
    for (let t = 0; t < tiers; t++) {
      const ty = baseY - t * scale * 0.52;
      const rw = scale * (0.95 - t * 0.18);
      const rh = scale * 0.22;
      ctx.fillRect(cx - rw * 0.36, ty - rh * 1.4, rw * 0.72, rh * 1.5);
      ctx.beginPath();
      ctx.moveTo(cx - rw * 0.84, ty - rh * 0.85);
      ctx.quadraticCurveTo(cx - rw * 0.45, ty - rh * 0.55, cx, ty - rh * 1.45);
      ctx.quadraticCurveTo(cx + rw * 0.45, ty - rh * 0.55, cx + rw * 0.84, ty - rh * 0.85);
      ctx.quadraticCurveTo(cx + rw * 0.38, ty - rh * 0.25, cx, ty - rh * 0.45);
      ctx.quadraticCurveTo(cx - rw * 0.38, ty - rh * 0.25, cx - rw * 0.84, ty - rh * 0.85);
      ctx.closePath();
      ctx.fill();

      // Flickering paper lanterns hanging from pagoda eaves
      if (t === 0 || t === 2) {
        this.drawPaperLanternGlow(ctx, cx - rw * 0.62, ty - rh * 0.48, 22, timeSec, t * 2.1, t === 2);
        this.drawPaperLanternGlow(ctx, cx + rw * 0.62, ty - rh * 0.48, 22, timeSec, t * 3.4 + 1, t === 2);
      }
    }
    ctx.fillStyle = 'rgba(16, 15, 16, 0.24)';
    ctx.fillRect(cx - 1.5, baseY - scale * 2.05, 3, scale * 0.55);
    ctx.restore();
  }

  private drawToriiSilhouette(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    scale: number,
    timeSec: number
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 16, 0.22)';
    const w = scale * 1.12;
    const h = scale * 1.12;
    ctx.fillRect(cx - w * 0.32, baseY - h * 0.88, scale * 0.1, h * 0.92);
    ctx.fillRect(cx + w * 0.22, baseY - h * 0.88, scale * 0.1, h * 0.92);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.64, baseY - h * 0.96);
    ctx.quadraticCurveTo(cx, baseY - h * 0.82, cx + w * 0.64, baseY - h * 0.96);
    ctx.lineTo(cx + w * 0.56, baseY - h * 0.82);
    ctx.quadraticCurveTo(cx, baseY - h * 0.72, cx - w * 0.56, baseY - h * 0.82);
    ctx.closePath();
    ctx.fill();
    // Subtle vermilion shrine lintel accent on Torii top crossbeam
    ctx.fillStyle = 'rgba(200, 35, 44, 0.28)';
    ctx.fillRect(cx - w * 0.44, baseY - h * 0.66, w * 0.88, scale * 0.08);
    ctx.fillRect(cx - w * 0.32, baseY - h * 0.88, scale * 0.1, h * 0.92);
    ctx.fillRect(cx + w * 0.22, baseY - h * 0.88, scale * 0.1, h * 0.92);

    // Flanking shrine stone/paper lanterns
    this.drawPaperLanternGlow(ctx, cx - w * 0.52, baseY - h * 0.22, 26, timeSec, 1.4, false);
    this.drawPaperLanternGlow(ctx, cx + w * 0.52, baseY - h * 0.22, 26, timeSec, 3.8, true);
    ctx.restore();
  }

  private drawWeatheredBanners(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const banners = [
      { x: -375, kanji: '墨', accent: '#C8232C', phase: 0.2 },
      { x: 375, kanji: '魂', accent: '#1E40AF', phase: 1.9 },
    ];
    for (const b of banners) {
      ctx.save();
      const topY = -175;
      const poleBottomY = 4;

      ctx.strokeStyle = 'rgba(13, 13, 15, 0.82)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x, poleBottomY);
      ctx.lineTo(b.x, topY - 12);
      ctx.stroke();

      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - 20, topY);
      ctx.lineTo(b.x + 20, topY);
      ctx.stroke();

      const sway1 = Math.sin(timeSec * 2.1 + b.phase) * 7;
      const sway2 = Math.sin(timeSec * 2.1 + b.phase - 1.1) * 14;
      const sway3 = Math.sin(timeSec * 2.1 + b.phase - 2.2) * 20;

      ctx.fillStyle = 'rgba(13, 13, 15, 0.88)';
      ctx.beginPath();
      ctx.moveTo(b.x - 16, topY + 2);
      ctx.lineTo(b.x + 16, topY + 2);
      ctx.bezierCurveTo(
        b.x + 16 + sway1,
        topY + 42,
        b.x + 15 + sway2,
        topY + 95,
        b.x + 14 + sway3,
        topY + 132
      );
      ctx.lineTo(b.x + 3 + sway3 * 0.92, topY + 118);
      ctx.lineTo(b.x - 6 + sway3 * 0.95, topY + 136);
      ctx.lineTo(b.x - 16 + sway3, topY + 124);
      ctx.bezierCurveTo(
        b.x - 16 + sway2,
        topY + 90,
        b.x - 16 + sway1,
        topY + 42,
        b.x - 16,
        topY + 2
      );
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = b.accent;
      ctx.fillRect(b.x - 16, topY + 2, 32, 6);

      ctx.fillStyle = 'rgba(244, 239, 230, 0.78)';
      ctx.font = '800 18px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.kanji, b.x + sway1 * 0.75, topY + 54);
      ctx.restore();
    }
  }

  private drawPlatforms(
    ctx: CanvasRenderingContext2D,
    platforms: Platform[],
    timeSec: number,
    hasCustomPlate = false
  ): void {
    for (const p of platforms) {
      ctx.save();
      if (p.isMainStage) {
        if (hasCustomPlate) {
          // Grounded Stone & Ink Stage Deck that blends seamlessly into illustrated manga plates
          // Keep wall-slide sides crisp and readable without covering backdrop architecture
          for (const side of ['left', 'right'] as const) {
            const wx = side === 'left' ? p.x : p.x + p.w - 36;
            ctx.fillStyle = 'rgba(16, 15, 17, 0.92)';
            ctx.fillRect(wx, p.y + 16, 36, 128);
            const rimX = side === 'left' ? wx + 1.5 : wx + 34.5;
            ctx.strokeStyle = 'rgba(244, 239, 230, 0.85)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(rimX, p.y + 18);
            ctx.lineTo(rimX, p.y + 140);
            ctx.stroke();
            ctx.fillStyle = '#C8232C';
            ctx.fillRect(side === 'left' ? wx : wx + 30, p.y + 132, 6, 4);
          }

          ctx.fillStyle = 'rgba(13, 13, 15, 0.92)';
          ctx.beginPath();
          ctx.moveTo(p.x - 16, p.y - 4);
          ctx.lineTo(p.x + p.w + 16, p.y - 4);
          ctx.lineTo(p.x + p.w + 8, p.y + 18);
          ctx.lineTo(p.x + p.w - 16, p.y + 28);
          ctx.lineTo(p.x + 16, p.y + 28);
          ctx.lineTo(p.x - 8, p.y + 18);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#F4EFE6';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(p.x - 8, p.y + 2);
          ctx.lineTo(p.x + p.w + 8, p.y + 2);
          ctx.stroke();

          ctx.fillStyle = '#C8232C';
          ctx.fillRect(p.x - 14, p.y - 2, 10, 7);
          ctx.fillRect(p.x + p.w + 4, p.y - 2, 10, 7);

          ctx.strokeStyle = 'rgba(200, 35, 44, 0.78)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(0, p.y - 2);
          ctx.lineTo(0, p.y + 16);
          ctx.stroke();
          ctx.restore();
          continue;
        }
        // LAYER 3: Detailed Cracked Stone & Timber Shrine Rooftop Stage + Wall-Jump Stone Retaining Walls
        // 1. Recessed Dark Timber Fascia & Solid Wall-Jump Side Walls (y = 16..148 at x = p.x and p.x + p.w)
        ctx.fillStyle = '#141214';
        ctx.fillRect(p.x + 16, p.y + 24, p.w - 32, 22);

        // Left & Right Wall-Slide Stone Retaining Walls
        for (const side of ['left', 'right'] as const) {
          const wx = side === 'left' ? p.x : p.x + p.w - 44;
          ctx.fillStyle = '#141315';
          ctx.beginPath();
          ctx.moveTo(wx, p.y + 18);
          ctx.lineTo(wx + 44, p.y + 18);
          ctx.lineTo(side === 'left' ? wx + 36 : wx + 44, p.y + 154);
          ctx.lineTo(side === 'left' ? wx : wx + 8, p.y + 154);
          ctx.closePath();
          ctx.fill();

          // Stone block mortar seams & timber cross-brace
          ctx.strokeStyle = 'rgba(244, 239, 230, 0.22)';
          ctx.lineWidth = 1.2;
          for (let wy = 46; wy <= 132; wy += 28) {
            ctx.beginPath();
            ctx.moveTo(wx + 4, p.y + wy);
            ctx.lineTo(wx + 40, p.y + wy);
            ctx.stroke();
          }

          // Crisp outer vertical wall rim highlight showing wall-slide surface
          const rimX = side === 'left' ? wx + 1.5 : wx + 42.5;
          ctx.strokeStyle = 'rgba(244, 239, 230, 0.72)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(rimX, p.y + 20);
          ctx.lineTo(rimX, p.y + 146);
          ctx.stroke();

          // Subtle crimson masonry marker at base of wall-slide zone
          ctx.fillStyle = '#C8232C';
          ctx.fillRect(side === 'left' ? wx : wx + 38, p.y + 136, 6, 4);
        }

        // Deep supporting pillars below inner deck
        ctx.fillStyle = 'rgba(13, 13, 15, 0.24)';
        ctx.fillRect(p.x + 56, p.y + 44, 26, 340);
        ctx.fillRect(p.x + p.w - 82, p.y + 44, 26, 340);

        // 2. Main Cracked Stone Rooftop Deck with upturn eaves
        ctx.fillStyle = '#0D0D0F';
        ctx.beginPath();
        ctx.moveTo(p.x - 20, p.y - 5);
        ctx.lineTo(p.x - 4, p.y);
        ctx.lineTo(p.x + p.w + 4, p.y);
        ctx.lineTo(p.x + p.w + 20, p.y - 5);
        ctx.lineTo(p.x + p.w + 10, p.y + 20);
        ctx.lineTo(p.x + p.w - 22, p.y + 34);
        ctx.lineTo(p.x + 22, p.y + 34);
        ctx.lineTo(p.x - 10, p.y + 20);
        ctx.closePath();
        ctx.fill();

        // 3. Kawara Rooftop Tile Scallops along underside of eaves
        ctx.fillStyle = '#1A181A';
        ctx.strokeStyle = 'rgba(244, 239, 230, 0.22)';
        ctx.lineWidth = 1.1;
        const tileStep = 28;
        for (let tx = p.x + 14; tx < p.x + p.w - 14; tx += tileStep) {
          ctx.beginPath();
          ctx.arc(tx, p.y + 26, 11, 0, Math.PI);
          ctx.fill();
          ctx.stroke();
        }

        // 4. Crisp Chipped Paper-White Top Stone Bevel
        ctx.strokeStyle = '#F4EFE6';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(p.x - 8, p.y + 2);
        ctx.lineTo(p.x + p.w * 0.29, p.y + 2);
        ctx.moveTo(p.x + p.w * 0.31, p.y + 2);
        ctx.lineTo(p.x + p.w * 0.67, p.y + 2);
        ctx.moveTo(p.x + p.w * 0.69, p.y + 2);
        ctx.lineTo(p.x + p.w + 8, p.y + 2);
        ctx.stroke();

        // 5. Timber beam highlight line & weathered stone fractures
        ctx.strokeStyle = 'rgba(200, 35, 44, 0.38)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x + 22, p.y + 36);
        ctx.lineTo(p.x + p.w - 22, p.y + 36);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(244, 239, 230, 0.32)';
        ctx.lineWidth = 1.3;
        const crackOffsets = [0.12, 0.27, 0.44, 0.61, 0.77, 0.89];
        for (const frac of crackOffsets) {
          const cx = p.x + p.w * frac;
          ctx.beginPath();
          ctx.moveTo(cx, p.y + 3);
          ctx.lineTo(cx - 5, p.y + 15);
          ctx.lineTo(cx + 3, p.y + 27);
          ctx.stroke();
        }

        // 6. Ledge Grab Crimson Brackets + Ornate Corner Shrine Stone Lantern Posts + Inner Pillar Glow
        ctx.fillStyle = '#C8232C';
        ctx.fillRect(p.x - 16, p.y - 2, 11, 8);
        ctx.fillRect(p.x + p.w + 5, p.y - 2, 11, 8);

        for (const postX of [p.x + 20, p.x + p.w - 20]) {
          ctx.fillStyle = '#181618';
          ctx.fillRect(postX - 5, p.y - 28, 10, 28);
          ctx.beginPath();
          ctx.moveTo(postX - 11, p.y - 28);
          ctx.lineTo(postX, p.y - 36);
          ctx.lineTo(postX + 11, p.y - 28);
          ctx.closePath();
          ctx.fill();
          this.drawPaperLanternGlow(ctx, postX, p.y - 21, 20, timeSec, postX * 0.02, postX > 0);
        }

        this.drawPaperLanternGlow(ctx, p.x + 69, p.y + 60, 26, timeSec, 0.6, false);
        this.drawPaperLanternGlow(ctx, p.x + p.w - 69, p.y + 60, 26, timeSec, 2.7, true);

        // Center duel meridian mark
        ctx.strokeStyle = 'rgba(200, 35, 44, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, p.y - 2);
        ctx.lineTo(0, p.y + 18);
        ctx.stroke();
      } else {
        // Carved Timber Shrine Crossbeam Platform with warm wood highlight & crimson end tassels
        ctx.fillStyle = '#181618';
        ctx.beginPath();
        ctx.moveTo(p.x - 8, p.y - 2);
        ctx.lineTo(p.x + p.w + 8, p.y - 2);
        ctx.lineTo(p.x + p.w - 6, p.y + 14);
        ctx.lineTo(p.x + 6, p.y + 14);
        ctx.closePath();
        ctx.fill();

        // Carved wood plank notches
        ctx.strokeStyle = 'rgba(244, 239, 230, 0.2)';
        ctx.lineWidth = 1;
        for (let bx = p.x + 32; bx < p.x + p.w - 24; bx += 36) {
          ctx.beginPath();
          ctx.moveTo(bx, p.y + 2);
          ctx.lineTo(bx - 3, p.y + 13);
          ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(244, 239, 230, 0.82)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(p.x + 2, p.y + 1.5);
        ctx.lineTo(p.x + p.w - 2, p.y + 1.5);
        ctx.stroke();

        // Subtle crimson lacquer trim + small swaying end-tassels
        const sway = Math.sin(timeSec * 2.5 + p.x * 0.02) * 2.4;
        ctx.fillStyle = '#C8232C';
        ctx.fillRect(p.x + 4, p.y + 4, 7, 4);
        ctx.fillRect(p.x + p.w - 11, p.y + 4, 7, 4);
        ctx.strokeStyle = '#C8232C';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x + 7, p.y + 13);
        ctx.lineTo(p.x + 7 + sway, p.y + 22);
        ctx.moveTo(p.x + p.w - 7, p.y + 13);
        ctx.lineTo(p.x + p.w - 7 + sway, p.y + 22);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawForegroundParallaxFrame(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    timeSec: number
  ): void {
    // LAYER 4: 1.28x Foreground Parallax Framing (out-of-focus dark eaves, corner lanterns, foreground petals/embers)
    const fgShiftX = -camX * 1.28 * 0.16;

    ctx.save();
    // Bottom-left blurred/dark foreground shrine roof eave + tōrō lantern corner
    ctx.save();
    ctx.translate(fgShiftX, 0);
    ctx.fillStyle = 'rgba(10, 10, 12, 0.86)';
    ctx.beginPath();
    ctx.moveTo(-120, height + 20);
    ctx.lineTo(-120, height - 92);
    ctx.quadraticCurveTo(width * 0.08, height - 66, width * 0.19, height + 20);
    ctx.closePath();
    ctx.fill();

    // Foreground left stone lantern silhouette & warm glow
    const lx = 38;
    const ly = height - 74;
    ctx.fillStyle = 'rgba(13, 13, 15, 0.92)';
    ctx.fillRect(lx - 8, ly - 14, 16, 20);
    ctx.beginPath();
    ctx.moveTo(lx - 18, ly - 14);
    ctx.lineTo(lx, ly - 28);
    ctx.lineTo(lx + 18, ly - 14);
    ctx.closePath();
    ctx.fill();
    this.drawPaperLanternGlow(ctx, lx, ly - 4, 48, timeSec, 1.1, false);

    // Bottom-right foreground roof eave & crimson corner lantern
    ctx.fillStyle = 'rgba(10, 10, 12, 0.86)';
    ctx.beginPath();
    ctx.moveTo(width + 120, height + 20);
    ctx.lineTo(width + 120, height - 96);
    ctx.quadraticCurveTo(width * 0.92, height - 68, width * 0.81, height + 20);
    ctx.closePath();
    ctx.fill();

    const rx = width - 42;
    const ry = height - 78;
    ctx.fillStyle = 'rgba(13, 13, 15, 0.92)';
    ctx.fillRect(rx - 8, ry - 14, 16, 20);
    ctx.beginPath();
    ctx.moveTo(rx - 18, ry - 14);
    ctx.lineTo(rx, ry - 28);
    ctx.lineTo(rx + 18, ry - 14);
    ctx.closePath();
    ctx.fill();
    this.drawPaperLanternGlow(ctx, rx, ry - 4, 48, timeSec, 3.2, true);
    ctx.restore();

    // Larger foreground drifting ink-petals & glowing crimson embers passing across screen at 1.28x parallax
    for (let i = 0; i < 20; i++) {
      const seed = i * 149.7;
      const speedX = 24 + (i % 5) * 9;
      const speedY = 12 + (i % 4) * 6;
      const px =
        ((timeSec * speedX + seed * 3.1 + Math.sin(timeSec * 0.95 + i) * 32 + fgShiftX * 0.6) %
          (width + 80)) -
        40;
      const py = ((timeSec * speedY + seed * 1.9) % (height + 40)) - 20;
      const rot = timeSec * (1.3 + (i % 3) * 0.65) + i;
      const isEmber = i % 3 === 0;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      if (isEmber) {
        const emberGlow = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 7);
        emberGlow.addColorStop(0, 'rgba(254, 215, 170, 0.9)');
        emberGlow.addColorStop(0.4, 'rgba(200, 35, 44, 0.65)');
        emberGlow.addColorStop(1, 'rgba(200, 35, 44, 0)');
        ctx.fillStyle = emberGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(13, 13, 15, 0.36)' : 'rgba(13, 13, 15, 0.2)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5 + (i % 3), 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawPostProcessVignette(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.save();
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      Math.min(width, height) * 0.38,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, 'rgba(13, 13, 15, 0)');
    vig.addColorStop(0.7, 'rgba(28, 22, 18, 0.08)');
    vig.addColorStop(1, 'rgba(13, 13, 15, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  private drawFighterGroundShadow(
    ctx: CanvasRenderingContext2D,
    f: FighterRuntime,
    platforms: Platform[]
  ): void {
    let bestY: number | null = null;
    for (const p of platforms) {
      if (f.x >= p.x && f.x <= p.x + p.w && f.y <= p.y + 6) {
        if (bestY === null || p.y < bestY) bestY = p.y;
      }
    }
    if (bestY === null) return;

    const dist = Math.max(0, bestY - f.y);
    const alpha = Math.max(0.08, 0.36 - dist * 0.0014);
    const radiusX = Math.max(18, 44 - dist * 0.06);

    ctx.save();
    const ao = ctx.createRadialGradient(f.x, bestY + 2, 2, f.x, bestY + 2, radiusX);
    ao.addColorStop(0, `rgba(13, 13, 15, ${alpha})`);
    ao.addColorStop(0.6, `rgba(13, 13, 15, ${alpha * 0.55})`);
    ao.addColorStop(1, 'rgba(13, 13, 15, 0)');
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.ellipse(f.x, bestY + 2, radiusX, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Planted weapon contact shadow for Grimveil scythe in idle
    const wType = f.id === 'custom' && f.customSpec ? f.customSpec.weaponType : f.id === 'grimveil' ? 'scythe' : null;
    if (wType === 'scythe' && f.state === 'IDLE' && dist < 8) {
      ctx.fillStyle = 'rgba(13, 13, 15, 0.28)';
      ctx.beginPath();
      ctx.ellipse(f.weaponTip.x, bestY + 2, 16, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = f.slot === 1 ? 'rgba(200, 35, 44, 0.85)' : 'rgba(30, 64, 175, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(f.x - 18, bestY + 7);
    ctx.lineTo(f.x + 18, bestY + 7);
    ctx.stroke();
    ctx.restore();
  }

  private drawVisualPuffs(ctx: CanvasRenderingContext2D, kind: 'dust' | 'droplet'): void {
    for (const p of this.visualPuffs) {
      if (p.kind !== kind) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (kind === 'dust') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(13, 13, 15, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0.2, Math.PI * 1.35);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r * 1.4, p.r * 0.75, Math.atan2(p.vy, p.vx), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawSmearTrail(ctx: CanvasRenderingContext2D, f: FighterRuntime): void {
    const isSuper = f.state === 'ATTACK_SUPER';
    const isHeavy = f.state.includes('HEAVY') || f.state === 'ATTACK_SPECIAL';
    const palette = getFighterTrailPalette(f);
    if (f.smearTrail.length >= 2) {
      drawSplineSmearTrail(ctx, f.smearTrail, palette, isHeavy, isSuper, 1);
    }
    if (f.offhandSmearTrail && f.offhandSmearTrail.length >= 2) {
      drawSplineSmearTrail(ctx, f.offhandSmearTrail, palette, isHeavy, isSuper, 0.9);
    }
  }

  private drawChromaticAberration(ctx: CanvasRenderingContext2D, f: FighterRuntime, timeSec: number): void {
    const offsets: Array<{ dx: number; color: string }> = [
      { dx: -3.5, color: 'rgba(200, 35, 44, 0.45)' },
      { dx: 3.5, color: 'rgba(6, 182, 212, 0.42)' },
    ];
    for (const o of offsets) {
      ctx.save();
      ctx.translate(o.dx, 0);
      ctx.globalAlpha = 0.55;
      const j = f.joints;
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(j.head.worldX, j.head.worldY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = o.color;
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo((j.lShoulder.worldX + j.rShoulder.worldX) * 0.5, (j.lShoulder.worldY + j.rShoulder.worldY) * 0.5);
      ctx.lineTo(j.pelvis.worldX, j.pelvis.worldY);
      ctx.lineTo(j.lFoot.worldX, j.lFoot.worldY);
      ctx.moveTo(j.pelvis.worldX, j.pelvis.worldY);
      ctx.lineTo(j.rFoot.worldX, j.rFoot.worldY);
      ctx.stroke();
      ctx.restore();
    }
    void timeSec;
  }

  /** Multi-node trailing cloth physics ribbon (sashes, scarves, headbands, belt cords) */
  private updateAndDrawClothRibbon(
    ctx: CanvasRenderingContext2D,
    chainKey: string,
    anchorX: number,
    anchorY: number,
    fighterVx: number,
    fighterVy: number,
    facing: 1 | -1,
    nodeCount: number,
    segLen: number,
    baseWidth: number,
    fillColor: string,
    outlineColor: string,
    timeSec: number,
    phaseOffset: number,
    gravityBias = 0.35
  ): void {
    let nodes = this.clothChains.get(chainKey);
    if (!nodes || nodes.length !== nodeCount) {
      nodes = [];
      for (let i = 0; i < nodeCount; i++) {
        nodes.push({ x: anchorX - facing * i * segLen * 0.7, y: anchorY + i * segLen * 0.35 });
      }
      this.clothChains.set(chainKey, nodes);
    }

    // Snap root if fighter warped (e.g. respawn or mode switch)
    if (Math.hypot(nodes[0].x - anchorX, nodes[0].y - anchorY) > 120) {
      for (let i = 0; i < nodeCount; i++) {
        nodes[i].x = anchorX - facing * i * segLen * 0.65;
        nodes[i].y = anchorY + i * segLen * 0.3;
      }
    }

    nodes[0].x = anchorX;
    nodes[0].y = anchorY;

    const windX = -facing * 1.15 + Math.sin(timeSec * 3.1 + phaseOffset) * 1.25 - fighterVx * 0.42;
    const windY = gravityBias + Math.cos(timeSec * 2.7 + phaseOffset) * 0.42 - fighterVy * 0.25;

    for (let i = 1; i < nodeCount; i++) {
      const prev = nodes[i - 1];
      const curr = nodes[i];
      const wave = Math.sin(timeSec * 7.2 - i * 0.9 + phaseOffset) * (0.45 + i * 0.14);
      curr.x += windX * (0.38 + i * 0.08);
      curr.y += windY * (0.38 + i * 0.08) + wave;

      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      curr.x = prev.x + (dx / dist) * segLen;
      curr.y = prev.y + (dy / dist) * segLen;
    }

    // Draw tapered polygon ribbon
    const leftPts: Vec2[] = [];
    const rightPts: Vec2[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const p0 = nodes[Math.max(0, i - 1)];
      const p1 = nodes[Math.min(nodeCount - 1, i + 1)];
      const dir = norm(p1.x - p0.x, p1.y - p0.y);
      const side = perp(dir);
      const t = i / (nodeCount - 1);
      const halfW = baseWidth * (1 - t * 0.78);
      leftPts.push({ x: nodes[i].x + side.x * halfW, y: nodes[i].y + side.y * halfW });
      rightPts.push({ x: nodes[i].x - side.x * halfW, y: nodes[i].y - side.y * halfW });
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < nodeCount; i++) {
      ctx.lineTo(leftPts[i].x, leftPts[i].y);
    }
    for (let i = nodeCount - 1; i >= 0; i--) {
      ctx.lineTo(rightPts[i].x, rightPts[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  private drawFighter25D(
    ctx: CanvasRenderingContext2D,
    f: FighterRuntime,
    timeSec: number,
    clothPrefix: string,
    enableCloth: boolean
  ): void {
    const j = f.joints;
    const isInvuln = f.invulnTimer > 0;
    const isHitFlash = f.flashTimer > 0;

    ctx.save();
    if (
      isInvuln &&
      (f.state === 'AIR_DODGE' || f.state === 'TECH_ROLL' || f.state === 'LEDGE_ROLL')
    ) {
      ctx.globalAlpha = 0.65;
    } else if (isInvuln && f.state === 'DASH') {
      ctx.globalAlpha = 0.9;
    }

    const shoulderMid: ProjectedJoint = {
      name: 'pelvis',
      worldX: (j.lShoulder.worldX + j.rShoulder.worldX) * 0.5,
      worldY: (j.lShoulder.worldY + j.rShoulder.worldY) * 0.5,
      worldZ: (j.lShoulder.worldZ + j.rShoulder.worldZ) * 0.5,
    };
    const waistPt: Vec2 = {
      x: shoulderMid.worldX + (j.pelvis.worldX - shoulderMid.worldX) * 0.56,
      y: shoulderMid.worldY + (j.pelvis.worldY - shoulderMid.worldY) * 0.56,
    };

    const torsoZ = (shoulderMid.worldZ + j.pelvis.worldZ) * 0.5;
    const lArmZ = (j.lShoulder.worldZ + j.lElbow.worldZ + j.lHand.worldZ) / 3;
    const rArmZ = (j.rShoulder.worldZ + j.rElbow.worldZ + j.rHand.worldZ) / 3;
    const weaponZ = (f.weaponBase.z + f.weaponTip.z) * 0.5 + 0.5;

    const primitives: DrawPrimitive[] = [];

    // Secondary Cloth & Hair Physics Layer per Fighter
    if (enableCloth && !isHitFlash) {
      primitives.push({
        z: torsoZ - 1.5,
        draw: (c) => {
          if (f.id === 'kuroblade') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_kuro_sash1`,
              waistPt.x - f.facing * 4,
              waistPt.y + 2,
              f.vx,
              f.vy,
              f.facing,
              6,
              7.5,
              3.4,
              '#C8232C',
              '#0D0D0F',
              timeSec,
              0.4
            );
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_kuro_sash2`,
              waistPt.x - f.facing * 2,
              waistPt.y + 4,
              f.vx,
              f.vy,
              f.facing,
              5,
              6.5,
              2.6,
              '#181617',
              '#0D0D0F',
              timeSec,
              1.6
            );
          } else if (f.id === 'grimveil') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_grim_scarf`,
              shoulderMid.worldX - f.facing * 5,
              shoulderMid.worldY + 1,
              f.vx,
              f.vy,
              f.facing,
              7,
              9.5,
              5.4,
              '#161416',
              '#0D0D0F',
              timeSec,
              0.9,
              0.25
            );
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_grim_hem`,
              j.pelvis.worldX - f.facing * 6,
              j.pelvis.worldY + 4,
              f.vx,
              f.vy,
              f.facing,
              5,
              8.0,
              4.2,
              '#252225',
              '#0D0D0F',
              timeSec,
              2.3,
              0.55
            );
          } else if (f.id === 'onikaze') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_oni_head1`,
              j.head.worldX - f.facing * 11,
              j.head.worldY - 2,
              f.vx,
              f.vy,
              f.facing,
              6,
              7.8,
              2.8,
              '#C8232C',
              '#0D0D0F',
              timeSec,
              0.2,
              0.18
            );
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_oni_sash`,
              waistPt.x - f.facing * 5,
              waistPt.y + 2,
              f.vx,
              f.vy,
              f.facing,
              5,
              7.0,
              2.6,
              '#C8232C',
              '#0D0D0F',
              timeSec,
              1.7,
              0.35
            );
          } else if (f.id === 'kagero') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_kag_cord1`,
              waistPt.x - f.facing * 6,
              waistPt.y + 5,
              f.vx,
              f.vy,
              f.facing,
              5,
              6.8,
              4.0,
              '#0D0D0F',
              '#0D0D0F',
              timeSec,
              0.8,
              0.75
            );
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_kag_cord2`,
              waistPt.x + f.facing * 4,
              waistPt.y + 5,
              f.vx,
              f.vy,
              f.facing,
              4,
              6.2,
              3.2,
              '#C8232C',
              '#0D0D0F',
              timeSec,
              2.2,
              0.8
            );
          } else if (f.id === 'kard') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_kard_ribbon`,
              waistPt.x - f.facing * 4,
              waistPt.y + 1,
              f.vx,
              f.vy,
              f.facing,
              5,
              7.2,
              2.6,
              f.cosmetics?.appearance === 'scarlet_ronin' ? '#C8232C' : '#FAF7F0',
              '#0D0D0F',
              timeSec,
              0.7,
              0.2
            );
          } else if (f.id === 'ignis') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_ignis_band`,
              j.head.worldX - f.facing * 9,
              j.head.worldY - 2,
              f.vx,
              f.vy,
              f.facing,
              5,
              7.0,
              2.8,
              '#F97316',
              '#0D0D0F',
              timeSec,
              1.1,
              -0.18
            );
          } else if (f.id === 'caliber') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_caliber_plume`,
              j.head.worldX - f.facing * 8,
              j.head.worldY - 6,
              f.vx,
              f.vy,
              f.facing,
              6,
              7.6,
              3.4,
              '#2563EB',
              '#0D0D0F',
              timeSec,
              0.6,
              -0.25
            );
          } else if (f.id === 'sledge') {
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_sledge_cord`,
              waistPt.x - f.facing * 6,
              waistPt.y + 5,
              f.vx,
              f.vy,
              f.facing,
              5,
              6.5,
              3.6,
              f.cosmetics?.appearance === 'scarlet_ronin' ? '#C8232C' : '#3F3A34',
              '#0D0D0F',
              timeSec,
              1.4,
              0.7
            );
          } else {
            const customAccent =
              f.cosmetics?.appearance === 'scarlet_ronin'
                ? '#C8232C'
                : f.customSpec?.accentColor ?? '#C8232C';
            this.updateAndDrawClothRibbon(
              c,
              `${clothPrefix}_cust_head`,
              j.head.worldX - f.facing * 11,
              j.head.worldY - 2,
              f.vx,
              f.vy,
              f.facing,
              5,
              7.5,
              2.8,
              customAccent,
              '#0D0D0F',
              timeSec,
              0.5,
              0.22
            );
          }
        },
      });
    }

    primitives.push({
      z: torsoZ,
      draw: (c) => this.drawUnifiedBodyHull(c, f, shoulderMid, isHitFlash),
    });

    primitives.push({
      z: lArmZ,
      draw: (c) =>
        this.drawSeamlessArm(
          c,
          j.lShoulder,
          j.lElbow,
          j.lHand,
          shoulderMid,
          f.id,
          isHitFlash,
          true,
          f.facing,
          lArmZ >= torsoZ - 2,
          f.customSpec,
          f.cosmetics?.appearance
        ),
    });

    primitives.push({
      z: rArmZ,
      draw: (c) =>
        this.drawSeamlessArm(
          c,
          j.rShoulder,
          j.rElbow,
          j.rHand,
          shoulderMid,
          f.id,
          isHitFlash,
          false,
          f.facing,
          rArmZ >= torsoZ - 2,
          f.customSpec,
          f.cosmetics?.appearance
        ),
    });

    primitives.push({
      z: weaponZ,
      draw: (c) => {
        const skin: WeaponSkinId = f.cosmetics?.weaponSkin ?? 'standard';
        const wType: WeaponArchetype =
          f.id === 'custom' && f.customSpec
            ? f.customSpec.weaponType
            : f.id === 'grimveil'
              ? 'scythe'
              : f.id === 'onikaze'
                ? 'naginata'
                : f.id === 'kagero'
                  ? 'odachi'
                  : f.id === 'kard'
                    ? 'cards'
                    : f.id === 'ignis'
                      ? 'gauntlets'
                      : f.id === 'caliber'
                        ? 'gun'
                        : f.id === 'sledge'
                          ? 'sledge'
                          : 'sabre';
        if (wType === 'sabre') {
          this.drawHandInkedSabre(c, f.weaponBase.x, f.weaponBase.y, f.weaponTip.x, f.weaponTip.y, f.facing, isHitFlash, skin);
        } else if (wType === 'scythe') {
          this.drawHandInkedScythe(
            c,
            f.weaponBase.x,
            f.weaponBase.y,
            f.weaponTip.x,
            f.weaponTip.y,
            f.facing,
            f.state === 'IDLE',
            isHitFlash,
            skin
          );
        } else if (wType === 'naginata') {
          this.drawHandInkedNaginata(c, f.weaponBase.x, f.weaponBase.y, f.weaponTip.x, f.weaponTip.y, f.facing, isHitFlash, skin);
        } else if (wType === 'odachi') {
          this.drawHandInkedOdachi(c, f.weaponBase.x, f.weaponBase.y, f.weaponTip.x, f.weaponTip.y, f.facing, isHitFlash, skin);
        } else if (wType === 'cards') {
          this.drawHandInkedCards(c, f, timeSec, isHitFlash, skin);
        } else if (wType === 'gauntlets') {
          this.drawHandInkedGauntlets(c, f, shoulderMid, timeSec, isHitFlash, skin);
        } else if (wType === 'gun') {
          this.drawHandInkedGun(c, f, waistPt, timeSec, isHitFlash, skin);
        } else if (wType === 'sledge') {
          this.drawHandInkedSledge(c, f.weaponBase.x, f.weaponBase.y, f.weaponTip.x, f.weaponTip.y, f.facing, isHitFlash, skin);
        }
      },
    });

    primitives.push({
      z: j.head.worldZ + 0.6,
      draw: (c) =>
        this.drawVolumetricShadedHead(
          c,
          j.head.worldX,
          j.head.worldY,
          shoulderMid.worldX,
          shoulderMid.worldY,
          f.facing,
          f.id,
          isHitFlash,
          f.customSpec,
          f.cosmetics?.appearance,
          timeSec
        ),
    });

    primitives.sort((a, b) => a.z - b.z);
    for (const p of primitives) {
      p.draw(ctx);
    }

    // Active Emote Stamp Callout above head
    if ((f.emoteTimer ?? 0) > 0 && f.cosmetics?.emote && f.cosmetics.emote !== 'none') {
      const label = f.cosmetics.emote === 'osu_stamp' ? 'OSU! 押忍' : 'COME FORTH! 抜刀';
      const bob = Math.sin((f.emoteTimer ?? 0) * 0.25) * 3;
      const ex = j.head.worldX;
      const ey = j.head.worldY - 38 + bob;
      ctx.save();
      ctx.font = '800 13px "Barlow Condensed", sans-serif';
      const w = Math.max(84, ctx.measureText(label).width + 20);
      ctx.fillStyle = '#0D0D0F';
      ctx.strokeStyle = f.cosmetics.emote === 'osu_stamp' ? '#C8232C' : '#F59E0B';
      ctx.lineWidth = 2;
      ctx.fillRect(ex - w * 0.5, ey - 14, w, 22);
      ctx.strokeRect(ex - w * 0.5, ey - 14, w, 22);
      ctx.fillStyle = '#FAF7F0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, ex, ey - 3);
      ctx.restore();
    }

    // Visual Indicators for BLOCK, PARRY_ACTIVE, GUARD_STUN, and Ledge Invuln
    if (f.state === 'BLOCK') {
      const shieldX = j.pelvis.worldX + f.facing * 26;
      const shieldY = j.pelvis.worldY - 22;
      const guardRatio = Math.max(0.15, f.guardMeter / 100);
      ctx.strokeStyle = f.guardMeter < 30 ? 'rgba(220, 38, 38, 0.85)' : 'rgba(37, 99, 235, 0.82)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(
        shieldX,
        shieldY,
        34 * guardRatio + 10,
        f.facing === 1 ? -0.95 : Math.PI - 0.95,
        f.facing === 1 ? 0.95 : Math.PI + 0.95
      );
      ctx.stroke();
    }

    if (f.state === 'PARRY_ACTIVE' || f.parrySuccessTimer > 0) {
      ctx.strokeStyle = f.parrySuccessTimer > 0 ? '#FFFFFF' : '#60A5FA';
      ctx.lineWidth = f.parrySuccessTimer > 0 ? 4 : 2.5;
      ctx.beginPath();
      ctx.arc(j.pelvis.worldX, j.pelvis.worldY - 22, 48, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (f.state === 'GUARD_STUN') {
      const t = f.stateFrame * 0.18;
      for (let s = 0; s < 3; s++) {
        const ang = t + (s * Math.PI * 2) / 3;
        const sx = j.head.worldX + Math.cos(ang) * 20;
        const sy = j.head.worldY - 22 + Math.sin(ang) * 5;
        ctx.fillStyle = s % 2 === 0 ? '#DC2626' : '#0D0D0F';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (f.state === 'LEDGE_HANG' && f.invulnTimer > 0) {
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(j.pelvis.worldX, j.pelvis.worldY - 12, 36, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Grounded Dash horizontal ink-brush speed streaks
    if (f.state === 'DASH' && f.stateFrame <= 10) {
      ctx.save();
      ctx.strokeStyle = f.isChaseDodge ? '#C8232C' : '#0D0D0F';
      ctx.lineCap = 'round';
      for (let s = 0; s < 4; s++) {
        const sy = j.pelvis.worldY - 34 + s * 16;
        const sx = j.pelvis.worldX - f.facing * (14 + s * 7);
        const len = 36 + (3 - s) * 14;
        ctx.globalAlpha = 0.55 - s * 0.08;
        ctx.lineWidth = 2.6 - s * 0.35;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - f.facing * len, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Air Dodge white ink halo
    if (f.state === 'AIR_DODGE') {
      ctx.strokeStyle = f.isChaseDodge ? 'rgba(200, 35, 44, 0.88)' : 'rgba(255, 252, 245, 0.92)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(j.pelvis.worldX, j.pelvis.worldY - 22, 34, 46, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Gravity Cancel shimmering golden-white mid-air platform ring under feet
    if (f.isGravityCancel) {
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - 4, 30, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - 4, 34, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Wall Slide friction lines along wall contact side
    if (f.state === 'WALL_SLIDE' && f.wallSide) {
      const contactX = f.x + (f.wallSide === 'left' ? 13 : -13);
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.8;
      for (let k = 0; k < 3; k++) {
        const yOff = (f.stateFrame * 4 + k * 14) % 42;
        ctx.beginPath();
        ctx.moveTo(contactX, f.y - 12 - yOff);
        ctx.lineTo(contactX - (f.wallSide === 'left' ? 5 : -5), f.y - 22 - yOff);
        ctx.stroke();
      }
    }

    // Ground Pound downward V-shaped manga plunge speed lines
    if (f.state === 'ATTACK_GROUND_POUND' && f.vy > 3) {
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(f.x - 24, f.y - 98);
      ctx.lineTo(f.x, f.y - 36);
      ctx.lineTo(f.x + 24, f.y - 98);
      ctx.stroke();
      ctx.strokeStyle = '#C8232C';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(f.x - 14, f.y - 110);
      ctx.lineTo(f.x, f.y - 54);
      ctx.lineTo(f.x + 14, f.y - 110);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawUnifiedBodyHull(
    ctx: CanvasRenderingContext2D,
    f: FighterRuntime,
    shoulderMid: ProjectedJoint,
    hitFlash: boolean
  ): void {
    const j = f.joints;
    const id = f.id;
    const appearance = f.cosmetics?.appearance ?? 'classic_washi';
    const baseLight =
      id === 'custom' && f.customSpec
        ? f.customSpec.inkTone === 'light'
        : id === 'kuroblade' || id === 'onikaze' || id === 'kagero' || id === 'kard' || id === 'sledge';
    const isLightTone = appearance === 'midnight_sumi' ? false : baseLight;
    const bulk = id === 'custom' && f.customSpec ? f.customSpec.limbBulkScale : 1.0;

    const spineVec = norm(j.pelvis.worldX - shoulderMid.worldX, j.pelvis.worldY - shoulderMid.worldY);
    const latRight: Vec2 = { x: spineVec.y, y: -spineVec.x };

    const frontIsLeft = j.lFoot.worldZ >= j.rFoot.worldZ;
    const frontLegRaw = frontIsLeft
      ? { hip: j.lHip, knee: j.lKnee, foot: j.lFoot }
      : { hip: j.rHip, knee: j.rKnee, foot: j.rFoot };
    const backLegRaw = frontIsLeft
      ? { hip: j.rHip, knee: j.rKnee, foot: j.rFoot }
      : { hip: j.lHip, knee: j.lKnee, foot: j.lFoot };

    const zScale = (z: number) => Math.max(0.84, Math.min(1.16, 1 + z * 0.004));

    const neckPt: Vec2 = {
      x: shoulderMid.worldX + (j.head.worldX - shoulderMid.worldX) * 0.22,
      y: shoulderMid.worldY + (j.head.worldY - shoulderMid.worldY) * 0.22,
    };
    const waistPt: Vec2 = {
      x: shoulderMid.worldX + (j.pelvis.worldX - shoulderMid.worldX) * 0.56,
      y: shoulderMid.worldY + (j.pelvis.worldY - shoulderMid.worldY) * 0.56,
    };

    const shoulderHalfW =
      (id === 'kagero'
        ? 11.4
        : id === 'sledge'
          ? 10.6
          : id === 'kuroblade'
            ? 9.5
            : id === 'kard'
              ? 7.8
              : id === 'caliber'
                ? 8.2
                : 8.8) * bulk;
    const waistHalfW =
      (id === 'kagero' ? 5.6 : id === 'sledge' ? 5.4 : id === 'kuroblade' ? 4.4 : id === 'kard' ? 3.5 : 4.0) * bulk;
    const hipHalfW =
      (id === 'kagero' ? 7.6 : id === 'sledge' ? 7.3 : id === 'kuroblade' ? 6.4 : id === 'kard' ? 5.2 : 5.8) * bulk;

    const buildLegGeometry = (leg: { hip: ProjectedJoint; knee: ProjectedJoint; foot: ProjectedJoint }) => {
      const thighDir = norm(leg.knee.worldX - leg.hip.worldX, leg.knee.worldY - leg.hip.worldY);
      const shinDir = norm(leg.foot.worldX - leg.knee.worldX, leg.foot.worldY - leg.knee.worldY);

      const thighRight: Vec2 = { x: thighDir.y, y: -thighDir.x };
      const shinRight: Vec2 = { x: shinDir.y, y: -shinDir.x };

      const kScale = zScale(leg.knee.worldZ);
      const fScale = zScale(leg.foot.worldZ);

      const thighHalf = (id === 'kagero' || id === 'sledge' ? 5.2 : isLightTone ? 4.3 : 3.5) * bulk * kScale;
      const kneeHalf = (id === 'kagero' || id === 'sledge' ? 4.2 : isLightTone ? 3.5 : 2.8) * bulk * kScale;
      const midShinHalf =
        (id === 'kagero' || id === 'sledge' ? 6.6 : id === 'ignis' ? 6.8 : isLightTone ? 5.8 : 4.8) * bulk * fScale;
      const bootFlareHalf =
        (id === 'kagero' || id === 'sledge' ? 11.2 : id === 'ignis' ? 12.2 : isLightTone ? 10.0 : 8.6) * bulk * fScale;

      const midShinX = leg.knee.worldX + (leg.foot.worldX - leg.knee.worldX) * 0.56;
      const midShinY = leg.knee.worldY + (leg.foot.worldY - leg.knee.worldY) * 0.56;

      return {
        rightThigh: {
          x: (leg.hip.worldX + leg.knee.worldX) * 0.5 + thighRight.x * thighHalf,
          y: (leg.hip.worldY + leg.knee.worldY) * 0.5 + thighRight.y * thighHalf,
        },
        rightKnee: { x: leg.knee.worldX + thighRight.x * kneeHalf, y: leg.knee.worldY + thighRight.y * kneeHalf },
        rightMidShin: { x: midShinX + shinRight.x * midShinHalf, y: midShinY + shinRight.y * midShinHalf },
        rightBoot: {
          x: leg.foot.worldX + shinRight.x * bootFlareHalf + shinDir.x * 1.5,
          y: leg.foot.worldY + shinRight.y * bootFlareHalf + shinDir.y * 1.5,
        },
        soleMid: { x: leg.foot.worldX + shinDir.x * 3.5, y: leg.foot.worldY + shinDir.y * 2.5 },
        leftBoot: {
          x: leg.foot.worldX - shinRight.x * bootFlareHalf + shinDir.x * 1.5,
          y: leg.foot.worldY - shinRight.y * bootFlareHalf + shinDir.y * 1.5,
        },
        leftMidShin: { x: midShinX - shinRight.x * midShinHalf, y: midShinY - shinRight.y * midShinHalf },
        leftKnee: { x: leg.knee.worldX - thighRight.x * kneeHalf, y: leg.knee.worldY - thighRight.y * kneeHalf },
        leftThigh: {
          x: (leg.hip.worldX + leg.knee.worldX) * 0.5 - thighRight.x * thighHalf,
          y: (leg.hip.worldY + leg.knee.worldY) * 0.5 - thighRight.y * thighHalf,
        },
        midShinX,
        midShinY,
        shinOut: shinRight,
        shinDir,
        hip: leg.hip,
        knee: leg.knee,
        thighHalf,
      };
    };

    const frontLeg = buildLegGeometry(frontLegRaw);
    const backLeg = buildLegGeometry(backLegRaw);

    // 1. Draw Background Leg cleanly behind the torso & foreground leg (prevents crossing bowtie twist!)
    const backPerimeter: Vec2[] = [
      { x: j.pelvis.worldX + latRight.x * (hipHalfW * 0.85), y: j.pelvis.worldY + latRight.y * (hipHalfW * 0.85) - 4 },
      backLeg.rightThigh,
      backLeg.rightKnee,
      backLeg.rightMidShin,
      backLeg.rightBoot,
      backLeg.soleMid,
      backLeg.leftBoot,
      backLeg.leftMidShin,
      backLeg.leftKnee,
      backLeg.leftThigh,
      { x: j.pelvis.worldX - latRight.x * (hipHalfW * 0.85), y: j.pelvis.worldY - latRight.y * (hipHalfW * 0.85) - 4 },
    ];

    ctx.save();
    traceClosedSmoothSpline(ctx, backPerimeter);
    if (hitFlash) {
      ctx.fillStyle = '#C8232C';
      ctx.fill();
    } else {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = isLightTone ? (id === 'kagero' ? '#8B8275' : '#ADA596') : '#121011';
      ctx.fillRect(f.x - 180, f.y - 220, 360, 320);

      // Solid Sumi-Ink Flared Lower Calf & Boot on back leg
      ctx.fillStyle = '#0D0D0F';
      ctx.beginPath();
      ctx.moveTo(backLeg.midShinX + backLeg.shinOut.x * 26, backLeg.midShinY + backLeg.shinOut.y * 26);
      ctx.quadraticCurveTo(
        backLeg.midShinX,
        backLeg.midShinY + 3,
        backLeg.midShinX - backLeg.shinOut.x * 26,
        backLeg.midShinY - backLeg.shinOut.y * 26
      );
      ctx.lineTo(
        backLeg.leftBoot.x - backLeg.shinOut.x * 22 + backLeg.shinDir.x * 20,
        backLeg.leftBoot.y - backLeg.shinOut.y * 22 + backLeg.shinDir.y * 20
      );
      ctx.lineTo(
        backLeg.rightBoot.x + backLeg.shinOut.x * 22 + backLeg.shinDir.x * 20,
        backLeg.rightBoot.y + backLeg.shinOut.y * 22 + backLeg.shinDir.y * 20
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      traceClosedSmoothSpline(ctx, backPerimeter);
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();

    // 2. Draw Seamless Unified Torso + Foreground Leg Hull
    const perimeter: Vec2[] = [
      { x: neckPt.x + latRight.x * 4.2, y: neckPt.y + latRight.y * 4.2 },
      { x: shoulderMid.worldX + latRight.x * shoulderHalfW, y: shoulderMid.worldY + latRight.y * shoulderHalfW },
      { x: waistPt.x + latRight.x * waistHalfW, y: waistPt.y + latRight.y * waistHalfW },
      { x: j.pelvis.worldX + latRight.x * hipHalfW, y: j.pelvis.worldY + latRight.y * hipHalfW },
      frontLeg.rightThigh,
      frontLeg.rightKnee,
      frontLeg.rightMidShin,
      frontLeg.rightBoot,
      frontLeg.soleMid,
      frontLeg.leftBoot,
      frontLeg.leftMidShin,
      frontLeg.leftKnee,
      frontLeg.leftThigh,
      { x: j.pelvis.worldX - latRight.x * hipHalfW, y: j.pelvis.worldY - latRight.y * hipHalfW },
      { x: waistPt.x - latRight.x * waistHalfW, y: waistPt.y - latRight.y * waistHalfW },
      { x: shoulderMid.worldX - latRight.x * shoulderHalfW, y: shoulderMid.worldY - latRight.y * shoulderHalfW },
      { x: neckPt.x - latRight.x * 4.2, y: neckPt.y - latRight.y * 4.2 },
    ];

    ctx.save();
    traceClosedSmoothSpline(ctx, perimeter);

    if (hitFlash) {
      ctx.fillStyle = '#C8232C';
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.clip();

    if (isLightTone && (id === 'kuroblade' || id === 'kard' || id === 'sledge' || id === 'custom')) {
      const bodyGrad = ctx.createLinearGradient(
        shoulderMid.worldX + f.facing * 14,
        shoulderMid.worldY,
        j.pelvis.worldX - f.facing * 14,
        j.pelvis.worldY + 28
      );
      bodyGrad.addColorStop(0, id === 'kard' ? '#FAF7F0' : '#EFEAE0');
      bodyGrad.addColorStop(0.65, id === 'sledge' ? '#D6CFC2' : '#DDD6C6');
      bodyGrad.addColorStop(1, '#9E9484');
      ctx.fillStyle = bodyGrad;
    } else if (isLightTone && id === 'onikaze') {
      const bodyGrad = ctx.createLinearGradient(
        shoulderMid.worldX + f.facing * 14,
        shoulderMid.worldY,
        j.pelvis.worldX - f.facing * 14,
        j.pelvis.worldY + 28
      );
      bodyGrad.addColorStop(0, '#EDE5D8');
      bodyGrad.addColorStop(0.65, '#D4C8B8');
      bodyGrad.addColorStop(1, '#8C8173');
      ctx.fillStyle = bodyGrad;
    } else if (isLightTone && id === 'kagero') {
      const bodyGrad = ctx.createLinearGradient(
        shoulderMid.worldX + f.facing * 14,
        shoulderMid.worldY,
        j.pelvis.worldX - f.facing * 14,
        j.pelvis.worldY + 28
      );
      bodyGrad.addColorStop(0, '#DDD5C7');
      bodyGrad.addColorStop(0.58, '#A89F92');
      bodyGrad.addColorStop(1, '#4C463F');
      ctx.fillStyle = bodyGrad;
    } else {
      const bodyGrad = ctx.createLinearGradient(
        shoulderMid.worldX + f.facing * 12,
        shoulderMid.worldY,
        j.pelvis.worldX - f.facing * 12,
        j.pelvis.worldY + 28
      );
      bodyGrad.addColorStop(0, appearance === 'midnight_sumi' ? '#363234' : '#443F3B');
      bodyGrad.addColorStop(0.55, '#1D1B1A');
      bodyGrad.addColorStop(1, '#0D0D0F');
      ctx.fillStyle = bodyGrad;
    }
    ctx.fillRect(f.x - 180, f.y - 220, 360, 320);

    // Subtle crimson waist sash for Onikaze, Custom, or Scarlet Ronin skin
    if (id === 'onikaze' || id === 'custom' || appearance === 'scarlet_ronin') {
      ctx.strokeStyle = id === 'custom' && f.customSpec ? f.customSpec.accentColor : '#C8232C';
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.moveTo(waistPt.x - 12, waistPt.y - 2);
      ctx.lineTo(waistPt.x + 12, waistPt.y + 3);
      ctx.stroke();
    }

    // Sledge dark pauldron chest plate accent
    if (id === 'sledge') {
      ctx.fillStyle = '#181617';
      ctx.fillRect(shoulderMid.worldX - 13, shoulderMid.worldY - 3, 26, 9);
    }

    // Ignis blazing ankle flame trim on lower calf
    if (id === 'ignis') {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(frontLeg.midShinX - 12, frontLeg.midShinY - 10);
      ctx.lineTo(frontLeg.midShinX + 12, frontLeg.midShinY - 12);
      ctx.lineTo(frontLeg.rightBoot.x + 10, frontLeg.rightBoot.y);
      ctx.lineTo(frontLeg.leftBoot.x - 10, frontLeg.leftBoot.y);
      ctx.closePath();
      ctx.fill();
    }

    // Back-edge cel shadow stripe
    ctx.strokeStyle = isLightTone ? 'rgba(20, 18, 16, 0.28)' : 'rgba(244, 239, 230, 0.16)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(shoulderMid.worldX - f.facing * 6, shoulderMid.worldY);
    ctx.quadraticCurveTo(waistPt.x - f.facing * 4, waistPt.y, j.pelvis.worldX - f.facing * 5, j.pelvis.worldY + 12);
    ctx.stroke();

    // Manga Cross-Hatch Shading along Ribcage & Front Thigh
    ctx.strokeStyle = isLightTone ? 'rgba(13, 13, 15, 0.34)' : 'rgba(244, 239, 230, 0.24)';
    ctx.lineWidth = 1.05;
    for (let h = -2; h <= 2; h++) {
      const rx = waistPt.x - f.facing * 3 + h * 1.4;
      const ry = shoulderMid.worldY + 10 + h * 3.4;
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry - 2);
      ctx.lineTo(rx + 4, ry + 3);
      ctx.stroke();
    }
    {
      const tx = (frontLeg.hip.worldX + frontLeg.knee.worldX) * 0.5;
      const ty = (frontLeg.hip.worldY + frontLeg.knee.worldY) * 0.5;
      for (let h = -1; h <= 2; h++) {
        ctx.beginPath();
        ctx.moveTo(tx - 4, ty + h * 3.2 - 1);
        ctx.lineTo(tx + 4, ty + h * 3.2 + 2.5);
        ctx.stroke();
      }
    }

    // Solid Sumi-Ink Flared Lower Calf & Boot on foreground leg (#0D0D0F)
    ctx.fillStyle = '#0D0D0F';
    {
      const cutX = frontLeg.midShinX;
      const cutY = frontLeg.midShinY;
      ctx.beginPath();
      ctx.moveTo(cutX + frontLeg.shinOut.x * 26, cutY + frontLeg.shinOut.y * 26);
      ctx.quadraticCurveTo(cutX, cutY + 3, cutX - frontLeg.shinOut.x * 26, cutY - frontLeg.shinOut.y * 26);
      ctx.lineTo(
        frontLeg.leftBoot.x - frontLeg.shinOut.x * 22 + frontLeg.shinDir.x * 20,
        frontLeg.leftBoot.y - frontLeg.shinOut.y * 22 + frontLeg.shinDir.y * 20
      );
      ctx.lineTo(
        frontLeg.rightBoot.x + frontLeg.shinOut.x * 22 + frontLeg.shinDir.x * 20,
        frontLeg.rightBoot.y + frontLeg.shinOut.y * 22 + frontLeg.shinDir.y * 20
      );
      ctx.closePath();
      ctx.fill();
    }

    // Crisp 2px Paper-White Rim-Light Highlight along camera-facing silhouette edge (inside clip)
    ctx.save();
    ctx.translate(-f.facing * 2.1, -1.0);
    traceClosedSmoothSpline(ctx, perimeter);
    ctx.strokeStyle = isLightTone ? 'rgba(255, 252, 245, 0.88)' : 'rgba(244, 239, 230, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Tapered G-Pen Outer Contour: razor-thin 1.35px sunlit edge + heavy 3.6px underside/shadow ink stroke
    traceClosedSmoothSpline(ctx, perimeter);
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.35;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Heavy G-Pen underside & back-facing weight pass
    ctx.save();
    ctx.beginPath();
    if (f.facing === 1) {
      ctx.rect(f.x - 190, f.y - 230, 192, 340);
    } else {
      ctx.rect(f.x - 2, f.y - 230, 192, 340);
    }
    ctx.clip();
    traceClosedSmoothSpline(ctx, perimeter);
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 3.6;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Crisp 2px Paper-White Outer Rim Separation on dark boots/characters so silhouette never bleeds into dark shadows
    ctx.save();
    ctx.beginPath();
    if (f.facing === 1) {
      ctx.rect(f.x + 2, f.y - 230, 190, 340);
    } else {
      ctx.rect(f.x - 192, f.y - 230, 190, 340);
    }
    ctx.clip();
    traceClosedSmoothSpline(ctx, perimeter);
    ctx.strokeStyle = isLightTone ? 'rgba(244, 239, 230, 0.42)' : 'rgba(244, 239, 230, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawSeamlessArm(
    ctx: CanvasRenderingContext2D,
    shoulder: ProjectedJoint,
    elbow: ProjectedJoint,
    hand: ProjectedJoint,
    shoulderMid: ProjectedJoint,
    id: FighterId,
    hitFlash: boolean,
    isOffHand: boolean,
    facing: 1 | -1,
    isInFront: boolean,
    customSpec?: FighterRuntime['customSpec'],
    appearance?: string
  ): void {
    const baseLight =
      id === 'custom' && customSpec
        ? customSpec.inkTone === 'light'
        : id === 'kuroblade' || id === 'onikaze' || id === 'kagero' || id === 'kard' || id === 'sledge';
    const isLightTone = appearance === 'midnight_sumi' ? false : baseLight;
    const rootX = isInFront ? shoulder.worldX + (shoulderMid.worldX - shoulder.worldX) * 0.45 : shoulder.worldX;
    const rootY = isInFront ? shoulder.worldY + (shoulderMid.worldY - shoulder.worldY) * 0.45 : shoulder.worldY;

    const uDir = norm(elbow.worldX - rootX, elbow.worldY - rootY);
    const fDir = norm(hand.worldX - elbow.worldX, hand.worldY - elbow.worldY);
    const uPerp = perp(uDir);
    const fPerp = perp(fDir);

    if (uPerp.x * fPerp.x + uPerp.y * fPerp.y < 0) {
      fPerp.x = -fPerp.x;
      fPerp.y = -fPerp.y;
    }

    const avgPerp = norm(uPerp.x + fPerp.x, uPerp.y + fPerp.y);
    const zScale = Math.max(0.84, Math.min(1.16, 1 + hand.worldZ * 0.004));

    const mult = id === 'kagero' ? 1.18 : id === 'custom' && customSpec ? customSpec.limbBulkScale : 1.0;
    const rShoulder = (isLightTone ? 5.1 : 4.2) * mult * zScale;
    const rElbow = (isLightTone ? 3.8 : 3.2) * mult * zScale;
    const rWrist = (isLightTone ? 2.6 : 2.1) * mult * zScale;

    const sTop: Vec2 = { x: rootX + uPerp.x * rShoulder, y: rootY + uPerp.y * rShoulder };
    const eTop: Vec2 = { x: elbow.worldX + avgPerp.x * rElbow, y: elbow.worldY + avgPerp.y * rElbow };
    const wTop: Vec2 = { x: hand.worldX + fPerp.x * rWrist, y: hand.worldY + fPerp.y * rWrist };
    const wBot: Vec2 = { x: hand.worldX - fPerp.x * rWrist, y: hand.worldY - fPerp.y * rWrist };
    const eBot: Vec2 = { x: elbow.worldX - avgPerp.x * rElbow, y: elbow.worldY - avgPerp.y * rElbow };
    const sBot: Vec2 = { x: rootX - uPerp.x * rShoulder, y: rootY - uPerp.y * rShoulder };

    const traceFullArm = () => {
      ctx.beginPath();
      ctx.moveTo(sTop.x, sTop.y);
      ctx.quadraticCurveTo(eTop.x, eTop.y, wTop.x, wTop.y);
      ctx.lineTo(wBot.x, wBot.y);
      ctx.quadraticCurveTo(eBot.x, eBot.y, sBot.x, sBot.y);
      ctx.closePath();
    };

    ctx.save();
    traceFullArm();
    if (hitFlash) {
      ctx.fillStyle = '#C8232C';
      ctx.fill();
    } else {
      ctx.fillStyle = !isLightTone ? '#252220' : id === 'kagero' ? '#CEC6B7' : '#EAE5D9';
      ctx.fill();

      ctx.save();
      ctx.clip();
      // Underside shadow
      ctx.strokeStyle = isLightTone ? 'rgba(13, 13, 15, 0.26)' : 'rgba(244, 239, 230, 0.16)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sBot.x, sBot.y);
      ctx.quadraticCurveTo(eBot.x, eBot.y, wBot.x, wBot.y);
      ctx.stroke();

      // Deltoid cross-hatch ticks
      ctx.strokeStyle = isLightTone ? 'rgba(13, 13, 15, 0.3)' : 'rgba(244, 239, 230, 0.22)';
      ctx.lineWidth = 1.0;
      for (let d = 0; d < 3; d++) {
        const hx = rootX + uDir.x * (5 + d * 3.5);
        const hy = rootY + uDir.y * (5 + d * 3.5);
        ctx.beginPath();
        ctx.moveTo(hx - uPerp.x * 3, hy - uPerp.y * 3);
        ctx.lineTo(hx + uPerp.x * 2, hy + uPerp.y * 2);
        ctx.stroke();
      }

      // 2px Paper-White Rim Highlight along top edge
      ctx.strokeStyle = isLightTone ? 'rgba(255, 253, 248, 0.85)' : 'rgba(244, 239, 230, 0.72)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(sTop.x, sTop.y);
      ctx.quadraticCurveTo(eTop.x, eTop.y, wTop.x, wTop.y);
      ctx.stroke();
      ctx.restore();
    }

    // Tapered G-Pen Arm Line Weight: thin 1.3px upper edge + bold 3.2px underside shadow edge
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(sTop.x, sTop.y);
    ctx.quadraticCurveTo(eTop.x, eTop.y, wTop.x, wTop.y);
    ctx.stroke();

    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(wBot.x, wBot.y);
    ctx.quadraticCurveTo(eBot.x, eBot.y, sBot.x, sBot.y);
    if (!isInFront) {
      ctx.moveTo(sTop.x, sTop.y);
      ctx.lineTo(sBot.x, sBot.y);
    }
    ctx.stroke();

    const wristAngle = Math.atan2(hand.worldY - elbow.worldY, hand.worldX - elbow.worldX);
    ctx.translate(hand.worldX, hand.worldY);
    ctx.rotate(wristAngle);

    if (isOffHand) {
      ctx.fillStyle = hitFlash ? '#C8232C' : isLightTone ? '#EAE5D9' : '#1B191B';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-1, -2.5);
      ctx.lineTo(5, -5.5);
      ctx.lineTo(10.5, -5.2);
      ctx.lineTo(5.5, -2.2);
      ctx.lineTo(11.5, -0.5);
      ctx.lineTo(5.5, 1.5);
      ctx.lineTo(9.5, 5.2);
      ctx.lineTo(3.5, 3.8);
      ctx.lineTo(-1, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = hitFlash ? '#C8232C' : isLightTone ? '#DDD6C6' : '#151415';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(2.5, 0, 4.8, 3.8, 0.2 * facing, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawVolumetricShadedHead(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    shoulderX: number,
    shoulderY: number,
    facing: 1 | -1,
    id: FighterId,
    hitFlash: boolean,
    customSpec?: FighterRuntime['customSpec'],
    appearance?: string,
    timeSec = 0
  ): void {
    const r =
      id === 'kagero' || id === 'sledge'
        ? 14.5
        : id === 'kuroblade'
          ? 13.8
          : id === 'custom' && customSpec
            ? 13.2 * customSpec.limbBulkScale
            : 12.8;
    const baseLight =
      id === 'custom' && customSpec
        ? customSpec.inkTone === 'light'
        : id === 'kuroblade' || id === 'onikaze' || id === 'kagero' || id === 'kard' || id === 'sledge';
    const isLightTone = appearance === 'midnight_sumi' ? false : baseLight;
    ctx.save();

    if (hitFlash) {
      ctx.fillStyle = '#C8232C';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.fillStyle = isLightTone ? '#C8C0B0' : '#1B1919';
    ctx.beginPath();
    ctx.moveTo(cx - 4.5, cy + r * 0.55);
    ctx.lineTo(cx + 4.5, cy + r * 0.55);
    ctx.lineTo(shoulderX + 6, shoulderY + 2);
    ctx.lineTo(shoulderX - 6, shoulderY + 2);
    ctx.closePath();
    ctx.fill();

    const hx = cx + facing * 4.5;
    const hy = cy - 4.8;
    const sphereGrad = ctx.createRadialGradient(hx, hy, r * 0.12, cx - facing * 2, cy + 2, r * 1.15);

    if (isLightTone && id !== 'kagero') {
      sphereGrad.addColorStop(0, '#F5F1E8');
      sphereGrad.addColorStop(0.45, '#DDD5C5');
      sphereGrad.addColorStop(0.76, '#7C756B');
      sphereGrad.addColorStop(1, '#161414');
    } else if (id === 'kagero') {
      sphereGrad.addColorStop(0, '#EAE3D4');
      sphereGrad.addColorStop(0.42, '#ABA293');
      sphereGrad.addColorStop(0.75, '#4A453F');
      sphereGrad.addColorStop(1, '#0D0D0F');
    } else {
      sphereGrad.addColorStop(0, '#CFC8BA');
      sphereGrad.addColorStop(0.38, '#7A736A');
      sphereGrad.addColorStop(0.74, '#2A2725');
      sphereGrad.addColorStop(1, '#0D0D0F');
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = sphereGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    // Cross-hatch shading on lower-back shadow crescent
    ctx.strokeStyle = isLightTone ? 'rgba(13, 13, 15, 0.45)' : 'rgba(244, 239, 230, 0.25)';
    ctx.lineWidth = 1.1;
    for (let i = -3; i <= 3; i++) {
      const ox = cx - facing * 6.5 + i * 2.1;
      const oy = cy + 4 + Math.abs(i) * 0.9;
      ctx.beginPath();
      ctx.moveTo(ox - 3, oy - 4);
      ctx.lineTo(ox + 3, oy + 4);
      ctx.stroke();
    }
    ctx.restore();

    // 2px Paper-White Rim-Light Arc along camera/front-lit crescent
    ctx.strokeStyle = isLightTone ? 'rgba(255, 253, 248, 0.88)' : 'rgba(244, 239, 230, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      r - 1.2,
      facing === 1 ? -Math.PI * 0.45 : Math.PI * 0.55,
      facing === 1 ? Math.PI * 0.35 : Math.PI * 1.45
    );
    ctx.stroke();

    // Tapered G-Pen Head Contour (thin top + bold lower jaw)
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 3.4;
    ctx.stroke();

    // Caliber spiked azure flame crown rising off skull (matches Gun sketch)
    if (id === 'caliber') {
      const flicker = Math.sin(timeSec * 9.5) * 2.2;
      ctx.fillStyle = '#3B82F6';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - facing * 4, cy - r * 0.8);
      ctx.lineTo(cx - facing * 13, cy - r * 1.85 + flicker);
      ctx.lineTo(cx - facing * 3, cy - r * 1.35);
      ctx.lineTo(cx + facing * 1, cy - r * 2.1 - flicker * 0.5);
      ctx.lineTo(cx + facing * 6, cy - r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (id === 'onikaze' || id === 'custom' || appearance === 'scarlet_ronin') {
      ctx.strokeStyle = id === 'custom' && customSpec ? customSpec.accentColor : '#C8232C';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(cx - facing * r * 0.92, cy - 2);
      ctx.lineTo(cx + facing * r * 0.92, cy - 3);
      ctx.stroke();
    }

    ctx.restore();
  }

  private getWeaponSkinTrim(skin: WeaponSkinId): { accent: string | null; gleam: string } {
    if (skin === 'vermilion_lacquer') return { accent: '#C8232C', gleam: '#FCA5A5' };
    if (skin === 'obsidian_gold') return { accent: '#F59E0B', gleam: '#FDE68A' };
    return { accent: null, gleam: '#FFFFFF' };
  }

  private drawHandInkedSabre(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    tx: number,
    ty: number,
    facing: 1 | -1,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    const curve = -13 * facing;
    const trim = this.getWeaponSkinTrim(skin);

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    ctx.fillStyle = hitFlash ? '#C8232C' : trim.accent ?? '#181617';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2, -2.8);
    ctx.lineTo(15, -2.5);
    ctx.lineTo(15, 2.5);
    ctx.lineTo(-2, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hitFlash ? '#C8232C' : trim.accent ?? '#0D0D0F';
    ctx.beginPath();
    ctx.moveTo(13, -10.5);
    ctx.lineTo(17.5, -3.5);
    ctx.lineTo(17.5, 3.5);
    ctx.lineTo(13, 10.5);
    ctx.lineTo(11.5, 3.5);
    ctx.lineTo(11.5, -3.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(16, -4.4);
    ctx.quadraticCurveTo(len * 0.56, curve - 5.2, len, -0.8);
    ctx.quadraticCurveTo(len * 0.56, curve + 3.6, 16, 3.4);
    ctx.closePath();

    const bladeGrad = ctx.createLinearGradient(16, -5, len, 5);
    bladeGrad.addColorStop(0, hitFlash ? '#C8232C' : '#1B191B');
    bladeGrad.addColorStop(0.65, hitFlash ? '#C8232C' : '#2E2B2A');
    bladeGrad.addColorStop(1, hitFlash ? '#C8232C' : '#0D0D0F');
    ctx.fillStyle = bladeGrad;
    ctx.fill();

    if (!hitFlash) {
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(239, 236, 228, 0.28)';
      ctx.lineWidth = 1.05;
      for (let x = 22; x < len - 8; x += 6.5) {
        const t = x / len;
        const cy = 2 * (1 - t) * t * curve;
        ctx.beginPath();
        ctx.moveTo(x - 2, cy - 3.2);
        ctx.lineTo(x + 2.5, cy + 2.6);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Crisp metallic specular edge gleam
    ctx.strokeStyle = trim.gleam;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(18, 2.2);
    ctx.quadraticCurveTo(len * 0.56, curve + 2.3, len - 2, -0.6);
    ctx.stroke();

    ctx.restore();
  }

  private drawHandInkedScythe(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    tx: number,
    ty: number,
    facing: 1 | -1,
    _isIdleLean: boolean,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    const bladeDir = -facing;
    const trim = this.getWeaponSkinTrim(skin);

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    ctx.fillStyle = hitFlash ? '#C8232C' : '#0D0D0F';
    ctx.beginPath();
    ctx.moveTo(-4, -2.5);
    ctx.quadraticCurveTo(len * 0.5, 4 * facing - 3.2, len, -2.8);
    ctx.lineTo(len, 2.8);
    ctx.quadraticCurveTo(len * 0.5, 4 * facing + 3.2, -4, 2.5);
    ctx.closePath();
    ctx.fill();

    // Paper-white or skin shaft rim highlight
    if (!hitFlash) {
      ctx.strokeStyle = trim.accent ?? 'rgba(244, 239, 230, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(2, -1.8);
      ctx.quadraticCurveTo(len * 0.5, 4 * facing - 2.4, len - 6, -2.0);
      ctx.stroke();
    }

    const mountX = len - 9;
    ctx.fillStyle = hitFlash ? '#C8232C' : trim.accent ?? '#0D0D0F';
    ctx.beginPath();
    ctx.moveTo(mountX - 12, -3 * bladeDir);
    ctx.lineTo(mountX - 20, -16 * bladeDir);
    ctx.lineTo(mountX - 5, -9 * bladeDir);
    ctx.lineTo(mountX + 4, -22 * bladeDir);
    ctx.lineTo(mountX + 10, -5 * bladeDir);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(mountX + 9, 4 * bladeDir);
    ctx.quadraticCurveTo(mountX - 18, 40 * bladeDir, mountX - 56, 66 * bladeDir);
    ctx.quadraticCurveTo(mountX - 24, 34 * bladeDir, mountX - 12, 8 * bladeDir);
    ctx.lineTo(mountX - 16, 1 * bladeDir);
    ctx.lineTo(mountX - 4, -4 * bladeDir);
    ctx.closePath();
    ctx.fillStyle = hitFlash ? '#C8232C' : '#121113';
    ctx.fill();

    if (!hitFlash) {
      ctx.strokeStyle = '#EFECE4';
      ctx.lineWidth = 1.25;
      for (let i = 0; i < 9; i++) {
        const t = 0.14 + i * 0.088;
        const hx = mountX - t * 44;
        const hy = (7 + t * 44) * bladeDir;
        ctx.beginPath();
        ctx.moveTo(hx + 4, hy - 3.5 * bladeDir);
        ctx.lineTo(hx - 4.5, hy + 5.5 * bladeDir);
        ctx.stroke();
      }
      ctx.strokeStyle = trim.gleam;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(mountX + 8, 4 * bladeDir);
      ctx.quadraticCurveTo(mountX - 18, 39 * bladeDir, mountX - 55, 65 * bladeDir);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawHandInkedNaginata(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    tx: number,
    ty: number,
    facing: 1 | -1,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    const bladeStart = len * 0.62;
    const trim = this.getWeaponSkinTrim(skin);

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    ctx.fillStyle = hitFlash ? '#C8232C' : '#141214';
    ctx.beginPath();
    ctx.moveTo(0, -2.0);
    ctx.lineTo(bladeStart, -2.3);
    ctx.lineTo(bladeStart, 2.3);
    ctx.lineTo(0, 2.0);
    ctx.closePath();
    ctx.fill();

    if (!hitFlash) {
      ctx.strokeStyle = trim.accent ?? '#C8232C';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(bladeStart - 2, 2);
      ctx.quadraticCurveTo(bladeStart - 10, 10 * facing, bladeStart - 20, 14 * facing);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(bladeStart, -3.5);
    ctx.quadraticCurveTo(len * 0.85, -8 * facing, len, -1.5);
    ctx.quadraticCurveTo(len * 0.86, 4.5, bladeStart, 3.2);
    ctx.closePath();
    ctx.fillStyle = hitFlash ? '#C8232C' : '#181618';
    ctx.fill();
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = trim.gleam;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bladeStart + 4, 1.8);
    ctx.quadraticCurveTo(len * 0.85, 2.8, len - 2, -0.9);
    ctx.stroke();

    ctx.restore();
  }

  private drawHandInkedOdachi(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    tx: number,
    ty: number,
    facing: 1 | -1,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    const curve = -10 * facing;
    const trim = this.getWeaponSkinTrim(skin);

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    ctx.fillStyle = hitFlash ? '#C8232C' : trim.accent ?? '#151314';
    ctx.fillRect(-3, -3.2, 22, 6.4);

    ctx.fillStyle = hitFlash ? '#C8232C' : trim.accent ?? '#0D0D0F';
    ctx.fillRect(17, -12, 5.5, 24);

    ctx.beginPath();
    ctx.moveTo(22, -6.5);
    ctx.quadraticCurveTo(len * 0.56, curve - 7.5, len, -1.5);
    ctx.quadraticCurveTo(len * 0.56, curve + 5.2, 22, 5.0);
    ctx.closePath();
    ctx.fillStyle = hitFlash ? '#C8232C' : '#151415';
    ctx.fill();

    if (!hitFlash) {
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(239, 236, 228, 0.32)';
      ctx.lineWidth = 1.2;
      for (let x = 28; x < len - 8; x += 7) {
        const t = x / len;
        const cy = 2 * (1 - t) * t * curve;
        ctx.beginPath();
        ctx.moveTo(x - 3, cy - 4.5);
        ctx.lineTo(x + 3, cy + 3.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.strokeStyle = trim.gleam;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(24, 3.3);
    ctx.quadraticCurveTo(len * 0.56, curve + 3.5, len - 2, -0.8);
    ctx.stroke();

    ctx.restore();
  }

  private drawHandInkedCards(
    ctx: CanvasRenderingContext2D,
    f: FighterRuntime,
    timeSec: number,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const trim = this.getWeaponSkinTrim(skin);
    const j = f.joints;
    const isAttacking = f.state.startsWith('ATTACK_');
    const isGuarding = f.state === 'BLOCK' || f.state === 'PARRY_ACTIVE';
    const isDashing = f.state === 'DASH';
    const offBase = f.offhandWeaponBase ?? { x: j.lHand.worldX, y: j.lHand.worldY, z: j.lHand.worldZ };
    const offTip = f.offhandWeaponTip ?? { x: j.lHand.worldX + f.facing * 36, y: j.lHand.worldY - 8, z: j.lHand.worldZ };

    // Orbiting tarot / playing cards around Kard, fanning dynamically from both hands on attack
    const cards = [
      { rank: '13', suit: '♥', red: true, offX: -24, offY: -86, rot: -0.25 },
      { rank: '14', suit: '♠', red: false, offX: 28, offY: -78, rot: 0.2 },
      { rank: '19', suit: '♦', red: true, offX: 46, offY: -48, rot: 0.35 },
      { rank: 'B', suit: '♥', red: true, offX: -32, offY: -44, rot: -0.3 },
      { rank: '12', suit: '♠', red: false, offX: 14, offY: -22, rot: 0.14 },
    ];

    const mainAngle = Math.atan2(f.weaponTip.y - f.weaponBase.y, f.weaponTip.x - f.weaponBase.x);
    const offAngle = Math.atan2(offTip.y - offBase.y, offTip.x - offBase.x);

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const bob = Math.sin(timeSec * 4.2 + i * 1.4) * 4.5;
      let cx = f.x + c.offX * f.facing;
      let cy = f.y + c.offY + bob;
      let rot = c.rot * f.facing + Math.sin(timeSec * 2.6 + i) * 0.12;
      let scale = 1.0;

      if (isAttacking) {
        if (i < 3) {
          const lerpT = 0.56 + i * 0.22;
          const fanSpread = (i - 1) * 0.24;
          const perpX = -Math.sin(mainAngle);
          const perpY = Math.cos(mainAngle);
          cx = j.rHand.worldX + (f.weaponTip.x - j.rHand.worldX) * lerpT + perpX * (i - 1) * 9;
          cy = j.rHand.worldY + (f.weaponTip.y - j.rHand.worldY) * lerpT + perpY * (i - 1) * 9;
          rot = mainAngle + fanSpread;
          scale = f.state === 'ATTACK_SUPER' ? 1.18 : 1.08;
        } else {
          const idx = i - 3; // 0 or 1
          const lerpT = 0.62 + idx * 0.26;
          const fanSpread = (idx - 0.5) * 0.26;
          const perpX = -Math.sin(offAngle);
          const perpY = Math.cos(offAngle);
          cx = j.lHand.worldX + (offTip.x - j.lHand.worldX) * lerpT + perpX * (idx - 0.5) * 9;
          cy = j.lHand.worldY + (offTip.y - j.lHand.worldY) * lerpT + perpY * (idx - 0.5) * 9;
          rot = offAngle + fanSpread;
          scale = f.state === 'ATTACK_SUPER' ? 1.15 : 1.04;
        }
      } else if (isGuarding) {
        const arcOff = (i - 2) * 14;
        cx = j.pelvis.worldX + f.facing * (30 - Math.abs(i - 2) * 4);
        cy = j.pelvis.worldY - 24 + arcOff;
        rot = f.facing * 0.12 * (i - 2);
      } else if (isDashing) {
        cx = f.x - f.facing * (14 + i * 9);
        cy = j.pelvis.worldY - 12 + (i - 2) * 10 + bob * 0.4;
        rot = -f.facing * 0.42 + i * 0.15;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.fillStyle = hitFlash ? '#C8232C' : '#FAF7F0';
      ctx.strokeStyle = f.state === 'ATTACK_SUPER' ? '#C8232C' : (trim.accent ?? '#0D0D0F');
      ctx.lineWidth = f.state === 'ATTACK_SUPER' ? 1.9 : 1.6;
      ctx.fillRect(-7, -10, 14, 20);
      ctx.strokeRect(-7, -10, 14, 20);

      if (!hitFlash) {
        ctx.fillStyle = trim.accent ?? (c.red ? '#C8232C' : '#0D0D0F');
        ctx.font = '800 7px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(c.rank, -5.2, -3.8);
        ctx.font = '700 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.suit, 0, 4.5);
      }
      ctx.restore();
    }
  }

  private drawHandInkedGauntlets(
    ctx: CanvasRenderingContext2D,
    f: FighterRuntime,
    _shoulderMid: ProjectedJoint,
    timeSec: number,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const trim = this.getWeaponSkinTrim(skin);
    const j = f.joints;
    const isAttacking = f.state.startsWith('ATTACK_');

    // Twin towering spectral claw-hands driven directly from weaponTip (rHand) and offhandWeaponTip (lHand)
    const offBase = f.offhandWeaponBase ?? { x: j.lHand.worldX, y: j.lHand.worldY, z: j.lHand.worldZ };
    const offTip = f.offhandWeaponTip ?? { x: j.lHand.worldX + f.facing * 36, y: j.lHand.worldY - 12, z: j.lHand.worldZ };
    const hands = [
      {
        x: f.weaponTip.x,
        y: f.weaponTip.y + (isAttacking ? 0 : Math.sin(timeSec * 5.2) * 3),
        rot: Math.atan2(f.weaponTip.y - f.weaponBase.y, f.weaponTip.x - f.weaponBase.x) * 0.22,
        scale: isAttacking ? 1.15 : 1.0,
        flip: f.facing,
      },
      {
        x: offTip.x,
        y: offTip.y + (isAttacking ? 0 : Math.cos(timeSec * 4.8) * 3),
        rot: Math.atan2(offTip.y - offBase.y, offTip.x - offBase.x) * 0.22,
        scale: isAttacking ? 1.08 : 0.94,
        flip: -f.facing,
      },
    ];

    for (const h of hands) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      ctx.scale(h.flip * h.scale, h.scale);

      const fireGrad = ctx.createLinearGradient(0, -26, 0, 22);
      if (hitFlash) {
        fireGrad.addColorStop(0, '#C8232C');
        fireGrad.addColorStop(1, '#C8232C');
      } else if (skin === 'obsidian_gold') {
        fireGrad.addColorStop(0, '#FEF3C7');
        fireGrad.addColorStop(0.5, '#F59E0B');
        fireGrad.addColorStop(1, '#9A3412');
      } else {
        fireGrad.addColorStop(0, '#FDE047');
        fireGrad.addColorStop(0.45, '#F97316');
        fireGrad.addColorStop(1, '#C8232C');
      }

      // Spectral clawed fist silhouette from sketch
      ctx.fillStyle = fireGrad;
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-12, -24);
      ctx.lineTo(14, -8);
      ctx.lineTo(17, 16);
      ctx.lineTo(10, 24);
      ctx.lineTo(6, 12);
      ctx.lineTo(2, 26);
      ctx.lineTo(-3, 12);
      ctx.lineTo(-8, 25);
      ctx.lineTo(-14, 14);
      ctx.lineTo(-18, 22);
      ctx.lineTo(-20, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!hitFlash) {
        ctx.fillStyle = trim.accent ?? '#0D0D0F';
        ctx.fillRect(-10, -4, 3, 7);
        ctx.fillRect(-2, -4, 3, 7);
        ctx.fillRect(6, -4, 3, 7);
      }
      ctx.restore();
    }

    // Small forearm flame aura around real hands
    for (const pt of [j.lHand, j.rHand]) {
      ctx.save();
      ctx.fillStyle = hitFlash ? '#C8232C' : 'rgba(249, 115, 22, 0.82)';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pt.worldX - 6, pt.worldY + 4);
      ctx.lineTo(pt.worldX, pt.worldY - 12);
      ctx.lineTo(pt.worldX + 6, pt.worldY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Flaming greave flares around ankles (faithful to Ignis sketch)
    for (const ft of [j.lFoot, j.rFoot]) {
      ctx.save();
      ctx.fillStyle = hitFlash ? '#C8232C' : 'rgba(249, 115, 22, 0.78)';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(ft.worldX - 8, ft.worldY);
      ctx.lineTo(ft.worldX - 5, ft.worldY - 16);
      ctx.lineTo(ft.worldX + 1, ft.worldY - 8);
      ctx.lineTo(ft.worldX + 6, ft.worldY - 18);
      ctx.lineTo(ft.worldX + 9, ft.worldY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawHandInkedGun(
    ctx: CanvasRenderingContext2D,
    f: FighterRuntime,
    _waistPt: Vec2,
    timeSec: number,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const trim = this.getWeaponSkinTrim(skin);

    // 1. Sleek Black Offhand Pistol articulated on lHand (offhandWeaponBase -> offhandWeaponTip)
    if (f.offhandWeaponBase && f.offhandWeaponTip) {
      const obx = f.offhandWeaponBase.x;
      const oby = f.offhandWeaponBase.y;
      const otx = f.offhandWeaponTip.x;
      const oty = f.offhandWeaponTip.y;
      const oAngle = Math.atan2(oty - oby, otx - obx);
      const sidearmLen = Math.max(22, Math.min(36, Math.hypot(otx - obx, oty - oby)));
      ctx.save();
      ctx.translate(obx, oby);
      ctx.rotate(oAngle);
      // Grip
      ctx.fillStyle = hitFlash ? '#C8232C' : '#181617';
      ctx.strokeStyle = '#0D0D0F';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3, -1, 8, 10);
      ctx.strokeRect(-3, -1, 8, 10);
      // Sleek matte-black slide
      ctx.fillStyle = hitFlash ? '#C8232C' : '#0D0D0F';
      ctx.fillRect(0, -5, sidearmLen, 8);
      if (!hitFlash) {
        ctx.fillStyle = trim.accent ?? '#3B82F6';
        ctx.fillRect(4, -2.5, sidearmLen - 10, 2);
      }
      ctx.restore();
    }

    // 2. Oversized White & Azure Cross Hand-Cannon anchored to weaponBase -> weaponTip
    const bx = f.weaponBase.x;
    const by = f.weaponBase.y;
    const tx = f.weaponTip.x;
    const ty = f.weaponTip.y;
    const angle = Math.atan2(ty - by, tx - bx);
    const cannonLen = Math.max(36, Math.min(54, Math.hypot(tx - bx, ty - by)));

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    // Cannon Grip
    ctx.fillStyle = hitFlash ? '#C8232C' : '#6B655D';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 1.8;
    ctx.fillRect(-4, -3, 12, 12);
    ctx.strokeRect(-4, -3, 12, 12);

    // Cannon Barrel Chassis (flared rectangular housing)
    ctx.fillStyle = hitFlash ? '#C8232C' : '#FAF7F0';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, -9);
    ctx.lineTo(cannonLen, -14);
    ctx.lineTo(cannonLen, 10);
    ctx.lineTo(4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!hitFlash) {
      // Iconic Azure Cross Stripe across barrel
      ctx.fillStyle = trim.accent ?? '#3B82F6';
      ctx.fillRect(10, -4, cannonLen - 16, 5);
      ctx.fillRect(cannonLen * 0.48, -10, 6, 17);

      // Dark muzzle bore + blue flame exhaust trailing back over top edge
      ctx.fillStyle = '#0D0D0F';
      ctx.beginPath();
      ctx.arc(cannonLen - 4, -2, 4.2, 0, Math.PI * 2);
      ctx.fill();

      const flameWave = Math.sin(timeSec * 14) * 2.5;
      ctx.fillStyle = trim.accent ?? 'rgba(59, 130, 246, 0.72)';
      ctx.beginPath();
      ctx.moveTo(cannonLen - 6, -13);
      ctx.quadraticCurveTo(cannonLen * 0.45, -24 + flameWave, 6, -13);
      ctx.lineTo(14, -10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHandInkedSledge(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    tx: number,
    ty: number,
    _facing: 1 | -1,
    hitFlash: boolean,
    skin: WeaponSkinId = 'standard'
  ): void {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.max(66, Math.hypot(dx, dy) || 72);
    const angle = Math.atan2(dy, dx);
    const trim = this.getWeaponSkinTrim(skin);

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    // Long reinforced industrial steel handle
    ctx.fillStyle = hitFlash ? '#C8232C' : '#3F3A34';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.0;
    ctx.fillRect(-16, -3, len + 8, 6);
    ctx.strokeRect(-16, -3, len + 8, 6);

    // Pommel cap
    ctx.fillStyle = hitFlash ? '#C8232C' : trim.accent ?? '#181617';
    ctx.fillRect(-20, -5, 6, 10);

    // Colossal Double-Headed Foundry Maul Head
    const hx = len - 12;
    ctx.fillStyle = hitFlash ? '#C8232C' : '#D6CFC2';
    ctx.strokeStyle = '#0D0D0F';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.rect(hx - 16, -30, 32, 60);
    ctx.fill();
    ctx.stroke();

    if (!hitFlash) {
      // Heavy bevel collar & twin striker blocks
      ctx.fillStyle = trim.accent ?? '#575047';
      ctx.fillRect(hx - 12, -10, 24, 20);
      ctx.strokeRect(hx - 12, -10, 24, 20);

      // Four industrial rivets
      ctx.fillStyle = '#0D0D0F';
      for (const rx of [hx - 9, hx + 9]) {
        for (const ry of [-22, 22]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Metallic edge gleam
      ctx.strokeStyle = trim.gleam;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hx + 14, -27);
      ctx.lineTo(hx + 14, 27);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: InkParticle[]): void {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;

      if (drawExtendedVfxParticle(ctx, p)) {
        ctx.restore();
        continue;
      }

      if (p.kind === 'ink') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'splatter' && p.blobs) {
        const spreadScale = 0.6 + (1 - alpha) * 0.75;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        for (const b of p.blobs) {
          const bx = p.x + b.dx * spreadScale;
          const by = p.y + b.dy * spreadScale;
          const br = Math.max(1.5, b.r * (0.45 + alpha * 0.55));
          ctx.beginPath();
          ctx.arc(bx, by, br, b.startAngle, b.startAngle + b.endAngle);
          ctx.closePath();
          ctx.fill();

          ctx.lineWidth = Math.max(1, br * 0.42);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(
            bx,
            by,
            br + b.streakLen * (1 - alpha) * 0.45,
            b.streakAngle - 0.14,
            b.streakAngle + 0.14
          );
          ctx.stroke();
        }
      } else if (p.kind === 'parry_burst') {
        const prog = 1 - alpha;
        const rad = p.size * (0.35 + prog * 0.85);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4.5 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#0D0D0F';
        ctx.lineWidth = 2 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad + 6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.8 * alpha;
        for (let r = 0; r < 10; r++) {
          const ang = (r / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(ang) * rad * 0.4, p.y + Math.sin(ang) * rad * 0.4);
          ctx.lineTo(p.x + Math.cos(ang) * (rad + 22), p.y + Math.sin(ang) * (rad + 22));
          ctx.stroke();
        }
      } else if (p.kind === 'guard_crack') {
        const prog = 1 - alpha;
        const r = p.size * (0.45 + prog * 0.55);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0.2, Math.PI * 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, Math.PI * 1.15, Math.PI * 1.9);
        ctx.stroke();

        ctx.strokeStyle = '#0D0D0F';
        ctx.lineWidth = 2.5 * alpha;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10);
          ctx.lineTo(p.x + Math.cos(a + 0.18) * (r * 0.65), p.y + Math.sin(a + 0.18) * (r * 0.65));
          ctx.lineTo(p.x + Math.cos(a) * (r + 14), p.y + Math.sin(a) * (r + 14));
          ctx.stroke();
        }
      } else if (p.kind === 'callout' && p.text) {
        ctx.font = '800 16px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#EFECE4';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 1.8, p.y - p.vy * 1.8);
        ctx.stroke();
      } else if (p.kind === 'ring') {
        const radius = p.size * (1.8 - alpha);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'blast_pillar') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle ?? 0);
        const len = (p.length ?? 460) * (1.15 - alpha * 0.35);
        const w = p.size * alpha;
        ctx.fillStyle = '#0D0D0F';
        ctx.beginPath();
        ctx.moveTo(0, -w);
        ctx.lineTo(len, -w * 0.12);
        ctx.lineTo(len, w * 0.12);
        ctx.lineTo(0, w);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#C8232C';
        ctx.beginPath();
        ctx.moveTo(0, -w * 0.45);
        ctx.lineTo(len * 0.82, 0);
        ctx.lineTo(0, w * 0.45);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'slash_line') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle ?? 0);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * alpha;
        const l = p.length ?? 80;
        ctx.beginPath();
        ctx.moveTo(-l * 0.5, 0);
        ctx.lineTo(l * 0.5, 0);
        ctx.stroke();
      } else if (p.kind === 'shockwave') {
        const progress = 1 - alpha;
        const rad = p.size * (0.45 + progress * 0.85);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle ?? 0);

        ctx.strokeStyle = '#0D0D0F';
        ctx.lineWidth = 20 * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, rad, -Math.PI * 0.68, Math.PI * 0.68);
        ctx.stroke();

        ctx.strokeStyle = '#C8232C';
        ctx.lineWidth = 6 * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, rad + 12, -Math.PI * 0.58, Math.PI * 0.58);
        ctx.stroke();

        ctx.strokeStyle = '#EFECE4';
        ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, rad - 8, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawFocusedImpactLines(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    width: number,
    height: number,
    primaryColor: string,
    accentColor: string
  ): void {
    const maxR = Math.hypot(width, height);
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + (i % 2) * 0.04;
      const innerR = 36 + (i % 4) * 18;
      ctx.strokeStyle = i % 5 === 0 ? accentColor : primaryColor;
      ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.stroke();
    }
  }

  private drawDebugOverlays(ctx: CanvasRenderingContext2D, data: RenderContextData): void {
    ctx.save();

    for (let idx = 0; idx < 2; idx++) {
      const boxes = data.hurtboxes[idx];
      for (const b of boxes) {
        const isBlue = b.invulnerable || b.parry;
        ctx.fillStyle = isBlue ? 'rgba(37, 99, 235, 0.28)' : 'rgba(16, 185, 129, 0.25)';
        ctx.strokeStyle = isBlue ? '#2563EB' : '#059669';
        ctx.lineWidth = 1.5;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      }

      const hb = data.hitboxes[idx];
      if (hb) {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.34)';
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2;
        ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
        ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);

        if (hb.launchAngle !== undefined) {
          const cx = hb.x + hb.w * 0.5;
          const cy = hb.y + hb.h * 0.5;
          const rad = (hb.launchAngle * Math.PI) / 180;
          const f = data.fighters[idx];
          const vx = Math.cos(rad) * f.facing * 42;
          const vy = -Math.sin(rad) * 42;

          ctx.strokeStyle = '#B91C1C';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + vx, cy + vy);
          ctx.stroke();

          const tipX = cx + vx;
          const tipY = cy + vy;
          const a = Math.atan2(vy, vx);
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX - Math.cos(a - 0.5) * 9, tipY - Math.sin(a - 0.5) * 9);
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX - Math.cos(a + 0.5) * 9, tipY - Math.sin(a + 0.5) * 9);
          ctx.stroke();
        }
      }

      const secBoxes = data.secondaryHitboxes?.[idx] ?? [];
      if (secBoxes.length > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(234, 88, 12, 0.22)';
        ctx.strokeStyle = '#EA580C';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.5;
        for (const shb of secBoxes) {
          ctx.fillRect(shb.x, shb.y, shb.w, shb.h);
          ctx.strokeRect(shb.x, shb.y, shb.w, shb.h);
        }
        ctx.restore();
      }

      const fighter = data.fighters[idx];
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 1.4;
      for (const jName of ALL_JOINTS) {
        const pt = fighter.joints[jName];
        ctx.beginPath();
        ctx.moveTo(pt.worldX - 4, pt.worldY);
        ctx.lineTo(pt.worldX + 4, pt.worldY);
        ctx.moveTo(pt.worldX, pt.worldY - 4);
        ctx.lineTo(pt.worldX, pt.worldY + 4);
        ctx.stroke();
      }

      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.8;
      for (const target of [fighter.ikTargetL, fighter.ikTargetR]) {
        ctx.beginPath();
        ctx.arc(target.x, target.y, 6, 0, Math.PI * 2);
        ctx.moveTo(target.x - 9, target.y);
        ctx.lineTo(target.x + 9, target.y);
        ctx.moveTo(target.x, target.y - 9);
        ctx.lineTo(target.x, target.y + 9);
        ctx.stroke();
      }

      if (fighter.state === 'HITSTUN' && fighter.diAngleDeltaDeg !== 0) {
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fighter.x, fighter.y - 46);
        ctx.lineTo(fighter.x + fighter.vx * 4, fighter.y - 46 + fighter.vy * 4);
        ctx.stroke();
      }

      const move = getMoveData(fighter.id, fighter.state, fighter.customSpec?.weaponType);
      const phase = getMovePhase(move, fighter.stateFrame);
      ctx.fillStyle = '#0D0D0F';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `P${fighter.slot} ${fighter.state} [${phase}]`,
        fighter.x,
        fighter.joints.head.worldY - 28
      );
    }

    ctx.restore();
  }

  private drawMangaSpeedlines(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    color = 'rgba(13, 13, 15, 0.25)'
  ): void {
    ctx.save();
    const cx = width * 0.5;
    const cy = height * 0.5;
    ctx.strokeStyle = color;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (Date.now() % 100) * 0.001;
      const r1 = Math.min(width, height) * 0.32;
      const r2 = Math.max(width, height) * 0.85;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
