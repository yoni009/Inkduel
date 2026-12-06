import { CombatPoseResult, evaluateFighterCombatPose } from './fighterPoses';
import { evaluateSelectionShowcase } from './selectionShowcases';
import {
  ALL_JOINTS,
  FighterId,
  FighterRuntime,
  ProjectedJoint,
  SkeletonPose,
  Vec2,
  Vec3,
  VictoryPoseId,
} from './types';

export const THIGH_LEN = 31;
export const SHIN_LEN = 32;
export const UPPER_ARM_LEN = 23;
export const FOREARM_LEN = 22;

function v3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function lerpPose(a: SkeletonPose, b: SkeletonPose, t: number): SkeletonPose {
  const clamped = Math.max(0, Math.min(1, t));
  const out = {} as SkeletonPose;
  for (const j of ALL_JOINTS) {
    out[j] = lerpVec3(a[j], b[j], clamped);
  }
  return out;
}

export function solveTwoBoneIK(
  hip: Vec3,
  targetXY: Vec2,
  len1: number,
  len2: number,
  bendDirX: number,
  targetZ: number
): { knee: Vec3; foot: Vec3 } {
  const dx = targetXY.x - hip.x;
  const dy = targetXY.y - hip.y;
  const distSq = dx * dx + dy * dy;
  const maxReach = len1 + len2 - 0.5;
  const minReach = Math.abs(len1 - len2) + 1;
  const dist = Math.max(minReach, Math.min(maxReach, Math.sqrt(distSq) || 0.001));

  const cosAngle = Math.max(
    -1,
    Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist))
  );
  const angleOffset = Math.acos(cosAngle);
  const baseAngle = Math.atan2(dy, dx);

  const candA = baseAngle - angleOffset;
  const candB = baseAngle + angleOffset;
  const ax = Math.cos(candA);
  const bx = Math.cos(candB);
  const chosenAngle = ax * bendDirX >= bx * bendDirX ? candA : candB;

  const kneeX = hip.x + Math.cos(chosenAngle) * len1;
  const kneeY = hip.y + Math.sin(chosenAngle) * len1;

  const footX = hip.x + (dx / (Math.sqrt(distSq) || 1)) * dist;
  const footY = hip.y + (dy / (Math.sqrt(distSq) || 1)) * dist;

  return {
    knee: { x: kneeX, y: kneeY, z: (hip.z + targetZ) * 0.5 },
    foot: { x: footX, y: footY, z: targetZ },
  };
}

export function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

export function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInCubic(t: number): number {
  const u = clamp01(t);
  return u * u * u;
}

