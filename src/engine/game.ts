import { FighterAI, emptyInput } from './ai';
import { audioEngine } from './audio';
import { DEFAULT_COSMETIC_LOADOUT, DEFAULT_GAME_SETTINGS } from './cosmetics';
import { getMoveData, getMovePhase, isAttackState } from './moves';
import { solveFighterSkeleton } from './poses';
import { MangaInkRenderer } from './renderer';
import { getFighterProfile } from './roster';
import { getStageById } from './stages';
import {
  spawnCardShard,
  spawnDistortionRing,
  spawnDustCloud,
  spawnFlamePlume,
  spawnGroundCracks,
  spawnMuzzleFlash,
  spawnSlashArc,
  spawnSpeedStreaks,
} from './vfx';
import {
  AABB,
  AIDifficulty,
  ALL_JOINTS,
  CameraState,
  CustomFighterSpec,
  DebugTelemetry,
  FighterId,
  FighterRuntime,
  FighterState,
  GameMode,
  GameSettings,
  HudSnapshot,
  InkParticle,
  InputSnapshot,
  JointName,
  MatchRewards,
  Platform,
  PlayerCosmeticLoadout,
  SplatterBlob,
  StageDefinition,
  StageId,
} from './types';

const GRAVITY = 0.62;
const MAX_FALL_SPEED = 15.2;
const WALK_SPEED = 6.7;
const AIR_ACCEL = 0.78;
const MAX_AIR_SPEED = 6.8;
const JUMP_VELOCITY = -13.9;
const DOUBLE_JUMP_VELOCITY = -12.4;
const GROUND_FRICTION = 0.72;
const HITSTUN_AIR_DRAG = 0.985;
const BUFFER_WINDOW_FRAMES = 6;
const DEFAULT_MATCH_SECONDS = 180;
const GUARD_BREAK_STUN_FRAMES = 90;
const PARRY_WINDOW_FRAMES = 5;
const TECH_WINDOW_FRAMES = 8;
const TOTAL_JUMPS = 3; // 1 ground jump + 2 mid-air jumps
const AIR_DODGE_DURATION = 14;
const AIR_DODGE_COOLDOWN = 52;
const WALL_SLIDE_TOP_Y = 16;
const WALL_SLIDE_BOTTOM_Y = 136;

export const STAGE_PLATFORMS: Platform[] = [
  { x: -430, y: 0, w: 860, isMainStage: true },
  { x: -310, y: -125, w: 165, isMainStage: false },
  { x: 145, y: -125, w: 165, isMainStage: false },
];

export const BLAST_BOUNDS = {
  left: -780,
  right: 780,
  top: -540,
  bottom: 390,
};

function rectsOverlap(a: AABB, b: AABB): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function getFighterLabel(id: FighterId, customSpec?: CustomFighterSpec | null): string {
  switch (id) {
    case 'kuroblade':
      return 'Kuroblade';
    case 'grimveil':
      return 'Grimveil';
    case 'onikaze':
      return 'Onikaze';
    case 'kagero':
      return 'Kagero';
    case 'kard':
      return 'Kard';
    case 'ignis':
      return 'Ignis';
    case 'caliber':
      return 'Crossfire';
    case 'sledge':
      return 'Sledge';
    case 'custom':
      return customSpec?.name || 'Sumi-Ronin';
  }
}

function createInitialJoints(): Record<JointName, { name: JointName; worldX: number; worldY: number; worldZ: number }> {
  const rec = {} as Record<JointName, { name: JointName; worldX: number; worldY: number; worldZ: number }>;
  for (const j of ALL_JOINTS) {
    rec[j] = { name: j, worldX: 0, worldY: 0, worldZ: 0 };
  }
  return rec;
}

function createFighter(slot: 1 | 2, id: FighterId, x: number, customSpec?: CustomFighterSpec | null): FighterRuntime {
  const facing: 1 | -1 = slot === 1 ? 1 : -1;
  const f: FighterRuntime = {
    slot,
    id,
    name: getFighterLabel(id, customSpec),
    customSpec: id === 'custom' && customSpec ? { ...customSpec } : undefined,
    x,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    yawAngle: facing * 1.25,
    targetYaw: facing * 1.25,
    state: 'IDLE',
    stateFrame: 0,
    totalStateFrames: 0,
    damagePercent: 0,
    stocks: 3,
    guardMeter: 100,
    superMeter: 0,
    guardBroken: false,
    jumpsRemaining: TOTAL_JUMPS,
    grounded: true,
    coyoteTimer: 0,
    walkPhase: 0,
    dropThroughTimer: 0,
    downTapTimer: 0,
    downHoldPlatformFrames: 0,
    airDodgeCooldown: 0,
    airDodgeDirX: 0,
    airDodgeDirY: 0,
    chaseDodgeTimer: 0,
    hitConfirmTimer: 0,
    isChaseDodge: false,
    isGravityCancel: false,
    recoveryUsedInAir: false,
    wallSide: null,
    wallJumpCooldown: 0,
    fastFalling: false,
    ledgeSide: null,
    ledgeCooldown: 0,
    techBufferTimer: 0,
    techDir: 0,
    techWindowFrames: 0,
    knockdownHasBounced: false,
    wasLaunched: false,
    pendingLaunch: null,
    diAngleDeltaDeg: 0,
    comboCount: 0,
    comboDamage: 0,
    comboResetTimer: 0,
    hitstopTimer: 0,
    hitstunTimer: 0,
    hitstunTotal: 0,
    turnTimer: 0,
    invulnTimer: 0,
    parrySuccessTimer: 0,
    superFlashTimer: 0,
    flashTimer: 0,
    shakeIntensity: 0,
    comboStep: 0,
    attackInstanceId: 1,
    hitByAttackIds: new Set<number>(),
    inputBuffer: null,
    prevInput: emptyInput(),
    joints: createInitialJoints(),
    weaponBase: { x, y: -50, z: 0 },
    weaponTip: { x: x + facing * 40, y: -60, z: 0 },
    ikTargetL: { x: x - 15, y: 0 },
    ikTargetR: { x: x + 15, y: 0 },
    wasFootGroundedL: true,
    wasFootGroundedR: true,
    smearTrail: [],
    offhandSmearTrail: [],
    afterimages: [],
    lastHitFrame: -1,
  };
  solveFighterSkeleton(f, () => 0);
  return f;
}

