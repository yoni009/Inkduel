export type FighterId = 'kuroblade' | 'grimveil' | 'onikaze' | 'kagero' | 'custom';

export type WeaponArchetype = 'sabre' | 'scythe' | 'naginata' | 'odachi';

export interface CustomFighterSpec {
  name: string;
  katakana: string;
  weaponType: WeaponArchetype;
  stanceWidthScale: number;
  torsoLeanDeg: number;
  cogHeightRatio: number;
  limbBulkScale: number;
  bobSpeed: number;
  inkTone: 'light' | 'charcoal';
  accentColor: string;
  styleSummary: string;
}

export type GameMode = '1p_ai' | '2p_local' | 'cpu_vs_cpu' | 'training';

export type AIDifficulty = 'calm' | 'fierce' | 'master';

export type GameScreenState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

export type JointName =
  | 'pelvis'
  | 'head'
  | 'lShoulder'
  | 'lElbow'
  | 'lHand'
  | 'rShoulder'
  | 'rElbow'
  | 'rHand'
  | 'lHip'
  | 'lKnee'
  | 'lFoot'
  | 'rHip'
  | 'rKnee'
  | 'rFoot';

export const ALL_JOINTS: JointName[] = [
  'pelvis',
  'head',
  'lShoulder',
  'lElbow',
  'lHand',
  'rShoulder',
  'rElbow',
  'rHand',
  'lHip',
  'lKnee',
  'lFoot',
  'rHip',
  'rKnee',
  'rFoot',
];

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface ProjectedJoint {
  name: JointName;
  worldX: number;
  worldY: number;
  worldZ: number;
}

export type SkeletonPose = Record<JointName, Vec3>;

export type FighterState =
  | 'IDLE'
  | 'WALK'
  | 'CROUCH'
  | 'JUMP_SQUAT'
  | 'AIRBORNE'
  | 'DASH'
  | 'AIR_DODGE'
  | 'WALL_SLIDE'
  | 'BLOCK'
  | 'PARRY_ACTIVE'
  | 'GUARD_STUN'
  | 'KNOCKDOWN'
  | 'TECH_ROLL'
  | 'GETUP_ATTACK'
  | 'LEDGE_HANG'
  | 'LEDGE_CLIMB'
  | 'LEDGE_ROLL'
  | 'LEDGE_ATTACK'
  | 'ATTACK_LIGHT_1'
  | 'ATTACK_LIGHT_2'
  | 'ATTACK_LIGHT_3'
  | 'ATTACK_UP_LIGHT'
  | 'ATTACK_DOWN_LIGHT'
  | 'ATTACK_AIR_NEUTRAL'
  | 'ATTACK_AIR_SIDE'
  | 'ATTACK_AIR_DOWN'
  | 'ATTACK_HEAVY'
  | 'ATTACK_UP_HEAVY'
  | 'ATTACK_DOWN_HEAVY'
  | 'ATTACK_RECOVERY'
  | 'ATTACK_GROUND_POUND'
  | 'ATTACK_SPECIAL'
  | 'ATTACK_GRAB'
  | 'ATTACK_SUPER'
  | 'HITSTUN'
  | 'GRABBED'
  | 'RESPAWN'
  | 'KO';

export interface FighterStats {
  strength: number; // 1-10
  dexterity: number; // 1-10
  defense: number; // 1-10
  speed: number; // 1-10
}

export type MovePhase = 'NONE' | 'STARTUP' | 'ACTIVE' | 'RECOVERY';

export interface MoveFrameData {
  state: FighterState;
  name: string;
  startupFrames: number;
  activeFrames: number;
  recoveryFrames: number;
  damage: number;
  baseKnockback: number;
  knockbackScaling: number;
  launchAngle: number; // degrees: 0 = horizontal forward, 90 = straight up, -45 = spike
  hitstopFrames: number;
  hitboxAnchor: JointName | 'weaponTip' | 'weaponMid';
  hitboxRadius: number;
  hitboxOffset: Vec2; // local facing-adjusted offset
  isHeavy: boolean;
  isGrab?: boolean;
  isSuper?: boolean;
  isUnblockable?: boolean;
  pullFactor?: number;
  lungeVelocityX?: number;
  lungeVelocityY?: number;
  yawSpinDegrees?: number;
  smearColor?: string;
  chainNext?: FighterState;
  chainWindowStart?: number;
}

export interface AABB {
  x: number;
  y: number;
  w: number;
  h: number;
  part: 'HEAD' | 'TORSO' | 'LIMB' | 'HITBOX';
  invulnerable?: boolean;
  parry?: boolean;
  launchAngle?: number;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  light: boolean;
  heavy: boolean;
  dash: boolean;
  guard: boolean;
  special: boolean;
}

export interface BufferedAction {
  type: 'JUMP' | 'LIGHT' | 'HEAVY' | 'DASH' | 'GUARD' | 'SPECIAL';
  dirX: number;
  dirY: number;
  framesRemaining: number;
}

export interface SmearPoint {
  tipX: number;
  tipY: number;
  baseX: number;
  baseY: number;
  frame: number;
}