export function easeInOutQuad(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

export function evalAttackCurve(
  frame: number,
  timings?: { startup: number; active: number; recovery: number },
  defaults: { s: number; a: number; r: number } = { s: 6, a: 5, r: 10 }
): { phase: 'STARTUP' | 'ACTIVE' | 'RECOVERY'; tPhase: number; s: number; a: number; r: number } {
  const s = Math.max(1, timings?.startup ?? defaults.s);
  const a = Math.max(1, timings?.active ?? defaults.a);
  const r = Math.max(1, timings?.recovery ?? defaults.r);
  if (frame < s) {
    return { phase: 'STARTUP', tPhase: clamp01(frame / s), s, a, r };
  }
  if (frame < s + a) {
    return { phase: 'ACTIVE', tPhase: clamp01((frame - s) / a), s, a, r };
  }
  return { phase: 'RECOVERY', tPhase: clamp01((frame - s - a) / r), s, a, r };
}

/**
 * Welds both hands physically onto a two-handed weapon shaft (naginata, odachi, scythe, sledge)
 * using two-bone arm IK while keeping natural elbow bend and clamped arm reach.
 */
export function solveTwoHandedShaftGrip(
  pose: SkeletonPose,
  shaftAngleRad: number,
  rearGripX: number,
  rearGripY: number,
  rearGripZ: number,
  handSpacing: number,
  elbowBendDir = -1
): void {
  const dirX = Math.cos(shaftAngleRad);
  const dirY = Math.sin(shaftAngleRad);

  const rIk = solveTwoBoneIK(
    pose.rShoulder,
    { x: rearGripX, y: rearGripY },
    UPPER_ARM_LEN,
    FOREARM_LEN,
    elbowBendDir,
    rearGripZ
  );
  pose.rElbow = rIk.knee;
  pose.rHand = rIk.foot;

  const frontTargetX = pose.rHand.x + dirX * handSpacing;
  const frontTargetY = pose.rHand.y + dirY * handSpacing;
  let lIk = solveTwoBoneIK(
    pose.lShoulder,
    { x: frontTargetX, y: frontTargetY },
    UPPER_ARM_LEN,
    FOREARM_LEN,
    elbowBendDir,
    pose.rHand.z - 5
  );
  // If frontTarget was slightly outside lShoulder reach, project back onto the weapon shaft ray so lHand stays locked on the grip
  if (Math.hypot(lIk.foot.x - frontTargetX, lIk.foot.y - frontTargetY) > 1.5) {
    const along = Math.max(
      10,
      Math.min(handSpacing, (lIk.foot.x - pose.rHand.x) * dirX + (lIk.foot.y - pose.rHand.y) * dirY)
    );
    lIk = solveTwoBoneIK(
      pose.lShoulder,
      { x: pose.rHand.x + dirX * along, y: pose.rHand.y + dirY * along },
      UPPER_ARM_LEN,
      FOREARM_LEN,
      elbowBendDir,
      pose.rHand.z - 5
    );
  }
  pose.lElbow = lIk.knee;
  pose.lHand = lIk.foot;
}

export function blendCombatMove(
  idle: SkeletonPose,
  windup: SkeletonPose,
  strike: SkeletonPose,
  followThrough: SkeletonPose | null,
  frame: number,
  timings?: { startup: number; active: number; recovery: number },
  defaults: { s: number; a: number; r: number } = { s: 6, a: 5, r: 10 },
  recoverTo: SkeletonPose = idle
): SkeletonPose {
  const { phase, tPhase } = evalAttackCurve(frame, timings, defaults);
  if (phase === 'STARTUP') {
    return lerpPose(idle, windup, easeOutCubic(tPhase));
  }
  if (phase === 'ACTIVE') {
    if (followThrough) {
      return lerpPose(windup, tPhase < 0.45 ? strike : followThrough, easeOutCubic(Math.min(1, tPhase * 1.45)));
    }
    return lerpPose(windup, strike, easeOutCubic(Math.min(1, tPhase * 2.2)));
  }
  const endPose = followThrough ?? strike;
  return lerpPose(endPose, recoverTo, easeInOutQuad(tPhase));
}

// ---------------------------------------------------------------------------
// Improved Martial Combat Stances for All 4 Fighters + Defense / Tech / Ledge
// ---------------------------------------------------------------------------

/** Kuroblade: Low, wide-legged bladed assassin crouch (35deg torso lean, lead claw guard, sabre gripped low at hip) */
export const POSE_IDLE_KURO: SkeletonPose = {
  pelvis: v3(4, -35, 0),
  head: v3(25, -77, 0),
  lShoulder: v3(19, -62, -11),
  lElbow: v3(37, -56, -13),
  lHand: v3(49, -67, -7),
  rShoulder: v3(12, -62, 11),
  rElbow: v3(-9, -46, 15),
  rHand: v3(-7, -34, 16),
  lHip: v3(8, -35, -8),
  lKnee: v3(36, -18, -10),
  lFoot: v3(42, 0, -10),
  rHip: v3(-4, -35, 8),
  rKnee: v3(-23, -17, 10),
  rFoot: v3(-40, 0, 10),
};

/** Grimveil: Tall, intimidating, slightly hunched reaper posture gripping crescent scythe along shaft */
export const POSE_IDLE_GRIM: SkeletonPose = {
  pelvis: v3(-2, -48, 0),
  head: v3(14, -95, 0),
  lShoulder: v3(8, -81, -10),
  lElbow: v3(20, -70, -11),
  lHand: v3(18, -74, -4),
  rShoulder: v3(2, -81, 10),
  rElbow: v3(-2, -62, 13),
  rHand: v3(12, -50, 10),
  lHip: v3(3, -48, -7),
  lKnee: v3(24, -24, -8),
  lFoot: v3(29, 0, -8),
  rHip: v3(-6, -48, 7),
  rKnee: v3(-18, -23, 9),
  rFoot: v3(-26, 0, 9),
};

/** Onikaze: Sleek upright gale-spear martial stance with forward crane poise */
export const POSE_IDLE_ONIKAZE: SkeletonPose = {
  pelvis: v3(0, -47, 0),
  head: v3(11, -98, 0),
  lShoulder: v3(8, -81, -10),
  lElbow: v3(28, -76, -12),
  lHand: v3(36, -64, -8),
  rShoulder: v3(3, -81, 10),
  rElbow: v3(-14, -70, 14),
  rHand: v3(8, -62, 13),
  lHip: v3(4, -47, -7),
  lKnee: v3(27, -24, -9),
  lFoot: v3(33, 0, -9),
  rHip: v3(-4, -47, 7),
  rKnee: v3(-17, -25, 9),
  rFoot: v3(-31, 0, 9),
};

/** Kagero: Wide heavy sumo-warrior stance with Odachi shouldered forward */
export const POSE_IDLE_KAGERO: SkeletonPose = {
  pelvis: v3(1, -40, 0),
  head: v3(15, -88, 0),
  lShoulder: v3(11, -71, -12),
  lElbow: v3(29, -62, -16),
  lHand: v3(36, -54, -14),
  rShoulder: v3(5, -71, 12),
  rElbow: v3(-14, -82, 14),
  rHand: v3(-10, -94, 10),
  lHip: v3(6, -40, -9),
  lKnee: v3(33, -21, -12),
  lFoot: v3(40, 0, -12),
  rHip: v3(-6, -40, 9),
  rKnee: v3(-26, -21, 12),
  rFoot: v3(-40, 0, 12),
};

/** Kard (from sketch): Floating leaned trickster silhouette with splayed card-summon hands */
export const POSE_IDLE_KARD: SkeletonPose = {
  pelvis: v3(2, -46, 0),
  head: v3(14, -95, 0),
  lShoulder: v3(10, -80, -10),
  lElbow: v3(30, -72, -13),
  lHand: v3(46, -54, -9),
  rShoulder: v3(2, -80, 10),
  rElbow: v3(-16, -72, 13),
  rHand: v3(-26, -86, 10),
  lHip: v3(7, -46, -7),
  lKnee: v3(26, -24, -8),
  lFoot: v3(24, -2, -8),
  rHip: v3(-4, -46, 7),
  rKnee: v3(-14, -22, 9),
  rFoot: v3(-26, 0, 9),
};

/** Ignis (from sketch): Wide-planted flaming-greave brawler with double-raised guard fists */
export const POSE_IDLE_IGNIS: SkeletonPose = {
  pelvis: v3(0, -43, 0),
  head: v3(6, -92, 0),
  lShoulder: v3(4, -76, -11),
  lElbow: v3(18, -64, -14),
  lHand: v3(18, -82, -10),
  rShoulder: v3(-4, -76, 11),
  rElbow: v3(-16, -62, 14),
  rHand: v3(-8, -80, 11),
  lHip: v3(6, -43, -8),
  lKnee: v3(26, -22, -10),
  lFoot: v3(34, 0, -10),
  rHip: v3(-6, -43, 8),
  rKnee: v3(-24, -22, 10),
  rFoot: v3(-34, 0, 10),
};

/** Caliber (from sketch): Leaned-back marksman aiming oversized hand-cannon straight ahead */
export const POSE_IDLE_CALIBER: SkeletonPose = {
  pelvis: v3(-4, -46, 0),
  head: v3(-10, -96, 0),
  lShoulder: v3(-8, -80, -10),
  lElbow: v3(-18, -66, -12),
  lHand: v3(-10, -56, -10),
  rShoulder: v3(-2, -80, 10),
  rElbow: v3(22, -78, 10),
  rHand: v3(42, -78, 6),
  lHip: v3(2, -46, -7),
  lKnee: v3(22, -23, -8),
  lFoot: v3(30, 0, -8),
  rHip: v3(-8, -46, 7),
  rKnee: v3(-16, -24, 9),
  rFoot: v3(-28, 0, 9),
};

/** Sledge (from sketch): Deep wide-legged two-handed foundry brace gripping massive hammer shaft */
export const POSE_IDLE_SLEDGE: SkeletonPose = {
  pelvis: v3(-2, -37, 0),
  head: v3(14, -82, 0),
  lShoulder: v3(8, -66, -12),
  lElbow: v3(12, -52, -11),
  lHand: v3(14, -55, -2),
  rShoulder: v3(14, -66, 12),
  rElbow: v3(0, -54, 13),
  rHand: v3(-14, -47, 10),
  lHip: v3(6, -37, -10),
  lKnee: v3(34, -19, -12),
  lFoot: v3(44, 0, -12),
  rHip: v3(-8, -37, 10),
  rKnee: v3(-30, -19, 12),
  rFoot: v3(-44, 0, 12),
};

export const POSE_CROUCH: SkeletonPose = {
  pelvis: v3(0, -32, 0),
  head: v3(12, -74, 0),
  lShoulder: v3(9, -58, -11),
  lElbow: v3(24, -52, -17),
  lHand: v3(32, -40, -15),
  rShoulder: v3(4, -58, 11),
  rElbow: v3(-16, -50, 17),
  rHand: v3(-22, -38, 15),
  lHip: v3(4, -32, -9),
  lKnee: v3(30, -20, -14),
  lFoot: v3(38, 0, -12),
  rHip: v3(-4, -32, 9),
  rKnee: v3(-28, -20, 14),
  rFoot: v3(-36, 0, 12),
};

export const POSE_PARRY: SkeletonPose = {
  pelvis: v3(0, -52, 0),
  head: v3(4, -104, 0),
  lShoulder: v3(4, -86, -10),
  lElbow: v3(16, -102, -8),
  lHand: v3(14, -124, -4),
  rShoulder: v3(0, -86, 10),
  rElbow: v3(14, -72, 12),
  rHand: v3(20, -90, 9),
  lHip: v3(2, -52, -6),
  lKnee: v3(20, -46, -8),
  lFoot: v3(6, -26, -7),
  rHip: v3(-2, -52, 6),
  rKnee: v3(4, -26, 6),
  rFoot: v3(0, 0, 6),
};

export const POSE_BLOCK: SkeletonPose = {
  pelvis: v3(-4, -39, 0),
  head: v3(4, -84, 0),
  lShoulder: v3(6, -69, -10),
  lElbow: v3(25, -70, -8),
  lHand: v3(29, -86, -2),
  rShoulder: v3(-2, -69, 10),
  rElbow: v3(16, -60, 12),
  rHand: v3(24, -76, 6),
  lHip: v3(4, -39, -8),
  lKnee: v3(28, -22, -10),
  lFoot: v3(36, 0, -10),
  rHip: v3(-5, -39, 8),
  rKnee: v3(-22, -20, 10),
  rFoot: v3(-36, 0, 10),
};

export const POSE_GUARD_STUN: SkeletonPose = {
  pelvis: v3(-4, -44, 0),
  head: v3(-12, -90, 0),
  lShoulder: v3(-4, -75, -10),
  lElbow: v3(-16, -54, -14),
  lHand: v3(-14, -36, -14),
  rShoulder: v3(-8, -75, 10),
  rElbow: v3(12, -56, 14),
  rHand: v3(18, -38, 14),
  lHip: v3(2, -44, -8),
  lKnee: v3(20, -24, -10),
  lFoot: v3(26, 0, -10),
  rHip: v3(-5, -44, 8),
  rKnee: v3(-18, -22, 10),
  rFoot: v3(-28, 0, 10),
};

export const POSE_KNOCKDOWN: SkeletonPose = {
  pelvis: v3(-8, -11, 0),
  head: v3(-46, -13, 0),
  lShoulder: v3(-30, -13, -10),
  lElbow: v3(-36, -6, -14),
  lHand: v3(-48, -4, -12),
  rShoulder: v3(-32, -12, 10),
  rElbow: v3(-16, -6, 14),
  rHand: v3(-6, -4, 12),
  lHip: v3(-4, -11, -7),
  lKnee: v3(18, -11, -8),
  lFoot: v3(38, -3, -8),
  rHip: v3(-10, -11, 7),
  rKnee: v3(12, -14, 8),
  rFoot: v3(32, -3, 8),
};

export const POSE_TECH_ROLL: SkeletonPose = {
  pelvis: v3(4, -24, 0),
  head: v3(18, -42, 0),
  lShoulder: v3(14, -36, -10),
  lElbow: v3(26, -24, -12),
  lHand: v3(18, -14, -10),
  rShoulder: v3(10, -36, 10),
  rElbow: v3(-2, -24, 12),
  rHand: v3(8, -12, 10),
  lHip: v3(4, -24, -7),
  lKnee: v3(20, -18, -8),
  lFoot: v3(12, -4, -8),
  rHip: v3(0, -24, 7),
  rKnee: v3(-12, -16, 8),
  rFoot: v3(-20, -4, 8),
};

export const POSE_LEDGE_HANG: SkeletonPose = {
  pelvis: v3(-8, 22, 0),
  head: v3(0, -24, 0),
  lShoulder: v3(0, -6, -9),
  lElbow: v3(8, -18, -8),
  lHand: v3(10, -26, -5),
  rShoulder: v3(-4, -6, 9),
  rElbow: v3(8, -16, 8),
  rHand: v3(10, -26, 5),
  lHip: v3(-6, 22, -6),
  lKnee: v3(-2, 44, -7),
  lFoot: v3(-12, 68, -7),
  rHip: v3(-10, 22, 6),
  rKnee: v3(-14, 46, 7),
  rFoot: v3(-22, 70, 7),
};

export const POSE_DASH: SkeletonPose = {
  pelvis: v3(12, -33, 0),
  head: v3(44, -64, 0),
  lShoulder: v3(32, -55, -10),
  lElbow: v3(14, -49, -14),
  lHand: v3(-12, -43, -15),
  rShoulder: v3(25, -55, 10),
  rElbow: v3(-2, -49, 14),
  rHand: v3(-26, -45, 15),
  lHip: v3(14, -33, -7),
  lKnee: v3(40, -21, -8),
  lFoot: v3(28, -5, -8),
  rHip: v3(4, -33, 7),
  rKnee: v3(-18, -22, 8),
  rFoot: v3(-52, -11, 8),
};

export const POSE_AIR_DODGE: SkeletonPose = {
  pelvis: v3(0, -46, 0),
  head: v3(8, -88, 0),
  lShoulder: v3(4, -74, -10),
  lElbow: v3(16, -64, -12),
  lHand: v3(10, -52, -10),
  rShoulder: v3(-4, -74, 10),
  rElbow: v3(-16, -62, 12),
  rHand: v3(-10, -50, 10),
  lHip: v3(4, -46, -7),
  lKnee: v3(22, -42, -8),
  lFoot: v3(12, -22, -8),
  rHip: v3(-4, -46, 7),
  rKnee: v3(-20, -40, 8),
  rFoot: v3(-14, -20, 8),
};

export const POSE_WALL_SLIDE: SkeletonPose = {
  pelvis: v3(2, -46, 0),
  head: v3(6, -96, 0),
  lShoulder: v3(6, -78, -10),
  lElbow: v3(16, -94, -8),
  lHand: v3(18, -110, -5),
  rShoulder: v3(-2, -78, 10),
  rElbow: v3(-14, -64, 12),
  rHand: v3(-20, -52, 12),
  lHip: v3(4, -46, -6),
  lKnee: v3(20, -34, -8),
  lFoot: v3(14, -10, -7),
  rHip: v3(-2, -46, 6),
  rKnee: v3(4, -22, 7),
  rFoot: v3(8, 0, 7),
};

export const POSE_GROUND_POUND: SkeletonPose = {
  pelvis: v3(0, -48, 0),
  head: v3(6, -96, 0),
  lShoulder: v3(4, -78, -10),
  lElbow: v3(10, -58, -12),
  lHand: v3(14, -36, -6),
  rShoulder: v3(-4, -78, 10),
  rElbow: v3(6, -54, 12),
  rHand: v3(12, -32, 6),
  lHip: v3(4, -48, -7),
  lKnee: v3(18, -32, -8),
  lFoot: v3(10, -10, -8),
  rHip: v3(-4, -48, 7),
  rKnee: v3(-14, -32, 8),
  rFoot: v3(-8, -10, 8),
};

export const POSE_AIR_RISE: SkeletonPose = {
  pelvis: v3(2, -52, 0),
  head: v3(8, -104, 0),
  lShoulder: v3(6, -86, -10),
  lElbow: v3(-8, -106, -12),
  lHand: v3(-18, -124, -10),
  rShoulder: v3(2, -86, 10),
  rElbow: v3(16, -72, 13),
  rHand: v3(22, -58, 14),
  lHip: v3(4, -52, -6),
  lKnee: v3(28, -62, -7),
  lFoot: v3(16, -30, -7),
  rHip: v3(-2, -52, 6),
  rKnee: v3(-10, -26, 7),
  rFoot: v3(-18, -2, 7),
};

export const POSE_AIR_FALL: SkeletonPose = {
  pelvis: v3(2, -50, 0),
  head: v3(12, -98, 0),
  lShoulder: v3(10, -82, -11),
  lElbow: v3(20, -102, -15),
  lHand: v3(26, -116, -14),
  rShoulder: v3(4, -82, 11),
  rElbow: v3(-12, -94, 15),
  rHand: v3(-24, -82, 16),
  lHip: v3(4, -50, -7),
  lKnee: v3(24, -40, -8),
  lFoot: v3(12, -12, -8),
  rHip: v3(-2, -50, 7),
  rKnee: v3(-16, -30, 8),
  rFoot: v3(-30, -6, 8),
};

export const POSE_LIGHT_1: SkeletonPose = {
  pelvis: v3(6, -45, 0),
  head: v3(16, -94, 0),
  lShoulder: v3(12, -78, -10),
  lElbow: v3(34, -78, -8),
  lHand: v3(54, -78, -5),
  rShoulder: v3(6, -78, 10),
  rElbow: v3(-10, -64, 12),
  rHand: v3(8, -58, 12),
  lHip: v3(8, -45, -7),
  lKnee: v3(30, -24, -8),
  lFoot: v3(38, 0, -8),
  rHip: v3(0, -45, 7),
  rKnee: v3(-18, -22, 8),
  rFoot: v3(-36, 0, 8),
};

export const POSE_LIGHT_2: SkeletonPose = {
  pelvis: v3(8, -44, 0),
  head: v3(18, -90, 0),
  lShoulder: v3(12, -74, -10),
  lElbow: v3(-6, -64, -14),
  lHand: v3(-18, -56, -14),
  rShoulder: v3(16, -74, 10),
  rElbow: v3(36, -72, 6),
  rHand: v3(56, -74, 2),
  lHip: v3(10, -44, -7),
  lKnee: v3(32, -23, -8),
  lFoot: v3(40, 0, -8),
  rHip: v3(0, -44, 7),
  rKnee: v3(-20, -22, 8),
  rFoot: v3(-38, 0, 8),
};

export const POSE_LIGHT_3: SkeletonPose = {
  pelvis: v3(8, -48, 0),
  head: v3(12, -98, 0),
  lShoulder: v3(10, -80, -10),
  lElbow: v3(-8, -68, -14),
  lHand: v3(-22, -58, -14),
  rShoulder: v3(12, -80, 10),
  rElbow: v3(28, -98, 6),
  rHand: v3(44, -118, 2),
  lHip: v3(10, -48, -7),
  lKnee: v3(30, -28, -8),
  lFoot: v3(36, -2, -8),
  rHip: v3(0, -48, 7),
  rKnee: v3(-18, -26, 8),
  rFoot: v3(-34, 0, 8),
};

export const POSE_UP_TILT: SkeletonPose = {
  pelvis: v3(0, -48, 0),
  head: v3(-8, -96, 0),
  lShoulder: v3(-4, -80, -10),
  lElbow: v3(-16, -66, -14),
  lHand: v3(-24, -52, -14),
  rShoulder: v3(2, -80, 10),
  rElbow: v3(14, -100, 8),
  rHand: v3(22, -120, 4),
  lHip: v3(4, -48, -7),
  lKnee: v3(28, -74, -6),
  lFoot: v3(52, -100, -4),
  rHip: v3(-2, -48, 7),
  rKnee: v3(-10, -25, 7),
  rFoot: v3(-18, 0, 7),
};

export const POSE_DOWN_TILT: SkeletonPose = {
  pelvis: v3(12, -28, 0),
  head: v3(34, -58, 0),
  lShoulder: v3(28, -50, -10),
  lElbow: v3(8, -46, -14),
  lHand: v3(-14, -44, -14),
  rShoulder: v3(30, -50, 10),
  rElbow: v3(50, -48, 6),
  rHand: v3(68, -46, 4),
  lHip: v3(16, -28, -7),
  lKnee: v3(36, -18, -8),
  lFoot: v3(44, 0, -8),
  rHip: v3(4, -28, 7),
  rKnee: v3(-26, -14, 8),
  rFoot: v3(-54, 0, 8),
};

export const POSE_HEAVY_WINDUP: SkeletonPose = {
  pelvis: v3(-6, -38, 0),
  head: v3(0, -84, 0),
  lShoulder: v3(-2, -68, -11),
  lElbow: v3(-14, -90, -10),
  lHand: v3(-22, -110, -4),
  rShoulder: v3(-6, -68, 11),
  rElbow: v3(-22, -88, 10),
  rHand: v3(-32, -108, 4),
  lHip: v3(0, -38, -9),
  lKnee: v3(26, -20, -11),
  lFoot: v3(34, 0, -11),
  rHip: v3(-8, -38, 9),
  rKnee: v3(-28, -20, 11),
  rFoot: v3(-36, 0, 11),
};

export const POSE_HEAVY_STRIKE: SkeletonPose = {
  pelvis: v3(14, -38, 0),
  head: v3(38, -76, 0),
  lShoulder: v3(28, -64, -11),
  lElbow: v3(4, -60, -15),
  lHand: v3(-22, -58, -15),
  rShoulder: v3(32, -64, 11),
  rElbow: v3(52, -58, 7),
  rHand: v3(70, -50, 2),
  lHip: v3(18, -38, -7),
  lKnee: v3(40, -24, -8),
  lFoot: v3(36, 0, -8),
  rHip: v3(8, -38, 7),
  rKnee: v3(-20, -18, 8),
  rFoot: v3(-50, 0, 8),
};

export const POSE_HITSTUN: SkeletonPose = {
  pelvis: v3(-4, -46, 0),
  head: v3(-22, -92, 0),
  lShoulder: v3(-12, -76, -11),
  lElbow: v3(-24, -66, -16),
  lHand: v3(-36, -54, -16),
  rShoulder: v3(-14, -76, 11),
  rElbow: v3(6, -66, 16),
  rHand: v3(18, -54, 16),
  lHip: v3(0, -46, -7),
  lKnee: v3(16, -26, -8),
  lFoot: v3(22, -4, -8),
  rHip: v3(-6, -46, 7),
  rKnee: v3(-20, -24, 8),
  rFoot: v3(-30, 0, 8),
};

function getIdleBase(f: FighterRuntime): SkeletonPose {
  if (f.id === 'custom' && f.customSpec) {
    const s = f.customSpec;
    const base =
      s.weaponType === 'scythe'
        ? POSE_IDLE_GRIM
        : s.weaponType === 'naginata'
          ? POSE_IDLE_ONIKAZE
          : s.weaponType === 'odachi'
            ? POSE_IDLE_KAGERO
            : s.weaponType === 'cards'
              ? POSE_IDLE_KARD
              : s.weaponType === 'gauntlets'
                ? POSE_IDLE_IGNIS
                : s.weaponType === 'gun'
                  ? POSE_IDLE_CALIBER
                  : s.weaponType === 'sledge'
                    ? POSE_IDLE_SLEDGE
                    : POSE_IDLE_KURO;
    const adapted = lerpPose(base, base, 0);
    const leanPx = (s.torsoLeanDeg - 15) * 0.42;
    const cogDelta = (1 - s.cogHeightRatio) * 14;
    adapted.pelvis = v3(adapted.pelvis.x, adapted.pelvis.y + cogDelta, adapted.pelvis.z);
    adapted.lHip = v3(adapted.lHip.x, adapted.lHip.y + cogDelta, adapted.lHip.z);
    adapted.rHip = v3(adapted.rHip.x, adapted.rHip.y + cogDelta, adapted.rHip.z);
    adapted.lFoot = v3(adapted.lFoot.x * s.stanceWidthScale, 0, adapted.lFoot.z);
    adapted.rFoot = v3(adapted.rFoot.x * s.stanceWidthScale, 0, adapted.rFoot.z);
    adapted.head = v3(adapted.head.x + leanPx, adapted.head.y + cogDelta * 0.8, adapted.head.z);
    adapted.lShoulder = v3(adapted.lShoulder.x + leanPx * 0.7, adapted.lShoulder.y + cogDelta * 0.85, adapted.lShoulder.z);
    adapted.rShoulder = v3(adapted.rShoulder.x + leanPx * 0.7, adapted.rShoulder.y + cogDelta * 0.85, adapted.rShoulder.z);
    return adapted;
  }

  switch (f.id) {
    case 'kuroblade':
      return POSE_IDLE_KURO;
    case 'grimveil':
      return POSE_IDLE_GRIM;
    case 'onikaze':
      return POSE_IDLE_ONIKAZE;
    case 'kagero':
      return POSE_IDLE_KAGERO;
    case 'kard':
      return POSE_IDLE_KARD;
    case 'ignis':
      return POSE_IDLE_IGNIS;
    case 'caliber':
      return POSE_IDLE_CALIBER;
    case 'sledge':
      return POSE_IDLE_SLEDGE;
    case 'custom':
      return POSE_IDLE_KURO;
  }
}

function resolveArchetypeId(f: FighterRuntime): Exclude<FighterId, 'custom'> {
  if (f.id !== 'custom') return f.id;
  switch (f.customSpec?.weaponType) {
    case 'scythe':
      return 'grimveil';
    case 'naginata':
      return 'onikaze';
    case 'odachi':
      return 'kagero';
    case 'cards':
      return 'kard';
    case 'gauntlets':
      return 'ignis';
    case 'gun':
      return 'caliber';
    case 'sledge':
      return 'sledge';
    case 'sabre':
    default:
      return 'kuroblade';
  }
}

interface PoseAndWeaponResult {
  pose: SkeletonPose;
  weaponAngle?: number;
  offhandAngle?: number;
}

function evaluateSignatureVictory(f: FighterRuntime, frame: number): PoseAndWeaponResult {
  const base = getIdleBase(f);
  const arch = resolveArchetypeId(f);
  const t = clamp01(frame / 26);
  const blend = easeOutCubic(t);
  const breath = Math.sin(frame * 0.055) * 1.8;

  switch (arch) {
    case 'kuroblade': {
      // Disciplined Iaido Sheathe: diagonal blade draw settle -> blade lowered across hip, left palm poised on scabbard guard
      const settle = lerpPose(base, {
        ...base,
        pelvis: v3(0, -40 + breath * 0.4, 0),
        head: v3(4, -84 + breath * 0.5, 0),
        lShoulder: v3(6, -70 + breath * 0.7, -10),
        rShoulder: v3(-8, -70 + breath * 0.7, 10),
        lElbow: v3(12, -56, -8),
        lHand: v3(6, -46, -2),
        rElbow: v3(-16, -56, 12),
        rHand: v3(-10, -43, 8),
        lFoot: v3(20, 0, -9),
        rFoot: v3(-20, 0, 9),
      }, blend);
      // Sweeps from high diagonal (+0.2) smoothly down to composed diagonal rest (+0.52 rad)
      const angleSweep = -0.35 + blend * 0.86 + breath * 0.015;
      return { pose: settle, weaponAngle: angleSweep };
    }

    case 'grimveil': {
      // Moonlit Reaper: tall upright scythe staff planted beside left boot, hood bowed lightly, right forearm draped calmly
      const target: SkeletonPose = {
        ...base,
        pelvis: v3(-2, -46 + breath * 0.35, 0),
        head: v3(-2, -93 + breath * 0.45, 0),
        lShoulder: v3(4, -77 + breath * 0.65, -11),
        rShoulder: v3(-10, -77 + breath * 0.65, 11),
        lElbow: v3(14, -66, -10),
        lHand: v3(18, -56, -8),
        rElbow: v3(-6, -64, 14),
        rHand: v3(2, -54, 12),
        lFoot: v3(10, 0, -8),
        rFoot: v3(-14, 0, 8),
      };
      return { pose: lerpPose(base, target, blend), weaponAngle: -1.52 + breath * 0.012 };
    }

    case 'onikaze': {
      // Gale Temple Lancer: crisp forward lunge plant with naginata raised proudly at a sweeping high diagonal
      const target: SkeletonPose = {
        ...base,
        pelvis: v3(4, -44 + breath * 0.4, 0),
        head: v3(10, -88 + breath * 0.5, 0),
        lShoulder: v3(10, -73 + breath * 0.6, -10),
        rShoulder: v3(-6, -73 + breath * 0.6, 10),
        lElbow: v3(20, -61, -12),
        lHand: v3(26, -70, -10),
        rElbow: v3(-18, -62, 12),
        rHand: v3(-14, -48, 11),
        lFoot: v3(24, 0, -9),
        rFoot: v3(-22, 0, 9),
      };
      return { pose: lerpPose(base, target, blend), weaponAngle: -0.92 + breath * 0.015 };
    }

    case 'kagero': {
      // Iron Shrine Titan: deep grounded sumo victory poise, heavy odachi rested upright against broad shoulder
      const target: SkeletonPose = {
        ...base,
        pelvis: v3(0, -39 + breath * 0.5, 0),
        head: v3(4, -82 + breath * 0.65, 0),
        lShoulder: v3(8, -66 + breath * 0.8, -14),
        rShoulder: v3(-10, -66 + breath * 0.8, 14),
        lElbow: v3(18, -48, -12),
        lHand: v3(22, -32, -8),
        rElbow: v3(-20, -60, 14),
        rHand: v3(-12, -74, 12),
        lFoot: v3(28, 0, -11),
        rFoot: v3(-28, 0, 11),
      };
      return { pose: lerpPose(base, target, blend), weaponAngle: -2.08 + breath * 0.012 };
    }

    case 'kard': {
      // Phantom Tactician: composed waist-bow poise with right hand fanning cards above shoulder
      const hover = Math.sin(frame * 0.065) * 2.4;
      const target: SkeletonPose = {
        ...base,
        pelvis: v3(-2, -48 + hover, 0),
        head: v3(6, -92 + hover, 0),
        lShoulder: v3(6, -77 + hover, -10),
        rShoulder: v3(-8, -77 + hover, 10),
        lElbow: v3(14, -64, -10),
        lHand: v3(12, -52, -4),
        rElbow: v3(-18, -72, 14),
        rHand: v3(-16, -90 + hover, 12),
        lFoot: v3(10, 0, -6),
        rFoot: v3(-12, 0, 7),
      };
      return {
        pose: lerpPose(base, target, blend),
        weaponAngle: -1.1 + Math.sin(frame * 0.08) * 0.14,
        offhandAngle: 2.35,
      };
    }

    case 'ignis': {
      // Cinder Brawler: fiery skyward right-gauntlet lift while left cinder fist guards waist
      const pulse = Math.sin(frame * 0.085) * 2.0;
      const target: SkeletonPose = {
        ...base,
        pelvis: v3(2, -42 + pulse * 0.4, 0),
        head: v3(6, -86 + pulse * 0.5, 0),
        lShoulder: v3(10, -70 + pulse * 0.7, -11),
        rShoulder: v3(-6, -72 + pulse * 0.7, 11),
        lElbow: v3(18, -56, -12),
        lHand: v3(22, -46, -8),
        rElbow: v3(2, -88, 12),
        rHand: v3(8, -106 + pulse, 10),
        lFoot: v3(21, 0, -9),
        rFoot: v3(-21, 0, 9),
      };
      return {
        pose: lerpPose(base, target, blend),
        weaponAngle: -1.48,
        offhandAngle: 0.35,
      };
    }

    case 'caliber': {
      // Azure Marksman: cool shouldered hand-cannon rest while offhand pistol hangs calmly down
      const target: SkeletonPose = {
        ...base,
        pelvis: v3(-1, -45 + breath * 0.4, 0),
        head: v3(6, -90 + breath * 0.5, 0),
        lShoulder: v3(8, -75 + breath * 0.6, -10),
        rShoulder: v3(-8, -75 + breath * 0.6, 10),
        lElbow: v3(12, -57, -12),
        lHand: v3(14, -40, -11),
        rElbow: v3(-16, -68, 12),
        rHand: v3(-8, -78, 10),
        lFoot: v3(17, 0, -8),
        rFoot: v3(-17, 0, 8),
      };
      return {
        pose: lerpPose(base, target, blend),
        weaponAngle: -2.55 + breath * 0.012,
        offhandAngle: 1.72,
      };
    }

    case 'sledge': {
      // Foundry Ironbreaker: colossal maul hauled solidly over right shoulder, left fist rested on thigh
      const target: SkeletonPose = {
        ...base,
        pelvis: v3(0, -40 + breath * 0.5, 0),
        head: v3(4, -84 + breath * 0.6, 0),
        lShoulder: v3(10, -68 + breath * 0.75, -13),
        rShoulder: v3(-10, -68 + breath * 0.75, 13),
        lElbow: v3(18, -50, -14),
        lHand: v3(20, -34, -10),
        rElbow: v3(-18, -66, 14),
        rHand: v3(-10, -78, 12),
        lFoot: v3(26, 0, -10),
        rFoot: v3(-26, 0, 10),
      };
      return {
        pose: lerpPose(base, target, blend),
        weaponAngle: -2.28 + breath * 0.015,
      };
    }
  }
}

function evaluateVictoryPoseWithWeapon(
  f: FighterRuntime,
  poseId: VictoryPoseId,
  frame: number
): PoseAndWeaponResult {
  const base = getIdleBase(f);
  if (poseId === 'blade_salute') {
    const raise = Math.min(1, frame / 18);
    const salute: SkeletonPose = {
      ...base,
      head: v3(base.head.x - 4, base.head.y - 3, 0),
      rShoulder: v3(base.rShoulder.x + 2, base.rShoulder.y, base.rShoulder.z),
      rElbow: v3(base.rShoulder.x + 18, base.rShoulder.y - 16, base.rShoulder.z - 2),
      rHand: v3(base.rShoulder.x + 30, base.rShoulder.y - 36, base.rShoulder.z - 4),
      lElbow: v3(base.lShoulder.x - 10, base.lShoulder.y + 14, base.lShoulder.z),
      lHand: v3(base.lShoulder.x - 16, base.lShoulder.y + 24, base.lShoulder.z),
    };
    return { pose: lerpPose(base, salute, easeOutCubic(raise)), weaponAngle: -1.35 };
  }
  if (poseId === 'meditation_kneel') {
    const kneel = Math.min(1, frame / 20);
    const medPose: SkeletonPose = {
      ...POSE_CROUCH,
      pelvis: v3(0, -24, 0),
      head: v3(2, -70, 0),
      lShoulder: v3(2, -52, -10),
      rShoulder: v3(-2, -52, 10),
      lElbow: v3(12, -38, -12),
      lHand: v3(18, -32, -6),
      rElbow: v3(10, -38, 12),
      rHand: v3(14, -32, 6),
      lFoot: v3(26, 0, -10),
      rFoot: v3(-28, 0, 10),
    };
    return { pose: lerpPose(base, medPose, easeOutCubic(kneel)), weaponAngle: -1.48 };
  }
  return evaluateSignatureVictory(f, frame);
}

export function evaluateVictoryPose(
  f: FighterRuntime,
  poseId: VictoryPoseId,
  frame: number
): SkeletonPose {
  return evaluateVictoryPoseWithWeapon(f, poseId, frame).pose;
}

export function evaluateDefeatPoseWithWeapon(
  f: FighterRuntime,
  frame: number
): PoseAndWeaponResult {
  const base = getIdleBase(f);
  const arch = resolveArchetypeId(f);
  const heave = Math.sin(frame * 0.085) * 2.1;
  const slump = easeOutCubic(clamp01(frame / 18));

  switch (arch) {
    case 'kuroblade': {
      // Single-knee iaido kneel, head bowed, sabre tip planted downward onto stone
      const pose: SkeletonPose = {
        pelvis: v3(-2, -24 + heave * 0.4, 0),
        head: v3(10, -64 + heave * 0.7, 0),
        lShoulder: v3(8, -50 + heave * 0.8, -10),
        rShoulder: v3(-4, -50 + heave * 0.8, 10),
        lElbow: v3(16, -34, -9),
        lHand: v3(20, -21, -8),
        rElbow: v3(2, -33, 12),
        rHand: v3(12, -26, 10),
        lHip: v3(4, -24, -7),
        lKnee: v3(22, -22, -8),
        lFoot: v3(22, 0, -8),
        rHip: v3(-6, -24, 7),
        rKnee: v3(-8, -4, 8),
        rFoot: v3(-28, 0, 8),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 1.25 };
    }

    case 'grimveil': {
      // Deeply hunched exhausted stand/lean braced onto angled scythe shaft
      const pose: SkeletonPose = {
        pelvis: v3(-4, -40 + heave * 0.5, 0),
        head: v3(12, -79 + heave * 0.85, 0),
        lShoulder: v3(9, -66 + heave * 0.9, -10),
        rShoulder: v3(-2, -66 + heave * 0.9, 10),
        lElbow: v3(16, -48, -10),
        lHand: v3(14, -36, -6),
        rElbow: v3(8, -46, 12),
        rHand: v3(12, -32, 9),
        lHip: v3(2, -40, -7),
        lKnee: v3(14, -20, -8),
        lFoot: v3(16, 0, -8),
        rHip: v3(-6, -40, 7),
        rKnee: v3(-12, -20, 8),
        rFoot: v3(-20, 0, 8),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 1.38 };
    }

    case 'onikaze': {
      // Dropped rear knee, head lowered, naginata slanted downward in stillness
      const pose: SkeletonPose = {
        pelvis: v3(0, -25 + heave * 0.4, 0),
        head: v3(10, -66 + heave * 0.75, 0),
        lShoulder: v3(8, -51 + heave * 0.8, -10),
        rShoulder: v3(-6, -51 + heave * 0.8, 10),
        lElbow: v3(16, -34, -10),
        lHand: v3(18, -22, -8),
        rElbow: v3(-12, -36, 12),
        rHand: v3(-10, -20, 10),
        lHip: v3(4, -25, -7),
        lKnee: v3(22, -22, -8),
        lFoot: v3(22, 0, -8),
        rHip: v3(-6, -25, 7),
        rKnee: v3(-10, -4, 8),
        rFoot: v3(-29, 0, 8),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 0.72 };
    }

    case 'kagero': {
      // Heavy grounded sumo squat-kneel, odachi lowered heavily at side
      const pose: SkeletonPose = {
        pelvis: v3(0, -24 + heave * 0.5, 0),
        head: v3(9, -63 + heave * 0.85, 0),
        lShoulder: v3(10, -48 + heave * 0.9, -14),
        rShoulder: v3(-10, -48 + heave * 0.9, 14),
        lElbow: v3(18, -31, -13),
        lHand: v3(20, -18, -9),
        rElbow: v3(-14, -30, 14),
        rHand: v3(-10, -16, 11),
        lHip: v3(6, -24, -10),
        lKnee: v3(24, -18, -10),
        lFoot: v3(26, 0, -10),
        rHip: v3(-6, -24, 10),
        rKnee: v3(-20, -16, 10),
        rFoot: v3(-26, 0, 10),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 0.88 };
    }

    case 'kard': {
      // Slumped low kneel, left palm braced against podium floor, head bowed
      const pose: SkeletonPose = {
        pelvis: v3(-3, -24 + heave * 0.4, 0),
        head: v3(11, -64 + heave * 0.7, 0),
        lShoulder: v3(8, -50 + heave * 0.75, -10),
        rShoulder: v3(-6, -50 + heave * 0.75, 10),
        lElbow: v3(16, -26, -8),
        lHand: v3(20, -3, -6),
        rElbow: v3(-6, -34, 12),
        rHand: v3(2, -18, 10),
        lHip: v3(4, -24, -7),
        lKnee: v3(20, -20, -8),
        lFoot: v3(20, 0, -8),
        rHip: v3(-6, -24, 7),
        rKnee: v3(-9, -4, 8),
        rFoot: v3(-26, 0, 8),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 1.28, offhandAngle: 1.4 };
    }

    case 'ignis': {
      // Dropped on one knee, shoulders heaving, spent gauntlets drooping low
      const pose: SkeletonPose = {
        pelvis: v3(0, -25 + heave * 0.55, 0),
        head: v3(11, -65 + heave * 0.9, 0),
        lShoulder: v3(9, -51 + heave * 0.95, -11),
        rShoulder: v3(-6, -51 + heave * 0.95, 11),
        lElbow: v3(14, -30, -11),
        lHand: v3(16, -11, -9),
        rElbow: v3(-2, -30, 12),
        rHand: v3(4, -10, 10),
        lHip: v3(4, -25, -8),
        lKnee: v3(22, -21, -9),
        lFoot: v3(22, 0, -9),
        rHip: v3(-6, -25, 8),
        rKnee: v3(-8, -4, 9),
        rFoot: v3(-28, 0, 9),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 1.25, offhandAngle: 1.32 };
    }

    case 'caliber': {
      // Crouched knee drop, heavy hand-cannon drooping down toward stone, head tilted down
      const pose: SkeletonPose = {
        pelvis: v3(-2, -25 + heave * 0.4, 0),
        head: v3(10, -66 + heave * 0.7, 0),
        lShoulder: v3(8, -52 + heave * 0.75, -10),
        rShoulder: v3(-6, -52 + heave * 0.75, 10),
        lElbow: v3(12, -33, -10),
        lHand: v3(16, -15, -8),
        rElbow: v3(0, -34, 12),
        rHand: v3(10, -20, 10),
        lHip: v3(4, -25, -7),
        lKnee: v3(20, -21, -8),
        lFoot: v3(20, 0, -8),
        rHip: v3(-6, -25, 7),
        rKnee: v3(-9, -4, 8),
        rFoot: v3(-27, 0, 8),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 0.92, offhandAngle: 1.48 };
    }

    case 'sledge': {
      // Exhausted knee drop bracing torso against colossal sledge resting flat on stone
      const pose: SkeletonPose = {
        pelvis: v3(0, -25 + heave * 0.55, 0),
        head: v3(11, -64 + heave * 0.9, 0),
        lShoulder: v3(10, -50 + heave * 0.95, -13),
        rShoulder: v3(-10, -50 + heave * 0.95, 13),
        lElbow: v3(18, -32, -13),
        lHand: v3(20, -18, -9),
        rElbow: v3(-12, -31, 14),
        rHand: v3(-6, -16, 11),
        lHip: v3(5, -25, -10),
        lKnee: v3(22, -20, -10),
        lFoot: v3(24, 0, -10),
        rHip: v3(-6, -25, 10),
        rKnee: v3(-9, -4, 10),
        rFoot: v3(-28, 0, 10),
      };
      return { pose: lerpPose(base, pose, slump), weaponAngle: 0.55 };
    }
  }
}

export function evaluateDefeatPose(f: FighterRuntime, frame: number): SkeletonPose {
  return evaluateDefeatPoseWithWeapon(f, frame).pose;
}

export function evaluateLocalPose(
  f: FighterRuntime,
  moveTimings?: { startup: number; active: number; recovery: number }
): SkeletonPose {
  const idleBase = getIdleBase(f);
  const combatOverride = evaluateFighterCombatPose(f, idleBase, moveTimings);
  if (combatOverride) {
    return combatOverride.pose;
  }
  const t = f.stateFrame;

  switch (f.state) {
    case 'IDLE': {
      const p = lerpPose(idleBase, idleBase, 0);

      if (f.id === 'kuroblade') {
        // Agile Iaido Stance: rhythmic knee bounce + phased shoulder breathing + forward weight shift
        const bounce = Math.sin(t * 0.095) * 3.1;
        const shoulderWave = Math.sin(t * 0.095 - 0.75) * 2.5;
        const headWave = Math.sin(t * 0.095 - 1.35) * 1.9;
        const weightShift = Math.cos(t * 0.0475) * 2.4;

        p.pelvis = v3(p.pelvis.x + weightShift, p.pelvis.y + bounce, p.pelvis.z);
        p.lHip = v3(p.lHip.x + weightShift, p.lHip.y + bounce, p.lHip.z);
        p.rHip = v3(p.rHip.x + weightShift, p.rHip.y + bounce, p.rHip.z);
        p.lShoulder = v3(p.lShoulder.x + weightShift * 0.8, p.lShoulder.y + shoulderWave, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + weightShift * 0.8, p.rShoulder.y + shoulderWave, p.rShoulder.z);
        p.head = v3(p.head.x + weightShift * 0.9 + Math.sin(t * 0.0475) * 1.2, p.head.y + headWave, p.head.z);
        // Lead claw hand poised forward with alert micro-twitch
        p.lElbow = v3(p.lElbow.x + weightShift * 0.6, p.lElbow.y + shoulderWave * 0.85, p.lElbow.z);
        p.lHand = v3(p.lHand.x + Math.sin(t * 0.095 - 1.6) * 2.4, p.lHand.y + headWave * 0.9, p.lHand.z);
        // Right sabre-grip hand resting low at hip
        p.rElbow = v3(p.rElbow.x + weightShift * 0.5, p.rElbow.y + bounce * 0.65, p.rElbow.z);
        p.rHand = v3(p.rHand.x + weightShift * 0.4, p.rHand.y + bounce * 0.75, p.rHand.z);
      } else if (f.id === 'grimveil') {
        // Heavy Crescent Scythe Reaper Posture: ominous slow breathing + torso sway + shaft lean
        const breath = Math.sin(t * 0.052) * 2.8;
        const torsoSway = Math.sin(t * 0.026) * 3.4;
        const shoulderHeave = Math.sin(t * 0.052 - 0.85) * 2.6;

        p.pelvis = v3(p.pelvis.x + torsoSway * 0.45, p.pelvis.y + breath * 0.38, p.pelvis.z);
        p.lHip = v3(p.lHip.x + torsoSway * 0.45, p.lHip.y + breath * 0.38, p.lHip.z);
        p.rHip = v3(p.rHip.x + torsoSway * 0.45, p.rHip.y + breath * 0.38, p.rHip.z);
        p.lShoulder = v3(p.lShoulder.x + torsoSway * 0.8, p.lShoulder.y + shoulderHeave, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + torsoSway * 0.8, p.rShoulder.y + shoulderHeave, p.rShoulder.z);
        p.head = v3(p.head.x + torsoSway * 1.1, p.head.y + Math.sin(t * 0.052 - 1.45) * 2.4, p.head.z);
        // Left hand planted high on scythe shaft, right hand resting near mid shaft
        p.lElbow = v3(p.lElbow.x + torsoSway * 0.55, p.lElbow.y + shoulderHeave * 0.6, p.lElbow.z);
        p.lHand = v3(p.lHand.x + Math.sin(t * 0.052 - 1.2) * 1.8, p.lHand.y + shoulderHeave * 0.4, p.lHand.z);
        p.rElbow = v3(p.rElbow.x + torsoSway * 0.5, p.rElbow.y + breath * 0.55, p.rElbow.z);
        p.rHand = v3(p.rHand.x + torsoSway * 0.6, p.rHand.y + breath * 0.55, p.rHand.z);
      } else if (f.id === 'onikaze') {
        // Agile Naginata Lancer: poised vertical spring + wind sway + wrist poise
        const bob = Math.sin(t * 0.082) * 2.6;
        const sway = Math.cos(t * 0.041) * 2.8;
        p.pelvis = v3(p.pelvis.x + sway * 0.5, p.pelvis.y + bob * 0.5, p.pelvis.z);
        p.lHip = v3(p.lHip.x + sway * 0.45, p.lHip.y + bob * 0.45, p.lHip.z);
        p.rHip = v3(p.rHip.x + sway * 0.45, p.rHip.y + bob * 0.45, p.rHip.z);
        p.head = v3(p.head.x + sway, p.head.y + Math.sin(t * 0.082 - 1.1) * 2.2, p.head.z);
        p.lShoulder = v3(p.lShoulder.x + sway * 0.7, p.lShoulder.y + bob * 0.75, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + sway * 0.7, p.rShoulder.y + bob * 0.75, p.rShoulder.z);
        p.lElbow = v3(p.lElbow.x + sway * 0.75, p.lElbow.y + Math.sin(t * 0.082 - 1.2) * 2.3, p.lElbow.z);
        p.rElbow = v3(p.rElbow.x + sway * 0.65, p.rElbow.y + Math.sin(t * 0.082 - 0.7) * 2.0, p.rElbow.z);
        p.lHand = v3(p.lHand.x + sway * 0.9, p.lHand.y + Math.sin(t * 0.082 - 1.5) * 2.8, p.lHand.z);
        p.rHand = v3(p.rHand.x + sway * 0.8, p.rHand.y + Math.sin(t * 0.082 - 0.9) * 2.2, p.rHand.z);
      } else if (f.id === 'kagero') {
        // Heavy Sumo Colossus: slow deep chest heave + subtle shouldered Odachi shift
        const heave = Math.sin(t * 0.048) * 2.4;
        const shift = Math.sin(t * 0.024) * 2.0;
        p.pelvis = v3(p.pelvis.x + shift, p.pelvis.y + heave * 0.45, p.pelvis.z);
        p.lHip = v3(p.lHip.x + shift * 0.85, p.lHip.y + heave * 0.45, p.lHip.z);
        p.rHip = v3(p.rHip.x + shift * 0.85, p.rHip.y + heave * 0.45, p.rHip.z);
        p.head = v3(p.head.x + shift * 0.7, p.head.y + heave * 0.8, p.head.z);
        p.lShoulder = v3(p.lShoulder.x + shift * 0.6, p.lShoulder.y + heave * 0.9, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + shift * 0.6, p.rShoulder.y + heave * 0.9, p.rShoulder.z);
        p.lElbow = v3(p.lElbow.x + shift * 0.7, p.lElbow.y + heave * 0.7, p.lElbow.z);
        p.rElbow = v3(p.rElbow.x + shift * 0.55, p.rElbow.y + Math.sin(t * 0.048 - 0.6) * 2.1, p.rElbow.z);
        p.rHand = v3(p.rHand.x + shift * 0.5, p.rHand.y + Math.sin(t * 0.048 - 1.0) * 2.2, p.rHand.z);
        p.lHand = v3(p.lHand.x + shift * 0.8, p.lHand.y + heave * 0.5, p.lHand.z);
      } else if (f.id === 'kard') {
        // Floating Trickster Sway: buoyant vertical drift + splayed finger beckon
        const hover = Math.sin(t * 0.075) * 3.8;
        const sway = Math.cos(t * 0.038) * 3.0;
        p.pelvis = v3(p.pelvis.x + sway * 0.5, p.pelvis.y + hover, p.pelvis.z);
        p.lHip = v3(p.lHip.x + sway * 0.5, p.lHip.y + hover, p.lHip.z);
        p.rHip = v3(p.rHip.x + sway * 0.5, p.rHip.y + hover, p.rHip.z);
        p.head = v3(p.head.x + sway * 0.9, p.head.y + hover * 0.95, p.head.z);
        p.lShoulder = v3(p.lShoulder.x + sway * 0.7, p.lShoulder.y + hover * 0.9, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + sway * 0.7, p.rShoulder.y + hover * 0.9, p.rShoulder.z);
        p.lHand = v3(p.lHand.x + sway, p.lHand.y + Math.sin(t * 0.075 - 1.0) * 4.2, p.lHand.z);
        p.rHand = v3(p.rHand.x + sway * 0.8, p.rHand.y + Math.sin(t * 0.075 - 0.4) * 3.8, p.rHand.z);
      } else if (f.id === 'ignis') {
        // Blazing Boxer Rhythm: tight brawler bob + rising ember shoulders
        const bob = Math.sin(t * 0.11) * 3.0;
        const shift = Math.sin(t * 0.055) * 2.2;
        p.pelvis = v3(p.pelvis.x + shift, p.pelvis.y + bob * 0.65, p.pelvis.z);
        p.head = v3(p.head.x + shift * 0.9, p.head.y + bob, p.head.z);
        p.lShoulder = v3(p.lShoulder.x + shift, p.lShoulder.y + Math.sin(t * 0.11 - 0.5) * 3.0, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + shift, p.rShoulder.y + Math.sin(t * 0.11 - 0.5) * 3.0, p.rShoulder.z);
        p.lHand = v3(p.lHand.x + shift * 1.1, p.lHand.y + Math.sin(t * 0.11 - 1.2) * 3.5, p.lHand.z);
        p.rHand = v3(p.rHand.x + shift * 1.1, p.rHand.y + Math.sin(t * 0.11 - 0.8) * 3.5, p.rHand.z);
      } else if (f.id === 'caliber') {
        // Cool Gunslinger Aim: poised steady barrel with subtle flame-crown sway
        const aimBreath = Math.sin(t * 0.068) * 2.0;
        const tilt = Math.cos(t * 0.034) * 1.8;
        p.pelvis = v3(p.pelvis.x + tilt * 0.5, p.pelvis.y + aimBreath * 0.5, p.pelvis.z);
        p.head = v3(p.head.x + tilt, p.head.y + aimBreath * 0.8, p.head.z);
        p.lHand = v3(p.lHand.x + tilt * 0.6, p.lHand.y + aimBreath * 0.5, p.lHand.z);
        p.rElbow = v3(p.rElbow.x + tilt * 0.5, p.rElbow.y + aimBreath * 0.4, p.rElbow.z);
        p.rHand = v3(p.rHand.x + tilt * 0.4, p.rHand.y + Math.sin(t * 0.068 - 0.5) * 1.4, p.rHand.z);
      } else if (f.id === 'sledge') {
        // Heavy Foundry Brace: deep weighted shoulder heave gripping colossal sledge
        const heave = Math.sin(t * 0.045) * 2.6;
        const shift = Math.sin(t * 0.023) * 2.2;
        p.pelvis = v3(p.pelvis.x + shift, p.pelvis.y + heave * 0.4, p.pelvis.z);
        p.head = v3(p.head.x + shift * 0.8, p.head.y + heave * 0.85, p.head.z);
        p.lShoulder = v3(p.lShoulder.x + shift * 0.7, p.lShoulder.y + heave, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + shift * 0.7, p.rShoulder.y + heave, p.rShoulder.z);
        p.lHand = v3(p.lHand.x + shift * 0.6, p.lHand.y + heave * 0.7, p.lHand.z);
        p.rHand = v3(p.rHand.x + shift * 0.6, p.rHand.y + heave * 0.7, p.rHand.z);
      } else {
        // Custom Uploaded Fighter: proportion-driven bob speed, torso lean sway, and weapon poise
        const speed = f.customSpec?.bobSpeed ?? 0.08;
        const amp = 2.0 + (1.2 - (f.customSpec?.limbBulkScale ?? 1.0)) * 2.2;
        const bob = Math.sin(t * speed) * amp;
        const sway = Math.sin(t * speed * 0.5) * (1.8 + Math.abs(f.customSpec?.torsoLeanDeg ?? 18) * 0.08);
        p.pelvis = v3(p.pelvis.x + sway * 0.45, p.pelvis.y + bob * 0.5, p.pelvis.z);
        p.head = v3(p.head.x + sway, p.head.y + Math.sin(t * speed - 1.1) * amp, p.head.z);
        p.lShoulder = v3(p.lShoulder.x + sway * 0.7, p.lShoulder.y + Math.sin(t * speed - 0.65) * amp * 0.85, p.lShoulder.z);
        p.rShoulder = v3(p.rShoulder.x + sway * 0.7, p.rShoulder.y + Math.sin(t * speed - 0.65) * amp * 0.85, p.rShoulder.z);
        p.lHand = v3(p.lHand.x + sway * 0.8, p.lHand.y + Math.sin(t * speed - 1.4) * amp, p.lHand.z);
        p.rHand = v3(p.rHand.x + sway * 0.5, p.rHand.y + Math.sin(t * speed - 0.9) * amp * 0.8, p.rHand.z);
      }
      return p;
    }

    case 'WALK': {
      const speedRatio = Math.min(1.22, Math.max(0.36, Math.abs(f.vx) / 6.0));
      const phase = f.walkPhase;
      const sL = Math.sin(phase);
      const cL = Math.cos(phase);
      const sR = -sL;
      const cR = -cL;

      const isHeavyFrame = f.id === 'kagero' || f.id === 'sledge';
      // Athletic lowered running center-of-mass + stronger forward sprint lean
      const baseHipY = f.id === 'grimveil' ? -46 : f.id === 'onikaze' || f.id === 'kard' || f.id === 'caliber' ? -45 : isHeavyFrame ? -40 : -41;
      const hipBob = Math.cos(phase * 2) * 3.0 * speedRatio;
      const hipY = baseHipY + hipBob;

      const strideLen = (isHeavyFrame ? 26 : 31) * speedRatio;
      const liftAmp = (isHeavyFrame ? 14 : 18) * speedRatio;
      const liftL = cL > 0 ? Math.pow(cL, 0.72) * liftAmp : 0;
      const liftR = cR > 0 ? Math.pow(cR, 0.72) * liftAmp : 0;

      const lean = (isHeavyFrame ? 12.0 : 18.5) * speedRatio;
      const torsoHeight = f.id === 'grimveil' ? 33 : isHeavyFrame ? 29 : 31;
      const shoulderY = hipY - torsoHeight;
      const shoulderTwist = sL * 5.6 * speedRatio;

      const p = lerpPose(idleBase, idleBase, 0);
      p.pelvis = v3(lean * 0.35, hipY, 0);
      p.lHip = v3(lean * 0.35 + 4, hipY, -7);
      p.rHip = v3(lean * 0.35 - 4, hipY, 7);

      p.lShoulder = v3(lean * 0.88 + 3 - shoulderTwist, shoulderY, -10);
      p.rShoulder = v3(lean * 0.88 - 2 + shoulderTwist, shoulderY, 10);
      p.head = v3(lean + 7, shoulderY - 15 + Math.cos(phase * 2 - 0.5) * 1.3, 0);

      // Stance foot drives powerfully backward while swing knee drives upward
      p.lFoot = v3(sL * strideLen, -liftL, -9);
      p.rFoot = v3(sR * strideLen, -liftR, 9);
      p.lKnee = v3(sL * strideLen * 0.54 + 13, hipY * 0.52 - liftL * 0.55, -9);
      p.rKnee = v3(sR * strideLen * 0.54 + 13, hipY * 0.52 - liftR * 0.55, 9);

      // Athletic sprint pump on lead hand & poised back-swept weapon hand
      p.lElbow = v3(p.lShoulder.x + 2 - sL * 12 * speedRatio, shoulderY + 16 - Math.max(0, -sL) * 4, -12);
      p.lHand = v3(p.lShoulder.x + 15 - sL * 19 * speedRatio, shoulderY + 21 - Math.max(0, -sL) * 7, -10);
      p.rElbow = v3(p.rShoulder.x - 9 + sL * 7 * speedRatio, shoulderY + 16 - Math.max(0, sL) * 3, 13);
      p.rHand = v3(p.rShoulder.x - 16 + sL * 10 * speedRatio, shoulderY + 22 - Math.max(0, sL) * 4, 14);

      // Weighted heel-plant pivot crouch & shoulder twist on sharp turnarounds
      const yawTurnMag = Math.min(1, Math.abs(f.targetYaw - f.yawAngle) / 1.4);
      const turnWeight = Math.max(f.turnTimer / 7, yawTurnMag * 0.7);
      if (turnWeight > 0.05) {
        const pivotDip = 5.5 * turnWeight;
        p.pelvis = v3(p.pelvis.x - 5 * turnWeight, p.pelvis.y + pivotDip, p.pelvis.z);
        p.lHip = v3(p.lHip.x - 4 * turnWeight, p.lHip.y + pivotDip, p.lHip.z);
        p.rHip = v3(p.rHip.x - 4 * turnWeight, p.rHip.y + pivotDip, p.rHip.z);
        p.lShoulder = v3(p.lShoulder.x - 7 * turnWeight, p.lShoulder.y + pivotDip * 0.75, p.lShoulder.z - 2 * turnWeight);
        p.rShoulder = v3(p.rShoulder.x - 6 * turnWeight, p.rShoulder.y + pivotDip * 0.75, p.rShoulder.z + 2 * turnWeight);
        p.head = v3(p.head.x - 6 * turnWeight, p.head.y + pivotDip * 0.65, p.head.z);
        p.lFoot = v3(18 * turnWeight + p.lFoot.x * (1 - 0.5 * turnWeight), 0, -9);
        p.rFoot = v3(-26 * turnWeight + p.rFoot.x * (1 - 0.5 * turnWeight), 0, 9);
      }
      return p;
    }

    case 'CROUCH':
      return lerpPose(idleBase, POSE_CROUCH, Math.min(1, f.stateFrame / 5));

    case 'JUMP_SQUAT':
      return lerpPose(idleBase, POSE_CROUCH, 0.85);

    case 'AIRBORNE': {
      const fallBlend = Math.max(0, Math.min(1, (f.vy + 5.5) / 12.5));
      return lerpPose(POSE_AIR_RISE, POSE_AIR_FALL, fallBlend);
    }

    case 'DASH': {
      const sf = f.stateFrame;
      if (sf <= 2) {
        return lerpPose(POSE_CROUCH, POSE_DASH, sf / 2);
      }
      if (sf <= 8) {
        const p = lerpPose(POSE_DASH, POSE_DASH, 0);
        const streakPulse = Math.sin((sf - 2) * 1.25);
        p.pelvis = v3(p.pelvis.x + 3, p.pelvis.y + streakPulse * 1.6, 0);
        p.head = v3(p.head.x + 4, p.head.y + streakPulse * 1.2, 0);
        p.lFoot = v3(p.lFoot.x + streakPulse * 4.5, p.lFoot.y - Math.abs(streakPulse) * 2.2, -8);
        p.rFoot = v3(p.rFoot.x - streakPulse * 3.5, p.rFoot.y + streakPulse * 2.2, 8);
        return p;
      }
      const brakePose: SkeletonPose = {
        ...POSE_DASH,
        pelvis: v3(4, -36, 0),
        head: v3(18, -77, 0),
        lShoulder: v3(14, -66, -10),
        rShoulder: v3(8, -66, 10),
        lElbow: v3(28, -59, -12),
        lHand: v3(38, -54, -10),
        rElbow: v3(-10, -56, 13),
        rHand: v3(-16, -46, 14),
        lHip: v3(8, -36, -8),
        lKnee: v3(30, -20, -9),
        lFoot: v3(38, 0, -9),
        rHip: v3(-4, -36, 8),
        rKnee: v3(-16, -20, 9),
        rFoot: v3(-34, 0, 9),
      };
      const u = Math.min(1, (sf - 8) / 4);
      return lerpPose(brakePose, idleBase, u * u * (3 - 2 * u));
    }

    case 'AIR_DODGE':
      return POSE_AIR_DODGE;

    case 'WALL_SLIDE':
      return POSE_WALL_SLIDE;

    case 'PARRY_ACTIVE':
      return POSE_PARRY;

    case 'BLOCK':
      return lerpPose(POSE_BLOCK, POSE_CROUCH, 0.25);

    case 'GUARD_STUN': {
      // Dizzy stagger sway animation
      const sway = Math.sin(f.stateFrame * 0.24) * 9;
      const p = lerpPose(POSE_GUARD_STUN, POSE_GUARD_STUN, 0);
      p.head = v3(p.head.x + sway, p.head.y + Math.cos(f.stateFrame * 0.36) * 2.5, p.head.z);
      p.lShoulder = v3(p.lShoulder.x + sway * 0.6, p.lShoulder.y, p.lShoulder.z);
      p.rShoulder = v3(p.rShoulder.x + sway * 0.6, p.rShoulder.y, p.rShoulder.z);
      p.lHand = v3(p.lHand.x + sway * 0.9, p.lHand.y, p.lHand.z);
      p.rHand = v3(p.rHand.x - sway * 0.9, p.rHand.y, p.rHand.z);
      return p;
    }

    case 'KNOCKDOWN': {
      if (f.stateFrame < 6) {
        return lerpPose(POSE_HITSTUN, POSE_KNOCKDOWN, f.stateFrame / 6);
      }
      // Smooth athletic wake-up rise in final 12 frames (push off hand -> crouch coil -> stance)
      if (f.stateFrame >= 26) {
        const riseT = Math.min(1, (f.stateFrame - 26) / 12);
        const eased = riseT * riseT * (3 - 2 * riseT);
        if (riseT < 0.6) {
          return lerpPose(POSE_KNOCKDOWN, POSE_CROUCH, riseT / 0.6);
        }
        return lerpPose(POSE_CROUCH, idleBase, (eased - 0.36) / 0.64);
      }
      return POSE_KNOCKDOWN;
    }

    case 'TECH_ROLL': {
      const u = Math.min(1, f.stateFrame / 16);
      if (u < 0.62) {
        const p = lerpPose(POSE_TECH_ROLL, POSE_CROUCH, u / 0.62);
        const tuck = Math.sin((u / 0.62) * Math.PI) * 6;
        p.head = v3(p.head.x + tuck, p.head.y + 4, p.head.z);
        return p;
      }
      return lerpPose(POSE_CROUCH, idleBase, (u - 0.62) / 0.38);
    }

    case 'GETUP_ATTACK': {
      const s = moveTimings?.startup ?? 6;
      const a = moveTimings?.active ?? 5;
      if (f.stateFrame < s) return lerpPose(POSE_KNOCKDOWN, POSE_CROUCH, f.stateFrame / s);
      if (f.stateFrame < s + a) return POSE_DOWN_TILT;
      return lerpPose(POSE_DOWN_TILT, idleBase, Math.min(1, (f.stateFrame - s - a) / 12));
    }

    case 'LEDGE_HANG': {
      const bob = Math.sin(f.stateFrame * 0.1) * 2.2;
      const p = lerpPose(POSE_LEDGE_HANG, POSE_LEDGE_HANG, 0);
      p.pelvis = v3(p.pelvis.x, p.pelvis.y + bob, p.pelvis.z);
      p.lFoot = v3(p.lFoot.x + bob * 1.4, p.lFoot.y + bob, p.lFoot.z);
      p.rFoot = v3(p.rFoot.x - bob * 1.4, p.rFoot.y + bob, p.rFoot.z);
      return p;
    }

    case 'LEDGE_CLIMB':
      return lerpPose(POSE_LEDGE_HANG, POSE_CROUCH, Math.min(1, f.stateFrame / 14));

    case 'LEDGE_ROLL':
      return lerpPose(POSE_TECH_ROLL, idleBase, Math.min(1, f.stateFrame / 18));

    case 'LEDGE_ATTACK': {
      const s = moveTimings?.startup ?? 8;
      const a = moveTimings?.active ?? 6;
      if (f.stateFrame < s) return lerpPose(POSE_CROUCH, POSE_HEAVY_WINDUP, f.stateFrame / s);
      if (f.stateFrame < s + a) return POSE_HEAVY_STRIKE;
      return lerpPose(POSE_HEAVY_STRIKE, idleBase, Math.min(1, (f.stateFrame - s - a) / 14));
    }

    case 'HITSTUN': {
      const p = lerpPose(POSE_HITSTUN, POSE_HITSTUN, 0);
      const speed = Math.hypot(f.vx, f.vy);
      const launchBlend = f.wasLaunched ? Math.min(1, speed / 12) : Math.min(0.45, speed / 10);
      const stunFrac = f.hitstunTotal > 0 ? f.hitstunTimer / f.hitstunTotal : 0.5;
      const recoilWave = Math.sin(f.stateFrame * 0.42) * 4.5 * launchBlend;
      const backwardTilt = (f.wasLaunched ? 12 : 6) * stunFrac;

      p.head = v3(p.head.x - backwardTilt + recoilWave, p.head.y + 3 * launchBlend, p.head.z);
      p.lShoulder = v3(p.lShoulder.x - backwardTilt * 0.55, p.lShoulder.y + recoilWave * 0.4, p.lShoulder.z);
      p.rShoulder = v3(p.rShoulder.x - backwardTilt * 0.55, p.rShoulder.y - recoilWave * 0.4, p.rShoulder.z);
      p.lHand = v3(p.lHand.x - 6 * launchBlend, p.lHand.y - 8 * stunFrac, p.lHand.z);
      p.rHand = v3(p.rHand.x + 5 * launchBlend, p.rHand.y - 6 * stunFrac, p.rHand.z);
      p.lFoot = v3(p.lFoot.x + 8 * launchBlend, p.lFoot.y - 10 * launchBlend, p.lFoot.z);
      p.rFoot = v3(p.rFoot.x - 5 * launchBlend, p.rFoot.y - 4 * launchBlend, p.rFoot.z);
      return p;
    }

    case 'GRABBED':
    case 'KO':
      return POSE_HITSTUN;

    case 'ATTACK_LIGHT_1': {
      const s = moveTimings?.startup ?? 5;
      const a = moveTimings?.active ?? 4;
      if (f.stateFrame < s) return lerpPose(idleBase, POSE_BLOCK, Math.pow(f.stateFrame / Math.max(1, s), 0.75));
      if (f.stateFrame < s + a) return POSE_LIGHT_1;
      const rec = Math.max(1, moveTimings?.recovery ?? 8);
      const u = Math.min(1, (f.stateFrame - s - a) / rec);
      return lerpPose(POSE_LIGHT_1, idleBase, u * u * (3 - 2 * u));
    }

    case 'ATTACK_LIGHT_2': {
      const s = moveTimings?.startup ?? 5;
      const a = moveTimings?.active ?? 4;
      if (f.stateFrame < s) return lerpPose(POSE_LIGHT_1, POSE_HEAVY_WINDUP, Math.pow(f.stateFrame / Math.max(1, s), 0.8));
      if (f.stateFrame < s + a) return POSE_LIGHT_2;
      const rec = Math.max(1, moveTimings?.recovery ?? 9);
      const u = Math.min(1, (f.stateFrame - s - a) / rec);
      return lerpPose(POSE_LIGHT_2, idleBase, u * u * (3 - 2 * u));
    }

    case 'ATTACK_LIGHT_3': {
      const s = moveTimings?.startup ?? 7;
      const a = moveTimings?.active ?? 5;
      if (f.stateFrame < s) return lerpPose(POSE_LIGHT_2, POSE_CROUCH, Math.pow(f.stateFrame / Math.max(1, s), 0.8));
      if (f.stateFrame < s + a) return POSE_LIGHT_3;
      const rec = Math.max(1, moveTimings?.recovery ?? 13);
      const u = Math.min(1, (f.stateFrame - s - a) / rec);
      return lerpPose(POSE_LIGHT_3, idleBase, u * u * (3 - 2 * u));
    }

    case 'ATTACK_UP_LIGHT':
    case 'ATTACK_UP_HEAVY': {
      const s = moveTimings?.startup ?? 6;
      const a = moveTimings?.active ?? 6;
      if (f.stateFrame < s) return lerpPose(idleBase, POSE_CROUCH, Math.pow(f.stateFrame / Math.max(1, s), 0.78));
      if (f.stateFrame < s + a) return f.state === 'ATTACK_UP_HEAVY' ? POSE_LIGHT_3 : POSE_UP_TILT;
      const rec = Math.max(1, moveTimings?.recovery ?? 12);
      const u = Math.min(1, (f.stateFrame - s - a) / rec);
      return lerpPose(f.state === 'ATTACK_UP_HEAVY' ? POSE_LIGHT_3 : POSE_UP_TILT, idleBase, u * u * (3 - 2 * u));
    }

    case 'ATTACK_DOWN_LIGHT':
    case 'ATTACK_DOWN_HEAVY': {
      const s = moveTimings?.startup ?? 6;
      const a = moveTimings?.active ?? 6;
      if (f.stateFrame < s) return lerpPose(idleBase, POSE_CROUCH, Math.pow(f.stateFrame / Math.max(1, s), 0.8));
      if (f.stateFrame < s + a) return POSE_DOWN_TILT;
      const rec = Math.max(1, moveTimings?.recovery ?? 12);
      const u = Math.min(1, (f.stateFrame - s - a) / rec);
      return lerpPose(POSE_DOWN_TILT, idleBase, u * u * (3 - 2 * u));
    }

    case 'ATTACK_AIR_NEUTRAL': {
      const s = moveTimings?.startup ?? 5;
      const a = moveTimings?.active ?? 6;
      if (f.stateFrame < s) return lerpPose(POSE_AIR_RISE, POSE_AIR_DODGE, f.stateFrame / Math.max(1, s));
      if (f.stateFrame < s + a) return POSE_LIGHT_3;
      const rec = Math.max(1, moveTimings?.recovery ?? 9);
      return lerpPose(POSE_LIGHT_3, POSE_AIR_FALL, Math.min(1, (f.stateFrame - s - a) / rec));
    }

    case 'ATTACK_AIR_SIDE': {
      const s = moveTimings?.startup ?? 6;
      const a = moveTimings?.active ?? 5;
      if (f.stateFrame < s) return lerpPose(POSE_AIR_RISE, POSE_HEAVY_WINDUP, f.stateFrame / Math.max(1, s));
      if (f.stateFrame < s + a) return POSE_LIGHT_2;
      const rec = Math.max(1, moveTimings?.recovery ?? 10);
      return lerpPose(POSE_LIGHT_2, POSE_AIR_FALL, Math.min(1, (f.stateFrame - s - a) / rec));
    }

    case 'ATTACK_AIR_DOWN': {
      const s = moveTimings?.startup ?? 6;
      const a = moveTimings?.active ?? 5;
      if (f.stateFrame < s) return lerpPose(POSE_AIR_RISE, POSE_AIR_DODGE, f.stateFrame / Math.max(1, s));
      if (f.stateFrame < s + a) return POSE_DOWN_TILT;
      const rec = Math.max(1, moveTimings?.recovery ?? 10);
      return lerpPose(POSE_DOWN_TILT, POSE_AIR_FALL, Math.min(1, (f.stateFrame - s - a) / rec));
    }

    case 'ATTACK_RECOVERY': {
      const s = moveTimings?.startup ?? 6;
      const a = moveTimings?.active ?? 9;
      if (f.stateFrame < s) return lerpPose(POSE_AIR_FALL, POSE_CROUCH, f.stateFrame / Math.max(1, s));
      if (f.stateFrame < s + a) return POSE_UP_TILT;
      const rec = Math.max(1, moveTimings?.recovery ?? 12);
      return lerpPose(POSE_UP_TILT, POSE_AIR_RISE, Math.min(1, (f.stateFrame - s - a) / rec));
    }

    case 'ATTACK_GROUND_POUND': {
      const s = moveTimings?.startup ?? 9;
      const a = moveTimings?.active ?? 18;
      if (f.stateFrame < s) return lerpPose(POSE_AIR_RISE, POSE_AIR_DODGE, f.stateFrame / Math.max(1, s));
      if (f.stateFrame < s + a) return POSE_GROUND_POUND;
      const rec = Math.max(1, moveTimings?.recovery ?? 13);
      return lerpPose(POSE_GROUND_POUND, idleBase, Math.min(1, (f.stateFrame - s - a) / rec));
    }

    case 'ATTACK_HEAVY':
    case 'ATTACK_SPECIAL':
    case 'ATTACK_GRAB': {
      const s = moveTimings?.startup ?? 11;
      const a = moveTimings?.active ?? 6;
      if (f.stateFrame < s) return lerpPose(idleBase, POSE_HEAVY_WINDUP, Math.min(1, (f.stateFrame / Math.max(1, s)) * 1.15));
      if (f.stateFrame < s + a) return POSE_HEAVY_STRIKE;
      const rec = Math.max(1, moveTimings?.recovery ?? 16);
      const u = Math.min(1, (f.stateFrame - s - a) / rec);
      return lerpPose(POSE_HEAVY_STRIKE, idleBase, u * u * (3 - 2 * u));
    }

    case 'ATTACK_SUPER': {
      const s = moveTimings?.startup ?? 10;
      const a = moveTimings?.active ?? 10;
      if (f.stateFrame < s) {
        const prepPose = f.id === 'kuroblade' || f.id === 'onikaze' ? POSE_CROUCH : POSE_HEAVY_WINDUP;
        return lerpPose(idleBase, prepPose, Math.min(1, (f.stateFrame / Math.max(1, s)) * 1.2));
      } else if (f.stateFrame < s + a) {
        if (f.id === 'kuroblade' || f.id === 'onikaze') {
          return POSE_HEAVY_STRIKE;
        }
        const t = (f.stateFrame - s) / Math.max(1, a);
        return t < 0.5 ? POSE_LIGHT_3 : POSE_HEAVY_STRIKE;
      } else {
        const rec = Math.max(1, moveTimings?.recovery ?? 18);
        const u = Math.min(1, (f.stateFrame - s - a) / rec);
        return lerpPose(POSE_HEAVY_STRIKE, idleBase, u * u * (3 - 2 * u));
      }
    }

    default:
      return idleBase;
  }
}

export function solveFighterSkeleton(
  f: FighterRuntime,
  groundYAtX: (worldX: number) => number | null,
  moveTimings?: { startup: number; active: number; recovery: number },
  victoryPose?: { id: VictoryPoseId; frame: number },
  showcaseFrame?: number,
  defeatFrame?: number
): { footPlantedL: boolean; footPlantedR: boolean } {
  const victoryRes = victoryPose
    ? evaluateVictoryPoseWithWeapon(f, victoryPose.id, victoryPose.frame)
    : null;
  const defeatRes =
    !victoryRes && defeatFrame !== undefined && defeatFrame >= 0
      ? evaluateDefeatPoseWithWeapon(f, defeatFrame)
      : null;

  const combatOverride: CombatPoseResult | null =
    victoryRes || defeatRes
      ? null
      : showcaseFrame && showcaseFrame > 0
        ? evaluateSelectionShowcase(f, getIdleBase(f), showcaseFrame)
        : evaluateFighterCombatPose(f, getIdleBase(f), moveTimings);

  const localPose = victoryRes
    ? victoryRes.pose
    : defeatRes
      ? defeatRes.pose
      : combatOverride
        ? combatOverride.pose
        : evaluateLocalPose(f, moveTimings);

  const pose = {} as SkeletonPose;
  for (const j of ALL_JOINTS) {
    pose[j] = { ...localPose[j] };
  }

  if (combatOverride?.useTwoHandGrip) {
    const g = combatOverride.useTwoHandGrip;
    solveTwoHandedShaftGrip(pose, g.angle, g.rearX, g.rearY, g.rearZ, g.spacing);
  }

  let footPlantedL = false;
  let footPlantedR = false;

  const shouldGroundIK =
    !defeatRes &&
    f.grounded &&
    f.state !== 'AIRBORNE' &&
    f.state !== 'HITSTUN' &&
    f.state !== 'PARRY_ACTIVE' &&
    f.state !== 'KNOCKDOWN' &&
    f.state !== 'TECH_ROLL' &&
    f.state !== 'LEDGE_HANG' &&
    f.state !== 'LEDGE_CLIMB' &&
    f.state !== 'LEDGE_ROLL' &&
    f.state !== 'ATTACK_UP_LIGHT';

  if (shouldGroundIK) {
    const sinY = Math.sin(f.yawAngle);
    const lFootWorldX = f.x + pose.lFoot.x * sinY + pose.lFoot.z * Math.cos(f.yawAngle) * 0.55;
    const rFootWorldX = f.x + pose.rFoot.x * sinY + pose.rFoot.z * Math.cos(f.yawAngle) * 0.55;

    const surfL = groundYAtX(lFootWorldX) ?? f.y;
    const surfR = groundYAtX(rFootWorldX) ?? f.y;

    const targetFootLY = Math.min(0, pose.lFoot.y) + (surfL - f.y);
    const targetFootRY = Math.min(0, pose.rFoot.y) + (surfR - f.y);

    footPlantedL = pose.lFoot.y >= -2.5;
    footPlantedR = pose.rFoot.y >= -2.5;

    const ikL = solveTwoBoneIK(pose.lHip, { x: pose.lFoot.x, y: targetFootLY }, THIGH_LEN, SHIN_LEN, 1, pose.lFoot.z);
    const ikR = solveTwoBoneIK(pose.rHip, { x: pose.rFoot.x, y: targetFootRY }, THIGH_LEN, SHIN_LEN, 1, pose.rFoot.z);

    pose.lKnee = ikL.knee;
    pose.lFoot = ikL.foot;
    pose.rKnee = ikR.knee;
    pose.rFoot = ikR.foot;
  }

  const sinYaw = Math.sin(f.yawAngle);
  const cosYaw = Math.cos(f.yawAngle);

  const vibX = f.hitstopTimer > 0 && f.hitstunTimer > 0 ? (Math.random() - 0.5) * 6 : 0;
  const vibY = f.hitstopTimer > 0 && f.hitstunTimer > 0 ? (Math.random() - 0.5) * 4 : 0;

  for (const j of ALL_JOINTS) {
    const p = pose[j];
    const rx = p.x * sinYaw + p.z * cosYaw * 0.72;
    const rz = p.x * cosYaw * 0.45 - p.z * sinYaw;
    const persp = 1 + rz * 0.0028;
    f.joints[j] = {
      name: j,
      worldX: f.x + rx * persp + vibX,
      worldY: f.y + p.y * persp + vibY,
      worldZ: rz,
    };
  }

  f.ikTargetL = { x: f.joints.lFoot.worldX, y: f.joints.lFoot.worldY };
  f.ikTargetR = { x: f.joints.rFoot.worldX, y: f.joints.rFoot.worldY };

  const rHand = pose.rHand;
  const rElbow = pose.rElbow;
  const armDx = rHand.x - rElbow.x;
  const armDy = rHand.y - rElbow.y;
  const armLen = Math.hypot(armDx, armDy) || 1;
  const dirX = armDx / armLen;
  const dirY = armDy / armLen;

  let localBase: Vec3;
  let localTip: Vec3;

  const walkSway = f.state === 'WALK' ? Math.sin(f.walkPhase - 0.5) * 0.1 : 0;
  const isDashingStreak = f.state === 'DASH' && f.stateFrame <= 9;
  const wType =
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

  const isPlunge = f.state === 'ATTACK_GROUND_POUND';
  const isRecov = f.state === 'ATTACK_RECOVERY';
  const isLedgeHang = f.state === 'LEDGE_HANG' || f.state === 'LEDGE_CLIMB';
  const isKnockdown = f.state === 'KNOCKDOWN';
  const isCrouch = f.state === 'CROUCH';

  const customWeaponAngle =
    victoryRes?.weaponAngle ?? defeatRes?.weaponAngle ?? combatOverride?.weaponAngle;
  const customOffhandAngle =
    victoryRes?.offhandAngle ?? defeatRes?.offhandAngle ?? combatOverride?.offhandAngle;

  if (wType === 'sabre') {
    const bladeLen = 84;
    const idleSabreWave = Math.sin(f.stateFrame * 0.095 - 1.1) * 0.06;
    const angle =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.06
          : isLedgeHang
            ? 1.78
            : isCrouch
              ? -0.38
              : isPlunge
                ? 1.52
                : isRecov
                  ? -1.25
                  : isDashingStreak
                    ? -2.92
                    : f.state === 'IDLE'
                      ? -0.24 + idleSabreWave
                      : f.state === 'BLOCK'
                        ? -1.15
                        : f.state === 'WALK'
                          ? -0.45 + walkSway
                          : f.state === 'ATTACK_HEAVY' || f.state === 'ATTACK_SUPER' || f.state === 'ATTACK_AIR_SIDE'
                            ? 0.08
                            : Math.atan2(dirY, dirX) - 0.16;
    localBase = { x: rHand.x - Math.cos(angle) * 14, y: rHand.y - Math.sin(angle) * 14, z: rHand.z + 2 };
    localTip = { x: rHand.x + Math.cos(angle) * bladeLen, y: rHand.y + Math.sin(angle) * bladeLen, z: rHand.z + 5 };
  } else if (wType === 'scythe') {
    const staffLen = 90;
    const idleScytheWave = Math.sin(f.stateFrame * 0.052 - 1.2) * 0.04;
    const angle =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.05
          : isLedgeHang
            ? 1.84
            : isCrouch
              ? -1.42
              : isPlunge
                ? 1.55
                : isRecov
                  ? -1.3
                  : isDashingStreak
                    ? -2.85
                    : f.state === 'IDLE'
                      ? -1.78 + idleScytheWave
                      : f.state === 'BLOCK'
                        ? -1.25
                        : f.state === 'WALK'
                          ? -2.55 + walkSway
                          : Math.atan2(dirY, dirX) - 0.22;
    localBase = { x: rHand.x - Math.cos(angle) * 28, y: rHand.y - Math.sin(angle) * 28, z: rHand.z + 2 };
    localTip = { x: rHand.x + Math.cos(angle) * staffLen, y: rHand.y + Math.sin(angle) * staffLen, z: rHand.z + 5 };
  } else if (wType === 'naginata') {
    // Sleek Naginata Glaive with wind-sway tip oscillation
    const poleLen = 94;
    const naginataSway = f.state === 'IDLE' ? Math.sin(f.stateFrame * 0.082 - 1.3) * 0.055 : 0;
    const angle =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.04
          : isLedgeHang
            ? 1.82
            : isCrouch
              ? -0.44
              : isPlunge
                ? 1.54
                : isRecov
                  ? -1.28
                  : isDashingStreak
                    ? -2.96
                    : f.state === 'IDLE'
                      ? -0.35 + naginataSway
                      : f.state === 'BLOCK'
                        ? -1.2
                        : f.state === 'WALK'
                          ? -0.4 + walkSway
                          : f.state === 'ATTACK_HEAVY' || f.state === 'ATTACK_SUPER' || f.state === 'ATTACK_AIR_SIDE'
                            ? 0.04
                            : Math.atan2(dirY, dirX) - 0.14;
    localBase = { x: rHand.x - Math.cos(angle) * 38, y: rHand.y - Math.sin(angle) * 38, z: rHand.z + 2 };
    localTip = { x: rHand.x + Math.cos(angle) * poleLen, y: rHand.y + Math.sin(angle) * poleLen, z: rHand.z + 5 };
  } else if (wType === 'cards') {
    const orbit = f.stateFrame * 0.06;
    const isIdle = f.state === 'IDLE';
    const reach = isIdle ? 36 : f.state === 'ATTACK_HEAVY' || f.state === 'ATTACK_SUPER' ? 76 : 58;
    const ang =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.06
          : isLedgeHang
            ? 1.68
            : isPlunge
              ? 1.52
              : isRecov
                ? -1.4
                : isIdle
                  ? -0.35 + Math.sin(orbit) * 0.18
                  : Math.atan2(dirY, dirX);
    localBase = { x: rHand.x, y: rHand.y, z: rHand.z + 3 };
    localTip = { x: rHand.x + Math.cos(ang) * reach, y: rHand.y + Math.sin(ang) * reach, z: rHand.z + 8 };
  } else if (wType === 'gauntlets') {
    // Anchor primary astral fist cleanly onto rHand (lead punching fist)
    const fistReach = f.state === 'IDLE' ? 38 : f.state === 'ATTACK_HEAVY' || f.state === 'ATTACK_SUPER' ? 58 : 48;
    const ang =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.08
          : isLedgeHang
            ? 1.65
            : isPlunge
              ? 1.52
              : isRecov
                ? -1.42
                : f.state === 'IDLE'
                  ? -0.32
                  : Math.atan2(dirY, dirX);
    localBase = { x: rHand.x, y: rHand.y, z: rHand.z + 4 };
    localTip = { x: rHand.x + Math.cos(ang) * fistReach, y: rHand.y + Math.sin(ang) * fistReach, z: rHand.z + 10 };
  } else if (wType === 'gun') {
    const barrelLen = 78;
    const angle =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.12
          : isLedgeHang
            ? 1.72
            : isCrouch
              ? -0.1
              : isPlunge
                ? 1.5
                : isRecov
                  ? 1.35
                  : isDashingStreak
                    ? -2.85
                    : f.state === 'IDLE'
                      ? -0.06 + Math.sin(f.stateFrame * 0.068) * 0.03
                      : f.state === 'BLOCK'
                        ? -1.1
                        : f.state === 'WALK'
                          ? -0.15 + walkSway * 0.6
                          : Math.atan2(dirY, dirX);
    localBase = { x: rHand.x - Math.cos(angle) * 12, y: rHand.y - Math.sin(angle) * 12, z: rHand.z + 4 };
    localTip = { x: rHand.x + Math.cos(angle) * barrelLen, y: rHand.y + Math.sin(angle) * barrelLen, z: rHand.z + 7 };
  } else if (wType === 'sledge') {
    const maulLen = 88;
    const maulBob = f.state === 'IDLE' ? Math.sin(f.stateFrame * 0.045 - 1.0) * 0.04 : 0;
    const angle =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.06
          : isLedgeHang
            ? 1.82
            : isCrouch
              ? -0.36
              : isPlunge
                ? 1.54
                : isRecov
                  ? -1.3
                  : isDashingStreak
                    ? -2.75
                    : f.state === 'IDLE'
                      ? -0.28 + maulBob
                      : f.state === 'BLOCK'
                        ? -1.15
                        : f.state === 'WALK'
                          ? -0.34 + walkSway
                          : f.state === 'ATTACK_HEAVY' || f.state === 'ATTACK_SUPER' || f.state === 'ATTACK_AIR_SIDE'
                            ? 0.08
                            : Math.atan2(dirY, dirX) - 0.14;
    localBase = { x: rHand.x - Math.cos(angle) * 28, y: rHand.y - Math.sin(angle) * 28, z: rHand.z + 3 };
    localTip = { x: rHand.x + Math.cos(angle) * maulLen, y: rHand.y + Math.sin(angle) * maulLen, z: rHand.z + 7 };
  } else {
    const odachiLen = 98;
    const odachiBob = f.state === 'IDLE' ? Math.sin(f.stateFrame * 0.048 - 1.1) * 0.045 : 0;
    const angle =
      customWeaponAngle !== undefined
        ? customWeaponAngle
        : isKnockdown
          ? 0.05
          : isLedgeHang
            ? 1.82
            : isCrouch
              ? -2.36
              : isPlunge
                ? 1.54
                : isRecov
                  ? -1.25
                  : isDashingStreak
                    ? -2.78
                    : f.state === 'IDLE'
                      ? -2.55 + odachiBob
                      : f.state === 'BLOCK'
                        ? -1.1
                        : f.state === 'WALK'
                          ? -2.4 + walkSway
                          : f.state === 'ATTACK_HEAVY' || f.state === 'ATTACK_SUPER' || f.state === 'ATTACK_AIR_SIDE'
                            ? 0.12
                            : Math.atan2(dirY, dirX) - 0.15;
    localBase = { x: rHand.x - Math.cos(angle) * 18, y: rHand.y - Math.sin(angle) * 18, z: rHand.z + 2 };
    localTip = { x: rHand.x + Math.cos(angle) * odachiLen, y: rHand.y + Math.sin(angle) * odachiLen, z: rHand.z + 5 };
  }

  const projPoint = (p: Vec3): Vec3 => {
    const rx = p.x * sinYaw + p.z * cosYaw * 0.72;
    const rz = p.x * cosYaw * 0.45 - p.z * sinYaw;
    const persp = 1 + rz * 0.0028;
    return {
      x: f.x + rx * persp + vibX,
      y: f.y + p.y * persp + vibY,
      z: rz,
    };
  };

  let offhandBase: Vec3 | undefined;
  let offhandTip: Vec3 | undefined;
  if (wType === 'gun') {
    const lHand = pose.lHand;
    const lElbow = pose.lElbow;
    const lAngle =
      customOffhandAngle !== undefined
        ? customOffhandAngle
        : f.state === 'IDLE'
          ? 2.02 - Math.sin(f.stateFrame * 0.068) * 0.04
          : f.state === 'WALK'
            ? 1.78 - walkSway * 0.7
            : isDashingStreak
              ? -2.75
              : Math.atan2(lHand.y - lElbow.y, lHand.x - lElbow.x);
    offhandBase = { x: lHand.x - Math.cos(lAngle) * 6, y: lHand.y - Math.sin(lAngle) * 6, z: lHand.z + 2 };
    offhandTip = { x: lHand.x + Math.cos(lAngle) * 34, y: lHand.y + Math.sin(lAngle) * 34, z: lHand.z + 4 };
  } else if (wType === 'gauntlets') {
    const lHand = pose.lHand;
    const lElbow = pose.lElbow;
    const lAngle =
      customOffhandAngle !== undefined
        ? customOffhandAngle
        : Math.atan2(lHand.y - lElbow.y, lHand.x - lElbow.x);
    const lReach = f.state === 'IDLE' ? 38 : f.state === 'ATTACK_HEAVY' || f.state === 'ATTACK_SUPER' ? 58 : 48;
    offhandBase = { x: lHand.x, y: lHand.y, z: lHand.z + 4 };
    offhandTip = { x: lHand.x + Math.cos(lAngle) * lReach, y: lHand.y + Math.sin(lAngle) * lReach, z: lHand.z + 9 };
  } else if (wType === 'cards') {
    const lHand = pose.lHand;
    const lElbow = pose.lElbow;
    const lAngle =
      customOffhandAngle !== undefined
        ? customOffhandAngle
        : Math.atan2(lHand.y - lElbow.y, lHand.x - lElbow.x);
    const lReach = f.state === 'IDLE' ? 28 : 48;
    offhandBase = { x: lHand.x, y: lHand.y, z: lHand.z + 2 };
    offhandTip = { x: lHand.x + Math.cos(lAngle) * lReach, y: lHand.y + Math.sin(lAngle) * lReach, z: lHand.z + 6 };
  }

  f.weaponBase = projPoint(localBase);
  f.weaponTip = projPoint(localTip);
  f.offhandWeaponBase = offhandBase ? projPoint(offhandBase) : undefined;
  f.offhandWeaponTip = offhandTip ? projPoint(offhandTip) : undefined;

  return { footPlantedL, footPlantedR };
}

export function getFighterIdLabel(id: FighterId): string {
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
      return 'Sumi-Ronin';
  }
}