export class InkDuelGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new MangaInkRenderer();
  private ai = new FighterAI();
  private aiP1 = new FighterAI();

  public fighters: [FighterRuntime, FighterRuntime];
  public mode: GameMode = '1p_ai';
  public aiDifficulty: AIDifficulty = 'fierce';
  public trainingDummy = true;
  public debugMode = false;
  public paused = false;

  private keysDown = new Set<string>();
  private particles: InkParticle[] = [];
  private camera: CameraState = { x: 0, y: -90, zoom: 1.0, shakeX: 0, shakeY: 0, shakeMag: 0 };
  private hurtboxes: [AABB[], AABB[]] = [[], []];
  private hitboxes: [AABB | null, AABB | null] = [null, null];
  private secondaryHitboxes: [AABB[], AABB[]] = [[], []];

  private nextAttackId = 10;
  private totalFrames = 0;
  private matchFramesRemaining = DEFAULT_MATCH_SECONDS * 60;
  private maxStocks = 3;
  private screenFlash = 0;
  private superFreezeTimer = 0;
  private superFlashCasterSlot: 1 | 2 | null = null;
  private slowMoFrames = 0;
  private slowMoCounter = 0;
  private bannerText: string | null = 'DUEL!';
  private bannerTimer = 75;
  private winnerSlot: 1 | 2 | null = null;
  private matchEndTimeout: number | null = null;

  private maxComboMatch = 0;
  private parriesLandedMatch = 0;
  private guardBreaksLandedMatch = 0;
  private activeStage: StageDefinition = getStageById('moonlit-shrine');
  private p1Cosmetics: PlayerCosmeticLoadout = { ...DEFAULT_COSMETIC_LOADOUT };
  private p2Cosmetics: PlayerCosmeticLoadout = { ...DEFAULT_COSMETIC_LOADOUT };
  private settings: GameSettings = { ...DEFAULT_GAME_SETTINGS };

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private frameTimeHistory: number[] = [];
  private fps = 60;
  private lastFrameMs = 16.6;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private onDebugUpdate: (telemetry: DebugTelemetry) => void;
  private onMatchEnd: (rewards: MatchRewards) => void;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: {
      onHudUpdate: (hud: HudSnapshot) => void;
      onDebugUpdate: (telemetry: DebugTelemetry) => void;
      onMatchEnd: (rewards: MatchRewards) => void;
    }
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;

    this.onHudUpdate = callbacks.onHudUpdate;
    this.onDebugUpdate = callbacks.onDebugUpdate;
    this.onMatchEnd = callbacks.onMatchEnd;

    this.fighters = [createFighter(1, 'kuroblade', -170), createFighter(2, 'grimveil', 170)];
    this.updateCollisionBoxes();
  }

  public setStage(stageId: StageId): void {
    this.activeStage = getStageById(stageId);
  }

  public setLoadouts(p1: PlayerCosmeticLoadout, p2?: PlayerCosmeticLoadout): void {
    this.p1Cosmetics = { ...p1 };
    this.p2Cosmetics = p2 ? { ...p2 } : { ...DEFAULT_COSMETIC_LOADOUT };
    if (this.fighters[0]) this.fighters[0].cosmetics = { ...this.p1Cosmetics };
    if (this.fighters[1]) this.fighters[1].cosmetics = { ...this.p2Cosmetics };
  }

  public setSettings(next: GameSettings): void {
    this.settings = { ...next };
    if (!next.screenShake) {
      this.camera.shakeMag = 0;
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
    }
  }

  public triggerEmote(slot: 1 | 2): void {
    const f = this.fighters[slot - 1];
    if (!f || f.state === 'KO') return;
    if (!f.cosmetics?.emote || f.cosmetics.emote === 'none') return;
    f.emoteTimer = 95;
    audioEngine.playUISnap(false);
    this.spawnInkBurst(
      f.x,
      f.y - 70,
      8,
      f.cosmetics.emote === 'osu_stamp' ? '#C8232C' : '#F59E0B',
      3.8
    );
  }

  public startMatch(
    p1Id: FighterId,
    p2Id: FighterId,
    mode: GameMode,
    aiDifficulty: AIDifficulty,
    stocks = 3,
    customSpec?: CustomFighterSpec | null,
    matchSeconds = DEFAULT_MATCH_SECONDS,
    stageId?: StageId
  ): void {
    this.mode = mode;
    this.aiDifficulty = aiDifficulty;
    this.trainingDummy = mode === 'training';
    this.paused = false;
    this.maxStocks = stocks;
    if (stageId) {
      this.activeStage = getStageById(stageId);
    }
    if (this.matchEndTimeout !== null) {
      window.clearTimeout(this.matchEndTimeout);
      this.matchEndTimeout = null;
    }

    const f1 = createFighter(1, p1Id, -180, customSpec);
    const f2 = createFighter(2, p2Id, 180, customSpec);
    f1.stocks = stocks;
    f2.stocks = stocks;
    f1.cosmetics = { ...this.p1Cosmetics };
    f2.cosmetics = { ...this.p2Cosmetics };
    f1.emoteTimer = 0;
    f2.emoteTimer = 0;
    if (mode === 'training') {
      f1.superMeter = 100;
      f2.superMeter = 100;
    }
    this.fighters = [f1, f2];

    this.particles = [];
    this.camera = { x: 0, y: -95, zoom: 1.0, shakeX: 0, shakeY: 0, shakeMag: 0 };
    this.totalFrames = 0;
    this.matchFramesRemaining = matchSeconds * 60;
    this.screenFlash = 0;
    this.superFreezeTimer = 0;
    this.superFlashCasterSlot = null;
    this.slowMoFrames = 0;
    this.slowMoCounter = 0;
    this.winnerSlot = null;
    this.maxComboMatch = 0;
    this.parriesLandedMatch = 0;
    this.guardBreaksLandedMatch = 0;
    this.bannerText =
      mode === 'training' ? 'PRACTICE DOJO' : mode === 'cpu_vs_cpu' ? 'CPU DUEL!' : 'INK DUEL!';
    this.bannerTimer = 70;

    this.updateCollisionBoxes();
    this.updateCamera();
    this.emitHud();
    this.emitDebug();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(60, now - this.lastTimestamp);
      this.lastTimestamp = now;
      this.lastFrameMs = rawDt;
      if (rawDt > 0) {
        this.fps = Math.round(this.fps * 0.9 + (1000 / rawDt) * 0.1);
      }
      this.frameTimeHistory.push(Number(rawDt.toFixed(1)));
      if (this.frameTimeHistory.length > 48) this.frameTimeHistory.shift();

      if (!this.paused) {
        this.accumulator += rawDt;
        const step = 1000 / 60;
        let subSteps = 0;
        while (this.accumulator >= step && subSteps < 4) {
          this.accumulator -= step;
          if (this.slowMoFrames > 0) {
            this.slowMoFrames--;
            this.slowMoCounter++;
            if (this.slowMoCounter % 4 === 0) {
              this.stepSimulation();
            } else {
              this.updateCamera();
              this.updateParticles();
            }
          } else {
            this.stepSimulation();
          }
          subSteps++;
        }
      }

      this.renderFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.matchEndTimeout !== null) {
      window.clearTimeout(this.matchEndTimeout);
      this.matchEndTimeout = null;
    }
  }

  public setKey(code: string, down: boolean): void {
    if (down) {
      if (!this.keysDown.has(code) && code === 'KeyT' && !this.paused && this.mode !== 'cpu_vs_cpu') {
        this.triggerEmote(1);
      }
      this.keysDown.add(code);
    } else {
      this.keysDown.delete(code);
    }
  }

  public clearKeys(): void {
    this.keysDown.clear();
  }

  public stepOneFrame(): void {
    this.paused = true;
    this.stepSimulation();
    this.renderFrame();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.emitDebug();
  }

  public setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
    this.emitDebug();
  }

  public resetTrainingPositions(): void {
    const [f1, f2] = this.fighters;
    for (const [idx, f] of [f1, f2].entries()) {
      f.x = idx === 0 ? -150 : 150;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.damagePercent = 0;
      f.guardMeter = 100;
      f.guardBroken = false;
      f.superMeter = 100;
      f.state = 'IDLE';
      f.stateFrame = 0;
      f.hitstunTimer = 0;
      f.hitstunTotal = 0;
      f.turnTimer = 0;
      f.hitstopTimer = 0;
      f.invulnTimer = 0;
      f.jumpsRemaining = TOTAL_JUMPS;
      f.airDodgeCooldown = 0;
      f.chaseDodgeTimer = 0;
      f.recoveryUsedInAir = false;
      f.wallSide = null;
      f.fastFalling = false;
      f.isGravityCancel = false;
      f.comboCount = 0;
      f.comboDamage = 0;
      f.pendingLaunch = null;
      f.wasLaunched = false;
      f.smearTrail = [];
      f.offhandSmearTrail = [];
      f.afterimages = [];
    }
    this.particles = [];
    this.emitHud();
    this.emitDebug();
  }

  private getConnectedGamepads(): Gamepad[] {
    if (!navigator.getGamepads) return [];
    const raw = navigator.getGamepads();
    const active: Gamepad[] = [];
    for (let i = 0; i < raw.length; i++) {
      const gp = raw[i];
      if (gp && gp.connected) active.push(gp);
    }
    return active;
  }

  /**
   * Unified PS4 DualShock 4, DualSense, Xbox, and Generic USB Joystick reader.
   * Handles standard W3C mapping plus DirectInput/Linux hat-switch fallbacks.
   */
  private pollGamepad(padIndex: number): InputSnapshot {
    const pads = this.getConnectedGamepads();
    const pad = pads[padIndex];
    const inp = emptyInput();
    if (!pad) return inp;

    const deadzone = 0.28;
    const axX = Math.abs(pad.axes[0] ?? 0) > deadzone ? pad.axes[0] : 0;
    const axY = Math.abs(pad.axes[1] ?? 0) > deadzone ? pad.axes[1] : 0;

    // Optional Linux/DirectInput hat-switch D-pad on axis 9
    let hatLeft = false;
    let hatRight = false;
    let hatUp = false;
    let hatDown = false;
    if (pad.axes.length > 9 && Math.abs(pad.axes[9]) <= 1.05) {
      const hat = pad.axes[9];
      if (hat >= -1.05 && hat <= 1.05) {
        hatUp = hat < -0.65 || hat > 0.65;
        hatRight = hat > -0.75 && hat < -0.1;
        hatDown = hat > -0.15 && hat < 0.45;
        hatLeft = hat > 0.35 && hat < 0.95;
      }
    }

    const b = (idx: number) => Boolean(pad.buttons[idx]?.pressed);

    inp.left = axX < -deadzone || b(14) || hatLeft;
    inp.right = axX > deadzone || b(15) || hatRight;
    inp.up = axY < -0.55 || b(12) || hatUp || b(0); // Stick Up / D-pad Up / Cross (A)
    inp.down = axY > 0.5 || b(13) || hatDown;

    // PS4/Xbox Mapping:
    // Square/X (2) -> Light, Triangle/Y (3) -> Heavy, Circle/B (1) or L1 (4) -> Guard/Parry,
    // R1 (5) -> Dash/Dodge, R2/L2 (7/6) or Square+Triangle -> Special/Super
    inp.light = b(2);
    inp.heavy = b(3);
    inp.guard = b(1) || b(4);
    inp.dash = b(5);
    inp.special = b(7) || b(6) || (b(2) && b(3));
    return inp;
  }

  private readP1Input(): InputSnapshot {
    if (this.mode === 'cpu_vs_cpu') {
      return this.aiP1.computeInput(this.fighters[0], this.fighters[1], this.aiDifficulty, false);
    }
    const pad = this.pollGamepad(0);
    const k = this.keysDown;
    const allowArrows = this.mode !== '2p_local';
    return {
      left: k.has('KeyA') || (allowArrows && k.has('ArrowLeft')) || pad.left,
      right: k.has('KeyD') || (allowArrows && k.has('ArrowRight')) || pad.right,
      up: k.has('KeyW') || (allowArrows && k.has('ArrowUp')) || k.has('Space') || pad.up,
      down: k.has('KeyS') || (allowArrows && k.has('ArrowDown')) || pad.down,
      light: k.has('KeyJ') || pad.light,
      heavy: k.has('KeyK') || pad.heavy,
      dash: k.has('KeyL') || pad.dash,
      guard: k.has('ShiftLeft') || k.has('ShiftRight') || pad.guard,
      special: k.has('KeyI') || k.has('KeyU') || pad.special,
    };
  }

  private readP2Input(): InputSnapshot {
    if (this.mode === '1p_ai' || this.mode === 'training' || this.mode === 'cpu_vs_cpu') {
      return this.ai.computeInput(this.fighters[1], this.fighters[0], this.aiDifficulty, this.trainingDummy);
    }
    const pad = this.pollGamepad(1);
    const k = this.keysDown;
    return {
      left: k.has('ArrowLeft') || pad.left,
      right: k.has('ArrowRight') || pad.right,
      up: k.has('ArrowUp') || pad.up,
      down: k.has('ArrowDown') || pad.down,
      light: k.has('Numpad1') || k.has('Digit1') || k.has('KeyZ') || pad.light,
      heavy: k.has('Numpad2') || k.has('Digit2') || k.has('KeyX') || pad.heavy,
      dash: k.has('Numpad3') || k.has('Digit3') || k.has('KeyC') || pad.dash,
      guard: k.has('Numpad0') || k.has('Digit0') || k.has('KeyB') || pad.guard,
      special: k.has('Numpad4') || k.has('Digit4') || k.has('KeyV') || pad.special,
    };
  }

  private stepSimulation(): void {
    this.totalFrames++;
    if (this.bannerTimer > 0) {
      this.bannerTimer--;
      if (this.bannerTimer === 0 && !this.winnerSlot) {
        this.bannerText = null;
      }
    }
    if (this.screenFlash > 0) {
      this.screenFlash = Math.max(0, this.screenFlash - 0.07);
    }

    if (this.superFreezeTimer > 0) {
      this.superFreezeTimer--;
      if (this.superFreezeTimer === 0) {
        this.superFlashCasterSlot = null;
      }
      this.updateParticles();
      this.updateCamera();
      this.emitHud();
      this.emitDebug();
      return;
    }

    if (this.mode !== 'training' && !this.winnerSlot && this.matchFramesRemaining > 0) {
      this.matchFramesRemaining--;
      if (this.matchFramesRemaining === 0) {
        const [f1, f2] = this.fighters;
        const winner: 1 | 2 =
          f1.stocks !== f2.stocks
            ? f1.stocks > f2.stocks
              ? 1
              : 2
            : f1.damagePercent <= f2.damagePercent
              ? 1
              : 2;
        this.finishMatch(winner);
      }
    }

    const inputs: [InputSnapshot, InputSnapshot] = [this.readP1Input(), this.readP2Input()];

    for (let i = 0; i < 2; i++) {
      this.updateFighter(this.fighters[i], this.fighters[1 - i], inputs[i]);
    }

    // Combo decay check: if opponent recovered out of hitstun/knockdown, count down combo reset timer
    for (let i = 0; i < 2; i++) {
      const attacker = this.fighters[i];
      const defender = this.fighters[1 - i];
      const inCombo =
        defender.hitstunTimer > 0 ||
        defender.state === 'KNOCKDOWN' ||
        defender.state === 'HITSTUN' ||
        defender.hitstopTimer > 0;
      if (!inCombo && attacker.comboCount > 0) {
        if (attacker.comboResetTimer > 0) {
          attacker.comboResetTimer--;
        } else {
          attacker.comboCount = 0;
          attacker.comboDamage = 0;
        }
      } else if (inCombo) {
        attacker.comboResetTimer = 38;
      }
    }

    // Solve 2.5D skeletons + IK foot placement
    for (const f of this.fighters) {
      const move = getMoveData(f.id, f.state, f.customSpec?.weaponType);
      const timings = move
        ? { startup: move.startupFrames, active: move.activeFrames, recovery: move.recoveryFrames }
        : undefined;
      const { footPlantedL, footPlantedR } = solveFighterSkeleton(
        f,
        (wx) => this.findGroundBelow(wx, f.y + 8),
        timings
      );

      if (f.state === 'WALK') {
        if (footPlantedL && !f.wasFootGroundedL) audioEngine.playFootstep(false);
        if (footPlantedR && !f.wasFootGroundedR) audioEngine.playFootstep(false);
      }
      f.wasFootGroundedL = footPlantedL;
      f.wasFootGroundedR = footPlantedR;

      // Record & fade Super / Chase Dodge dash-slash afterimages
      for (let aiIdx = f.afterimages.length - 1; aiIdx >= 0; aiIdx--) {
        f.afterimages[aiIdx].alpha -= 0.085;
        if (f.afterimages[aiIdx].alpha <= 0) f.afterimages.splice(aiIdx, 1);
      }
      const isDashAfterimage =
        (f.state === 'DASH' || f.state === 'AIR_DODGE') &&
        f.stateFrame >= 1 &&
        f.stateFrame <= 9 &&
        f.stateFrame % 2 === 1;
      if (
        isDashAfterimage ||
        (f.state === 'ATTACK_SUPER' && move)
      ) {
        const phase = move ? getMovePhase(move, f.stateFrame) : 'ACTIVE';
        if (isDashAfterimage || (phase === 'ACTIVE' && f.stateFrame % 2 === 0)) {
          const copyJoints = {} as Record<JointName, { name: JointName; worldX: number; worldY: number; worldZ: number }>;
          for (const jn of ALL_JOINTS) {
            copyJoints[jn] = { ...f.joints[jn] };
          }
          f.afterimages.push({
            joints: copyJoints,
            weaponBase: { ...f.weaponBase },
            weaponTip: { ...f.weaponTip },
            facing: f.facing,
            id: f.id,
            alpha: f.isChaseDodge ? 0.56 : isDashAfterimage ? 0.42 : 0.68,
          });
        }
      }

      // Support multi-hit super / barrage attacks by clearing hit-lock on configured active frames
      if (isAttackState(f.state) && move?.multiHitFrames && move.multiHitFrames.length > 0) {
        const relActive = f.stateFrame - move.startupFrames;
        if (relActive > 0 && move.multiHitFrames.includes(relActive)) {
          const opponent = this.fighters[f.slot === 1 ? 1 : 0];
          opponent.hitByAttackIds.delete(f.attackInstanceId);
        }
      }

      // Record smear trail during ACTIVE phase of attacks (main + offhand)
      if (isAttackState(f.state) && move) {
        const phase = getMovePhase(move, f.stateFrame);
        if (phase === 'ACTIVE') {
          let tipX = f.weaponTip.x;
          let tipY = f.weaponTip.y;
          let baseX = f.weaponBase.x;
          let baseY = f.weaponBase.y;
          if (move.hitboxAnchor === 'lHand') {
            tipX = f.joints.lHand.worldX;
            tipY = f.joints.lHand.worldY;
            baseX = f.joints.lElbow.worldX;
            baseY = f.joints.lElbow.worldY;
          } else if (move.hitboxAnchor === 'lFoot') {
            tipX = f.joints.lFoot.worldX;
            tipY = f.joints.lFoot.worldY;
            baseX = f.joints.lKnee.worldX;
            baseY = f.joints.lKnee.worldY;
          }
          f.smearTrail.push({ tipX, tipY, baseX, baseY, frame: f.stateFrame });
          if (f.smearTrail.length > 6) f.smearTrail.shift();

          if (f.offhandWeaponBase && f.offhandWeaponTip) {
            if (!f.offhandSmearTrail) f.offhandSmearTrail = [];
            f.offhandSmearTrail.push({
              tipX: f.offhandWeaponTip.x,
              tipY: f.offhandWeaponTip.y,
              baseX: f.offhandWeaponBase.x,
              baseY: f.offhandWeaponBase.y,
              frame: f.stateFrame,
            });
            if (f.offhandSmearTrail.length > 6) f.offhandSmearTrail.shift();
          } else if (f.offhandSmearTrail && f.offhandSmearTrail.length > 0) {
            f.offhandSmearTrail.shift();
          }
        } else {
          if (f.smearTrail.length > 0) f.smearTrail.shift();
          if (f.offhandSmearTrail && f.offhandSmearTrail.length > 0) f.offhandSmearTrail.shift();
        }
      } else {
        f.smearTrail = [];
        f.offhandSmearTrail = [];
      }
    }

    this.updateCollisionBoxes();
    this.resolveCombatCollisions();

    for (const f of this.fighters) {
      this.checkBlastZones(f);
    }

    this.updateParticles();
    this.updateCamera();

    if (this.totalFrames % 2 === 0) {
      this.emitHud();
    }
    this.emitDebug();
  }

  private findGroundBelow(worldX: number, worldY: number): number | null {
    let bestY: number | null = null;
    for (const p of STAGE_PLATFORMS) {
      if (worldX >= p.x && worldX <= p.x + p.w && p.y >= worldY - 12) {
        if (bestY === null || p.y < bestY) bestY = p.y;
      }
    }
    return bestY;
  }

  private isActionable(f: FighterRuntime): boolean {
    if (f.hitstopTimer > 0 || f.hitstunTimer > 0) return false;
    return (
      f.state === 'IDLE' ||
      f.state === 'WALK' ||
      f.state === 'CROUCH' ||
      f.state === 'AIRBORNE' ||
      f.state === 'BLOCK' ||
      f.state === 'PARRY_ACTIVE'
    );
  }

  private enterAttack(f: FighterRuntime, attackState: FighterState, gravityCancel = false): void {
    const move = getMoveData(f.id, attackState, f.customSpec?.weaponType);
    if (!move) return;
    f.state = attackState;
    f.stateFrame = 0;
    f.totalStateFrames = move.startupFrames + move.activeFrames + move.recoveryFrames;
    f.attackInstanceId = this.nextAttackId++;
    f.smearTrail = [];
    f.offhandSmearTrail = [];
    f.isGravityCancel = gravityCancel;
    f.fastFalling = false;

    if (gravityCancel) {
      f.vx *= 0.25;
      f.vy = 0;
      f.invulnTimer = 0;
      audioEngine.playParryOrClash(false);
      this.spawnParryBurst(f.x, f.y - 44, '#FAF7F0');
      this.spawnCallout(f.x, f.y - 105, 'GRAVITY CANCEL!', '#0D0D0F');
    }

    if (move.lungeVelocityX) {
      f.vx = f.facing * move.lungeVelocityX;
    }
    if (move.lungeVelocityY) {
      f.vy = move.lungeVelocityY;
      if (move.lungeVelocityY < 0) f.grounded = false;
    }
  }

  private applyDirectionalInfluence(f: FighterRuntime, dirX: number, dirY: number): void {
    if (!f.pendingLaunch) return;
    const { kx, ky } = f.pendingLaunch;
    const mag = Math.hypot(kx, ky);
    if (mag < 0.5) return;

    // Input vector in screen space (+X right, +Y down)
    if (dirX === 0 && dirY === 0) {
      f.vx = kx;
      f.vy = ky;
      f.diAngleDeltaDeg = 0;
      return;
    }

    const inpLen = Math.hypot(dirX, dirY) || 1;
    const ix = dirX / inpLen;
    const iy = dirY / inpLen;

    const baseAngle = Math.atan2(ky, kx);
    // Perpendicular unit normal to launch vector
    const perpX = -Math.sin(baseAngle);
    const perpY = Math.cos(baseAngle);
    const perpDot = ix * perpX + iy * perpY; // -1 to +1

    // Curve knockback angle by up to +/-18 degrees for competitive survival DI
    const deltaRad = (perpDot * 18 * Math.PI) / 180;
    f.diAngleDeltaDeg = Math.round((deltaRad * 180) / Math.PI);
    const finalAngle = baseAngle + deltaRad;

    // Slight radial DI influence when holding directly into or away from launch
    const alongDot = (ix * kx + iy * ky) / mag;
    const diSpeedFactor = 1 + Math.max(-0.045, Math.min(0.045, alongDot * 0.045));
    f.vx = Math.cos(finalAngle) * mag * diSpeedFactor;
    f.vy = Math.sin(finalAngle) * mag * diSpeedFactor;
  }

  private triggerTechRoll(f: FighterRuntime, dir: -1 | 0 | 1): void {
    f.state = 'TECH_ROLL';
    f.stateFrame = 0;
    f.totalStateFrames = 16;
    f.invulnTimer = 15;
    f.hitstunTimer = 0;
    f.hitstunTotal = 0;
    f.wasLaunched = false;
    f.techBufferTimer = 0;
    f.techWindowFrames = 0;
    f.vx = dir * 10.5;
    f.vy = 0;
    f.grounded = true;
    if (dir !== 0) {
      f.facing = dir > 0 ? 1 : -1;
      f.targetYaw = f.facing * 1.25;
    }
    audioEngine.playTech();
    this.spawnInkBurst(f.x, f.y - 12, 10, '#0D0D0F', 4.5);
    this.spawnCallout(f.x, f.y - 110, dir === 0 ? 'TECH!' : 'TECH ROLL!', '#2563EB');
  }

  private updateFighter(f: FighterRuntime, opponent: FighterRuntime, inp: InputSnapshot): void {
    const stats = getFighterProfile(f.id, f.customSpec).stats;
    const walkSpeed = WALK_SPEED * (0.86 + (stats.speed - 4) * 0.042);
    const airAccel = AIR_ACCEL * (0.88 + (stats.speed - 4) * 0.038);
    const maxAirSpeed = MAX_AIR_SPEED * (0.88 + (stats.speed - 4) * 0.04);

    if (f.flashTimer > 0) f.flashTimer--;
    if (f.parrySuccessTimer > 0) f.parrySuccessTimer--;
    if (f.dropThroughTimer > 0) f.dropThroughTimer--;
    if (f.downTapTimer > 0) f.downTapTimer--;
    if (f.ledgeCooldown > 0) f.ledgeCooldown--;
    if (f.wallJumpCooldown > 0) f.wallJumpCooldown--;
    if (f.airDodgeCooldown > 0) f.airDodgeCooldown--;
    if (f.chaseDodgeTimer > 0) f.chaseDodgeTimer--;
    if (f.hitConfirmTimer > 0) f.hitConfirmTimer--;
    if (f.coyoteTimer > 0) f.coyoteTimer--;
    if (f.superFlashTimer > 0) f.superFlashTimer--;
    if (f.techBufferTimer > 0) f.techBufferTimer--;
    if (f.turnTimer > 0) f.turnTimer--;
    if (f.emoteTimer && f.emoteTimer > 0) f.emoteTimer--;

    const dirX = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const dirY = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);

    const newLight = inp.light && !f.prevInput.light;
    const newHeavy = inp.heavy && !f.prevInput.heavy;
    const newSpecial = inp.special && !f.prevInput.special;
    const newDash = inp.dash && !f.prevInput.dash;
    const newGuard = inp.guard && !f.prevInput.guard;
    const newJump = inp.up && !f.prevInput.up;
    const newDown = inp.down && !f.prevInput.down;

    // Platform double-tap Down detection
    let triggeredDoubleDown = false;
    if (newDown) {
      if (f.downTapTimer > 0) {
        triggeredDoubleDown = true;
        f.downTapTimer = 0;
      } else {
        f.downTapTimer = 16;
      }
    }

    // Track 8-frame Ukemi tech buffer when falling/launched in HITSTUN
    if ((f.state === 'HITSTUN' || f.wasLaunched) && (newGuard || (inp.left && !f.prevInput.left) || (inp.right && !f.prevInput.right))) {
      f.techBufferTimer = TECH_WINDOW_FRAMES;
      f.techDir = dirX !== 0 ? (dirX > 0 ? 1 : -1) : 0;
    }

    // Input buffer (6-frame window)
    if (newSpecial) {
      f.inputBuffer = { type: 'SPECIAL', dirX, dirY, framesRemaining: BUFFER_WINDOW_FRAMES };
    } else if (newHeavy) {
      f.inputBuffer = { type: 'HEAVY', dirX, dirY, framesRemaining: BUFFER_WINDOW_FRAMES };
    } else if (newLight) {
      f.inputBuffer = { type: 'LIGHT', dirX, dirY, framesRemaining: BUFFER_WINDOW_FRAMES };
    } else if (newGuard) {
      f.inputBuffer = { type: 'GUARD', dirX, dirY, framesRemaining: BUFFER_WINDOW_FRAMES };
    } else if (newDash) {
      f.inputBuffer = { type: 'DASH', dirX, dirY, framesRemaining: BUFFER_WINDOW_FRAMES };
    } else if (newJump) {
      f.inputBuffer = { type: 'JUMP', dirX, dirY, framesRemaining: BUFFER_WINDOW_FRAMES };
    } else if (f.inputBuffer) {
      f.inputBuffer.framesRemaining--;
      if (f.inputBuffer.framesRemaining <= 0) f.inputBuffer = null;
    }

    f.prevInput = { ...inp };

    // Handle Hit-Stop freeze frames, Smash DI micro-shift & live Directional Influence (DI)
    if (f.hitstopTimer > 0) {
      if (f.pendingLaunch) {
        if (dirX !== 0 || dirY !== 0) {
          f.x += dirX * 0.45;
          if (!f.grounded || dirY < 0) {
            f.y += dirY * 0.35;
          }
        }
        this.applyDirectionalInfluence(f, dirX, dirY);
      }
      f.hitstopTimer--;
      if (f.hitstopTimer === 0 && f.pendingLaunch) {
        this.applyDirectionalInfluence(f, dirX, dirY);
        f.pendingLaunch = null;
      }
      return;
    }

    if (f.invulnTimer > 0) f.invulnTimer--;

    if (f.state === 'KO') return;
    if (f.state === 'RESPAWN') {
      f.stateFrame++;
      f.vy = 0;
      f.vx = 0;
      f.y = Math.min(-60, f.y + 4);
      if (f.stateFrame > 36) {
        f.state = 'AIRBORNE';
        f.invulnTimer = 60;
      }
      return;
    }

    const yawDiff = f.targetYaw - f.yawAngle;
    f.yawAngle += yawDiff * 0.22;

    // Guard Gauge regeneration when not blocking/stunned
    if (f.state !== 'BLOCK' && f.state !== 'PARRY_ACTIVE' && f.state !== 'GUARD_STUN') {
      f.guardMeter = Math.min(100, f.guardMeter + 0.2);
      if (f.guardMeter > 25) f.guardBroken = false;
    }

    // GUARD_STUN (90 frames dizzy stagger after guard break)
    if (f.state === 'GUARD_STUN') {
      f.stateFrame++;
      f.vx *= 0.85;
      this.applyPhysics(f, false);
      if (f.stateFrame >= GUARD_BREAK_STUN_FRAMES) {
        f.guardBroken = false;
        f.guardMeter = 50;
        f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
        f.stateFrame = 0;
      }
      return;
    }

    // LEDGE_HANG & Ledge Recovery Options
    if (f.state === 'LEDGE_HANG') {
      f.stateFrame++;
      f.vx = 0;
      f.vy = 0;
      if (f.stateFrame >= 4) {
        if (newJump || inp.up) {
          f.state = 'LEDGE_CLIMB';
          f.stateFrame = 0;
          f.totalStateFrames = 14;
          f.invulnTimer = Math.max(f.invulnTimer, 14);
          return;
        }
        if ((f.ledgeSide === 'left' && inp.right) || (f.ledgeSide === 'right' && inp.left)) {
          f.state = 'LEDGE_ROLL';
          f.stateFrame = 0;
          f.totalStateFrames = 18;
          f.invulnTimer = 15;
          return;
        }
        if (newLight || newHeavy) {
          f.y = 0;
          f.x = f.ledgeSide === 'left' ? -402 : 402;
          f.grounded = true;
          f.ledgeSide = null;
          f.invulnTimer = 10;
          this.enterAttack(f, 'LEDGE_ATTACK');
          return;
        }
        if (newDown || (f.ledgeSide === 'left' && inp.left) || (f.ledgeSide === 'right' && inp.right)) {
          f.state = 'AIRBORNE';
          f.stateFrame = 0;
          f.ledgeSide = null;
          f.ledgeCooldown = 24;
          f.vy = 2.0;
          return;
        }
      }
      return;
    }

    if (f.state === 'LEDGE_CLIMB') {
      f.stateFrame++;
      const edgeX = f.ledgeSide === 'left' ? -430 : 430;
      const destX = f.ledgeSide === 'left' ? -396 : 396;
      const t = Math.min(1, f.stateFrame / 14);
      f.x = edgeX + (destX - edgeX) * t;
      f.y = 14 * (1 - t);
      if (f.stateFrame >= 14) {
        f.x = destX;
        f.y = 0;
        f.grounded = true;
        f.ledgeSide = null;
        f.state = 'IDLE';
        f.stateFrame = 0;
      }
      return;
    }

    if (f.state === 'LEDGE_ROLL') {
      f.stateFrame++;
      const edgeX = f.ledgeSide === 'left' ? -430 : 430;
      const destX = f.ledgeSide === 'left' ? -340 : 340;
      const t = Math.min(1, f.stateFrame / 18);
      f.x = edgeX + (destX - edgeX) * t;
      f.y = 14 * Math.max(0, 1 - t * 2);
      if (f.stateFrame >= 18) {
        f.x = destX;
        f.y = 0;
        f.grounded = true;
        f.ledgeSide = null;
        f.state = 'IDLE';
        f.stateFrame = 0;
      }
      return;
    }

    // TECH_ROLL (Ukemi invulnerable roll or quick-stand)
    if (f.state === 'TECH_ROLL') {
      f.stateFrame++;
      f.vx *= 0.92;
      this.applyPhysics(f, false);
      if (f.stateFrame >= 16) {
        f.vx = 0;
        f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
        f.stateFrame = 0;
      }
      return;
    }

    // KNOCKDOWN & Wake-up Options
    if (f.state === 'KNOCKDOWN') {
      f.stateFrame++;
      f.vx *= 0.84;

      // 8-frame Tech window after hitting floor
      if (f.stateFrame <= TECH_WINDOW_FRAMES) {
        if (newGuard || (inp.left && !f.prevInput.left) || (inp.right && !f.prevInput.right)) {
          const tDir: -1 | 0 | 1 = dirX !== 0 ? (dirX > 0 ? 1 : -1) : 0;
          this.triggerTechRoll(f, tDir);
          return;
        }
      }

      // Hard bounce if missed tech
      if (!f.knockdownHasBounced && f.stateFrame === 1) {
        f.vy = -3.8;
        f.grounded = false;
        f.knockdownHasBounced = true;
        this.spawnInkBurst(f.x, f.y, 7, '#0D0D0F', 3.4);
      }

      this.applyPhysics(f, false);

      if (f.grounded && f.stateFrame >= 10) {
        if (newLight || newHeavy) {
          f.invulnTimer = 10;
          this.enterAttack(f, 'GETUP_ATTACK');
          return;
        }
        if (f.stateFrame >= 16 && (inp.left || inp.right || inp.up)) {
          if (dirX !== 0) {
            this.triggerTechRoll(f, dirX > 0 ? 1 : -1);
          } else {
            f.invulnTimer = 8;
            f.state = 'IDLE';
            f.stateFrame = 0;
          }
          return;
        }
      }

      if (f.stateFrame >= 38) {
        f.invulnTimer = 8;
        f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
        f.stateFrame = 0;
      }
      return;
    }

    // HITSTUN state (supports DI drift, tumble trails, and Ukemi Knockdown transition)
    if (f.hitstunTimer > 0) {
      f.hitstunTimer--;
      f.state = 'HITSTUN';
      f.stateFrame++;

      // Subtle active aerial DI drift during hitstun
      if (!f.grounded) {
        if (dirX !== 0) {
          f.vx += dirX * 0.13;
        }
        if (dirY !== 0) {
          f.vy += dirY * 0.08;
        }
      }

      if (f.wasLaunched && f.hitstunTimer > 6 && this.totalFrames % 3 === 0) {
        this.particles.push({
          x: f.x,
          y: f.y - 46,
          vx: -f.vx * 0.08 + (Math.random() - 0.5) * 0.8,
          vy: -f.vy * 0.08 - 0.3,
          size: 4 + Math.random() * 4,
          life: 12,
          maxLife: 12,
          color: 'rgba(13, 13, 15, 0.32)',
          kind: 'ink',
        });
      }

      this.applyPhysics(f, true, dirX);

      // Landing during launched hitstun -> Knockdown or immediate Tech Roll!
      if (f.grounded && f.wasLaunched) {
        f.wasLaunched = false;
        f.hitstunTimer = 0;
        f.hitstunTotal = 0;
        if (f.techBufferTimer > 0) {
          this.triggerTechRoll(f, f.techDir);
          return;
        }
        f.state = 'KNOCKDOWN';
        f.stateFrame = 0;
        f.totalStateFrames = 38;
        f.knockdownHasBounced = false;
        return;
      }

      if (f.hitstunTimer === 0) {
        f.wasLaunched = false;
        f.hitstunTotal = 0;
        f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
        f.stateFrame = 0;
      }
      return;
    }

    // Attack states & Super / Recovery / Ground Pound VFX
    if (isAttackState(f.state)) {
      const move = getMoveData(f.id, f.state, f.customSpec?.weaponType);
      f.stateFrame++;

      if (move) {
        if (f.stateFrame === move.startupFrames) {
          audioEngine.playWhoosh(move.isSuper ? 1.7 : move.isHeavy ? 1.35 : 0.85);
        }
        this.emitAttackPhaseVfx(f, move);

        // Ground Pound continuous downward plunge & slam landing
        if (f.state === 'ATTACK_GROUND_POUND') {
          if (f.stateFrame >= move.startupFrames && f.stateFrame < move.startupFrames + move.activeFrames) {
            f.vy = 12.2;
            f.vx *= 0.85;
            if (!inp.heavy && f.stateFrame > move.startupFrames + 6) {
              f.stateFrame = move.startupFrames + move.activeFrames;
            }
          }
        }

        // Recovery aerial steer
        if (f.state === 'ATTACK_RECOVERY' && f.stateFrame >= move.startupFrames && f.stateFrame < move.startupFrames + move.activeFrames) {
          if (dirX !== 0) {
            f.vx += dirX * airAccel * 0.75;
            f.vx = Math.max(-maxAirSpeed, Math.min(maxAirSpeed, f.vx));
          }
        }

        // Gravity Cancel hover during startup + active
        if (f.isGravityCancel && f.stateFrame < move.startupFrames + move.activeFrames) {
          f.vy = 0;
          f.vx *= 0.86;
        }

        // Maintain crisp dash momentum during Kuroblade / Onikaze / Ignis / Kard Super active frames, then brake cleanly
        if (f.state === 'ATTACK_SUPER' && (f.id === 'kuroblade' || f.id === 'onikaze' || f.id === 'ignis' || f.id === 'kard')) {
          if (f.stateFrame > move.startupFrames && f.stateFrame < move.startupFrames + move.activeFrames) {
            f.vx = f.facing * Math.max(Math.abs(f.vx) * 0.94, 11.5);
            f.vy = Math.min(f.vy, 0.25);
          } else if (f.stateFrame >= move.startupFrames + move.activeFrames) {
            f.vx *= 0.82;
          }
        }

        if (move.yawSpinDegrees && f.stateFrame >= move.startupFrames && f.stateFrame <= move.startupFrames + move.activeFrames + 4) {
          const spinProgress = (f.stateFrame - move.startupFrames) / (move.activeFrames + 4);
          f.yawAngle = f.facing * 1.25 + spinProgress * Math.PI * 2 * f.facing;
          f.targetYaw = f.facing * 1.25;
        }

        if (
          move.chainNext &&
          move.chainWindowStart !== undefined &&
          f.stateFrame >= move.chainWindowStart &&
          f.inputBuffer?.type === 'LIGHT'
        ) {
          const gc = f.isGravityCancel;
          f.inputBuffer = null;
          this.enterAttack(f, move.chainNext, gc);
          return;
        }

        if (f.stateFrame >= move.startupFrames + move.activeFrames + move.recoveryFrames) {
          f.isGravityCancel = false;
          f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
          f.stateFrame = 0;
          f.targetYaw = f.facing * 1.25;
        }
      }

      this.applyPhysics(f, false, dirX);
      if (f.grounded && f.state === 'ATTACK_GROUND_POUND' && move && f.stateFrame < move.startupFrames + move.activeFrames) {
        f.stateFrame = move.startupFrames + move.activeFrames;
        this.spawnInkBurst(f.x, f.y, 14, '#0D0D0F', 5.2);
        spawnGroundCracks(this.particles, f.x, f.y, f.id === 'sledge' || f.id === 'kagero' ? 92 : 66, f.id === 'ignis' ? '#F97316' : '#C8232C');
        spawnDustCloud(this.particles, f.x, f.y, 1, 6, 1.0);
        spawnDustCloud(this.particles, f.x, f.y, -1, 6, 1.0);
        spawnDistortionRing(this.particles, f.x, f.y - 10, 62, '#C8232C', 12);
        this.camera.shakeMag = Math.max(this.camera.shakeMag, 9.5);
      }
      return;
    }

    // 8-Directional Air Dodge / Chase Dodge / Gravity Cancel!
    if (f.state === 'AIR_DODGE') {
      f.stateFrame++;
      if (f.stateFrame === 1) {
        audioEngine.playWhoosh(f.isChaseDodge ? 1.3 : 1.0);
        this.spawnInkBurst(f.x, f.y - 38, f.isChaseDodge ? 10 : 6, f.isChaseDodge ? '#C8232C' : '#0D0D0F', 3.4);
      }

      // Gravity Cancel: Neutral Spot Air Dodge (frames 1..10) + attack cancels into grounded attack in mid-air!
      const isSpotDodge = f.airDodgeDirX === 0 && f.airDodgeDirY === 0;
      if (isSpotDodge && f.stateFrame >= 1 && f.stateFrame <= 10 && f.inputBuffer) {
        const buf = f.inputBuffer;
        if (buf.type === 'LIGHT' || buf.type === 'HEAVY' || buf.type === 'SPECIAL') {
          f.inputBuffer = null;
          if (buf.dirX !== 0) {
            f.facing = buf.dirX > 0 ? 1 : -1;
            f.targetYaw = f.facing * 1.25;
          }
          if (buf.type === 'LIGHT') {
            if (buf.dirY < 0) this.enterAttack(f, 'ATTACK_UP_LIGHT', true);
            else if (buf.dirY > 0) this.enterAttack(f, 'ATTACK_DOWN_LIGHT', true);
            else this.enterAttack(f, 'ATTACK_LIGHT_1', true);
          } else if (buf.type === 'HEAVY') {
            if (buf.dirY < 0) this.enterAttack(f, 'ATTACK_UP_HEAVY', true);
            else if (buf.dirY > 0) this.enterAttack(f, 'ATTACK_DOWN_HEAVY', true);
            else this.enterAttack(f, 'ATTACK_HEAVY', true);
          } else {
            this.enterAttack(f, 'ATTACK_SPECIAL', true);
          }
          return;
        }
      }

      if (f.stateFrame < 12) {
        f.vx *= f.isChaseDodge ? 0.94 : 0.92;
        f.vy *= f.isChaseDodge ? 0.94 : 0.9;
      }

      this.applyPhysics(f, false, dirX, f.stateFrame < 11);
      if (f.grounded || f.stateFrame >= AIR_DODGE_DURATION) {
        f.isChaseDodge = false;
        f.vx *= 0.62;
        f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
        f.stateFrame = 0;
      }
      return;
    }

    // WALL_SLIDE (edge wall slide + wall jump)
    if (f.state === 'WALL_SLIDE') {
      f.stateFrame++;
      f.vy = Math.min(2.2, f.vy + 0.24);
      f.vx = 0;
      if (f.stateFrame % 5 === 0) {
        this.spawnInkBurst(f.x + (f.wallSide === 'left' ? 10 : -10), f.y - 36, 2, '#0D0D0F', 1.8);
      }

      if (newJump) {
        const kickDir = f.wallSide === 'left' ? -1 : 1;
        f.vx = kickDir * 7.8;
        f.vy = -12.8;
        f.facing = kickDir;
        f.targetYaw = f.facing * 1.25;
        f.wallSide = null;
        f.wallJumpCooldown = 14;
        f.jumpsRemaining = Math.max(f.jumpsRemaining, 2);
        f.state = 'AIRBORNE';
        f.stateFrame = 0;
        audioEngine.playWhoosh(0.95);
        this.spawnInkBurst(f.x, f.y - 26, 7, '#0D0D0F', 3.4);
        this.applyPhysics(f, false, dirX);
        return;
      }

      const mainStage = STAGE_PLATFORMS[0];
      const stillAgainstWall =
        (f.wallSide === 'left' && dirX > 0) || (f.wallSide === 'right' && dirX < 0);
      if (!stillAgainstWall || f.y < WALL_SLIDE_TOP_Y || f.y > WALL_SLIDE_BOTTOM_Y || f.grounded) {
        f.wallSide = null;
        f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
        f.stateFrame = 0;
      } else {
        f.x = f.wallSide === 'left' ? mainStage.x - 14 : mainStage.x + mainStage.w + 14;
        f.y += f.vy;
      }
      return;
    }

    // Grounded Dash / Chase Dash state with Jump & Attack canceling from frame 3
    if (f.state === 'DASH') {
      f.stateFrame++;
      if (f.stateFrame === 1) {
        audioEngine.playWhoosh(f.isChaseDodge ? 1.25 : 1.0);
        f.invulnTimer = f.isChaseDodge ? 11 : 9;
        this.spawnInkBurst(f.x, f.y - 35, f.isChaseDodge ? 10 : 7, f.isChaseDodge ? '#C8232C' : '#161412', 3.5);
      } else if (f.stateFrame <= 5) {
        f.vx *= 0.965;
      } else {
        f.vx *= 0.85;
      }

      // Allow snappy jump-cancel or attack-cancel out of dash (frame >= 3)
      if (f.stateFrame >= 3 && f.inputBuffer) {
        const buf = f.inputBuffer;
        if (buf.type === 'JUMP' && (f.grounded || f.coyoteTimer > 0)) {
          f.inputBuffer = null;
          f.isChaseDodge = false;
          f.state = 'JUMP_SQUAT';
          f.stateFrame = 0;
          this.applyPhysics(f, false, dirX);
          return;
        }
        if (buf.type === 'LIGHT' || buf.type === 'HEAVY' || buf.type === 'SPECIAL') {
          f.inputBuffer = null;
          f.isChaseDodge = false;
          if (buf.dirX !== 0) {
            f.facing = buf.dirX > 0 ? 1 : -1;
            f.targetYaw = f.facing * 1.25;
          }
          if (buf.type === 'LIGHT') {
            if (buf.dirY < 0) this.enterAttack(f, 'ATTACK_UP_LIGHT');
            else if (buf.dirY > 0) this.enterAttack(f, 'ATTACK_DOWN_LIGHT');
            else this.enterAttack(f, 'ATTACK_LIGHT_1');
          } else if (buf.type === 'HEAVY') {
            if (buf.dirY < 0) this.enterAttack(f, 'ATTACK_UP_HEAVY');
            else if (buf.dirY > 0) this.enterAttack(f, 'ATTACK_DOWN_HEAVY');
            else this.enterAttack(f, 'ATTACK_HEAVY');
          } else {
            this.enterAttack(f, 'ATTACK_SPECIAL');
          }
          this.applyPhysics(f, false, dirX);
          return;
        }
      }

      if (f.stateFrame === 9 && f.grounded) {
        this.spawnInkBurst(f.x + f.facing * 24, f.y - 2, 4, '#0D0D0F', 2.4);
      }
      if (f.stateFrame >= 12) {
        f.isChaseDodge = false;
        if (f.grounded && dirX !== 0) {
          f.state = 'WALK';
          f.stateFrame = 0;
        } else {
          f.vx *= 0.52;
          f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
          f.stateFrame = 0;
        }
      }
      this.applyPhysics(f, false, dirX);
      return;
    }

    // PARRY_ACTIVE: 5-frame perfect parry window at the start of Guard!
    if (f.state === 'PARRY_ACTIVE') {
      f.stateFrame++;
      f.vx *= 0.72;
      if (f.stateFrame >= PARRY_WINDOW_FRAMES) {
        if ((inp.guard || (inp.down && !this.isOnThinPlatform(f)) || (inp.dash && dirX === 0)) && !f.guardBroken) {
          f.state = 'BLOCK';
          f.stateFrame = 0;
        } else {
          f.state = f.grounded ? 'IDLE' : 'AIRBORNE';
          f.stateFrame = 0;
        }
      }
      this.applyPhysics(f, false, dirX);
      return;
    }

    // Jump squat (2 frames for crisp pro platform-fighter jump response)
    if (f.state === 'JUMP_SQUAT') {
      f.stateFrame++;
      if (f.stateFrame >= 2) {
        f.vy = JUMP_VELOCITY;
        f.grounded = false;
        f.fastFalling = false;
        f.jumpsRemaining = Math.max(0, f.jumpsRemaining - 1);
        f.state = 'AIRBORNE';
        f.stateFrame = 0;
        this.spawnInkBurst(f.x, f.y, 5, '#161412', 2.4);
      }
      this.applyPhysics(f, false, dirX);
      return;
    }

    // Track clean hold-down drop on thin platforms without blocking Down-Tilts
    const onThin = f.grounded && this.isOnThinPlatform(f);
    if (onThin && inp.down && !inp.light && !inp.heavy) {
      f.downHoldPlatformFrames++;
    } else {
      f.downHoldPlatformFrames = 0;
    }

    // Platform Drop-Through check: Double-tap Down OR Down + Jump OR brief hold Down on thin upper platform
    if (onThin && (triggeredDoubleDown || (inp.down && newJump) || f.downHoldPlatformFrames >= 9)) {
      f.dropThroughTimer = 16;
      f.downHoldPlatformFrames = 0;
      f.grounded = false;
      f.y += 6;
      f.vy = 2.6;
      f.state = 'AIRBORNE';
      f.stateFrame = 0;
      f.inputBuffer = null;
      this.applyPhysics(f, false, dirX);
      return;
    }

    // Actionable States: Check Input Buffer first
    if (this.isActionable(f) && f.inputBuffer) {
      const buf = f.inputBuffer;
      f.inputBuffer = null;

      if (buf.dirX !== 0 && buf.type !== 'GUARD') {
        f.facing = buf.dirX > 0 ? 1 : -1;
        f.targetYaw = f.facing * 1.25;
      }

      if (buf.type === 'LIGHT') {
        if (!f.grounded) {
          if (buf.dirY > 0) this.enterAttack(f, 'ATTACK_AIR_DOWN');
          else if (buf.dirX !== 0) this.enterAttack(f, 'ATTACK_AIR_SIDE');
          else if (buf.dirY < 0) this.enterAttack(f, 'ATTACK_UP_LIGHT');
          else this.enterAttack(f, 'ATTACK_AIR_NEUTRAL');
        } else {
          if (buf.dirY < 0) this.enterAttack(f, 'ATTACK_UP_LIGHT');
          else if (buf.dirY > 0) this.enterAttack(f, 'ATTACK_DOWN_LIGHT');
          else this.enterAttack(f, 'ATTACK_LIGHT_1');
        }
        this.applyPhysics(f, false, dirX);
        return;
      }

      if (buf.type === 'HEAVY') {
        if (!f.grounded) {
          if (buf.dirY > 0) {
            this.enterAttack(f, 'ATTACK_GROUND_POUND');
          } else if (buf.dirY < 0 || buf.dirX === 0) {
            if (!f.recoveryUsedInAir) {
              f.recoveryUsedInAir = true;
              this.enterAttack(f, 'ATTACK_RECOVERY');
            } else {
              this.enterAttack(f, 'ATTACK_AIR_NEUTRAL');
            }
          } else {
            this.enterAttack(f, 'ATTACK_AIR_SIDE');
          }
        } else {
          if (buf.dirY < 0) this.enterAttack(f, 'ATTACK_UP_HEAVY');
          else if (buf.dirY > 0) this.enterAttack(f, 'ATTACK_DOWN_HEAVY');
          else this.enterAttack(f, 'ATTACK_HEAVY');
        }
        this.applyPhysics(f, false, dirX);
        return;
      }

      if (buf.type === 'SPECIAL') {
        if (f.superMeter >= 100) {
          f.superMeter = 0;
          f.superFlashTimer = 18;
          f.invulnTimer = 26;
          this.superFreezeTimer = 18;
          this.superFlashCasterSlot = f.slot;
          this.screenFlash = 0.5;
          this.camera.shakeMag = 11;
          audioEngine.playSuperFlash();
          this.spawnParryBurst(f.x, f.y - 54, '#C8232C');
          this.enterAttack(f, 'ATTACK_SUPER');
          if (f.id === 'kuroblade' || f.id === 'onikaze' || f.id === 'kard') {
            f.vx = 0;
          }
          return;
        }
        if (!f.grounded && !f.recoveryUsedInAir) {
          f.recoveryUsedInAir = true;
          this.enterAttack(f, 'ATTACK_RECOVERY');
          this.applyPhysics(f, false, dirX);
          return;
        }
        const distToOpp = Math.hypot(opponent.x - f.x, opponent.y - f.y);
        if (distToOpp < 76 && buf.dirX === 0 && f.grounded) {
          this.enterAttack(f, 'ATTACK_GRAB');
        } else {
          this.enterAttack(f, 'ATTACK_SPECIAL');
        }
        this.applyPhysics(f, false, dirX);
        return;
      }

      if (buf.type === 'GUARD') {
        if (f.grounded && !f.guardBroken) {
          f.state = 'PARRY_ACTIVE';
          f.stateFrame = 0;
          f.totalStateFrames = PARRY_WINDOW_FRAMES;
          f.targetYaw = 0;
          this.applyPhysics(f, false, dirX);
          return;
        } else if (!f.grounded && f.airDodgeCooldown === 0) {
          this.triggerAirDodge(f, buf.dirX, buf.dirY);
          return;
        }
      }

      if (buf.type === 'DASH') {
        if (!f.grounded) {
          if (f.chaseDodgeTimer > 0 || f.airDodgeCooldown === 0) {
            this.triggerAirDodge(f, buf.dirX, buf.dirY);
            return;
          }
        } else if (buf.dirX !== 0) {
          const isChase = f.chaseDodgeTimer > 0;
          f.state = 'DASH';
          f.stateFrame = 0;
          f.isChaseDodge = isChase;
          if (isChase) f.chaseDodgeTimer = 0;
          f.facing = buf.dirX > 0 ? 1 : -1;
          f.targetYaw = f.facing * 1.25;
          f.vx = f.facing * (isChase ? 17.2 : 14.6);
          f.vy = 0;
          this.applyPhysics(f, false, dirX);
          return;
        } else if (!f.guardBroken) {
          f.state = 'PARRY_ACTIVE';
          f.stateFrame = 0;
          f.totalStateFrames = PARRY_WINDOW_FRAMES;
          f.targetYaw = 0;
          this.applyPhysics(f, false, dirX);
          return;
        }
      }

      if (buf.type === 'JUMP') {
        if (f.grounded || f.coyoteTimer > 0) {
          f.coyoteTimer = 0;
          f.state = 'JUMP_SQUAT';
          f.stateFrame = 0;
          this.applyPhysics(f, false, dirX);
          return;
        } else if (f.jumpsRemaining > 0) {
          f.vy = DOUBLE_JUMP_VELOCITY;
          f.jumpsRemaining--;
          f.fastFalling = false;
          f.state = 'AIRBORNE';
          f.stateFrame = 0;
          this.spawnInkBurst(f.x, f.y, 6, '#161412', 2.8);
          this.applyPhysics(f, false, dirX);
          return;
        }
      }
    }

    // Continuous Movement / Blocking / Fast-Fall / Walk
    if (f.grounded && !f.guardBroken && (inp.guard || (inp.down && !onThin) || (inp.dash && dirX === 0))) {
      if (f.state !== 'BLOCK') {
        f.stateFrame = 0;
      }
      f.state = 'BLOCK';
      f.stateFrame++;
      f.vx *= 0.72;
      f.targetYaw = f.facing * 1.25;
    } else if (f.grounded && inp.down) {
      if (f.state !== 'CROUCH') f.stateFrame = 0;
      f.state = 'CROUCH';
      f.stateFrame++;
      f.vx *= 0.72;
    } else if (f.grounded) {
      if (dirX !== 0) {
        const nextFacing: 1 | -1 = dirX > 0 ? 1 : -1;
        const isTurning = f.facing !== nextFacing || f.vx * dirX < -1.2;
        if (isTurning) {
          f.turnTimer = 7;
          this.spawnInkBurst(f.x, f.y - 2, 4, '#161412', 2.2);
        }
        f.facing = nextFacing;
        f.targetYaw = f.facing * 1.25;
        f.vx += (dirX * walkSpeed - f.vx) * (isTurning ? 0.64 : 0.54);
        f.walkPhase += Math.max(0.16, Math.abs(f.vx) * 0.056);
        if (f.state !== 'WALK') f.stateFrame = 0;
        f.state = 'WALK';
        f.stateFrame++;
      } else {
        f.vx *= GROUND_FRICTION;
        if (Math.abs(f.vx) < 0.15) f.vx = 0;
        if (f.state !== 'IDLE') f.stateFrame = 0;
        f.state = 'IDLE';
        f.stateFrame++;
        f.targetYaw = f.facing * 1.25;
      }
    } else {
      f.state = 'AIRBORNE';
      f.stateFrame++;
      if (dirX !== 0) {
        f.vx += dirX * airAccel;
        f.vx = Math.max(-maxAirSpeed, Math.min(maxAirSpeed, f.vx));
        f.targetYaw = (dirX > 0 ? 1 : -1) * 1.25;
        f.facing = dirX > 0 ? 1 : -1;
      } else {
        f.vx *= 0.965;
      }
      if (newDown && f.vy >= -1.5 && !f.fastFalling) {
        f.fastFalling = true;
        f.vy = Math.max(f.vy, 10.6);
      } else if (inp.down && f.vy >= -0.5) {
        f.vy = Math.min(MAX_FALL_SPEED * 1.38, f.vy + 1.15);
      }
    }

    this.applyPhysics(f, false, dirX);
  }

  private triggerAirDodge(f: FighterRuntime, dirX: number, dirY: number): void {
    const canChase = f.chaseDodgeTimer > 0 && (dirX !== 0 || dirY <= 0);
    f.state = 'AIR_DODGE';
    f.stateFrame = 0;
    f.totalStateFrames = AIR_DODGE_DURATION;
    f.invulnTimer = 11;
    f.fastFalling = false;
    f.isChaseDodge = canChase;
    f.airDodgeDirX = dirX;
    f.airDodgeDirY = dirY;
    if (canChase) {
      f.chaseDodgeTimer = 0;
      f.airDodgeCooldown = 18;
    } else {
      f.airDodgeCooldown = AIR_DODGE_COOLDOWN;
    }

    if (dirX === 0 && dirY === 0) {
      f.vx *= 0.25;
      f.vy = -0.35;
    } else {
      const len = Math.hypot(dirX, dirY) || 1;
      const spd = canChase ? 15.2 : 11.4;
      f.vx = (dirX / len) * spd;
      f.vy = (dirY / len) * (canChase ? spd * 0.85 : 10.4);
      if (dirX !== 0) {
        f.facing = dirX > 0 ? 1 : -1;
        f.targetYaw = f.facing * 1.25;
      }
    }
  }

  private isOnThinPlatform(f: FighterRuntime): boolean {
    for (const p of STAGE_PLATFORMS) {
      if (!p.isMainStage && f.x >= p.x && f.x <= p.x + p.w && Math.abs(f.y - p.y) < 6) {
        return true;
      }
    }
    return false;
  }

  private applyPhysics(f: FighterRuntime, inHitstun: boolean, dirX = 0, skipGravity = false): void {
    const prevY = f.y;

    if (!f.grounded && !skipGravity && !f.isGravityCancel) {
      f.vy = Math.min(MAX_FALL_SPEED, f.vy + GRAVITY);
    }

    f.x += f.vx;
    f.y += f.vy;

    if (f.grounded && !inHitstun && f.state !== 'WALK' && f.state !== 'DASH' && f.state !== 'TECH_ROLL') {
      f.vx *= GROUND_FRICTION;
    } else if (f.grounded && inHitstun && !f.wasLaunched) {
      f.vx *= 0.84;
    } else if (!f.grounded && inHitstun) {
      f.vx *= HITSTUN_AIR_DRAG;
    }

    // Check Main Stage Ledge Grab while airborne & falling near edge facing stage
    if (
      !f.grounded &&
      !inHitstun &&
      f.ledgeCooldown === 0 &&
      f.state !== 'LEDGE_HANG' &&
      f.state !== 'LEDGE_CLIMB' &&
      f.state !== 'LEDGE_ROLL' &&
      f.state !== 'LEDGE_ATTACK' &&
      f.state !== 'ATTACK_GROUND_POUND' &&
      f.vy >= -1.5 &&
      f.y >= -42 &&
      f.y <= 54
    ) {
      const mainStage = STAGE_PLATFORMS[0];
      const leftEdge = mainStage.x;
      const rightEdge = mainStage.x + mainStage.w;
      const otherHanging = (side: 'left' | 'right') =>
        this.fighters.some((o) => o.slot !== f.slot && o.state === 'LEDGE_HANG' && o.ledgeSide === side);

      if (
        f.x >= leftEdge - 38 &&
        f.x <= leftEdge + 14 &&
        (f.facing === 1 || f.x < leftEdge + 4) &&
        !otherHanging('left')
      ) {
        f.state = 'LEDGE_HANG';
        f.stateFrame = 0;
        f.ledgeSide = 'left';
        f.x = leftEdge - 8;
        f.y = 14;
        f.vx = 0;
        f.vy = 0;
        f.facing = 1;
        f.targetYaw = 1.25;
        f.invulnTimer = 30;
        f.jumpsRemaining = TOTAL_JUMPS;
        f.airDodgeCooldown = 0;
        f.recoveryUsedInAir = false;
        f.fastFalling = false;
        audioEngine.playTech();
        this.spawnInkBurst(leftEdge, 4, 6, '#0D0D0F', 2.6);
        this.spawnCallout(leftEdge, -40, 'LEDGE', '#0D0D0F');
        return;
      }

      if (
        f.x <= rightEdge + 38 &&
        f.x >= rightEdge - 14 &&
        (f.facing === -1 || f.x > rightEdge - 4) &&
        !otherHanging('right')
      ) {
        f.state = 'LEDGE_HANG';
        f.stateFrame = 0;
        f.ledgeSide = 'right';
        f.x = rightEdge + 8;
        f.y = 14;
        f.vx = 0;
        f.vy = 0;
        f.facing = -1;
        f.targetYaw = -1.25;
        f.invulnTimer = 30;
        f.jumpsRemaining = TOTAL_JUMPS;
        f.airDodgeCooldown = 0;
        f.recoveryUsedInAir = false;
        f.fastFalling = false;
        audioEngine.playTech();
        this.spawnInkBurst(rightEdge, 4, 6, '#0D0D0F', 2.6);
        this.spawnCallout(rightEdge, -40, 'LEDGE', '#0D0D0F');
        return;
      }
    }

    // Check Main Stage Side Wall Slide (below ledge zone)
    if (
      !f.grounded &&
      !inHitstun &&
      f.wallJumpCooldown === 0 &&
      !isAttackState(f.state) &&
      f.state !== 'AIR_DODGE' &&
      f.state !== 'LEDGE_HANG' &&
      f.y >= WALL_SLIDE_TOP_Y &&
      f.y <= WALL_SLIDE_BOTTOM_Y &&
      f.vy >= -0.5
    ) {
      const mainStage = STAGE_PLATFORMS[0];
      const leftWall = mainStage.x;
      const rightWall = mainStage.x + mainStage.w;
      if (f.x >= leftWall - 26 && f.x <= leftWall + 4 && (dirX > 0 || f.vx > 0.4)) {
        f.x = leftWall - 14;
        f.vx = 0;
        f.state = 'WALL_SLIDE';
        f.stateFrame = 0;
        f.wallSide = 'left';
        f.facing = -1;
        f.targetYaw = -1.25;
        f.jumpsRemaining = Math.max(f.jumpsRemaining, 2);
        f.airDodgeCooldown = 0;
        f.recoveryUsedInAir = false;
        f.fastFalling = false;
        return;
      }
      if (f.x <= rightWall + 26 && f.x >= rightWall - 4 && (dirX < 0 || f.vx < -0.4)) {
        f.x = rightWall + 14;
        f.vx = 0;
        f.state = 'WALL_SLIDE';
        f.stateFrame = 0;
        f.wallSide = 'right';
        f.facing = 1;
        f.targetYaw = 1.25;
        f.jumpsRemaining = Math.max(f.jumpsRemaining, 2);
        f.airDodgeCooldown = 0;
        f.recoveryUsedInAir = false;
        f.fastFalling = false;
        return;
      }
    }

    // Platform collision landing
    let landed = false;
    if (f.vy >= 0) {
      for (const p of STAGE_PLATFORMS) {
        if (!p.isMainStage && f.dropThroughTimer > 0) continue;
        if (f.x >= p.x - 10 && f.x <= p.x + p.w + 10) {
          if (prevY <= p.y + 8 && f.y >= p.y) {
            f.y = p.y;
            f.vy = 0;
            if (!f.grounded) {
              audioEngine.playFootstep(true);
              this.spawnInkBurst(f.x, f.y, 4, '#161412', 1.8);
            }
            f.grounded = true;
            f.jumpsRemaining = TOTAL_JUMPS;
            f.airDodgeCooldown = 0;
            f.recoveryUsedInAir = false;
            f.fastFalling = false;
            f.wallSide = null;
            landed = true;
            break;
          }
        }
      }
    }

    if (!landed) {
      let stillOnPlat = false;
      if (f.grounded) {
        for (const p of STAGE_PLATFORMS) {
          if (!p.isMainStage && f.dropThroughTimer > 0) continue;
          if (f.x >= p.x - 10 && f.x <= p.x + p.w + 10 && Math.abs(f.y - p.y) <= 4) {
            stillOnPlat = true;
            break;
          }
        }
      }
      if (!stillOnPlat) {
        if (f.grounded && f.vy >= 0) {
          f.coyoteTimer = 6;
        }
        f.grounded = false;
      }
    }
  }

  private updateCollisionBoxes(): void {
    for (let i = 0; i < 2; i++) {
      const f = this.fighters[i];
      if (f.state === 'KO' || f.state === 'RESPAWN') {
        this.hurtboxes[i] = [];
        this.hitboxes[i] = null;
        this.secondaryHitboxes[i] = [];
        continue;
      }

      const j = f.joints;
      const invuln = f.invulnTimer > 0;
      const parry = f.state === 'PARRY_ACTIVE';

      const headBox: AABB = {
        x: j.head.worldX - 15,
        y: j.head.worldY - 15,
        w: 30,
        h: 30,
        part: 'HEAD',
        invulnerable: invuln,
        parry,
      };

      const minTorsoX = Math.min(j.lShoulder.worldX, j.rShoulder.worldX, j.pelvis.worldX) - 12;
      const maxTorsoX = Math.max(j.lShoulder.worldX, j.rShoulder.worldX, j.pelvis.worldX) + 12;
      const minTorsoY = Math.min(j.lShoulder.worldY, j.rShoulder.worldY) - 6;
      const maxTorsoY = j.pelvis.worldY + 8;

      const torsoBox: AABB = {
        x: minTorsoX,
        y: minTorsoY,
        w: Math.max(24, maxTorsoX - minTorsoX),
        h: Math.max(24, maxTorsoY - minTorsoY),
        part: 'TORSO',
        invulnerable: invuln,
        parry,
      };

      const minLegX = Math.min(j.lFoot.worldX, j.rFoot.worldX, j.lKnee.worldX, j.rKnee.worldX) - 10;
      const maxLegX = Math.max(j.lFoot.worldX, j.rFoot.worldX, j.lKnee.worldX, j.rKnee.worldX) + 10;
      const minLegY = j.pelvis.worldY;
      const maxLegY = Math.max(j.lFoot.worldY, j.rFoot.worldY) + 4;

      const limbBox: AABB = {
        x: minLegX,
        y: minLegY,
        w: Math.max(24, maxLegX - minLegX),
        h: Math.max(20, maxLegY - minLegY),
        part: 'LIMB',
        invulnerable: invuln,
        parry,
      };

      this.hurtboxes[i] = [headBox, torsoBox, limbBox];

      const move = getMoveData(f.id, f.state, f.customSpec?.weaponType);
      this.secondaryHitboxes[i] = [];
      if (move && getMovePhase(move, f.stateFrame) === 'ACTIVE') {
        let ax = f.x;
        let ay = f.y - 60;
        if (move.hitboxAnchor === 'weaponTip') {
          ax = f.weaponTip.x;
          ay = f.weaponTip.y;
        } else if (move.hitboxAnchor === 'weaponMid') {
          ax = (f.weaponBase.x + f.weaponTip.x) * 0.5;
          ay = (f.weaponBase.y + f.weaponTip.y) * 0.5;
        } else {
          const jt = f.joints[move.hitboxAnchor];
          ax = jt.worldX;
          ay = jt.worldY;
        }

        const r = move.hitboxRadius;
        this.hitboxes[i] = {
          x: ax + move.hitboxOffset.x * f.facing - r,
          y: ay + move.hitboxOffset.y - r,
          w: r * 2,
          h: r * 2,
          part: 'HITBOX',
          launchAngle: move.launchAngle,
        };

        if (move.hitboxSpan === 'blade_line') {
          const subR = Math.max(16, Math.round(r * 0.72));
          for (const tFrac of [0.36, 0.7]) {
            const sx = f.weaponBase.x + (f.weaponTip.x - f.weaponBase.x) * tFrac;
            const sy = f.weaponBase.y + (f.weaponTip.y - f.weaponBase.y) * tFrac;
            this.secondaryHitboxes[i].push({
              x: sx - subR,
              y: sy - subR,
              w: subR * 2,
              h: subR * 2,
              part: 'HITBOX',
              launchAngle: move.launchAngle,
            });
          }
        } else if (move.hitboxSpan === 'dual_hands') {
          const subR = Math.max(18, Math.round(r * 0.85));
          const ox = f.offhandWeaponTip ? f.offhandWeaponTip.x : j.lHand.worldX;
          const oy = f.offhandWeaponTip ? f.offhandWeaponTip.y : j.lHand.worldY;
          this.secondaryHitboxes[i].push({
            x: ox - subR,
            y: oy - subR,
            w: subR * 2,
            h: subR * 2,
            part: 'HITBOX',
            launchAngle: move.launchAngle,
          });
        } else if (move.hitboxSpan === 'aura_ring') {
          const subR = Math.max(20, Math.round(r * 0.74));
          for (const side of [-1, 1]) {
            this.secondaryHitboxes[i].push({
              x: j.pelvis.worldX + side * r * 0.82 - subR,
              y: j.pelvis.worldY - 12 - subR,
              w: subR * 2,
              h: subR * 2,
              part: 'HITBOX',
              launchAngle: move.launchAngle,
            });
          }
        }
      } else {
        this.hitboxes[i] = null;
      }
    }
  }

  private resolveCombatCollisions(): void {
    const hb1 = this.hitboxes[0];
    const hb2 = this.hitboxes[1];
    const boxes1 = hb1 ? [hb1, ...this.secondaryHitboxes[0]] : [];
    const boxes2 = hb2 ? [hb2, ...this.secondaryHitboxes[1]] : [];
    const [f1, f2] = this.fighters;

    let clashPair: [AABB, AABB] | null = null;
    for (const a of boxes1) {
      for (const b of boxes2) {
        if (rectsOverlap(a, b)) {
          clashPair = [a, b];
          break;
        }
      }
      if (clashPair) break;
    }

    if (clashPair) {
      const m1 = getMoveData(f1.id, f1.state, f1.customSpec?.weaponType);
      const m2 = getMoveData(f2.id, f2.state, f2.customSpec?.weaponType);
      if (
        m1 &&
        m2 &&
        !m1.isGrab &&
        !m2.isGrab &&
        !f2.hitByAttackIds.has(f1.attackInstanceId) &&
        !f1.hitByAttackIds.has(f2.attackInstanceId)
      ) {
        f2.hitByAttackIds.add(f1.attackInstanceId);
        f1.hitByAttackIds.add(f2.attackInstanceId);

        const [ca, cb] = clashPair;
        const mx = (ca.x + ca.w * 0.5 + cb.x + cb.w * 0.5) * 0.5;
        const my = (ca.y + ca.h * 0.5 + cb.y + cb.h * 0.5) * 0.5;

        audioEngine.playParryOrClash(true);
        f1.hitstopTimer = 10;
        f2.hitstopTimer = 10;
        f1.vx = -f1.facing * 8.5;
        f2.vx = -f2.facing * 8.5;
        this.camera.shakeMag = Math.max(this.camera.shakeMag, 12);
        this.screenFlash = 0.25;
        this.spawnClashSparks(mx, my);
        return;
      }
    }

    this.checkStrike(f1, f2, boxes1, this.hurtboxes[1]);
    this.checkStrike(f2, f1, boxes2, this.hurtboxes[0]);
  }

  private checkStrike(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    hitboxes: AABB[],
    defenderHurtboxes: AABB[]
  ): void {
    if (hitboxes.length === 0) return;
    if (defender.hitByAttackIds.has(attacker.attackInstanceId)) return;

    const move = getMoveData(attacker.id, attacker.state, attacker.customSpec?.weaponType);
    if (!move) return;

    let hitBox: AABB | null = null;
    let hitTarget: AABB | undefined;
    for (const box of hitboxes) {
      const found = defenderHurtboxes.find((hurt) => rectsOverlap(box, hurt));
      if (found) {
        hitBox = box;
        hitTarget = found;
        break;
      }
    }
    if (!hitBox || !hitTarget) return;

    if (hitTarget.invulnerable && !move.isGrab) return;

    defender.hitByAttackIds.add(attacker.attackInstanceId);

    const cx = hitBox.x + hitBox.w * 0.5;
    const cy = hitBox.y + hitBox.h * 0.5;

    // 1. PERFECT PARRY (PARRY_ACTIVE within 5 frames before hitbox connects!)
    if (hitTarget.parry && !move.isGrab) {
      audioEngine.playParryOrClash(false);
      defender.parrySuccessTimer = 16;
      defender.invulnTimer = 16;
      defender.superMeter = Math.min(100, defender.superMeter + 18);
      defender.hitstopTimer = 5;
      defender.state = 'IDLE';
      defender.stateFrame = 0;

      attacker.hitstopTimer = 5;
      attacker.hitstunTotal = 22;
      attacker.hitstunTimer = 22;
      attacker.state = 'HITSTUN';
      attacker.stateFrame = 0;
      attacker.vx = -attacker.facing * 4.5;

      this.parriesLandedMatch++;
      this.spawnParryBurst(cx, cy, '#FFFFFF');
      this.spawnCallout(defender.x, defender.y - 115, 'PARRY!', '#2563EB');
      this.camera.shakeMag = Math.max(this.camera.shakeMag, 9);
      this.screenFlash = 0.22;
      return;
    }

    // 2. BLOCKING (80% damage reduction, zero launch knockback, drains Guard Gauge -> 90f GUARD_STUN on break)
    if (defender.state === 'BLOCK' && !move.isGrab && !move.isUnblockable) {
      audioEngine.playGuardBlock();
      const chipDamage = move.damage * 0.2;
      defender.guardMeter = Math.max(0, defender.guardMeter - move.damage * 2.2);
      defender.damagePercent = Math.min(999, defender.damagePercent + chipDamage);
      attacker.superMeter = Math.min(100, attacker.superMeter + move.damage * 0.5);

      defender.vx = attacker.facing * Math.min(3.5, move.baseKnockback * 0.28);
      defender.vy = 0;
      attacker.hitstopTimer = Math.max(3, Math.floor(move.hitstopFrames * 0.6));
      defender.hitstopTimer = attacker.hitstopTimer;
      this.spawnInkBurst(cx, cy, 8, '#2563EB', 4.5);

      if (defender.guardMeter <= 0) {
        defender.guardMeter = 0;
        defender.guardBroken = true;
        defender.state = 'GUARD_STUN';
        defender.stateFrame = 0;
        defender.totalStateFrames = GUARD_BREAK_STUN_FRAMES;
        defender.hitstunTimer = 0;
        defender.vy = -2.2;
        defender.grounded = false;
        this.guardBreaksLandedMatch++;
        audioEngine.playGuardBreak();
        this.spawnGuardBreakVFX(defender.x, defender.y - 62);
        this.spawnCallout(defender.x, defender.y - 118, 'GUARD BREAK!', '#DC2626');
        this.camera.shakeMag = Math.max(this.camera.shakeMag, 14);
        this.screenFlash = 0.28;
      }
      return;
    }

    // 3. Direct Hit / Grab / Super Connected
    const atkStats = getFighterProfile(attacker.id, attacker.customSpec).stats;
    const defStats = getFighterProfile(defender.id, defender.customSpec).stats;
    const relActive = attacker.stateFrame - move.startupFrames;
    const multiCount = move.multiHitFrames?.length ?? 0;
    const lastTrigger = multiCount > 0 ? move.multiHitFrames![multiCount - 1] : -1;
    const isBarrageHit = multiCount > 0 && relActive < lastTrigger;
    const damageShare =
      multiCount === 0
        ? 1
        : isBarrageHit
          ? 0.22
          : Math.max(0.32, 1 - 0.22 * multiCount);

    const damageDone = Number(
      (move.damage * damageShare * (0.94 + (atkStats.strength - 5) * 0.015)).toFixed(1)
    );
    const defenseMult = 1 - (defStats.defense - 6) * 0.025;

    audioEngine.playHit(damageDone, move.isHeavy && !isBarrageHit);
    defender.damagePercent = Math.min(999, defender.damagePercent + damageDone);
    defender.flashTimer = isBarrageHit ? 5 : 8;
    defender.lastHitFrame = this.totalFrames;
    defender.isGravityCancel = false;
    defender.airDodgeCooldown = 0;
    attacker.chaseDodgeTimer = 24;
    attacker.hitConfirmTimer = 18;

    const ongoingCombo =
      defender.hitstunTimer > 0 ||
      defender.state === 'KNOCKDOWN' ||
      defender.state === 'GUARD_STUN' ||
      attacker.comboResetTimer > 0;
    if (ongoingCombo) {
      attacker.comboCount += 1;
      attacker.comboDamage += damageDone;
    } else {
      attacker.comboCount = 1;
      attacker.comboDamage = damageDone;
    }
    attacker.comboResetTimer = 42;
    this.maxComboMatch = Math.max(this.maxComboMatch, attacker.comboCount);

    if (!move.isSuper) {
      attacker.superMeter = Math.min(100, attacker.superMeter + damageDone * 1.65);
    }
    defender.superMeter = Math.min(100, defender.superMeter + damageDone * 1.0);

    if (isBarrageHit) {
      // Multi-hit trap: pull defender slightly into attacker's active barrage zone until the finisher lands
      const targetX = attacker.x + attacker.facing * 52;
      defender.vx = (targetX - defender.x) * 0.22 + attacker.vx * 0.42;
      defender.vy = defender.grounded ? -2.1 : -1.2;
      defender.pendingLaunch = null;
      defender.diAngleDeltaDeg = 0;
      defender.wasLaunched = false;
      defender.grounded = false;
      defender.ledgeSide = null;
      defender.wallSide = null;
      const trapStun = Math.max(12, move.activeFrames - relActive + 8);
      defender.hitstunTotal = trapStun;
      defender.hitstunTimer = trapStun;
      defender.state = 'HITSTUN';
      defender.stateFrame = 0;
      const miniStop = Math.min(5, Math.max(3, Math.floor(move.hitstopFrames * 0.35)));
      attacker.hitstopTimer = miniStop;
      defender.hitstopTimer = miniStop;
      this.camera.shakeMag = Math.max(this.camera.shakeMag, 6.5);
      this.spawnInkBurst(cx, cy, 9, '#C8232C', 5.2);
      spawnSlashArc(
        this.particles,
        cx,
        cy,
        Math.random() * Math.PI * 2,
        1.45,
        46,
        '#0D0D0F',
        '#C8232C',
        7,
        9
      );
      return;
    }

    // Finisher / Single-hit Knockback + Directional Influence (DI) setup during hitstop
    const kb = (move.baseKnockback + defender.damagePercent * move.knockbackScaling) * defenseMult;
    const rad = (move.launchAngle * Math.PI) / 180;
    let kx = Math.cos(rad) * attacker.facing * kb;
    let ky = -Math.sin(rad) * kb;

    if (move.pullFactor) {
      kx = (attacker.x + attacker.facing * 42 - defender.x) * 0.18;
      ky = -6.2 - kb * 0.25;
    }

    defender.vx = kx;
    defender.vy = ky;
    defender.pendingLaunch = move.pullFactor ? null : { kx, ky, baseAngleDeg: move.launchAngle };
    defender.diAngleDeltaDeg = 0;
    defender.wasLaunched = kb >= 4.2 || move.isHeavy || Math.abs(ky) >= 3.0;
    defender.grounded = false;
    defender.ledgeSide = null;
    defender.wallSide = null;
    const hitstunFrames = Math.max(12, Math.round(10 + kb * 2.35));
    defender.hitstunTotal = hitstunFrames;
    defender.hitstunTimer = hitstunFrames;
    defender.state = 'HITSTUN';
    defender.stateFrame = 0;

    attacker.hitstopTimer = move.hitstopFrames;
    defender.hitstopTimer = move.hitstopFrames;

    this.camera.shakeMag = Math.max(this.camera.shakeMag, Math.min(22, kb * 1.2));
    const isHighDamageHit = move.isHeavy || move.damage >= 10 || move.baseKnockback >= 7;
    if (move.isHeavy) {
      this.screenFlash = move.isSuper ? 0.34 : 0.22;
    }
    const vfx = attacker.cosmetics?.specialVfx ?? 'sumi_brush';
    const primaryVfx =
      vfx === 'gold_leaf_arc' ? '#F59E0B' : vfx === 'blood_moon_flare' ? '#EF4444' : '#C8232C';
    const inkVfx = vfx === 'blood_moon_flare' ? '#450A0A' : '#0D0D0F';

    if (isHighDamageHit) {
      const impactAngle = Math.atan2(ky, kx);
      this.spawnHeavySplatter(cx, cy, impactAngle, inkVfx, move.baseKnockback);
      this.spawnHeavySplatter(cx, cy, impactAngle, primaryVfx, move.baseKnockback * 0.85);
      if (move.isSuper) {
        spawnDistortionRing(this.particles, cx, cy, 88, primaryVfx, 16);
      }
    }

    this.spawnInkBurst(
      cx,
      cy,
      move.isHeavy ? 18 : 10,
      vfx === 'gold_leaf_arc' ? '#D97706' : '#141210',
      move.isHeavy ? 7.2 : 4.6
    );
    this.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: move.isHeavy ? 52 : 34,
      life: 10,
      maxLife: 10,
      color: move.isHeavy || vfx !== 'sumi_brush' ? primaryVfx : '#141210',
      kind: 'ring',
    });
    this.particles.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: move.isHeavy ? 4.5 : 2.8,
      life: 8,
      maxLife: 8,
      color: vfx === 'gold_leaf_arc' ? '#F59E0B' : '#141210',
      kind: 'slash_line',
      angle: (-move.launchAngle * Math.PI) / 180,
      length: move.isHeavy ? 140 : 85,
    });
  }

  private checkBlastZones(f: FighterRuntime): void {
    if (f.state === 'KO' || f.state === 'RESPAWN') return;

    let hitEdge: 'left' | 'right' | 'top' | 'bottom' | null = null;
    if (f.x < BLAST_BOUNDS.left) hitEdge = 'left';
    else if (f.x > BLAST_BOUNDS.right) hitEdge = 'right';
    else if (f.y < BLAST_BOUNDS.top) hitEdge = 'top';
    else if (f.y > BLAST_BOUNDS.bottom) hitEdge = 'bottom';

    if (!hitEdge) return;

    const angle =
      hitEdge === 'left'
        ? 0
        : hitEdge === 'right'
          ? Math.PI
          : hitEdge === 'top'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;

    const scoringFighter = this.fighters[f.slot === 1 ? 1 : 0];
    const koEffect = scoringFighter?.cosmetics?.koEffect ?? 'ink_pillar';

    this.particles.push({
      x: f.x,
      y: f.y,
      vx: 0,
      vy: 0,
      size: koEffect === 'sakura_tempest' ? 92 : 76,
      life: 32,
      maxLife: 32,
      color: koEffect === 'shatter_seal' ? '#1E40AF' : '#141210',
      kind: 'blast_pillar',
      angle,
      length: 520,
    });
    this.spawnInkBurst(
      f.x,
      f.y,
      28,
      koEffect === 'shatter_seal' ? '#F59E0B' : '#C8232C',
      11
    );
    this.spawnInkBurst(
      f.x,
      f.y,
      24,
      koEffect === 'sakura_tempest' ? '#FDE68A' : '#141210',
      9
    );
    if (koEffect === 'shatter_seal') {
      this.spawnParryBurst(f.x, f.y, '#F59E0B');
    } else if (koEffect === 'sakura_tempest') {
      this.particles.push({
        x: f.x,
        y: f.y,
        vx: 0,
        vy: 0,
        size: 135,
        life: 24,
        maxLife: 24,
        color: '#C8232C',
        kind: 'ring',
      });
    }
    this.spawnHeavySplatter(f.x, f.y, angle, '#0D0D0F', 13.5);

    this.camera.shakeMag = this.settings.screenShake ? 24 : 0;
    this.screenFlash = 0.52;

    if (this.mode === 'training') {
      audioEngine.playKOBlast(false);
      f.state = 'RESPAWN';
      f.stateFrame = 0;
      f.x = f.slot === 1 ? -140 : 140;
      f.y = -240;
      f.vx = 0;
      f.vy = 0;
      f.damagePercent = 0;
      f.wasLaunched = false;
      return;
    }

    f.stocks = Math.max(0, f.stocks - 1);
    const isFinalStock = f.stocks === 0;
    audioEngine.playKOBlast(isFinalStock);

    if (isFinalStock) {
      this.slowMoFrames = 56;
      const winner: 1 | 2 = f.slot === 1 ? 2 : 1;
      f.state = 'KO';
      this.finishMatch(winner);
    } else {
      f.state = 'RESPAWN';
      f.stateFrame = 0;
      f.x = f.slot === 1 ? -150 : 150;
      f.y = -260;
      f.vx = 0;
      f.vy = 0;
      f.damagePercent = 0;
      f.guardMeter = 100;
      f.guardBroken = false;
      f.hitstunTimer = 0;
      f.wasLaunched = false;
      f.jumpsRemaining = TOTAL_JUMPS;
      f.airDodgeCooldown = 0;
      f.recoveryUsedInAir = false;
      f.wallSide = null;
      f.fastFalling = false;
    }
  }

  private finishMatch(winner: 1 | 2): void {
    if (this.winnerSlot !== null) return;
    this.winnerSlot = winner;
    this.bannerText = 'K.O.!';
    this.bannerTimer = 120;
    this.emitHud();

    const baseCoins = this.mode === 'cpu_vs_cpu' ? 35 : winner === 1 ? 95 : 40;
    const bonus = this.maxComboMatch * 8 + this.parriesLandedMatch * 12 + this.guardBreaksLandedMatch * 15;
    const rewards: MatchRewards = {
      winnerSlot: winner,
      coinsEarned: baseCoins + bonus,
      maxCombo: this.maxComboMatch,
      parriesLanded: this.parriesLandedMatch,
      guardBreaksLanded: this.guardBreaksLandedMatch,
    };

    this.matchEndTimeout = window.setTimeout(() => {
      this.matchEndTimeout = null;
      this.onMatchEnd(rewards);
    }, 1100);
  }

  private spawnHeavySplatter(
    x: number,
    y: number,
    impactAngle: number,
    color: string,
    baseKnockback: number
  ): void {
    // Mathematically scale density (blob count) and size/spread from move.baseKnockback
    const kbFactor = Math.max(0.65, Math.min(2.6, baseKnockback / 6.2));
    const count = Math.min(34, Math.max(6, Math.round(4 + baseKnockback * 1.85)));
    const blobs: SplatterBlob[] = [];
    for (let i = 0; i < count; i++) {
      const spread = impactAngle + (Math.random() - 0.5) * (1.7 + kbFactor * 0.45);
      const dist = (4 + Math.random() * 26) * kbFactor;
      blobs.push({
        dx: Math.cos(spread) * dist,
        dy: Math.sin(spread) * dist,
        r: (2.6 + Math.random() * 5.8) * Math.pow(kbFactor, 0.85),
        startAngle: Math.random() * Math.PI * 2,
        endAngle: Math.PI * (1.2 + Math.random() * 0.8),
        streakLen: (6 + Math.random() * 16) * kbFactor,
        streakAngle: spread,
      });
    }
    this.particles.push({
      x,
      y,
      vx: Math.cos(impactAngle) * (1.1 + kbFactor * 0.65),
      vy: Math.sin(impactAngle) * (1.1 + kbFactor * 0.65),
      size: Math.round(36 * kbFactor),
      life: Math.round(20 + kbFactor * 6),
      maxLife: Math.round(20 + kbFactor * 6),
      color,
      kind: 'splatter',
      blobs,
    });
  }

  private spawnParryBurst(x: number, y: number, color = '#FFFFFF'): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 72,
      life: 16,
      maxLife: 16,
      color,
      kind: 'parry_burst',
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const s = 5.5 + Math.random() * 5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 3.5,
        life: 13,
        maxLife: 13,
        color,
        kind: 'spark',
      });
    }
  }

  private spawnGuardBreakVFX(x: number, y: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 62,
      life: 24,
      maxLife: 24,
      color: '#DC2626',
      kind: 'guard_crack',
    });
    this.spawnInkBurst(x, y, 16, '#0D0D0F', 6.5);
    this.spawnInkBurst(x, y, 10, '#DC2626', 5.2);
  }

  private spawnCallout(x: number, y: number, text: string, color: string): void {
    if (!this.settings.hitCallouts) return;
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: -0.9,
      size: 14,
      life: 32,
      maxLife: 32,
      color,
      kind: 'callout',
      text,
    });
  }

  private emitAttackPhaseVfx(f: FighterRuntime, move: NonNullable<ReturnType<typeof getMoveData>>): void {
    const sf = f.stateFrame;
    const s = move.startupFrames;
    const rel = sf - s;

    if (f.id === 'kuroblade' || (f.id === 'custom' && (!f.customSpec || f.customSpec.weaponType === 'sabre'))) {
      if (f.state === 'ATTACK_HEAVY' && rel === 0) {
        f.vx = f.facing * (move.lungeVelocityX ?? 12.5);
        spawnSpeedStreaks(this.particles, f.x - f.facing * 18, f.y - 46, f.facing === 1 ? Math.PI : 0, 7, 92, '#0D0D0F');
        spawnSlashArc(this.particles, f.x + f.facing * 26, f.y - 48, f.facing === 1 ? 0 : Math.PI, 1.35, 62, '#0D0D0F', '#C8232C', 11, 12);
        if (f.grounded) spawnDustCloud(this.particles, f.x, f.y, -f.facing, 5, 0.9);
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 2 && f.grounded) {
        spawnGroundCracks(this.particles, f.x + f.facing * 44, f.y, 68, '#C8232C', 22);
        spawnDustCloud(this.particles, f.x + f.facing * 44, f.y, f.facing, 5, 0.85);
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnSlashArc(this.particles, f.x, f.y - 48, 0, Math.PI * 1.65, 58, '#0D0D0F', '#C8232C', 9, 11);
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0) {
          f.vx = f.facing * (move.lungeVelocityX ?? 19.5);
          this.spawnInkBurst(f.x, f.y - 45, 18, '#C8232C', 7.2);
          spawnSpeedStreaks(this.particles, f.x - f.facing * 24, f.y - 50, f.facing === 1 ? Math.PI : 0, 9, 130, '#0D0D0F');
          spawnSlashArc(this.particles, f.x + f.facing * 32, f.y - 50, f.facing === 1 ? -0.1 : Math.PI + 0.1, 1.55, 76, '#0D0D0F', '#C8232C', 13, 12);
          if (f.grounded) spawnDustCloud(this.particles, f.x, f.y, -f.facing, 6, 1.1);
        } else if (rel === 2) {
          spawnSlashArc(this.particles, f.x + f.facing * 42, f.y - 68, f.facing === 1 ? -0.85 : Math.PI + 0.85, 1.7, 74, '#0D0D0F', '#C8232C', 11, 11);
          spawnSpeedStreaks(this.particles, f.x, f.y - 60, f.facing === 1 ? -0.3 : Math.PI + 0.3, 6, 110, '#C8232C');
        } else if (rel === 5) {
          spawnSlashArc(this.particles, f.x + f.facing * 48, f.y - 44, f.facing === 1 ? 0.15 : Math.PI - 0.15, 1.8, 86, '#0D0D0F', '#C8232C', 15, 13);
          spawnDistortionRing(this.particles, f.x + f.facing * 48, f.y - 48, 82, '#C8232C', 15);
          if (f.grounded) spawnGroundCracks(this.particles, f.x + f.facing * 48, f.y, 76, '#C8232C', 24);
        }
      }
      return;
    }

    if (f.id === 'onikaze' || (f.id === 'custom' && f.customSpec?.weaponType === 'naginata')) {
      if (f.state === 'ATTACK_HEAVY' && rel === 0) {
        f.vx = f.facing * (move.lungeVelocityX ?? 14.0);
        spawnSpeedStreaks(this.particles, f.x - f.facing * 20, f.y - 54, f.facing === 1 ? Math.PI : 0, 8, 120, '#0D0D0F');
        spawnSlashArc(this.particles, f.x + f.facing * 44, f.y - 58, f.facing === 1 ? 0 : Math.PI, 0.72, 74, '#0D0D0F', '#C8232C', 9, 10);
        if (f.grounded) spawnDustCloud(this.particles, f.x, f.y, -f.facing, 5, 0.9);
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 2 && f.grounded) {
        spawnGroundCracks(this.particles, f.x + f.facing * 52, f.y, 72, '#C8232C', 22);
        spawnDustCloud(this.particles, f.x + f.facing * 52, f.y, f.facing, 5, 0.9);
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnSlashArc(this.particles, f.x, f.y - 52, 0, Math.PI * 1.8, 66, '#0D0D0F', '#93C5FD', 9, 11);
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0) {
          f.vx = f.facing * (move.lungeVelocityX ?? 17.5);
          this.spawnInkBurst(f.x, f.y - 52, 16, '#0D0D0F', 7.0);
          spawnSpeedStreaks(this.particles, f.x - f.facing * 20, f.y - 56, f.facing === 1 ? Math.PI : 0, 10, 145, '#0D0D0F');
          spawnSlashArc(this.particles, f.x + f.facing * 42, f.y - 58, f.facing === 1 ? 0 : Math.PI, 0.9, 82, '#0D0D0F', '#C8232C', 11, 11);
        } else if (rel === 2) {
          spawnSpeedStreaks(this.particles, f.x + f.facing * 32, f.y - 62, f.facing === 1 ? 0.1 : Math.PI - 0.1, 7, 130, '#C8232C');
        } else if (rel === 4) {
          spawnSlashArc(this.particles, f.x + f.facing * 48, f.y - 64, f.facing === 1 ? -0.45 : Math.PI + 0.45, 1.5, 84, '#0D0D0F', '#93C5FD', 11, 11);
        } else if (rel === 7) {
          spawnSlashArc(this.particles, f.x + f.facing * 54, f.y - 52, f.facing === 1 ? 0.08 : Math.PI - 0.08, 1.85, 92, '#0D0D0F', '#C8232C', 15, 13);
          spawnDistortionRing(this.particles, f.x + f.facing * 54, f.y - 54, 86, '#C8232C', 15);
          if (f.grounded) spawnDustCloud(this.particles, f.x, f.y, -f.facing, 6, 1.0);
        }
      }
      return;
    }

    if (f.id === 'kagero' || (f.id === 'custom' && f.customSpec?.weaponType === 'odachi')) {
      if (f.state === 'ATTACK_HEAVY' && rel === 2) {
        spawnSlashArc(this.particles, f.x + f.facing * 48, f.y - 46, f.facing === 1 ? 0.15 : Math.PI - 0.15, 2.05, 88, '#0D0D0F', '#C8232C', 14, 13);
        if (f.grounded) {
          spawnGroundCracks(this.particles, f.x + f.facing * 60, f.y, 78, '#C8232C', 22);
          spawnDustCloud(this.particles, f.x + f.facing * 42, f.y, f.facing, 6, 1.05);
        }
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 2 && f.grounded) {
        spawnGroundCracks(this.particles, f.x + f.facing * 58, f.y, 90, '#C8232C', 24);
        spawnDustCloud(this.particles, f.x + f.facing * 58, f.y, f.facing, 7, 1.15);
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnSpeedStreaks(this.particles, f.x - f.facing * 20, f.y - 46, f.facing === 1 ? Math.PI : 0, 7, 105, '#0D0D0F');
        if (f.grounded) spawnDustCloud(this.particles, f.x, f.y, -f.facing, 6, 1.0);
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0) {
          f.vx = f.facing * (move.lungeVelocityX ?? 12.0);
          spawnSpeedStreaks(this.particles, f.x - f.facing * 18, f.y - 52, f.facing === 1 ? Math.PI : 0, 8, 120, '#0D0D0F');
          spawnSlashArc(this.particles, f.x + f.facing * 38, f.y - 68, f.facing === 1 ? -0.65 : Math.PI + 0.65, 1.6, 84, '#0D0D0F', '#C8232C', 12, 12);
        } else if (rel === 3) {
          this.spawnInkBurst(f.x + f.facing * 56, f.y - 36, 22, '#0D0D0F', 8.4);
          spawnSlashArc(this.particles, f.x + f.facing * 52, f.y - 44, f.facing === 1 ? 0.18 : Math.PI - 0.18, 2.25, 104, '#0D0D0F', '#C8232C', 17, 14);
          spawnDistortionRing(this.particles, f.x + f.facing * 60, f.y - 32, 98, '#C8232C', 16);
          if (f.grounded) {
            spawnGroundCracks(this.particles, f.x + f.facing * 64, f.y, 112, '#C8232C', 28);
            spawnDustCloud(this.particles, f.x + f.facing * 64, f.y, f.facing, 8, 1.3);
            spawnDustCloud(this.particles, f.x + f.facing * 64, f.y, -f.facing, 6, 1.1);
          }
          this.camera.shakeMag = Math.max(this.camera.shakeMag, 12);
        }
      }
      return;
    }

    if (f.id === 'grimveil' || (f.id === 'custom' && f.customSpec?.weaponType === 'scythe')) {
      if (f.state === 'ATTACK_HEAVY' && rel === 1) {
        spawnSlashArc(this.particles, f.x + f.facing * 42, f.y - 54, f.facing === 1 ? 0.1 : Math.PI - 0.1, 2.0, 82, '#0D0D0F', '#6B21A8', 13, 12);
        spawnSpeedStreaks(this.particles, f.x - f.facing * 14, f.y - 52, f.facing === 1 ? Math.PI : 0, 6, 98, '#6B21A8');
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 2 && f.grounded) {
        spawnGroundCracks(this.particles, f.x + f.facing * 50, f.y, 70, '#6B21A8', 22);
        spawnDustCloud(this.particles, f.x + f.facing * 50, f.y, f.facing, 5, 0.9);
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnSlashArc(this.particles, f.x + f.facing * 36, f.y - 54, f.facing === 1 ? 0.2 : Math.PI - 0.2, 1.9, 76, '#0D0D0F', '#6B21A8', 10, 12);
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0) {
          f.vx = f.facing * (move.lungeVelocityX ?? 7.5);
          this.spawnInkBurst(f.x, f.y - 54, 18, '#6B21A8', 7.2);
          spawnSlashArc(this.particles, f.x + f.facing * 24, f.y - 56, 0, Math.PI * 1.65, 84, '#0D0D0F', '#6B21A8', 13, 12);
          spawnSpeedStreaks(this.particles, f.x - f.facing * 20, f.y - 54, f.facing === 1 ? Math.PI : 0, 8, 120, '#0D0D0F');
        } else if (rel === 2) {
          spawnSlashArc(this.particles, f.x + f.facing * 38, f.y - 58, f.facing === 1 ? -0.55 : Math.PI + 0.55, 2.0, 92, '#0D0D0F', '#A855F7', 12, 12);
        } else if (rel === 5) {
          this.spawnInkBurst(f.x + f.facing * 44, f.y - 52, 22, '#0D0D0F', 8.6);
          spawnSlashArc(this.particles, f.x + f.facing * 42, f.y - 54, 0, Math.PI * 1.9, 102, '#0D0D0F', '#6B21A8', 16, 14);
          spawnDistortionRing(this.particles, f.x + f.facing * 40, f.y - 52, 96, '#6B21A8', 16);
          this.camera.shakeMag = Math.max(this.camera.shakeMag, 10.5);
        }
      }
      return;
    }

    if (f.id === 'sledge' || (f.id === 'custom' && f.customSpec?.weaponType === 'sledge')) {
      if (f.state === 'ATTACK_HEAVY' && rel === 2) {
        spawnSlashArc(this.particles, f.x + f.facing * 50, f.y - 42, f.facing === 1 ? 0.16 : Math.PI - 0.16, 1.95, 86, '#0D0D0F', '#D97706', 14, 13);
        if (f.grounded) {
          spawnGroundCracks(this.particles, f.x + f.facing * 64, f.y, 88, '#D97706', 24);
          spawnDustCloud(this.particles, f.x + f.facing * 64, f.y, f.facing, 7, 1.15);
        }
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 2 && f.grounded) {
        spawnGroundCracks(this.particles, f.x + f.facing * 60, f.y, 96, '#D97706', 26);
        spawnDustCloud(this.particles, f.x + f.facing * 60, f.y, f.facing, 7, 1.2);
        spawnDustCloud(this.particles, f.x + f.facing * 60, f.y, -f.facing, 5, 1.0);
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnSpeedStreaks(this.particles, f.x - f.facing * 20, f.y - 44, f.facing === 1 ? Math.PI : 0, 8, 115, '#D97706');
        if (f.grounded) spawnDustCloud(this.particles, f.x, f.y, -f.facing, 6, 1.05);
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0) {
          f.vx = f.facing * (move.lungeVelocityX ?? 11.5);
          spawnSpeedStreaks(this.particles, f.x - f.facing * 22, f.y - 50, f.facing === 1 ? Math.PI : 0, 8, 125, '#D97706');
          spawnSlashArc(this.particles, f.x + f.facing * 42, f.y - 62, f.facing === 1 ? -0.55 : Math.PI + 0.55, 1.65, 86, '#0D0D0F', '#F59E0B', 13, 12);
        } else if (rel === 3) {
          this.spawnInkBurst(f.x + f.facing * 60, f.y - 28, 24, '#0D0D0F', 8.8);
          spawnSlashArc(this.particles, f.x + f.facing * 54, f.y - 38, f.facing === 1 ? 0.22 : Math.PI - 0.22, 2.2, 102, '#0D0D0F', '#D97706', 17, 14);
          spawnDistortionRing(this.particles, f.x + f.facing * 64, f.y - 24, 108, '#F59E0B', 17);
          if (f.grounded) {
            spawnGroundCracks(this.particles, f.x + f.facing * 68, f.y, 124, '#D97706', 30);
            spawnDustCloud(this.particles, f.x + f.facing * 68, f.y, f.facing, 9, 1.35);
            spawnDustCloud(this.particles, f.x + f.facing * 68, f.y, -f.facing, 7, 1.15);
          }
          this.camera.shakeMag = Math.max(this.camera.shakeMag, 13.5);
        }
      }
      return;
    }

    if (f.id === 'ignis' || (f.id === 'custom' && f.customSpec?.weaponType === 'gauntlets')) {
      if (f.state === 'ATTACK_HEAVY' && rel === 1) {
        spawnFlamePlume(this.particles, f.x + f.facing * 48, f.y - 52, f.facing === 1 ? 0 : Math.PI, 8, 9.5);
        spawnSlashArc(this.particles, f.x + f.facing * 42, f.y - 52, f.facing === 1 ? 0 : Math.PI, 1.35, 68, '#0D0D0F', '#F97316', 12, 11);
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 2 && f.grounded) {
        spawnGroundCracks(this.particles, f.x + f.facing * 48, f.y, 76, '#F97316', 22);
        spawnFlamePlume(this.particles, f.x + f.facing * 48, f.y - 10, -Math.PI * 0.5, 9, 8.5);
        spawnDustCloud(this.particles, f.x + f.facing * 48, f.y, f.facing, 5, 0.95);
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnSpeedStreaks(this.particles, f.x - f.facing * 18, f.y - 50, f.facing === 1 ? Math.PI : 0, 7, 110, '#F97316');
        spawnFlamePlume(this.particles, f.x + f.facing * 36, f.y - 52, f.facing === 1 ? 0 : Math.PI, 6, 7.5);
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0) {
          f.vx = f.facing * (move.lungeVelocityX ?? 13.0);
          spawnSpeedStreaks(this.particles, f.x - f.facing * 20, f.y - 54, f.facing === 1 ? Math.PI : 0, 8, 130, '#F97316');
          spawnFlamePlume(this.particles, f.x + f.facing * 30, f.y - 54, f.facing === 1 ? 0 : Math.PI, 10, 9.0);
        } else if (rel === 3) {
          this.spawnInkBurst(f.x + f.facing * 54, f.y - 50, 20, '#F97316', 8.8);
          spawnFlamePlume(this.particles, f.x + f.facing * 54, f.y - 52, f.facing === 1 ? 0 : Math.PI, 16, 11.5);
          spawnSlashArc(this.particles, f.x + f.facing * 50, f.y - 52, 0, Math.PI * 1.85, 94, '#0D0D0F', '#FDE047', 16, 13);
          spawnDistortionRing(this.particles, f.x + f.facing * 54, f.y - 52, 102, '#F97316', 16);
          if (f.grounded) spawnGroundCracks(this.particles, f.x + f.facing * 54, f.y, 92, '#F97316', 24);
          this.camera.shakeMag = Math.max(this.camera.shakeMag, 12);
        }
      }
      return;
    }

    if (f.id === 'caliber' || (f.id === 'custom' && f.customSpec?.weaponType === 'gun')) {
      const aimDir = f.facing === 1 ? 0 : Math.PI;
      if (f.state === 'ATTACK_HEAVY' && rel === 1) {
        spawnMuzzleFlash(this.particles, f.weaponTip.x, f.weaponTip.y, aimDir, 64, '#3B82F6');
        spawnSpeedStreaks(this.particles, f.weaponTip.x, f.weaponTip.y, aimDir, 7, 135, '#3B82F6');
        spawnDistortionRing(this.particles, f.weaponTip.x, f.weaponTip.y, 56, '#60A5FA', 12);
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 1) {
        spawnMuzzleFlash(this.particles, f.weaponTip.x, f.weaponTip.y, f.facing === 1 ? 0.65 : Math.PI - 0.65, 54, '#3B82F6');
        if (f.grounded) spawnGroundCracks(this.particles, f.x + f.facing * 52, f.y, 68, '#3B82F6', 20);
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnMuzzleFlash(this.particles, f.weaponTip.x, f.weaponTip.y, aimDir, 48, '#3B82F6');
        spawnSpeedStreaks(this.particles, f.x - f.facing * 18, f.y - 52, f.facing === 1 ? Math.PI : 0, 7, 120, '#60A5FA');
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0 || rel === 2 || rel === 4) {
          const useOffhand = rel === 0 || rel === 4;
          const mx = useOffhand && f.offhandWeaponTip ? f.offhandWeaponTip.x : f.weaponTip.x;
          const my = useOffhand && f.offhandWeaponTip ? f.offhandWeaponTip.y : f.weaponTip.y;
          spawnMuzzleFlash(this.particles, mx, my, aimDir, 58, '#3B82F6');
          spawnSpeedStreaks(this.particles, mx, my, aimDir, 6, 145, '#60A5FA');
        } else if (rel === 6) {
          spawnMuzzleFlash(this.particles, f.weaponTip.x, f.weaponTip.y, aimDir, 84, '#3B82F6');
          if (f.offhandWeaponTip) {
            spawnMuzzleFlash(this.particles, f.offhandWeaponTip.x, f.offhandWeaponTip.y, aimDir, 64, '#60A5FA');
          }
          spawnSpeedStreaks(this.particles, f.weaponTip.x, f.weaponTip.y, aimDir, 10, 175, '#3B82F6');
          spawnDistortionRing(this.particles, f.weaponTip.x + f.facing * 24, f.weaponTip.y, 96, '#3B82F6', 15);
          this.spawnInkBurst(f.weaponTip.x + f.facing * 32, f.weaponTip.y, 18, '#3B82F6', 8.5);
          this.camera.shakeMag = Math.max(this.camera.shakeMag, 11.5);
        }
      }
      return;
    }

    if (f.id === 'kard' || (f.id === 'custom' && f.customSpec?.weaponType === 'cards')) {
      const deck = [
        { rank: 'A', suit: '♠', red: false },
        { rank: 'K', suit: '♥', red: true },
        { rank: 'Q', suit: '♦', red: true },
        { rank: 'J', suit: '♣', red: false },
        { rank: '10', suit: '♥', red: true },
      ];
      if (f.state === 'ATTACK_LIGHT_3' && rel === 1) {
        for (let i = 0; i < 3; i++) {
          const card = deck[i];
          const ang = (f.facing === 1 ? -0.32 : Math.PI + 0.32) + (i - 1) * 0.28 * f.facing;
          spawnCardShard(this.particles, f.weaponTip.x, f.weaponTip.y, Math.cos(ang) * 7.5, Math.sin(ang) * 7.5, card.rank, card.suit, card.red, 18);
        }
      } else if (f.state === 'ATTACK_HEAVY' && rel === 1) {
        spawnSlashArc(this.particles, f.x + f.facing * 44, f.y - 54, f.facing === 1 ? 0 : Math.PI, 1.85, 76, '#0D0D0F', '#C8232C', 11, 12);
        spawnSpeedStreaks(this.particles, f.x - f.facing * 18, f.y - 54, f.facing === 1 ? Math.PI : 0, 7, 120, '#0D0D0F');
        for (let i = 0; i < 5; i++) {
          const card = deck[i];
          const ang = (f.facing === 1 ? 0 : Math.PI) + (i - 2) * 0.24;
          spawnCardShard(this.particles, f.weaponTip.x, f.weaponTip.y, Math.cos(ang) * 9.5, Math.sin(ang) * 9.5, card.rank, card.suit, card.red, 22);
        }
      } else if (f.state === 'ATTACK_DOWN_HEAVY' && rel === 2) {
        spawnDistortionRing(this.particles, f.x + f.facing * 40, f.y - 16, 68, '#C8232C', 12);
        if (f.grounded) spawnGroundCracks(this.particles, f.x + f.facing * 40, f.y, 72, '#C8232C', 20);
        for (let i = 0; i < 4; i++) {
          const card = deck[i];
          const ang = -Math.PI * 0.5 + (i - 1.5) * 0.45;
          spawnCardShard(this.particles, f.x + f.facing * 36, f.y - 16, Math.cos(ang) * 7.0, Math.sin(ang) * 7.0, card.rank, card.suit, card.red, 20);
        }
      } else if (f.state === 'ATTACK_SPECIAL' && rel === 0) {
        spawnSlashArc(this.particles, f.x, f.y - 52, 0, Math.PI * 1.9, 66, '#0D0D0F', '#C8232C', 10, 12);
        for (let i = 0; i < 6; i++) {
          const card = deck[i % deck.length];
          const a = (i / 6) * Math.PI * 2;
          spawnCardShard(this.particles, f.x, f.y - 52, Math.cos(a) * 8.2, Math.sin(a) * 8.2, card.rank, card.suit, card.red, 22);
        }
      } else if (f.state === 'ATTACK_SUPER') {
        if (rel === 0) {
          f.vx = f.facing * (move.lungeVelocityX ?? 13.5);
          spawnSpeedStreaks(this.particles, f.x - f.facing * 20, f.y - 54, f.facing === 1 ? Math.PI : 0, 8, 130, '#C8232C');
          spawnSlashArc(this.particles, f.x + f.facing * 32, f.y - 54, 0, Math.PI * 1.7, 78, '#0D0D0F', '#C8232C', 11, 11);
          for (let i = 0; i < 5; i++) {
            const card = deck[i];
            const a = (i / 5) * Math.PI * 2;
            spawnCardShard(this.particles, f.x, f.y - 54, Math.cos(a) * 8.8, Math.sin(a) * 8.8, card.rank, card.suit, card.red, 24);
          }
        } else if (rel === 2 || rel === 5) {
          spawnSlashArc(this.particles, f.x + f.facing * 38, f.y - 56, rel === 2 ? -0.4 : 0.4, Math.PI * 1.6, 86, '#0D0D0F', '#F59E0B', 11, 11);
          for (let i = 0; i < 4; i++) {
            const card = deck[(i + rel) % deck.length];
            const a = (i / 4) * Math.PI * 2 + rel * 0.4;
            spawnCardShard(this.particles, f.x + f.facing * 24, f.y - 54, Math.cos(a) * 9.2, Math.sin(a) * 9.2, card.rank, card.suit, card.red, 22);
          }
        } else if (rel === 7) {
          this.spawnInkBurst(f.x + f.facing * 50, f.y - 52, 20, '#C8232C', 8.6);
          spawnSlashArc(this.particles, f.x + f.facing * 48, f.y - 54, f.facing === 1 ? 0.06 : Math.PI - 0.06, 2.15, 98, '#0D0D0F', '#C8232C', 16, 14);
          spawnDistortionRing(this.particles, f.x + f.facing * 52, f.y - 52, 102, '#C8232C', 16);
          for (let i = 0; i < 6; i++) {
            const card = deck[i % deck.length];
            const a = (f.facing === 1 ? 0 : Math.PI) + (i - 2.5) * 0.3;
            spawnCardShard(this.particles, f.x + f.facing * 42, f.y - 54, Math.cos(a) * 11.2, Math.sin(a) * 11.2, card.rank, card.suit, card.red, 26);
          }
          this.camera.shakeMag = Math.max(this.camera.shakeMag, 12);
        }
      }
      return;
    }

    if (f.state === 'ATTACK_SUPER' && rel === 0) {
      this.spawnInkBurst(f.x + f.facing * 42, f.y - 54, 20, '#0D0D0F', 8.5);
      spawnDistortionRing(this.particles, f.x + f.facing * 44, f.y - 52, 92, '#C8232C', 15);
    }
  }

  private spawnInkBurst(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.9);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 1.2,
        size: 3 + Math.random() * 6,
        life: 14 + Math.floor(Math.random() * 14),
        maxLife: 28,
        color,
        kind: 'ink',
      });
    }
  }

  private spawnClashSparks(x: number, y: number): void {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.2;
      const s = 6 + Math.random() * 6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 3,
        life: 12,
        maxLife: 12,
        color: i % 2 === 0 ? '#D97706' : '#141210',
        kind: 'spark',
      });
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 62,
      life: 12,
      maxLife: 12,
      color: '#D97706',
      kind: 'ring',
    });
  }

  private updateParticles(): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life--;
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'ink') {
        p.vy += 0.25;
        p.vx *= 0.95;
      } else if (p.kind === 'splatter') {
        p.vx *= 0.85;
        p.vy *= 0.85;
      }
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private updateCamera(): void {
    const [f1, f2] = this.fighters;
    const rect = this.canvas.getBoundingClientRect();
    const vw = Math.max(320, rect.width || window.innerWidth || 1280);
    const vh = Math.max(240, rect.height || window.innerHeight || 720);

    // Viewport-normalized base scale so any screen size (mobile, 720p laptop, 1440p, ultra-wide) frames cleanly
    const fitScale = Math.max(0.42, Math.min(1.85, Math.min(vw / 1180, vh / 660)));

    const midX = (f1.x + f2.x) * 0.5;
    const midY = (f1.y + f2.y) * 0.5 - 68;
    const sepX = Math.abs(f1.x - f2.x);
    const sepY = Math.abs(f1.y - f2.y);
    const sep = Math.hypot(sepX, sepY);

    let actionZoom = 1.24 - Math.min(0.46, sep * 0.00068);
    if (this.superFreezeTimer > 0) actionZoom = Math.min(1.48, actionZoom + 0.28);
    if (this.slowMoFrames > 0) actionZoom = Math.min(1.42, actionZoom + 0.24);
    actionZoom = Math.max(0.76, Math.min(1.42, actionZoom));

    // Guarantee both fighters remain inside 78% of viewport regardless of aspect ratio
    const maxContainZoomX = (vw * 0.78) / Math.max(520, sepX + 260);
    const maxContainZoomY = (vh * 0.74) / Math.max(340, sepY + 230);
    const targetZoom = Math.max(0.36, Math.min(actionZoom * fitScale, maxContainZoomX, maxContainZoomY));

    const caster =
      this.superFlashCasterSlot === 1 ? f1 : this.superFlashCasterSlot === 2 ? f2 : null;
    const focusX = caster ? caster.x : midX;
    const focusY = caster ? caster.y - 68 : midY;

    const clampedX = Math.max(-240, Math.min(240, focusX));
    const clampedY = Math.max(-220, Math.min(-35, focusY));

    this.camera.x += (clampedX - this.camera.x) * (this.superFreezeTimer > 0 ? 0.24 : 0.12);
    this.camera.y += (clampedY - this.camera.y) * (this.superFreezeTimer > 0 ? 0.24 : 0.12);
    this.camera.zoom += (targetZoom - this.camera.zoom) * (this.superFreezeTimer > 0 ? 0.22 : 0.1);

    if (this.settings.screenShake && this.camera.shakeMag > 0.2) {
      this.camera.shakeX = (Math.random() - 0.5) * this.camera.shakeMag;
      this.camera.shakeY = (Math.random() - 0.5) * this.camera.shakeMag;
      this.camera.shakeMag *= 0.78;
    } else {
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
      this.camera.shakeMag = 0;
    }
  }

  private renderFrame(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    this.ctx.save();
    this.ctx.scale(dpr, dpr);
    this.renderer.render(this.ctx, rect.width, rect.height, {
      fighters: this.fighters,
      platforms: STAGE_PLATFORMS,
      particles: this.particles,
      camera: this.camera,
      blastBounds: BLAST_BOUNDS,
      hurtboxes: this.hurtboxes,
      hitboxes: this.hitboxes,
      secondaryHitboxes: this.secondaryHitboxes,
      debugMode: this.debugMode,
      screenFlash: this.screenFlash,
      slowMoActive: this.slowMoFrames > 0,
      superFlashActive: this.superFreezeTimer > 0,
      superFlashCasterSlot: this.superFlashCasterSlot,
      stage: this.activeStage,
      settings: {
        environmentalParticles: this.settings.environmentalParticles,
        backgroundParallax: this.settings.backgroundParallax,
      },
    });
    this.ctx.restore();
  }

  private emitHud(): void {
    const [f1, f2] = this.fighters;
    const gamepads = this.getConnectedGamepads();
    this.onHudUpdate({
      p1Percent: Math.round(f1.damagePercent),
      p2Percent: Math.round(f2.damagePercent),
      p1Stocks: f1.stocks,
      p2Stocks: f2.stocks,
      maxStocks: this.maxStocks,
      p1Guard: Math.round(f1.guardMeter),
      p2Guard: Math.round(f2.guardMeter),
      p1GuardBroken: f1.guardBroken,
      p2GuardBroken: f2.guardBroken,
      p1Super: Math.round(f1.superMeter),
      p2Super: Math.round(f2.superMeter),
      p1ComboCount: f1.comboCount,
      p1ComboDamage: Math.round(f1.comboDamage),
      p2ComboCount: f2.comboCount,
      p2ComboDamage: Math.round(f2.comboDamage),
      p1HitFlash: f1.flashTimer > 0,
      p2HitFlash: f2.flashTimer > 0,
      p1Id: f1.id,
      p2Id: f2.id,
      winnerSlot: this.winnerSlot,
      bannerText: this.bannerText,
      timeRemainingSec: Math.ceil(this.matchFramesRemaining / 60),
      gamepadsConnected: gamepads.length,
    });
  }

  private emitDebug(): void {
    const [f1, f2] = this.fighters;
    const m1 = getMoveData(f1.id, f1.state, f1.customSpec?.weaponType);
    const m2 = getMoveData(f2.id, f2.state, f2.customSpec?.weaponType);
    const pads = this.getConnectedGamepads();

    this.onDebugUpdate({
      fps: this.fps,
      frameTimeMs: Number(this.lastFrameMs.toFixed(1)),
      frameTimeHistory: [...this.frameTimeHistory],
      paused: this.paused,
      totalFrames: this.totalFrames,
      gamepadsConnected: pads.length,
      gamepadNames: pads.map((g) => g.id.slice(0, 26)),
      p1: {
        state: f1.state,
        frame: f1.stateFrame,
        totalFrames: f1.totalStateFrames,
        phase: getMovePhase(m1, f1.stateFrame),
        vx: Number(f1.vx.toFixed(2)),
        vy: Number(f1.vy.toFixed(2)),
        yawDeg: Math.round((f1.yawAngle * 180) / Math.PI),
        grounded: f1.grounded,
        invuln: f1.invulnTimer > 0,
        guard: Math.round(f1.guardMeter),
        diDeg: f1.diAngleDeltaDeg,
        combo: f1.comboCount,
      },
      p2: {
        state: f2.state,
        frame: f2.stateFrame,
        totalFrames: f2.totalStateFrames,
        phase: getMovePhase(m2, f2.stateFrame),
        vx: Number(f2.vx.toFixed(2)),
        vy: Number(f2.vy.toFixed(2)),
        yawDeg: Math.round((f2.yawAngle * 180) / Math.PI),
        grounded: f2.grounded,
        invuln: f2.invulnTimer > 0,
        guard: Math.round(f2.guardMeter),
        diDeg: f2.diAngleDeltaDeg,
        combo: f2.comboCount,
      },
    });
  }
}