export interface AfterimageSnapshot {
  joints: Record<JointName, ProjectedJoint>;
  weaponBase: Vec3;
  weaponTip: Vec3;
  facing: 1 | -1;
  id: FighterId;
  alpha: number;
}

export interface FighterRuntime {
  slot: 1 | 2;
  id: FighterId;
  name: string;
  customSpec?: CustomFighterSpec;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  yawAngle: number; // radians: 0 = front-facing, +1.25 = right 3/4, -1.25 = left 3/4
  targetYaw: number;
  state: FighterState;
  stateFrame: number;
  totalStateFrames: number;
  damagePercent: number;
  stocks: number;
  guardMeter: number; // 0 to 100
  superMeter: number; // 0 to 100
  guardBroken: boolean;
  jumpsRemaining: number;
  grounded: boolean;
  coyoteTimer: number;
  walkPhase: number;
  dropThroughTimer: number;
  downTapTimer: number;
  downHoldPlatformFrames: number;
  airDodgeCooldown: number;
  airDodgeDirX: number;
  airDodgeDirY: number;
  chaseDodgeTimer: number;
  hitConfirmTimer: number;
  isChaseDodge: boolean;
  isGravityCancel: boolean;
  recoveryUsedInAir: boolean;
  wallSide: 'left' | 'right' | null;
  wallJumpCooldown: number;
  fastFalling: boolean;
  ledgeSide: 'left' | 'right' | null;
  ledgeCooldown: number;
  techBufferTimer: number;
  techDir: -1 | 0 | 1;
  techWindowFrames: number;
  knockdownHasBounced: boolean;
  wasLaunched: boolean;
  pendingLaunch?: {
    kx: number;
    ky: number;
    baseAngleDeg: number;
  } | null;
  diAngleDeltaDeg: number;
  comboCount: number;
  comboDamage: number;
  comboResetTimer: number;
  hitstopTimer: number;
  hitstunTimer: number;
  hitstunTotal: number;
  turnTimer: number;
  invulnTimer: number;
  parrySuccessTimer: number;
  superFlashTimer: number;
  flashTimer: number;
  shakeIntensity: number;
  comboStep: number;
  attackInstanceId: number;
  hitByAttackIds: Set<number>;
  inputBuffer: BufferedAction | null;
  prevInput: InputSnapshot;
  joints: Record<JointName, ProjectedJoint>;
  weaponBase: Vec3;
  weaponTip: Vec3;
  ikTargetL: Vec2;
  ikTargetR: Vec2;
  wasFootGroundedL: boolean;
  wasFootGroundedR: boolean;
  smearTrail: SmearPoint[];
  afterimages: AfterimageSnapshot[];
  lastHitFrame: number;
}

export interface SplatterBlob {
  dx: number;
  dy: number;
  r: number;
  startAngle: number;
  endAngle: number;
  streakLen: number;
  streakAngle: number;
}

export interface InkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind:
    | 'ink'
    | 'spark'
    | 'ring'
    | 'blast_pillar'
    | 'slash_line'
    | 'shockwave'
    | 'splatter'
    | 'guard_crack'
    | 'parry_burst'
    | 'callout';
  angle?: number;
  length?: number;
  text?: string;
  blobs?: SplatterBlob[];
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  isMainStage: boolean;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
  shakeMag: number;
}

export interface DebugTelemetry {
  fps: number;
  frameTimeMs: number;
  frameTimeHistory: number[];
  paused: boolean;
  totalFrames: number;
  gamepadsConnected: number;
  gamepadNames: string[];
  p1: {
    state: FighterState;
    frame: number;
    totalFrames: number;
    phase: MovePhase;
    vx: number;
    vy: number;
    yawDeg: number;
    grounded: boolean;
    invuln: boolean;
    guard: number;
    diDeg: number;
    combo: number;
  };
  p2: {
    state: FighterState;
    frame: number;
    totalFrames: number;
    phase: MovePhase;
    vx: number;
    vy: number;
    yawDeg: number;
    grounded: boolean;
    invuln: boolean;
    guard: number;
    diDeg: number;
    combo: number;
  };
}

export interface HudSnapshot {
  p1Percent: number;
  p2Percent: number;
  p1Stocks: number;
  p2Stocks: number;
  maxStocks: number;
  p1Guard: number;
  p2Guard: number;
  p1GuardBroken: boolean;
  p2GuardBroken: boolean;
  p1Super: number;
  p2Super: number;
  p1ComboCount: number;
  p1ComboDamage: number;
  p2ComboCount: number;
  p2ComboDamage: number;
  p1HitFlash: boolean;
  p2HitFlash: boolean;
  p1Id: FighterId;
  p2Id: FighterId;
  winnerSlot: 1 | 2 | null;
  bannerText: string | null;
  timeRemainingSec: number;
  gamepadsConnected: number;
}

export interface MatchRewards {
  winnerSlot: 1 | 2;
  coinsEarned: number;
  maxCombo: number;
  parriesLanded: number;
  guardBreaksLanded: number;
}
