import {
  ALL_JOINTS,
  FighterRuntime,
  JointName,
  SkeletonPose,
  Vec3,
} from './types';

export interface CombatPoseResult {
  pose: SkeletonPose;
  weaponAngle?: number;
  offhandAngle?: number;
  useTwoHandGrip?: {
    angle: number;
    rearX: number;
    rearY: number;
    rearZ: number;
    spacing: number;
  };
}

export function v3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function modPose(base: SkeletonPose, patch: Partial<Record<JointName, Vec3>>): SkeletonPose {
  const out = {} as SkeletonPose;
  for (const j of ALL_JOINTS) {
    out[j] = patch[j] ? { ...patch[j]! } : { ...base[j] };
  }
  return out;
}

export function lerpNum(a: number, b: number, t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return a + (b - a) * u;
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function easeInOutQuad(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

function lerpPoseLocal(a: SkeletonPose, b: SkeletonPose, t: number): SkeletonPose {
  const u = clamp01(t);
  const out = {} as SkeletonPose;
  for (const j of ALL_JOINTS) {
    out[j] = {
      x: a[j].x + (b[j].x - a[j].x) * u,
      y: a[j].y + (b[j].y - a[j].y) * u,
      z: a[j].z + (b[j].z - a[j].z) * u,
    };
  }
  return out;
}

export function getPhaseWindow(
  frame: number,
  timings: { startup: number; active: number; recovery: number } | undefined,
  defaults: { s: number; a: number; r: number }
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
 * Fighter #1: KUROBLADE (Sabre — Iaido Flash Ronin)
 * Low 35deg crouch, lead claw guard, razor battojutsu draws, upward swallow ascents.
 */
export function evaluateKurobladeCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-2, -36, 0),
      head: v3(10, -78, 0),
      lShoulder: v3(8, -64, -10),
      lElbow: v3(22, -62, -10),
      lHand: v3(22, -72, -3),
      rShoulder: v3(4, -64, 10),
      rElbow: v3(18, -56, 10),
      rHand: v3(24, -68, 4),
      lFoot: v3(36, 0, -10),
      rFoot: v3(-34, 0, 10),
    });
    return { pose: p, weaponAngle: -1.16 };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(2, -46, 0),
      head: v3(8, -94, 0),
      lShoulder: v3(6, -78, -10),
      lElbow: v3(20, -90, -8),
      lHand: v3(18, -108, -4),
      rShoulder: v3(2, -78, 10),
      rElbow: v3(16, -68, 10),
      rHand: v3(24, -84, 5),
      lFoot: v3(24, -6, -8),
      rFoot: v3(-16, 0, 8),
    });
    return { pose: p, weaponAngle: -1.85 };
  }

  if (f.state === 'DASH') {
    const dashPose = modPose(idle, {
      pelvis: v3(16, -28, 0),
      head: v3(48, -54, 0),
      lShoulder: v3(36, -46, -10),
      lElbow: v3(18, -40, -14),
      lHand: v3(-10, -34, -14),
      rShoulder: v3(30, -46, 10),
      rElbow: v3(4, -40, 14),
      rHand: v3(-22, -32, 15),
      lHip: v3(16, -28, -7),
      lKnee: v3(42, -18, -8),
      lFoot: v3(30, -2, -8),
      rHip: v3(8, -28, 7),
      rKnee: v3(-16, -18, 8),
      rFoot: v3(-50, -8, 8),
    });
    if (sf <= 2) {
      return { pose: lerpPoseLocal(idle, dashPose, sf / 2), weaponAngle: lerpNum(-0.24, -2.95, sf / 2) };
    }
    if (sf <= 9) {
      return { pose: dashPose, weaponAngle: -2.96 };
    }
    const u = easeInOutQuad((sf - 9) / 3);
    return { pose: lerpPoseLocal(dashPose, idle, u), weaponAngle: lerpNum(-2.96, -0.24, u) };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 4, r: 6 });
    const windup = modPose(idle, {
      pelvis: v3(0, -36, 0),
      head: v3(14, -80, 0),
      lElbow: v3(10, -58, -12),
      lHand: v3(14, -64, -10),
      rHand: v3(-14, -34, 16),
    });
    const strike = modPose(idle, {
      pelvis: v3(10, -37, 0),
      head: v3(28, -78, 0),
      lShoulder: v3(24, -63, -10),
      lElbow: v3(46, -66, -8),
      lHand: v3(66, -70, -4),
      rElbow: v3(-12, -46, 15),
      rHand: v3(-16, -34, 16),
      lFoot: v3(46, 0, -10),
    });
    const pose =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, windup, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(windup, strike, easeOutCubic(Math.min(1, w.tPhase * 2.2)))
          : lerpPoseLocal(strike, idle, easeInOutQuad(w.tPhase));
    return { pose, weaponAngle: -0.35 };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 4, r: 7 });
    const windup = modPose(idle, {
      pelvis: v3(2, -37, 0),
      head: v3(16, -80, 0),
      lElbow: v3(-4, -56, -12),
      lHand: v3(-14, -48, -12),
      rShoulder: v3(10, -64, 10),
      rElbow: v3(-12, -70, 14),
      rHand: v3(-22, -62, 14),
    });
    const strike = modPose(idle, {
      pelvis: v3(12, -38, 0),
      head: v3(26, -79, 0),
      lElbow: v3(-6, -54, -14),
      lHand: v3(-22, -46, -14),
      rShoulder: v3(20, -64, 10),
      rElbow: v3(40, -62, 6),
      rHand: v3(60, -64, 2),
      lFoot: v3(46, 0, -9),
      rFoot: v3(-38, 0, 9),
    });
    if (w.phase === 'STARTUP') {
      return {
        pose: lerpPoseLocal(idle, windup, easeOutCubic(w.tPhase)),
        weaponAngle: lerpNum(-0.35, -2.35, easeOutCubic(w.tPhase)),
      };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return {
        pose: lerpPoseLocal(windup, strike, Math.min(1, k * 1.4)),
        weaponAngle: lerpNum(-2.35, 0.22, k),
      };
    }
    return {
      pose: lerpPoseLocal(strike, idle, easeInOutQuad(w.tPhase)),
      weaponAngle: lerpNum(0.22, -0.24, easeInOutQuad(w.tPhase)),
    };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 11 });
    const windup = modPose(idle, {
      pelvis: v3(-4, -29, 0),
      head: v3(12, -68, 0),
      lElbow: v3(24, -50, -12),
      lHand: v3(26, -38, -10),
      rElbow: v3(-14, -36, 14),
      rHand: v3(-12, -22, 14),
      lFoot: v3(38, 0, -10),
      rFoot: v3(-42, 0, 10),
    });
    const strike = modPose(idle, {
      pelvis: v3(10, -48, 0),
      head: v3(16, -98, 0),
      lElbow: v3(-8, -68, -14),
      lHand: v3(-22, -56, -14),
      rShoulder: v3(14, -80, 10),
      rElbow: v3(30, -98, 6),
      rHand: v3(44, -120, 2),
      lFoot: v3(36, -6, -8),
      rFoot: v3(-34, -2, 8),
    });
    if (w.phase === 'STARTUP') {
      return {
        pose: lerpPoseLocal(idle, windup, easeOutCubic(w.tPhase)),
        weaponAngle: lerpNum(0.22, 1.02, easeOutCubic(w.tPhase)),
      };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return {
        pose: lerpPoseLocal(windup, strike, Math.min(1, k * 1.35)),
        weaponAngle: lerpNum(1.02, -1.24, k),
      };
    }
    return {
      pose: lerpPoseLocal(strike, idle, easeInOutQuad(w.tPhase)),
      weaponAngle: lerpNum(-1.24, -0.24, easeInOutQuad(w.tPhase)),
    };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const coil = modPose(idle, {
      pelvis: v3(-2, -32, 0),
      head: v3(8, -74, 0),
      lKnee: v3(22, -22, -10),
      lFoot: v3(18, 0, -10),
      rHand: v3(-14, -34, 15),
    });
    const kick = modPose(idle, {
      pelvis: v3(0, -47, 0),
      head: v3(-10, -96, 0),
      lElbow: v3(-14, -66, -12),
      lHand: v3(-24, -52, -12),
      rElbow: v3(-14, -64, 12),
      rHand: v3(-26, -50, 12),
      lHip: v3(4, -47, -7),
      lKnee: v3(26, -76, -6),
      lFoot: v3(44, -108, -4),
      rFoot: v3(-18, 0, 7),
    });
    const pose =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, coil, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(coil, kick, easeOutCubic(Math.min(1, w.tPhase * 1.6)))
          : lerpPoseLocal(kick, idle, easeInOutQuad(w.tPhase));
    return { pose, weaponAngle: -2.45 };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const coil = modPose(idle, {
      pelvis: v3(4, -27, 0),
      head: v3(20, -60, 0),
      rElbow: v3(-8, -32, 15),
      rHand: v3(-14, -22, 16),
    });
    const scoop = modPose(idle, {
      pelvis: v3(14, -26, 0),
      head: v3(36, -56, 0),
      lShoulder: v3(30, -48, -10),
      lElbow: v3(8, -44, -14),
      lHand: v3(-14, -42, -14),
      rShoulder: v3(32, -48, 10),
      rElbow: v3(50, -34, 6),
      rHand: v3(66, -24, 4),
      lFoot: v3(46, 0, -8),
      rFoot: v3(-54, 0, 8),
    });
    if (w.phase === 'STARTUP') {
      return {
        pose: lerpPoseLocal(idle, coil, easeOutCubic(w.tPhase)),
        weaponAngle: lerpNum(-0.24, 1.0, easeOutCubic(w.tPhase)),
      };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return {
        pose: lerpPoseLocal(coil, scoop, Math.min(1, k * 1.4)),
        weaponAngle: lerpNum(0.95, -0.18, k),
      };
    }
    return {
      pose: lerpPoseLocal(scoop, idle, easeInOutQuad(w.tPhase)),
      weaponAngle: lerpNum(-0.18, -0.24, easeInOutQuad(w.tPhase)),
    };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 6, r: 7 });
    const tuck = modPose(idle, {
      pelvis: v3(0, -46, 0),
      head: v3(6, -86, 0),
      lHand: v3(-12, -52, -10),
      rHand: v3(18, -56, 12),
      lKnee: v3(18, -34, -8),
      lFoot: v3(10, -18, -8),
      rKnee: v3(-16, -34, 8),
      rFoot: v3(-10, -18, 8),
    });
    const spin = modPose(tuck, {
      lShoulder: v3(6, -72, -11),
      lElbow: v3(-18, -68, -14),
      lHand: v3(-38, -64, -14),
      rShoulder: v3(8, -72, 11),
      rElbow: v3(32, -68, 10),
      rHand: v3(54, -64, 6),
    });
    if (w.phase === 'STARTUP') {
      return { pose: lerpPoseLocal(tuck, spin, w.tPhase), weaponAngle: lerpNum(-0.6, 0.08, w.tPhase) };
    }
    if (w.phase === 'ACTIVE') {
      return { pose: spin, weaponAngle: 0.08 + w.tPhase * 0.45 };
    }
    return { pose: lerpPoseLocal(spin, tuck, easeInOutQuad(w.tPhase)), weaponAngle: 0.25 };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const windup = modPose(idle, {
      pelvis: v3(2, -48, 0),
      head: v3(10, -94, 0),
      lHand: v3(20, -68, -10),
      rShoulder: v3(4, -78, 10),
      rElbow: v3(-8, -98, 10),
      rHand: v3(-18, -116, 4),
      lKnee: v3(24, -44, -8),
      lFoot: v3(12, -20, -8),
      rKnee: v3(-18, -32, 8),
      rFoot: v3(-26, -12, 8),
    });
    const slash = modPose(windup, {
      head: v3(22, -88, 0),
      lHand: v3(-18, -56, -12),
      rShoulder: v3(14, -76, 10),
      rElbow: v3(38, -70, 6),
      rHand: v3(58, -58, 2),
    });
    if (w.phase === 'STARTUP') {
      return { pose: windup, weaponAngle: lerpNum(-0.5, -1.85, easeOutCubic(w.tPhase)) };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return { pose: lerpPoseLocal(windup, slash, k), weaponAngle: lerpNum(-1.85, 0.52, k) };
    }
    return { pose: lerpPoseLocal(slash, windup, easeInOutQuad(w.tPhase)), weaponAngle: 0.3 };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const coil = modPose(idle, {
      pelvis: v3(4, -46, 0),
      head: v3(16, -86, 0),
      lElbow: v3(-10, -76, -12),
      lHand: v3(-20, -88, -10),
      rElbow: v3(4, -78, 12),
      rHand: v3(12, -92, 8),
      lKnee: v3(20, -40, -8),
      lFoot: v3(8, -16, -8),
      rKnee: v3(-16, -34, 8),
      rFoot: v3(-22, -10, 8),
    });
    const plunge = modPose(coil, {
      head: v3(28, -76, 0),
      lHand: v3(-18, -80, -12),
      rShoulder: v3(18, -68, 10),
      rElbow: v3(32, -46, 8),
      rHand: v3(42, -24, 5),
      lFoot: v3(20, -10, -8),
      rFoot: v3(-34, -20, 8),
    });
    if (w.phase === 'STARTUP') {
      return { pose: coil, weaponAngle: lerpNum(-0.4, -1.25, w.tPhase) };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return { pose: lerpPoseLocal(coil, plunge, k), weaponAngle: lerpNum(0.35, 1.08, k) };
    }
    return { pose: lerpPoseLocal(plunge, coil, easeInOutQuad(w.tPhase)), weaponAngle: 0.7 };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 9, r: 10 });
    const crouch = modPose(idle, {
      pelvis: v3(2, -42, 0),
      head: v3(10, -84, 0),
      rHand: v3(16, -54, 10),
    });
    const ascend = modPose(idle, {
      pelvis: v3(4, -52, 0),
      head: v3(6, -102, 0),
      lShoulder: v3(4, -84, -10),
      lElbow: v3(-8, -72, -12),
      lHand: v3(-16, -58, -12),
      rShoulder: v3(6, -84, 10),
      rElbow: v3(16, -106, 6),
      rHand: v3(20, -126, 2),
      lKnee: v3(22, -62, -7),
      lFoot: v3(14, -26, -7),
      rKnee: v3(-8, -28, 7),
      rFoot: v3(-14, -2, 7),
    });
    if (w.phase === 'STARTUP') {
      return { pose: lerpPoseLocal(idle, crouch, w.tPhase), weaponAngle: lerpNum(-0.3, -1.1, w.tPhase) };
    }
    if (w.phase === 'ACTIVE') {
      return { pose: ascend, weaponAngle: -1.48 };
    }
    return { pose: lerpPoseLocal(ascend, crouch, easeInOutQuad(w.tPhase)), weaponAngle: -1.15 };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const w = getPhaseWindow(sf, timings, { s: 7, a: 18, r: 11 });
    const flip = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(8, -94, 0),
      lHand: v3(14, -92, -6),
      rHand: v3(18, -90, 6),
    });
    const plunge = modPose(idle, {
      pelvis: v3(0, -46, 0),
      head: v3(10, -92, 0),
      lShoulder: v3(6, -76, -10),
      lElbow: v3(12, -56, -10),
      lHand: v3(14, -36, -4),
      rShoulder: v3(4, -76, 10),
      rElbow: v3(10, -54, 10),
      rHand: v3(14, -32, 4),
      lKnee: v3(18, -32, -8),
      lFoot: v3(10, -10, -8),
      rKnee: v3(-14, -32, 8),
      rFoot: v3(-8, -10, 8),
    });
    if (w.phase === 'STARTUP') {
      return { pose: lerpPoseLocal(flip, plunge, w.tPhase), weaponAngle: lerpNum(-1.5, 1.54, w.tPhase) };
    }
    if (w.phase === 'ACTIVE') {
      return { pose: plunge, weaponAngle: 1.54 };
    }
    return { pose: lerpPoseLocal(plunge, idle, easeInOutQuad(w.tPhase)), weaponAngle: lerpNum(1.54, -0.24, w.tPhase) };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 6, r: 13 });
    // Iconic low sheathed battojutsu stance during startup -> supersonic flash lunge!
    const iaidoCoil = modPose(idle, {
      pelvis: v3(-8, -28, 0),
      head: v3(22, -60, 0),
      lShoulder: v3(14, -50, -10),
      lElbow: v3(0, -44, -12),
      lHand: v3(-10, -34, -8),
      rShoulder: v3(10, -50, 10),
      rElbow: v3(-6, -40, 13),
      rHand: v3(-12, -32, 14),
      lFoot: v3(44, 0, -10),
      rFoot: v3(-44, 0, 10),
    });
    const iaidoLunge = modPose(idle, {
      pelvis: v3(18, -33, 0),
      head: v3(44, -66, 0),
      lShoulder: v3(34, -56, -10),
      lElbow: v3(8, -50, -14),
      lHand: v3(-22, -46, -15),
      rShoulder: v3(38, -56, 10),
      rElbow: v3(58, -52, 6),
      rHand: v3(76, -50, 2),
      lKnee: v3(44, -20, -8),
      lFoot: v3(38, 0, -8),
      rKnee: v3(-20, -18, 8),
      rFoot: v3(-54, 0, 8),
    });
    if (w.phase === 'STARTUP') {
      const k = easeOutCubic(Math.min(1, w.tPhase * 1.25));
      return { pose: lerpPoseLocal(idle, iaidoCoil, k), weaponAngle: -2.92 };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return {
        pose: lerpPoseLocal(iaidoCoil, iaidoLunge, Math.min(1, k * 1.45)),
        weaponAngle: lerpNum(-2.65, 0.05, k),
      };
    }
    return {
      pose: lerpPoseLocal(iaidoLunge, idle, easeInOutQuad(w.tPhase)),
      weaponAngle: lerpNum(0.05, -0.24, easeInOutQuad(w.tPhase)),
    };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 6, r: 14 });
    const coil = modPose(idle, {
      pelvis: v3(-4, -28, 0),
      head: v3(12, -66, 0),
      rElbow: v3(-12, -34, 14),
      rHand: v3(-16, -22, 14),
    });
    const upper = modPose(idle, {
      pelvis: v3(6, -52, 0),
      head: v3(2, -104, 0),
      lHand: v3(-22, -56, -14),
      rShoulder: v3(8, -84, 10),
      rElbow: v3(22, -104, 6),
      rHand: v3(30, -126, 2),
      lFoot: v3(26, -8, -8),
      rFoot: v3(-28, 0, 8),
    });
    if (w.phase === 'STARTUP') {
      return { pose: lerpPoseLocal(idle, coil, easeOutCubic(w.tPhase)), weaponAngle: lerpNum(-0.24, 0.92, w.tPhase) };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return { pose: lerpPoseLocal(coil, upper, k), weaponAngle: lerpNum(0.92, -1.42, k) };
    }
    return { pose: lerpPoseLocal(upper, idle, easeInOutQuad(w.tPhase)), weaponAngle: lerpNum(-1.42, -0.24, w.tPhase) };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 10, a: 6, r: 13 });
    const windup = modPose(idle, {
      pelvis: v3(-4, -44, 0),
      head: v3(6, -90, 0),
      lElbow: v3(-10, -96, -8),
      lHand: v3(-14, -116, -2),
      rElbow: v3(-14, -96, 8),
      rHand: v3(-14, -116, 4),
    });
    const slam = modPose(idle, {
      pelvis: v3(14, -26, 0),
      head: v3(34, -56, 0),
      lElbow: v3(28, -42, -8),
      lHand: v3(40, -24, -4),
      rShoulder: v3(30, -48, 10),
      rElbow: v3(46, -34, 6),
      rHand: v3(58, -16, 4),
      lFoot: v3(46, 0, -9),
      rFoot: v3(-50, 0, 9),
    });
    if (w.phase === 'STARTUP') {
      return { pose: lerpPoseLocal(idle, windup, easeOutCubic(w.tPhase)), weaponAngle: lerpNum(-0.24, -2.1, w.tPhase) };
    }
    if (w.phase === 'ACTIVE') {
      const k = easeOutCubic(w.tPhase);
      return { pose: lerpPoseLocal(windup, slam, k), weaponAngle: lerpNum(-2.1, 0.94, k) };
    }
    return { pose: lerpPoseLocal(slam, idle, easeInOutQuad(w.tPhase)), weaponAngle: lerpNum(0.94, -0.24, w.tPhase) };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 8, r: 12 });
    const crouch = modPose(idle, {
      pelvis: v3(0, -30, 0),
      head: v3(14, -68, 0),
      rHand: v3(-16, -30, 15),
    });
    const whirl = modPose(idle, {
      pelvis: v3(6, -42, 0),
      head: v3(14, -88, 0),
      lShoulder: v3(8, -70, -12),
      lElbow: v3(-18, -68, -14),
      lHand: v3(-38, -64, -14),
      rShoulder: v3(12, -70, 12),
      rElbow: v3(36, -68, 8),
      rHand: v3(58, -64, 4),
    });
    if (w.phase === 'STARTUP') {
      return { pose: lerpPoseLocal(idle, crouch, w.tPhase), weaponAngle: -2.85 };
    }
    if (w.phase === 'ACTIVE') {
      return { pose: whirl, weaponAngle: -0.05 + Math.sin(w.tPhase * Math.PI) * 0.25 };
    }
    return { pose: lerpPoseLocal(whirl, idle, easeInOutQuad(w.tPhase)), weaponAngle: -0.24 };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 4, r: 12 });
    const reach = modPose(idle, {
      pelvis: v3(12, -37, 0),
      head: v3(28, -76, 0),
      lShoulder: v3(26, -62, -10),
      lElbow: v3(46, -62, -8),
      lHand: v3(64, -66, -4),
      rShoulder: v3(20, -62, 10),
      rElbow: v3(6, -54, 12),
      rHand: v3(32, -58, 8),
    });
    const pose =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, reach, w.tPhase)
        : w.phase === 'ACTIVE'
          ? reach
          : lerpPoseLocal(reach, idle, easeInOutQuad(w.tPhase));
    return { pose, weaponAngle: -2.5 };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 24, r: 18 });
    const kneelFocus = modPose(idle, {
      pelvis: v3(-8, -25, 0),
      head: v3(20, -56, 0),
      lShoulder: v3(12, -46, -10),
      lElbow: v3(-2, -40, -12),
      lHand: v3(-12, -32, -8),
      rShoulder: v3(8, -46, 10),
      rElbow: v3(-8, -38, 12),
      rHand: v3(-14, -30, 14),
      lFoot: v3(42, 0, -10),
      rFoot: v3(-44, 0, 10),
    });
    const blitzSlash1 = modPose(idle, {
      pelvis: v3(18, -32, 0),
      head: v3(44, -64, 0),
      lHand: v3(-26, -44, -14),
      rShoulder: v3(38, -56, 10),
      rElbow: v3(58, -54, 6),
      rHand: v3(78, -52, 2),
      lFoot: v3(40, 0, -8),
      rFoot: v3(-54, -4, 8),
    });
    const blitzSlash2 = modPose(idle, {
      pelvis: v3(14, -44, 0),
      head: v3(28, -84, 0),
      lHand: v3(-24, -60, -14),
      rShoulder: v3(28, -70, 10),
      rElbow: v3(44, -88, 6),
      rHand: v3(60, -108, 2),
      lFoot: v3(38, -4, -8),
      rFoot: v3(-46, 0, 8),
    });
    const blitzCross3 = modPose(idle, {
      pelvis: v3(20, -34, 0),
      head: v3(46, -66, 0),
      lShoulder: v3(36, -56, -10),
      lElbow: v3(8, -50, -15),
      lHand: v3(-28, -44, -16),
      rShoulder: v3(40, -56, 10),
      rElbow: v3(60, -48, 6),
      rHand: v3(80, -42, 2),
      lFoot: v3(44, 0, -8),
      rFoot: v3(-56, 0, 8),
    });
    const zanshinSheath = modPose(idle, {
      pelvis: v3(6, -34, 0),
      head: v3(18, -78, 0),
      lShoulder: v3(14, -62, -10),
      lElbow: v3(2, -52, -12),
      lHand: v3(-8, -40, -8),
      rShoulder: v3(10, -62, 10),
      rElbow: v3(-12, -46, 14),
      rHand: v3(-10, -35, 14),
      lFoot: v3(44, 0, -10),
      rFoot: v3(-42, 0, 10),
    });
    if (w.phase === 'STARTUP') {
      return { pose: lerpPoseLocal(idle, kneelFocus, easeOutCubic(w.tPhase)), weaponAngle: -2.95 };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.28) {
        const sub = w.tPhase / 0.28;
        return {
          pose: lerpPoseLocal(kneelFocus, blitzSlash1, easeOutCubic(sub)),
          weaponAngle: lerpNum(-2.75, 0.14, easeOutCubic(sub)),
        };
      }
      if (w.tPhase < 0.56) {
        const sub = (w.tPhase - 0.28) / 0.28;
        return {
          pose: lerpPoseLocal(blitzSlash1, blitzSlash2, easeOutCubic(sub)),
          weaponAngle: lerpNum(0.32, -1.28, easeOutCubic(sub)),
        };
      }
      if (w.tPhase < 0.82) {
        const sub = (w.tPhase - 0.56) / 0.26;
        return {
          pose: lerpPoseLocal(blitzSlash2, blitzCross3, easeOutCubic(sub)),
          weaponAngle: lerpNum(-1.55, 0.22, easeOutCubic(sub)),
        };
      }
      const sub = (w.tPhase - 0.82) / 0.18;
      return {
        pose: lerpPoseLocal(blitzCross3, zanshinSheath, easeOutCubic(sub)),
        weaponAngle: lerpNum(0.22, -2.65, easeOutCubic(sub)),
      };
    }
    return {
      pose: lerpPoseLocal(zanshinSheath, idle, easeInOutQuad(w.tPhase)),
      weaponAngle: lerpNum(-2.65, -0.24, easeInOutQuad(w.tPhase)),
    };
  }

  return null;
}

/**
 * Fighter #2: ONIKAZE (Naginata — Agile Gale-Spear Lancer)
 * Two-handed polearm shaft IK keeping both wrists locked along the glaive axis.
 */
export function evaluateOnikazeCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'IDLE') {
    const bob = Math.sin(sf * 0.082) * 2.6;
    const sway = Math.cos(sf * 0.041) * 2.8;
    const p = modPose(idle, {
      pelvis: v3(idle.pelvis.x + sway * 0.5, idle.pelvis.y + bob * 0.5, 0),
      head: v3(idle.head.x + sway, idle.head.y + Math.sin(sf * 0.082 - 1.1) * 2.2, 0),
      lShoulder: v3(idle.lShoulder.x + sway * 0.7, idle.lShoulder.y + bob * 0.75, -10),
      rShoulder: v3(idle.rShoulder.x + sway * 0.7, idle.rShoulder.y + bob * 0.75, 10),
    });
    const ang = -0.34 + Math.sin(sf * 0.082 - 1.3) * 0.055;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 8 + sway * 0.7, rearY: -62 + bob * 0.7, rearZ: 12, spacing: 26 },
    };
  }

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-2, -41, 0),
      head: v3(6, -88, 0),
      lShoulder: v3(6, -73, -10),
      rShoulder: v3(2, -73, 10),
      lFoot: v3(36, 0, -9),
      rFoot: v3(-34, 0, 9),
    });
    const ang = -1.22;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 18, rearY: -54, rearZ: 10, spacing: 24 },
    };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(2, -52, 0),
      head: v3(4, -102, 0),
      lFoot: v3(18, -16, -8),
      rFoot: v3(-8, 0, 8),
    });
    const ang = -0.82;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: -66, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'DASH') {
    const dashPose = modPose(idle, {
      pelvis: v3(14, -36, 0),
      head: v3(38, -74, 0),
      lShoulder: v3(28, -62, -10),
      rShoulder: v3(22, -62, 10),
      lKnee: v3(38, -22, -8),
      lFoot: v3(26, -4, -8),
      rKnee: v3(-16, -22, 8),
      rFoot: v3(-48, -10, 8),
    });
    const ang = sf <= 2 ? lerpNum(-0.34, -2.92, sf / 2) : sf <= 9 ? -2.96 : lerpNum(-2.96, -0.34, (sf - 9) / 3);
    const p = sf <= 2 ? lerpPoseLocal(idle, dashPose, sf / 2) : sf <= 9 ? dashPose : lerpPoseLocal(dashPose, idle, (sf - 9) / 3);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: p.rShoulder.x - 4, rearY: p.rShoulder.y + 16, rearZ: 12, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 4, r: 5 });
    const windup = modPose(idle, { pelvis: v3(-2, -45, 0), head: v3(8, -94, 0) });
    const strike = modPose(idle, {
      pelvis: v3(10, -45, 0),
      head: v3(22, -92, 0),
      lShoulder: v3(20, -76, -10),
      rShoulder: v3(16, -76, 10),
      lFoot: v3(44, 0, -9),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 2.0)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, windup, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(windup, strike, t) : lerpPoseLocal(strike, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.34, -0.18, t) : w.phase === 'ACTIVE' ? lerpNum(-0.18, -0.04, t) : lerpNum(-0.04, -0.34, t);
    const rx = w.phase === 'STARTUP' ? lerpNum(8, -6, t) : w.phase === 'ACTIVE' ? lerpNum(-6, 30, t) : lerpNum(30, 8, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: -64, rearZ: 12, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 4, r: 7 });
    const windup = modPose(idle, { pelvis: v3(-4, -44, 0), head: v3(10, -92, 0) });
    const strike = modPose(idle, {
      pelvis: v3(14, -43, 0),
      head: v3(28, -88, 0),
      lShoulder: v3(24, -74, -10),
      rShoulder: v3(20, -74, 10),
      lFoot: v3(46, 0, -9),
      rFoot: v3(-38, 0, 9),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.8)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, windup, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(windup, strike, t) : lerpPoseLocal(strike, idle, t);
    const ang = w.phase === 'STARTUP' ? -0.14 : w.phase === 'ACTIVE' ? 0.02 : lerpNum(0.02, -0.34, t);
    const rx = w.phase === 'STARTUP' ? lerpNum(8, -12, t) : w.phase === 'ACTIVE' ? lerpNum(-12, 34, t) : lerpNum(34, 8, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: -66, rearZ: 10, spacing: 25 },
    };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 10 });
    const windup = modPose(idle, { pelvis: v3(-2, -36, 0), head: v3(10, -80, 0), lFoot: v3(40, 0, -9) });
    const vault = modPose(idle, {
      pelvis: v3(10, -52, 0),
      head: v3(14, -104, 0),
      lShoulder: v3(14, -84, -10),
      rShoulder: v3(10, -84, 10),
      lFoot: v3(32, -8, -8),
      rFoot: v3(-30, -2, 8),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, windup, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(windup, vault, t) : lerpPoseLocal(vault, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.34, 0.72, t) : w.phase === 'ACTIVE' ? lerpNum(0.72, -1.08, t) : lerpNum(-1.08, -0.34, t);
    const rx = w.phase === 'ACTIVE' ? lerpNum(4, 24, t) : 10;
    const ry = w.phase === 'ACTIVE' ? lerpNum(-44, -84, t) : -56;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: ry, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const coil = modPose(idle, { pelvis: v3(-2, -38, 0), head: v3(6, -84, 0) });
    const kick = modPose(idle, {
      pelvis: v3(0, -50, 0),
      head: v3(-8, -98, 0),
      lHip: v3(4, -50, -7),
      lKnee: v3(26, -78, -6),
      lFoot: v3(48, -110, -4),
      rFoot: v3(-16, 0, 7),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, w.tPhase) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, kick, easeOutCubic(w.tPhase)) : lerpPoseLocal(kick, idle, easeInOutQuad(w.tPhase));
    const ang = -1.52;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: -8, rearY: -50, rearZ: 12, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const low = modPose(idle, {
      pelvis: v3(12, -31, 0),
      head: v3(30, -68, 0),
      lShoulder: v3(24, -56, -10),
      rShoulder: v3(20, -56, 10),
      lFoot: v3(44, 0, -9),
      rFoot: v3(-48, 0, 9),
    });
    const t = w.phase === 'STARTUP' ? w.tPhase : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, low, t) : w.phase === 'ACTIVE' ? low : lerpPoseLocal(low, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.34, 0.55, t) : w.phase === 'ACTIVE' ? lerpNum(0.55, -0.22, t) : lerpNum(-0.22, -0.34, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: -36, rearZ: 10, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 6, r: 7 });
    const spinPose = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(6, -94, 0),
      lKnee: v3(20, -34, -8),
      lFoot: v3(10, -14, -8),
      rKnee: v3(-16, -34, 8),
      rFoot: v3(-10, -14, 8),
    });
    const ang = w.phase === 'ACTIVE' ? -0.08 + w.tPhase * 0.28 : -0.2;
    return {
      pose: spinPose,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: -8, rearY: -66, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const coil = modPose(idle, { pelvis: v3(-2, -48, 0), head: v3(8, -96, 0), lFoot: v3(18, -18, -8), rFoot: v3(-20, -12, 8) });
    const thrust = modPose(coil, { pelvis: v3(12, -46, 0), head: v3(26, -88, 0), lShoulder: v3(22, -74, -10), rShoulder: v3(18, -74, 10) });
    const t = w.phase === 'STARTUP' ? w.tPhase : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? coil : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, thrust, t) : lerpPoseLocal(thrust, coil, t);
    const ang = w.phase === 'ACTIVE' ? 0.04 : -0.25;
    const rx = w.phase === 'ACTIVE' ? lerpNum(-10, 32, t) : -6;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: -66, rearZ: 10, spacing: 25 },
    };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const dive = modPose(idle, {
      pelvis: v3(6, -48, 0),
      head: v3(24, -84, 0),
      lShoulder: v3(18, -70, -10),
      rShoulder: v3(14, -70, 10),
      lKnee: v3(20, -34, -8),
      lFoot: v3(10, -12, -8),
      rFoot: v3(-28, -18, 8),
    });
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.4, 0.95, w.tPhase) : w.phase === 'ACTIVE' ? 1.02 : lerpNum(1.02, 0.3, w.tPhase);
    return {
      pose: dive,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: -56, rearZ: 10, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 10, r: 9 });
    const heli = modPose(idle, {
      pelvis: v3(4, -52, 0),
      head: v3(8, -104, 0),
      lShoulder: v3(6, -86, -10),
      rShoulder: v3(4, -86, 10),
      lKnee: v3(24, -62, -7),
      lFoot: v3(16, -26, -7),
      rFoot: v3(-12, -2, 7),
    });
    const ang = w.phase === 'ACTIVE' ? -1.42 + Math.sin(w.tPhase * Math.PI * 3) * 0.25 : -1.25;
    return {
      pose: heli,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 6, rearY: -88, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const plunge = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(8, -96, 0),
      lShoulder: v3(6, -78, -10),
      rShoulder: v3(2, -78, 10),
      lKnee: v3(18, -32, -8),
      lFoot: v3(10, -10, -8),
      rKnee: v3(-14, -32, 8),
      rFoot: v3(-8, -10, 8),
    });
    return {
      pose: plunge,
      weaponAngle: 1.54,
      useTwoHandGrip: { angle: 1.54, rearX: 8, rearY: -62, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 6, r: 12 });
    const coil = modPose(idle, {
      pelvis: v3(-8, -38, 0),
      head: v3(12, -82, 0),
      lShoulder: v3(6, -68, -10),
      rShoulder: v3(2, -68, 10),
      lFoot: v3(42, 0, -9),
      rFoot: v3(-40, 0, 9),
    });
    const impale = modPose(idle, {
      pelvis: v3(16, -39, 0),
      head: v3(36, -78, 0),
      lShoulder: v3(30, -66, -10),
      rShoulder: v3(26, -66, 10),
      lFoot: v3(48, 0, -8),
      rFoot: v3(-52, 0, 8),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.6)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, impale, t) : lerpPoseLocal(impale, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.34, -0.05, t) : w.phase === 'ACTIVE' ? 0.02 : lerpNum(0.02, -0.34, t);
    const rx = w.phase === 'STARTUP' ? lerpNum(8, -16, t) : w.phase === 'ACTIVE' ? lerpNum(-16, 40, t) : lerpNum(40, 8, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: -60, rearZ: 10, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 6, r: 13 });
    const crouch = modPose(idle, { pelvis: v3(-2, -34, 0), head: v3(8, -78, 0) });
    const soar = modPose(idle, { pelvis: v3(4, -54, 0), head: v3(2, -106, 0), lFoot: v3(24, -8, -8), rFoot: v3(-24, 0, 8) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, crouch, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(crouch, soar, t) : lerpPoseLocal(soar, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.34, -1.35, t) : w.phase === 'ACTIVE' ? -1.48 : lerpNum(-1.48, -0.34, t);
    const ry = w.phase === 'ACTIVE' ? lerpNum(-54, -96, t) : -64;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: ry, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 6, r: 12 });
    const raise = modPose(idle, { pelvis: v3(-4, -48, 0), head: v3(6, -98, 0) });
    const slam = modPose(idle, { pelvis: v3(12, -32, 0), head: v3(30, -66, 0), lFoot: v3(44, 0, -9), rFoot: v3(-48, 0, 9) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, raise, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(raise, slam, t) : lerpPoseLocal(slam, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.34, -1.85, t) : w.phase === 'ACTIVE' ? lerpNum(-1.85, 0.78, t) : lerpNum(0.78, -0.34, t);
    const ry = w.phase === 'STARTUP' ? -92 : w.phase === 'ACTIVE' ? lerpNum(-92, -38, t) : -56;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: ry, rearZ: 8, spacing: 25 },
    };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 7, a: 8, r: 12 });
    const p = modPose(idle, {
      pelvis: v3(8, -42, 0),
      head: v3(16, -88, 0),
      lShoulder: v3(14, -74, -10),
      rShoulder: v3(10, -74, 10),
    });
    const ang = w.phase === 'ACTIVE' ? -0.1 + Math.sin(w.tPhase * Math.PI * 2) * 0.35 : -0.35;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: -6, rearY: -64, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 4, r: 11 });
    const lunge = modPose(idle, {
      pelvis: v3(12, -42, 0),
      head: v3(26, -86, 0),
      lShoulder: v3(22, -70, -10),
      rShoulder: v3(18, -70, 10),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, lunge, w.tPhase) : w.phase === 'ACTIVE' ? lunge : lerpPoseLocal(lunge, idle, easeInOutQuad(w.tPhase));
    return {
      pose: p,
      weaponAngle: -0.95,
      useTwoHandGrip: { angle: -0.95, rearX: 18, rearY: -62, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 10, a: 26, r: 17 });
    const coil = modPose(idle, {
      pelvis: v3(-8, -34, 0),
      head: v3(14, -78, 0),
      lFoot: v3(40, 0, -9),
      rFoot: v3(-42, 0, 9),
    });
    const barrage = modPose(idle, {
      pelvis: v3(16, -42, 0),
      head: v3(32, -84, 0),
      lShoulder: v3(28, -70, -10),
      rShoulder: v3(24, -70, 10),
      lFoot: v3(46, 0, -8),
      rFoot: v3(-50, 0, 8),
    });
    const skySkewer = modPose(idle, {
      pelvis: v3(10, -56, 0),
      head: v3(16, -106, 0),
      lShoulder: v3(18, -88, -10),
      rShoulder: v3(14, -88, 10),
      lKnee: v3(30, -44, -8),
      lFoot: v3(20, -18, -8),
      rFoot: v3(-26, -6, 8),
    });
    if (w.phase === 'STARTUP') {
      const t = easeOutCubic(w.tPhase);
      const ang = lerpNum(-0.34, -0.06, t);
      return {
        pose: lerpPoseLocal(idle, coil, t),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: lerpNum(8, -18, t), rearY: -60, rearZ: 10, spacing: 24 },
      };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.42) {
        const sub = w.tPhase / 0.42;
        const thrustOsc = Math.sin(sub * Math.PI * 3);
        const ang = lerpNum(-0.08, 0.08, sub) + thrustOsc * 0.14;
        const rx = 24 + thrustOsc * 14;
        return {
          pose: lerpPoseLocal(coil, barrage, Math.min(1, sub * 1.8)),
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: rx, rearY: -64, rearZ: 8, spacing: 25 },
        };
      }
      if (w.tPhase < 0.74) {
        const sub = (w.tPhase - 0.42) / 0.32;
        const ang = lerpNum(0.08, -2.55, easeOutCubic(sub));
        return {
          pose: barrage,
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: 18, rearY: lerpNum(-64, -76, sub), rearZ: 8, spacing: 25 },
        };
      }
      const sub = (w.tPhase - 0.74) / 0.26;
      const ang = lerpNum(-2.55, -1.08, easeOutCubic(sub));
      return {
        pose: lerpPoseLocal(barrage, skySkewer, easeOutCubic(sub)),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: lerpNum(18, 28, sub), rearY: lerpNum(-64, -84, sub), rearZ: 8, spacing: 25 },
      };
    }
    const t = easeInOutQuad(w.tPhase);
    const ang = lerpNum(-1.08, -0.34, t);
    return {
      pose: lerpPoseLocal(skySkewer, idle, t),
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: lerpNum(28, 8, t), rearY: lerpNum(-84, -62, t), rearZ: 10, spacing: 26 },
    };
  }

  return null;
}

/**
 * Fighter #3: KAGERO (Odachi — Iron Colossus)
 * Wide grounded sumo footing, shouldered colossal blade, seismic two-handed cleaves.
 */
export function evaluateKageroCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'IDLE') {
    const heave = Math.sin(sf * 0.048) * 2.4;
    const shift = Math.sin(sf * 0.024) * 2.0;
    const p = modPose(idle, {
      pelvis: v3(idle.pelvis.x + shift, idle.pelvis.y + heave * 0.45, 0),
      lHip: v3(idle.lHip.x + shift * 0.85, idle.lHip.y + heave * 0.45, -9),
      rHip: v3(idle.rHip.x + shift * 0.85, idle.rHip.y + heave * 0.45, 9),
      head: v3(idle.head.x + shift * 0.7, idle.head.y + heave * 0.8, 0),
      lShoulder: v3(idle.lShoulder.x + shift * 0.6, idle.lShoulder.y + heave * 0.9, -12),
      rShoulder: v3(idle.rShoulder.x + shift * 0.6, idle.rShoulder.y + heave * 0.9, 12),
    });
    const ang = -2.42 + Math.sin(sf * 0.048 - 1.1) * 0.045;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16 + shift * 0.5, rearY: -64 + heave * 0.7, rearZ: 8, spacing: 18 },
    };
  }

  if (f.state === 'WALK') {
    const speedRatio = Math.min(1.12, Math.max(0.4, Math.abs(f.vx) / 5.2));
    const phase = f.walkPhase;
    const sL = Math.sin(phase);
    const cL = Math.cos(phase);
    const sR = -sL;
    const cR = -cL;
    const stompDip = Math.cos(phase * 2) * 3.4 * speedRatio;
    const hipY = -39 + stompDip;
    const stride = 27 * speedRatio;
    const liftL = cL > 0 ? Math.pow(cL, 0.78) * 14 * speedRatio : 0;
    const liftR = cR > 0 ? Math.pow(cR, 0.78) * 14 * speedRatio : 0;
    const p = modPose(idle, {
      pelvis: v3(4 * speedRatio, hipY, 0),
      lHip: v3(8 * speedRatio, hipY, -9),
      rHip: v3(-2 * speedRatio, hipY, 9),
      lShoulder: v3(12 * speedRatio, hipY - 30, -12),
      rShoulder: v3(6 * speedRatio, hipY - 30, 12),
      head: v3(16 * speedRatio, hipY - 46, 0),
      lKnee: v3(sL * stride * 0.56 + 14, hipY * 0.52 - liftL * 0.55, -11),
      lFoot: v3(sL * stride + 6, -liftL, -11),
      rKnee: v3(sR * stride * 0.56 + 10, hipY * 0.52 - liftR * 0.55, 11),
      rFoot: v3(sR * stride - 6, -liftR, 11),
    });
    const ang = -2.44 + Math.sin(phase - 0.5) * 0.08;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16 * speedRatio, rearY: hipY - 22, rearZ: 8, spacing: 18 },
    };
  }

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-2, -37, 0),
      head: v3(8, -83, 0),
      lShoulder: v3(10, -68, -12),
      rShoulder: v3(4, -68, 12),
      lFoot: v3(42, 0, -12),
      rFoot: v3(-42, 0, 12),
    });
    return {
      pose: p,
      weaponAngle: -1.12,
      useTwoHandGrip: { angle: -1.12, rearX: 16, rearY: -50, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(4, -42, 0),
      head: v3(12, -88, 0),
      lFoot: v3(40, 0, -11),
      rFoot: v3(-36, 0, 11),
    });
    return {
      pose: p,
      weaponAngle: -1.62,
      useTwoHandGrip: { angle: -1.62, rearX: 18, rearY: -68, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'DASH') {
    const charge = modPose(idle, {
      pelvis: v3(14, -35, 0),
      head: v3(38, -72, 0),
      lShoulder: v3(28, -58, -12),
      rShoulder: v3(22, -58, 12),
      lFoot: v3(38, -2, -11),
      rFoot: v3(-48, -6, 11),
    });
    const ang = -2.62;
    if (sf <= 2) {
      return {
        pose: lerpPoseLocal(idle, charge, sf / 2),
        weaponAngle: lerpNum(-2.55, ang, sf / 2),
        useTwoHandGrip: { angle: ang, rearX: 10, rearY: -54, rearZ: 10, spacing: 18 },
      };
    }
    if (sf <= 9) {
      return {
        pose: charge,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 14, rearY: -52, rearZ: 10, spacing: 18 },
      };
    }
    const u = easeInOutQuad((sf - 9) / 3);
    return { pose: lerpPoseLocal(charge, idle, u), weaponAngle: lerpNum(ang, -2.55, u) };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 4, r: 7 });
    const windup = modPose(idle, {
      pelvis: v3(-4, -39, 0),
      head: v3(10, -86, 0),
      lElbow: v3(4, -64, -14),
      lHand: v3(2, -58, -14),
    });
    const palm = modPose(idle, {
      pelvis: v3(10, -39, 0),
      head: v3(24, -84, 0),
      lShoulder: v3(20, -70, -12),
      lElbow: v3(42, -68, -10),
      lHand: v3(64, -66, -6),
      rHand: v3(-14, -92, 11),
      lFoot: v3(46, 0, -12),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, windup, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(windup, palm, easeOutCubic(Math.min(1, w.tPhase * 2)))
          : lerpPoseLocal(palm, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -2.48 };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const prep = modPose(idle, { pelvis: v3(-4, -38, 0), head: v3(10, -84, 0) });
    const smash = modPose(idle, {
      pelvis: v3(12, -39, 0),
      head: v3(28, -82, 0),
      lShoulder: v3(24, -68, -12),
      rShoulder: v3(20, -68, 12),
      lFoot: v3(46, 0, -12),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, prep, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(prep, smash, t) : lerpPoseLocal(smash, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.45, -1.6, t) : w.phase === 'ACTIVE' ? lerpNum(-1.6, -0.35, t) : lerpNum(-0.35, -2.55, t);
    const rx = w.phase === 'ACTIVE' ? lerpNum(8, 30, t) : 10;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: -62, rearZ: 8, spacing: 18 },
    };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 7, a: 5, r: 12 });
    const windup = modPose(idle, { pelvis: v3(-8, -42, 0), head: v3(6, -90, 0), lFoot: v3(34, 0, -12), rFoot: v3(-44, 0, 12) });
    const cleave = modPose(idle, {
      pelvis: v3(14, -36, 0),
      head: v3(30, -78, 0),
      lShoulder: v3(26, -64, -12),
      rShoulder: v3(22, -64, 12),
      lFoot: v3(48, 0, -11),
      rFoot: v3(-44, 0, 11),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, windup, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(windup, cleave, t) : lerpPoseLocal(cleave, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.55, -2.15, t) : w.phase === 'ACTIVE' ? lerpNum(-2.15, 0.32, t) : lerpNum(0.32, -2.55, t);
    const rx = w.phase === 'STARTUP' ? -4 : w.phase === 'ACTIVE' ? lerpNum(-4, 26, t) : 14;
    const ry = w.phase === 'STARTUP' ? -88 : w.phase === 'ACTIVE' ? lerpNum(-88, -50, t) : -60;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: ry, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 10 });
    const chamber = modPose(idle, { pelvis: v3(-2, -38, 0), lKnee: v3(18, -32, -10), lFoot: v3(12, -16, -10) });
    const kick = modPose(idle, {
      pelvis: v3(0, -44, 0),
      head: v3(-4, -92, 0),
      lHip: v3(8, -44, -8),
      lKnee: v3(24, -74, -8),
      lFoot: v3(34, -104, -8),
      rHand: v3(-16, -86, 12),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, chamber, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(chamber, kick, easeOutCubic(Math.min(1, w.tPhase * 1.8)))
          : lerpPoseLocal(kick, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -2.65 };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const low = modPose(idle, { pelvis: v3(10, -30, 0), head: v3(26, -68, 0), lFoot: v3(46, 0, -12), rFoot: v3(-46, 0, 12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, low, t) : w.phase === 'ACTIVE' ? low : lerpPoseLocal(low, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.55, 0.85, t) : w.phase === 'ACTIVE' ? lerpNum(0.85, -0.15, t) : lerpNum(-0.15, -2.55, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 14, rearY: -36, rearZ: 8, spacing: 18 },
    };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 6, r: 8 });
    const tuck = modPose(idle, {
      pelvis: v3(2, -46, 0),
      head: v3(10, -90, 0),
      lKnee: v3(20, -32, -10),
      lFoot: v3(12, -14, -10),
      rKnee: v3(-16, -32, 10),
      rFoot: v3(-10, -14, 10),
    });
    const ang = w.phase === 'ACTIVE' ? -0.45 + w.tPhase * 0.9 : -0.65;
    return {
      pose: tuck,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 8, rearY: -62, rearZ: 8, spacing: 19 },
    };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 6, r: 9 });
    const airRaise = modPose(idle, { pelvis: v3(-2, -46, 0), head: v3(8, -92, 0), lFoot: v3(18, -16, -10), rFoot: v3(-22, -10, 10) });
    const airCleave = modPose(airRaise, { pelvis: v3(10, -44, 0), head: v3(24, -84, 0) });
    const t = w.phase === 'STARTUP' ? w.tPhase : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? airRaise : w.phase === 'ACTIVE' ? lerpPoseLocal(airRaise, airCleave, t) : lerpPoseLocal(airCleave, airRaise, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.4, -1.75, t) : w.phase === 'ACTIVE' ? lerpNum(-1.75, 0.45, t) : lerpNum(0.45, -1.8, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: -66, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 9 });
    const stomp = modPose(idle, {
      pelvis: v3(4, -46, 0),
      head: v3(22, -82, 0),
      lFoot: v3(20, -14, -10),
      rFoot: v3(-24, -16, 10),
    });
    const ang = w.phase === 'STARTUP' ? lerpNum(-1.5, 1.15, w.tPhase) : w.phase === 'ACTIVE' ? 1.32 : lerpNum(1.32, 0.4, w.tPhase);
    return {
      pose: stomp,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 10, rearY: -54, rearZ: 8, spacing: 18 },
    };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 9, r: 11 });
    const soar = modPose(idle, {
      pelvis: v3(4, -48, 0),
      head: v3(6, -98, 0),
      lKnee: v3(22, -56, -9),
      lFoot: v3(14, -22, -9),
      rFoot: v3(-12, -2, 9),
    });
    const ang = w.phase === 'ACTIVE' ? -1.45 : -1.15;
    return {
      pose: soar,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 10, rearY: -78, rearZ: 8, spacing: 19 },
    };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const plunge = modPose(idle, {
      pelvis: v3(0, -44, 0),
      head: v3(8, -90, 0),
      lFoot: v3(16, -12, -10),
      rFoot: v3(-16, -12, 10),
    });
    return {
      pose: plunge,
      weaponAngle: 1.54,
      useTwoHandGrip: { angle: 1.54, rearX: 10, rearY: -56, rearZ: 8, spacing: 19 },
    };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 7, r: 15 });
    const coil = modPose(idle, {
      pelvis: v3(-10, -37, 0),
      head: v3(-2, -84, 0),
      lShoulder: v3(0, -68, -12),
      rShoulder: v3(-4, -68, 12),
      lFoot: v3(40, 0, -12),
      rFoot: v3(-46, 0, 12),
    });
    const cleave = modPose(idle, {
      pelvis: v3(16, -34, 0),
      head: v3(32, -74, 0),
      lShoulder: v3(28, -60, -12),
      rShoulder: v3(24, -60, 12),
      lFoot: v3(50, 0, -12),
      rFoot: v3(-48, 0, 12),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.4)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, cleave, t) : lerpPoseLocal(cleave, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.55, -2.05, t) : w.phase === 'ACTIVE' ? lerpNum(-2.05, 0.34, t) : lerpNum(0.34, -2.55, t);
    const rx = w.phase === 'STARTUP' ? -4 : w.phase === 'ACTIVE' ? lerpNum(-4, 28, t) : 14;
    const ry = w.phase === 'STARTUP' ? -90 : w.phase === 'ACTIVE' ? lerpNum(-90, -48, t) : -60;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: rx, rearY: ry, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 10, a: 6, r: 15 });
    const crouch = modPose(idle, { pelvis: v3(0, -31, 0), head: v3(10, -74, 0) });
    const launch = modPose(idle, { pelvis: v3(4, -50, 0), head: v3(2, -100, 0), lFoot: v3(32, -4, -11), rFoot: v3(-28, 0, 11) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, crouch, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(crouch, launch, t) : lerpPoseLocal(launch, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.55, 0.55, t) : w.phase === 'ACTIVE' ? lerpNum(0.55, -1.52, t) : lerpNum(-1.52, -2.55, t);
    const ry = w.phase === 'STARTUP' ? -38 : w.phase === 'ACTIVE' ? lerpNum(-38, -94, t) : -68;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: ry, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 7, r: 14 });
    const hoist = modPose(idle, { pelvis: v3(-2, -46, 0), head: v3(4, -96, 0) });
    const anvil = modPose(idle, { pelvis: v3(12, -28, 0), head: v3(28, -62, 0), lFoot: v3(48, 0, -12), rFoot: v3(-48, 0, 12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.5)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, hoist, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(hoist, anvil, t) : lerpPoseLocal(anvil, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.55, -1.85, t) : w.phase === 'ACTIVE' ? lerpNum(-1.85, 0.62, t) : lerpNum(0.62, -2.55, t);
    const ry = w.phase === 'STARTUP' ? -94 : w.phase === 'ACTIVE' ? lerpNum(-94, -34, t) : -56;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: ry, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 7, r: 13 });
    const brace = modPose(idle, { pelvis: v3(-4, -34, 0), head: v3(12, -78, 0) });
    const ram = modPose(idle, {
      pelvis: v3(18, -36, 0),
      head: v3(38, -74, 0),
      lShoulder: v3(32, -62, -12),
      rShoulder: v3(26, -62, 12),
      lFoot: v3(46, 0, -11),
      rFoot: v3(-52, 0, 11),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.6)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, brace, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(brace, ram, t) : lerpPoseLocal(ram, idle, t);
    const ang = -0.82;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? 28 : 10, rearY: -50, rearZ: 8, spacing: 20 },
    };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 4, r: 13 });
    const reach = modPose(idle, {
      pelvis: v3(12, -38, 0),
      head: v3(26, -80, 0),
      lShoulder: v3(24, -66, -12),
      lElbow: v3(44, -64, -10),
      lHand: v3(62, -64, -6),
      rHand: v3(-12, -90, 11),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, reach, w.tPhase) : w.phase === 'ACTIVE' ? reach : lerpPoseLocal(reach, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -2.42 };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 15, a: 22, r: 20 });
    const shikoLift = modPose(idle, {
      pelvis: v3(-6, -42, 0),
      head: v3(6, -90, 0),
      lKnee: v3(36, -44, -12),
      lFoot: v3(46, -24, -12),
      rFoot: v3(-32, 0, 12),
    });
    const shikoStomp = modPose(idle, {
      pelvis: v3(-2, -32, 0),
      head: v3(8, -80, 0),
      lFoot: v3(48, 0, -12),
      rFoot: v3(-46, 0, 12),
    });
    const skyLeap = modPose(idle, {
      pelvis: v3(12, -54, 0),
      head: v3(14, -104, 0),
      lShoulder: v3(18, -84, -12),
      rShoulder: v3(14, -84, 12),
      lFoot: v3(36, -12, -11),
      rFoot: v3(-38, -8, 11),
    });
    const earthCrush = modPose(idle, {
      pelvis: v3(18, -24, 0),
      head: v3(36, -58, 0),
      lShoulder: v3(32, -48, -12),
      rShoulder: v3(28, -48, 12),
      lFoot: v3(52, 0, -12),
      rFoot: v3(-50, 0, 12),
    });
    if (w.phase === 'STARTUP') {
      if (w.tPhase < 0.55) {
        const sub = easeOutCubic(w.tPhase / 0.55);
        const ang = lerpNum(-2.42, -2.08, sub);
        return {
          pose: lerpPoseLocal(idle, shikoLift, sub),
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: 12, rearY: lerpNum(-64, -84, sub), rearZ: 8, spacing: 19 },
        };
      }
      const sub = easeOutCubic((w.tPhase - 0.55) / 0.45);
      const ang = lerpNum(-2.08, -1.85, sub);
      return {
        pose: lerpPoseLocal(shikoLift, shikoStomp, sub),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 8, rearY: lerpNum(-84, -92, sub), rearZ: 8, spacing: 20 },
      };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.46) {
        const u = easeOutCubic(w.tPhase / 0.46);
        const ang = lerpNum(-1.85, -1.08, u);
        return {
          pose: lerpPoseLocal(shikoStomp, skyLeap, u),
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: 18, rearY: lerpNum(-92, -88, u), rearZ: 8, spacing: 20 },
        };
      }
      if (w.tPhase < 0.74) {
        const u = easeOutCubic((w.tPhase - 0.46) / 0.28);
        const ang = lerpNum(-1.08, 0.34, u);
        return {
          pose: lerpPoseLocal(skyLeap, earthCrush, u),
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: lerpNum(18, 28, u), rearY: lerpNum(-88, -36, u), rearZ: 8, spacing: 20 },
        };
      }
      return {
        pose: earthCrush,
        weaponAngle: 0.34,
        useTwoHandGrip: { angle: 0.34, rearX: 28, rearY: -36, rearZ: 8, spacing: 20 },
      };
    }
    const t = easeInOutQuad(w.tPhase);
    const ang = lerpNum(0.34, -2.42, t);
    return {
      pose: lerpPoseLocal(earthCrush, idle, t),
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: lerpNum(28, 16, t), rearY: lerpNum(-36, -64, t), rearZ: 8, spacing: 18 },
    };
  }

  return null;
}

/**
 * Fighter #4: GRIMVEIL (Scythe — Phantom Reaper)
 * Ominous tall posture, dragging stalker stride, crescent two-handed scythe hooks.
 */
export function evaluateGrimveilCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'IDLE') {
    const breath = Math.sin(sf * 0.052) * 2.6;
    const torsoSway = Math.sin(sf * 0.026) * 3.0;
    const shoulderHeave = Math.sin(sf * 0.052 - 0.85) * 2.4;
    const p = modPose(idle, {
      pelvis: v3(idle.pelvis.x + torsoSway * 0.45, idle.pelvis.y + breath * 0.38, 0),
      lHip: v3(idle.lHip.x + torsoSway * 0.45, idle.lHip.y + breath * 0.38, -7),
      rHip: v3(idle.rHip.x + torsoSway * 0.45, idle.rHip.y + breath * 0.38, 7),
      lShoulder: v3(idle.lShoulder.x + torsoSway * 0.8, idle.lShoulder.y + shoulderHeave, -10),
      rShoulder: v3(idle.rShoulder.x + torsoSway * 0.8, idle.rShoulder.y + shoulderHeave, 10),
      head: v3(idle.head.x + torsoSway * 1.1, idle.head.y + Math.sin(sf * 0.052 - 1.45) * 2.2, 0),
    });
    const ang = -1.78 + Math.sin(sf * 0.052 - 1.2) * 0.045;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12 + torsoSway * 0.6, rearY: -50 + breath * 0.5, rearZ: 10, spacing: 24 },
    };
  }

  if (f.state === 'WALK') {
    const speedRatio = Math.min(1.18, Math.max(0.4, Math.abs(f.vx) / 5.7));
    const phase = f.walkPhase;
    const sL = Math.sin(phase);
    const cL = Math.cos(phase);
    const sR = -sL;
    const cR = -cL;
    const hipY = -47 + Math.cos(phase * 2) * 2.2 * speedRatio;
    const stride = 28 * speedRatio;
    const liftL = cL > 0 ? Math.pow(cL, 0.72) * 15 * speedRatio : 0;
    const liftR = cR > 0 ? Math.pow(cR, 0.72) * 15 * speedRatio : 0;
    const p = modPose(idle, {
      pelvis: v3(9 * speedRatio, hipY, 0),
      lHip: v3(12 * speedRatio, hipY, -7),
      rHip: v3(5 * speedRatio, hipY, 7),
      lShoulder: v3(16 * speedRatio, hipY - 33, -10),
      rShoulder: v3(11 * speedRatio, hipY - 33, 10),
      head: v3(22 * speedRatio, hipY - 47, 0),
      lKnee: v3(sL * stride * 0.55 + 12, hipY * 0.52 - liftL * 0.5, -8),
      lFoot: v3(sL * stride + 4, -liftL, -8),
      rKnee: v3(sR * stride * 0.55 + 10, hipY * 0.52 - liftR * 0.5, 8),
      rFoot: v3(sR * stride - 4, -liftR, 8),
    });
    const ang = -2.48 + Math.sin(phase - 0.5) * 0.08;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16 * speedRatio, rearY: hipY - 10, rearZ: 10, spacing: 24 },
    };
  }

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-2, -45, 0),
      head: v3(12, -91, 0),
      lFoot: v3(32, 0, -8),
      rFoot: v3(-28, 0, 8),
    });
    return {
      pose: p,
      weaponAngle: -1.24,
      useTwoHandGrip: { angle: -1.24, rearX: 16, rearY: -56, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(2, -49, 0),
      head: v3(10, -98, 0),
      lFoot: v3(26, -4, -8),
      rFoot: v3(-22, 0, 8),
    });
    return {
      pose: p,
      weaponAngle: -1.78,
      useTwoHandGrip: { angle: -1.78, rearX: 18, rearY: -76, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'DASH') {
    const glide = modPose(idle, {
      pelvis: v3(16, -38, 0),
      head: v3(44, -76, 0),
      lShoulder: v3(32, -64, -10),
      rShoulder: v3(26, -64, 10),
      lElbow: v3(14, -52, -13),
      lHand: v3(-6, -42, -13),
      rElbow: v3(4, -50, 13),
      rHand: v3(-16, -40, 14),
      lFoot: v3(32, -4, -8),
      rFoot: v3(-48, -10, 8),
    });
    if (sf <= 2) {
      return { pose: lerpPoseLocal(idle, glide, sf / 2), weaponAngle: lerpNum(-2.4, -2.92, sf / 2) };
    }
    if (sf <= 9) {
      return { pose: glide, weaponAngle: -2.92 };
    }
    const u = easeInOutQuad((sf - 9) / 3);
    return { pose: lerpPoseLocal(glide, idle, u), weaponAngle: lerpNum(-2.92, -2.4, u) };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 4, r: 7 });
    const windup = modPose(idle, {
      pelvis: v3(0, -47, 0),
      head: v3(14, -93, 0),
      lElbow: v3(12, -72, -12),
      lHand: v3(6, -68, -12),
      rHand: v3(-12, -52, 13),
    });
    const thrust = modPose(idle, {
      pelvis: v3(10, -46, 0),
      head: v3(26, -90, 0),
      lShoulder: v3(20, -78, -10),
      lElbow: v3(42, -76, -8),
      lHand: v3(64, -74, -5),
      rHand: v3(-14, -50, 14),
      lFoot: v3(36, 0, -8),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, windup, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(windup, thrust, easeOutCubic(Math.min(1, w.tPhase * 2.1)))
          : lerpPoseLocal(thrust, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -2.46 };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const windup = modPose(idle, { pelvis: v3(-4, -46, 0), head: v3(10, -93, 0) });
    const snap = modPose(idle, { pelvis: v3(12, -45, 0), head: v3(26, -89, 0), lFoot: v3(38, 0, -8) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, windup, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(windup, snap, t) : lerpPoseLocal(snap, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.4, -1.65, t) : w.phase === 'ACTIVE' ? lerpNum(-1.65, 0.25, t) : lerpNum(0.25, -2.35, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? 18 : 6, rearY: -66, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 7, a: 5, r: 11 });
    const reachOut = modPose(idle, { pelvis: v3(14, -46, 0), head: v3(28, -88, 0), lFoot: v3(40, 0, -8) });
    const yankIn = modPose(idle, { pelvis: v3(-2, -44, 0), head: v3(10, -90, 0) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, reachOut, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(reachOut, yankIn, t) : lerpPoseLocal(yankIn, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(0.1, -0.35, t) : w.phase === 'ACTIVE' ? lerpNum(-0.35, -2.25, t) : lerpNum(-2.25, -2.4, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'STARTUP' ? 28 : w.phase === 'ACTIVE' ? lerpNum(28, 2, t) : 4, rearY: -68, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 10 });
    const dip = modPose(idle, { pelvis: v3(0, -40, 0), head: v3(12, -84, 0) });
    const lift = modPose(idle, { pelvis: v3(4, -52, 0), head: v3(6, -102, 0) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, dip, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(dip, lift, t) : lerpPoseLocal(lift, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.2, -0.45, t) : w.phase === 'ACTIVE' ? lerpNum(-0.45, -1.55, t) : lerpNum(-1.55, -2.2, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 14, rearY: w.phase === 'ACTIVE' ? lerpNum(-54, -90, t) : -66, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const low = modPose(idle, { pelvis: v3(10, -34, 0), head: v3(28, -72, 0), lFoot: v3(40, 0, -8), rFoot: v3(-38, 0, 8) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, low, t) : w.phase === 'ACTIVE' ? low : lerpPoseLocal(low, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.1, 0.72, t) : w.phase === 'ACTIVE' ? lerpNum(0.72, -0.18, t) : lerpNum(-0.18, -2.2, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: -42, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 6, r: 8 });
    const spin = modPose(idle, {
      pelvis: v3(0, -50, 0),
      head: v3(8, -96, 0),
      lKnee: v3(18, -36, -8),
      lFoot: v3(10, -16, -8),
      rKnee: v3(-14, -36, 8),
      rFoot: v3(-8, -16, 8),
    });
    const ang = w.phase === 'ACTIVE' ? -0.35 + w.tPhase * 0.7 : -0.5;
    return {
      pose: spin,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 4, rearY: -68, rearZ: 8, spacing: 25 },
    };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 9 });
    const coil = modPose(idle, { pelvis: v3(-2, -48, 0), head: v3(10, -96, 0), lFoot: v3(18, -16, -8), rFoot: v3(-20, -12, 8) });
    const hook = modPose(coil, { pelvis: v3(12, -46, 0), head: v3(26, -88, 0) });
    const t = w.phase === 'STARTUP' ? w.tPhase : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? coil : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, hook, t) : lerpPoseLocal(hook, coil, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.1, -1.35, t) : w.phase === 'ACTIVE' ? lerpNum(-1.35, 0.36, t) : lerpNum(0.36, -1.5, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: -68, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 9 });
    const drag = modPose(idle, {
      pelvis: v3(6, -48, 0),
      head: v3(24, -86, 0),
      lFoot: v3(18, -14, -8),
      rFoot: v3(-22, -16, 8),
    });
    const ang = w.phase === 'STARTUP' ? lerpNum(-1.4, 0.95, w.tPhase) : w.phase === 'ACTIVE' ? 1.18 : lerpNum(1.18, 0.4, w.tPhase);
    return {
      pose: drag,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: -58, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 9, r: 11 });
    const wraith = modPose(idle, {
      pelvis: v3(4, -52, 0),
      head: v3(8, -104, 0),
      lKnee: v3(22, -60, -8),
      lFoot: v3(14, -24, -8),
      rFoot: v3(-10, -2, 8),
    });
    const ang = w.phase === 'ACTIVE' ? -1.45 + Math.sin(w.tPhase * Math.PI * 3) * 0.2 : -1.25;
    return {
      pose: wraith,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 8, rearY: -86, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const guillotine = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(10, -96, 0),
      lFoot: v3(14, -12, -8),
      rFoot: v3(-14, -12, 8),
    });
    return {
      pose: guillotine,
      weaponAngle: 1.54,
      useTwoHandGrip: { angle: 1.54, rearX: 8, rearY: -62, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 10, a: 7, r: 14 });
    const coil = modPose(idle, {
      pelvis: v3(-8, -45, 0),
      head: v3(4, -92, 0),
      lFoot: v3(34, 0, -8),
      rFoot: v3(-38, 0, 8),
    });
    const cleave = modPose(idle, {
      pelvis: v3(16, -40, 0),
      head: v3(34, -80, 0),
      lFoot: v3(44, 0, -8),
      rFoot: v3(-44, 0, 8),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.45)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, cleave, t) : lerpPoseLocal(cleave, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.4, -2.05, t) : w.phase === 'ACTIVE' ? lerpNum(-2.05, 0.28, t) : lerpNum(0.28, -2.4, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? lerpNum(2, 28, t) : 6, rearY: w.phase === 'STARTUP' ? -84 : -60, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 6, r: 15 });
    const dip = modPose(idle, { pelvis: v3(0, -36, 0), head: v3(10, -82, 0) });
    const gallow = modPose(idle, { pelvis: v3(4, -56, 0), head: v3(6, -108, 0), lFoot: v3(26, -6, -8), rFoot: v3(-24, 0, 8) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, dip, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(dip, gallow, t) : lerpPoseLocal(gallow, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.2, 0.45, t) : w.phase === 'ACTIVE' ? lerpNum(0.45, -1.52, t) : lerpNum(-1.52, -2.3, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: w.phase === 'ACTIVE' ? lerpNum(-46, -96, t) : -68, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 6, r: 14 });
    const high = modPose(idle, { pelvis: v3(-4, -52, 0), head: v3(6, -102, 0) });
    const spike = modPose(idle, { pelvis: v3(14, -34, 0), head: v3(32, -70, 0), lFoot: v3(44, 0, -8), rFoot: v3(-44, 0, 8) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.5)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, high, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(high, spike, t) : lerpPoseLocal(spike, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.3, -1.78, t) : w.phase === 'ACTIVE' ? lerpNum(-1.78, 0.65, t) : lerpNum(0.65, -2.35, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 16, rearY: w.phase === 'STARTUP' ? -96 : w.phase === 'ACTIVE' ? lerpNum(-96, -38, t) : -64, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 7, r: 13 });
    const coil = modPose(idle, { pelvis: v3(-6, -44, 0), head: v3(8, -90, 0) });
    const snare = modPose(idle, { pelvis: v3(14, -44, 0), head: v3(28, -86, 0), lFoot: v3(40, 0, -8) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, snare, t) : lerpPoseLocal(snare, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.4, 0.35, t) : w.phase === 'ACTIVE' ? lerpNum(0.35, -1.95, t) : lerpNum(-1.95, -2.4, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? 24 : 8, rearY: -66, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 4, r: 12 });
    const snag = modPose(idle, {
      pelvis: v3(10, -45, 0),
      head: v3(24, -88, 0),
      lShoulder: v3(20, -76, -10),
      lElbow: v3(40, -74, -10),
      lHand: v3(58, -74, -6),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, snag, w.tPhase) : w.phase === 'ACTIVE' ? snag : lerpPoseLocal(snag, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.1 };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 13, a: 24, r: 19 });
    const abyssCrouch = modPose(idle, {
      pelvis: v3(-8, -36, 0),
      head: v3(10, -78, 0),
      lFoot: v3(36, 0, -8),
      rFoot: v3(-40, 0, 8),
    });
    const reapVortex = modPose(idle, {
      pelvis: v3(12, -46, 0),
      head: v3(22, -90, 0),
      lFoot: v3(44, -4, -8),
      rFoot: v3(-44, -4, 8),
    });
    const eclipseFinish = modPose(idle, {
      pelvis: v3(18, -36, 0),
      head: v3(34, -74, 0),
      lShoulder: v3(28, -60, -10),
      rShoulder: v3(24, -60, 10),
      lFoot: v3(48, 0, -8),
      rFoot: v3(-48, 0, 8),
    });
    if (w.phase === 'STARTUP') {
      const t = easeOutCubic(w.tPhase);
      const ang = lerpNum(-1.78, -2.35, t);
      return {
        pose: lerpPoseLocal(idle, abyssCrouch, t),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: lerpNum(12, -6, t), rearY: lerpNum(-50, -56, t), rearZ: 10, spacing: 24 },
      };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.44) {
        const sub = w.tPhase / 0.44;
        const ang = lerpNum(-2.35, 0.52, easeOutCubic(sub));
        return {
          pose: lerpPoseLocal(abyssCrouch, reapVortex, Math.min(1, sub * 1.4)),
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: 16, rearY: -62, rearZ: 8, spacing: 25 },
        };
      }
      if (w.tPhase < 0.74) {
        const sub = (w.tPhase - 0.44) / 0.3;
        const ang = lerpNum(0.52, -1.82, easeOutCubic(sub));
        return {
          pose: reapVortex,
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: 18, rearY: lerpNum(-62, -78, sub), rearZ: 8, spacing: 25 },
        };
      }
      const sub = (w.tPhase - 0.74) / 0.26;
      const ang = lerpNum(-1.82, 0.42, easeOutCubic(sub));
      return {
        pose: lerpPoseLocal(reapVortex, eclipseFinish, easeOutCubic(sub)),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: lerpNum(18, 22, sub), rearY: lerpNum(-78, -46, sub), rearZ: 8, spacing: 24 },
      };
    }
    const t = easeInOutQuad(w.tPhase);
    const ang = lerpNum(0.42, -1.78, t);
    return {
      pose: lerpPoseLocal(eclipseFinish, idle, t),
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: lerpNum(22, 12, t), rearY: lerpNum(-46, -50, t), rearZ: 10, spacing: 24 },
    };
  }

  return null;
}

/**
 * Fighter #5: SLEDGE (Foundry Maul — Siege Juggernaut)
 * Wide grounded foundry stance gripping long steel shaft with spaced two-hand leverage.
 */
export function evaluateSledgeCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'IDLE') {
    const heave = Math.sin(sf * 0.045) * 2.4;
    const shift = Math.sin(sf * 0.023) * 2.0;
    const p = modPose(idle, {
      pelvis: v3(-2 + shift, -37 + heave * 0.4, 0),
      head: v3(14 + shift * 0.8, -82 + heave * 0.85, 0),
      lShoulder: v3(8 + shift * 0.7, -66 + heave, -12),
      rShoulder: v3(14 + shift * 0.7, -66 + heave, 12),
    });
    const ang = -0.28 + Math.sin(sf * 0.045 - 1.0) * 0.04;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: -14 + shift, rearY: -47 + heave * 0.7, rearZ: 10, spacing: 30 },
    };
  }

  if (f.state === 'WALK') {
    const speedRatio = Math.min(1.1, Math.max(0.4, Math.abs(f.vx) / 5.0));
    const phase = f.walkPhase;
    const sL = Math.sin(phase);
    const cL = Math.cos(phase);
    const sR = -sL;
    const cR = -cL;
    const hipY = -36 + Math.cos(phase * 2) * 3.4 * speedRatio;
    const stride = 26 * speedRatio;
    const liftL = cL > 0 ? Math.pow(cL, 0.8) * 13 * speedRatio : 0;
    const liftR = cR > 0 ? Math.pow(cR, 0.8) * 13 * speedRatio : 0;
    const p = modPose(idle, {
      pelvis: v3(8 * speedRatio, hipY, 0),
      lHip: v3(11 * speedRatio, hipY, -10),
      rHip: v3(4 * speedRatio, hipY, 10),
      lShoulder: v3(16 * speedRatio, hipY - 29, -12),
      rShoulder: v3(12 * speedRatio, hipY - 29, 12),
      head: v3(22 * speedRatio, hipY - 44, 0),
      lKnee: v3(sL * stride * 0.54 + 14, hipY * 0.52 - liftL * 0.55, -12),
      lFoot: v3(sL * stride + 6, -liftL, -12),
      rKnee: v3(sR * stride * 0.54 + 10, hipY * 0.52 - liftR * 0.55, 12),
      rFoot: v3(sR * stride - 6, -liftR, 12),
    });
    const ang = -0.36 + Math.sin(phase - 0.5) * 0.08;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: -12, rearY: hipY - 12, rearZ: 10, spacing: 30 },
    };
  }

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-4, -34, 0),
      head: v3(8, -78, 0),
      lFoot: v3(44, 0, -12),
      rFoot: v3(-44, 0, 12),
    });
    return {
      pose: p,
      weaponAngle: -1.16,
      useTwoHandGrip: { angle: -1.16, rearX: 16, rearY: -46, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(4, -40, 0),
      head: v3(12, -84, 0),
      lFoot: v3(40, 0, -12),
      rFoot: v3(-38, 0, 12),
    });
    return {
      pose: p,
      weaponAngle: -1.68,
      useTwoHandGrip: { angle: -1.68, rearX: 18, rearY: -62, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'DASH') {
    const ram = modPose(idle, {
      pelvis: v3(16, -33, 0),
      head: v3(38, -68, 0),
      lShoulder: v3(28, -56, -12),
      rShoulder: v3(22, -56, 12),
      lFoot: v3(40, -2, -12),
      rFoot: v3(-48, -6, 12),
    });
    const ang = -0.45;
    if (sf <= 2) {
      return {
        pose: lerpPoseLocal(idle, ram, sf / 2),
        weaponAngle: lerpNum(-0.28, ang, sf / 2),
        useTwoHandGrip: { angle: ang, rearX: -6, rearY: -46, rearZ: 10, spacing: 28 },
      };
    }
    if (sf <= 9) {
      return {
        pose: ram,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 2, rearY: -46, rearZ: 10, spacing: 28 },
      };
    }
    const u = easeInOutQuad((sf - 9) / 3);
    return { pose: lerpPoseLocal(ram, idle, u), weaponAngle: lerpNum(ang, -0.28, u) };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 4, r: 7 });
    const coil = modPose(idle, { pelvis: v3(-6, -37, 0), head: v3(8, -82, 0) });
    const check = modPose(idle, { pelvis: v3(10, -37, 0), head: v3(24, -79, 0), lFoot: v3(46, 0, -12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, check, t) : lerpPoseLocal(check, idle, t);
    const rx = w.phase === 'STARTUP' ? -18 : w.phase === 'ACTIVE' ? lerpNum(-18, 12, t) : lerpNum(12, -14, t);
    return {
      pose: p,
      weaponAngle: -0.22,
      useTwoHandGrip: { angle: -0.22, rearX: rx, rearY: -50, rearZ: 10, spacing: 28 },
    };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const coil = modPose(idle, { pelvis: v3(-6, -36, 0), head: v3(10, -80, 0) });
    const bash = modPose(idle, { pelvis: v3(12, -37, 0), head: v3(28, -78, 0), lFoot: v3(46, 0, -12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, bash, t) : lerpPoseLocal(bash, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.28, -1.15, t) : w.phase === 'ACTIVE' ? lerpNum(-1.15, 0.15, t) : lerpNum(0.15, -0.28, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? 14 : -6, rearY: -54, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 7, a: 5, r: 12 });
    const back = modPose(idle, { pelvis: v3(-8, -32, 0), head: v3(10, -76, 0) });
    const golf = modPose(idle, { pelvis: v3(12, -42, 0), head: v3(24, -86, 0), lFoot: v3(46, 0, -12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, back, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(back, golf, t) : lerpPoseLocal(golf, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.28, 1.15, t) : w.phase === 'ACTIVE' ? lerpNum(1.15, -0.85, t) : lerpNum(-0.85, -0.28, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 10, rearY: w.phase === 'STARTUP' ? -40 : -62, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 10 });
    const dip = modPose(idle, { pelvis: v3(0, -32, 0), head: v3(12, -74, 0) });
    const up = modPose(idle, { pelvis: v3(4, -44, 0), head: v3(6, -90, 0) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, dip, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(dip, up, t) : lerpPoseLocal(up, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.3, -1.25, t) : w.phase === 'ACTIVE' ? -1.48 : lerpNum(-1.48, -0.3, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 8, rearY: w.phase === 'ACTIVE' ? -72 : -52, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const low = modPose(idle, { pelvis: v3(10, -28, 0), head: v3(28, -64, 0), lFoot: v3(46, 0, -12), rFoot: v3(-46, 0, 12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, low, t) : w.phase === 'ACTIVE' ? low : lerpPoseLocal(low, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.28, 0.72, t) : w.phase === 'ACTIVE' ? lerpNum(0.72, 0.08, t) : lerpNum(0.08, -0.28, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: -36, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 6, r: 9 });
    const spin = modPose(idle, {
      pelvis: v3(2, -44, 0),
      head: v3(10, -86, 0),
      lKnee: v3(18, -30, -10),
      lFoot: v3(10, -14, -10),
      rKnee: v3(-16, -30, 10),
      rFoot: v3(-8, -14, 10),
    });
    const ang = w.phase === 'ACTIVE' ? -0.35 + w.tPhase * 0.7 : -0.45;
    return {
      pose: spin,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: -6, rearY: -56, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 6, r: 9 });
    const raise = modPose(idle, { pelvis: v3(-2, -44, 0), head: v3(8, -88, 0), lFoot: v3(18, -14, -10), rFoot: v3(-20, -10, 10) });
    const smash = modPose(raise, { pelvis: v3(12, -42, 0), head: v3(26, -80, 0) });
    const t = w.phase === 'STARTUP' ? w.tPhase : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? raise : w.phase === 'ACTIVE' ? lerpPoseLocal(raise, smash, t) : lerpPoseLocal(smash, raise, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.4, -1.7, t) : w.phase === 'ACTIVE' ? lerpNum(-1.7, 0.35, t) : lerpNum(0.35, -0.4, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: -60, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 9 });
    const dunk = modPose(idle, {
      pelvis: v3(4, -44, 0),
      head: v3(22, -80, 0),
      lFoot: v3(18, -14, -10),
      rFoot: v3(-22, -16, 10),
    });
    const ang = w.phase === 'STARTUP' ? lerpNum(-1.2, 1.15, w.tPhase) : w.phase === 'ACTIVE' ? 1.38 : lerpNum(1.38, 0.4, w.tPhase);
    return {
      pose: dunk,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 8, rearY: -50, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 9, r: 11 });
    const lift = modPose(idle, {
      pelvis: v3(4, -46, 0),
      head: v3(8, -94, 0),
      lKnee: v3(22, -56, -9),
      lFoot: v3(14, -22, -9),
      rFoot: v3(-12, -2, 9),
    });
    const ang = w.phase === 'ACTIVE' ? -1.42 : -1.15;
    return {
      pose: lift,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 8, rearY: -72, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const crater = modPose(idle, {
      pelvis: v3(0, -42, 0),
      head: v3(8, -86, 0),
      lFoot: v3(16, -12, -10),
      rFoot: v3(-16, -12, 10),
    });
    return {
      pose: crater,
      weaponAngle: 1.54,
      useTwoHandGrip: { angle: 1.54, rearX: 8, rearY: -52, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 7, r: 15 });
    const hoist = modPose(idle, {
      pelvis: v3(-10, -35, 0),
      head: v3(-2, -80, 0),
      lFoot: v3(42, 0, -12),
      rFoot: v3(-48, 0, 12),
    });
    const smash = modPose(idle, {
      pelvis: v3(16, -32, 0),
      head: v3(34, -70, 0),
      lFoot: v3(50, 0, -12),
      rFoot: v3(-48, 0, 12),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.4)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, hoist, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(hoist, smash, t) : lerpPoseLocal(smash, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.28, -2.05, t) : w.phase === 'ACTIVE' ? lerpNum(-2.05, 0.25, t) : lerpNum(0.25, -0.28, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? lerpNum(-6, 18, t) : -6, rearY: w.phase === 'STARTUP' ? -78 : -48, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 10, a: 6, r: 15 });
    const squat = modPose(idle, { pelvis: v3(0, -29, 0), head: v3(10, -70, 0) });
    const vault = modPose(idle, { pelvis: v3(4, -46, 0), head: v3(2, -94, 0), lFoot: v3(34, -2, -12), rFoot: v3(-30, 0, 12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, squat, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(squat, vault, t) : lerpPoseLocal(vault, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.28, 0.65, t) : w.phase === 'ACTIVE' ? lerpNum(0.65, -1.52, t) : lerpNum(-1.52, -0.28, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 12, rearY: w.phase === 'ACTIVE' ? lerpNum(-34, -84, t) : -54, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 7, r: 14 });
    const lift = modPose(idle, { pelvis: v3(-2, -44, 0), head: v3(6, -92, 0) });
    const fault = modPose(idle, { pelvis: v3(12, -26, 0), head: v3(30, -58, 0), lFoot: v3(48, 0, -12), rFoot: v3(-48, 0, 12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.5)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, lift, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(lift, fault, t) : lerpPoseLocal(fault, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.28, -1.78, t) : w.phase === 'ACTIVE' ? lerpNum(-1.78, 0.62, t) : lerpNum(0.62, -0.28, t);
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: 14, rearY: w.phase === 'STARTUP' ? -88 : w.phase === 'ACTIVE' ? lerpNum(-88, -32, t) : -50, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 7, r: 13 });
    const coil = modPose(idle, { pelvis: v3(-6, -33, 0), head: v3(10, -76, 0) });
    const loco = modPose(idle, { pelvis: v3(18, -34, 0), head: v3(40, -70, 0), lFoot: v3(48, 0, -12), rFoot: v3(-52, 0, 12) });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, coil, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, loco, t) : lerpPoseLocal(loco, idle, t);
    const ang = -0.08;
    return {
      pose: p,
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? 22 : -4, rearY: -48, rearZ: 8, spacing: 26 },
    };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 4, r: 13 });
    const lunge = modPose(idle, {
      pelvis: v3(12, -36, 0),
      head: v3(28, -76, 0),
      lShoulder: v3(24, -64, -12),
      rShoulder: v3(20, -64, 12),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, lunge, w.tPhase) : w.phase === 'ACTIVE' ? lunge : lerpPoseLocal(lunge, idle, easeInOutQuad(w.tPhase));
    return {
      pose: p,
      weaponAngle: -1.1,
      useTwoHandGrip: { angle: -1.1, rearX: 16, rearY: -50, rearZ: 8, spacing: 24 },
    };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 15, a: 23, r: 21 });
    const windup = modPose(idle, {
      pelvis: v3(-8, -32, 0),
      head: v3(6, -78, 0),
      lFoot: v3(42, 0, -12),
      rFoot: v3(-46, 0, 12),
    });
    const helicopterSpin = modPose(idle, {
      pelvis: v3(8, -42, 0),
      head: v3(18, -88, 0),
      lFoot: v3(44, -4, -12),
      rFoot: v3(-44, -4, 12),
    });
    const upperLeap = modPose(idle, {
      pelvis: v3(12, -52, 0),
      head: v3(16, -98, 0),
      lFoot: v3(38, -12, -12),
      rFoot: v3(-38, -10, 12),
    });
    const anvilCrash = modPose(idle, {
      pelvis: v3(16, -22, 0),
      head: v3(36, -56, 0),
      lFoot: v3(52, 0, -12),
      rFoot: v3(-50, 0, 12),
    });
    if (w.phase === 'STARTUP') {
      const t = easeOutCubic(w.tPhase);
      const ang = lerpNum(-0.28, -2.18, t);
      return {
        pose: lerpPoseLocal(idle, windup, t),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: -6, rearY: lerpNum(-47, -84, t), rearZ: 8, spacing: 26 },
      };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.44) {
        const sub = w.tPhase / 0.44;
        const ang = lerpNum(-2.18, 0.72, sub);
        return {
          pose: lerpPoseLocal(windup, helicopterSpin, Math.min(1, sub * 1.4)),
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: 12, rearY: -62, rearZ: 8, spacing: 26 },
        };
      }
      if (w.tPhase < 0.68) {
        const sub = (w.tPhase - 0.44) / 0.24;
        const ang = lerpNum(0.72, -1.68, easeOutCubic(sub));
        return {
          pose: lerpPoseLocal(helicopterSpin, upperLeap, easeOutCubic(sub)),
          weaponAngle: ang,
          useTwoHandGrip: { angle: ang, rearX: 14, rearY: lerpNum(-62, -84, sub), rearZ: 8, spacing: 26 },
        };
      }
      const sub = (w.tPhase - 0.68) / 0.32;
      const slamT = Math.min(1, sub * 1.45);
      const ang = lerpNum(-1.68, 0.44, easeOutCubic(slamT));
      return {
        pose: lerpPoseLocal(upperLeap, anvilCrash, easeOutCubic(slamT)),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: lerpNum(14, 22, slamT), rearY: lerpNum(-84, -30, slamT), rearZ: 8, spacing: 26 },
      };
    }
    const t = easeInOutQuad(w.tPhase);
    const ang = lerpNum(0.44, -0.28, t);
    return {
      pose: lerpPoseLocal(anvilCrash, idle, t),
      weaponAngle: ang,
      useTwoHandGrip: { angle: ang, rearX: lerpNum(22, -14, t), rearY: lerpNum(-30, -47, t), rearZ: 10, spacing: 30 },
    };
  }

  return null;
}

/**
 * Fighter #6: IGNIS (Spectral Flame Gauntlets — Cinder Brawler)
 * Peekaboo boxer weave, dual articulated astral claw-fists, blazing greave kicks.
 */
export function evaluateIgnisCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'IDLE') {
    const bob = Math.sin(sf * 0.11) * 3.0;
    const shift = Math.sin(sf * 0.055) * 2.2;
    const p = modPose(idle, {
      pelvis: v3(shift, -43 + bob * 0.65, 0),
      head: v3(6 + shift * 0.9, -92 + bob, 0),
      lShoulder: v3(4 + shift, -76 + bob * 0.85, -11),
      rShoulder: v3(-4 + shift, -76 + bob * 0.85, 11),
      lHand: v3(18 + shift * 1.1, -82 + bob * 0.9, -10),
      rHand: v3(-8 + shift * 1.1, -80 + bob * 0.9, 11),
    });
    return {
      pose: p,
      weaponAngle: -2.42 + Math.sin(sf * 0.09) * 0.08,
      offhandAngle: -0.72 - Math.cos(sf * 0.09) * 0.08,
    };
  }

  if (f.state === 'WALK') {
    const speedRatio = Math.min(1.2, Math.max(0.4, Math.abs(f.vx) / 6.0));
    const phase = f.walkPhase;
    const sL = Math.sin(phase);
    const cL = Math.cos(phase);
    const sR = -sL;
    const cR = -cL;
    const bob = Math.cos(phase * 2) * 3.2 * speedRatio;
    const hipY = -41 + bob;
    const stride = 29 * speedRatio;
    const liftL = cL > 0 ? Math.pow(cL, 0.72) * 16 * speedRatio : 0;
    const liftR = cR > 0 ? Math.pow(cR, 0.72) * 16 * speedRatio : 0;
    const p = modPose(idle, {
      pelvis: v3(9 * speedRatio, hipY, 0),
      lHip: v3(13 * speedRatio, hipY, -8),
      rHip: v3(5 * speedRatio, hipY, 8),
      lShoulder: v3(16 * speedRatio, hipY - 31, -11),
      rShoulder: v3(10 * speedRatio, hipY - 31, 11),
      head: v3(20 * speedRatio, hipY - 46, 0),
      lElbow: v3(24, hipY - 22, -13),
      lHand: v3(28 + sL * 4, hipY - 36, -10),
      rElbow: v3(0, hipY - 22, 13),
      rHand: v3(4 - sL * 4, hipY - 35, 11),
      lKnee: v3(sL * stride * 0.54 + 13, hipY * 0.52 - liftL * 0.55, -10),
      lFoot: v3(sL * stride + 4, -liftL, -10),
      rKnee: v3(sR * stride * 0.54 + 13, hipY * 0.52 - liftR * 0.55, 10),
      rFoot: v3(sR * stride - 4, -liftR, 10),
    });
    return { pose: p, weaponAngle: -2.25, offhandAngle: -0.82 };
  }

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-2, -39, 0),
      head: v3(10, -83, 0),
      lElbow: v3(20, -70, -10),
      lHand: v3(22, -84, -6),
      rElbow: v3(14, -68, 10),
      rHand: v3(16, -82, 6),
      lFoot: v3(36, 0, -10),
      rFoot: v3(-34, 0, 10),
    });
    return { pose: p, weaponAngle: -0.78, offhandAngle: -0.78 };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(2, -46, 0),
      head: v3(8, -94, 0),
      lHand: v3(24, -104, -6),
      rHand: v3(16, -102, 6),
      lFoot: v3(28, -4, -9),
      rFoot: v3(-24, 0, 9),
    });
    return { pose: p, weaponAngle: -1.42, offhandAngle: -1.42 };
  }

  if (f.state === 'DASH') {
    const weave = modPose(idle, {
      pelvis: v3(16, -34, 0),
      head: v3(40, -68, 0),
      lShoulder: v3(28, -56, -11),
      rShoulder: v3(22, -56, 11),
      lElbow: v3(36, -50, -12),
      lHand: v3(36, -64, -9),
      rElbow: v3(14, -48, 12),
      rHand: v3(14, -60, 10),
      lFoot: v3(34, -2, -10),
      rFoot: v3(-48, -8, 10),
    });
    if (sf <= 2) {
      return { pose: lerpPoseLocal(idle, weave, sf / 2), weaponAngle: -2.4, offhandAngle: -0.8 };
    }
    if (sf <= 9) {
      return { pose: weave, weaponAngle: -2.55, offhandAngle: -0.6 };
    }
    const u = easeInOutQuad((sf - 9) / 3);
    return { pose: lerpPoseLocal(weave, idle, u), weaponAngle: lerpNum(-2.55, -2.42, u), offhandAngle: -0.72 };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 4, r: 6 });
    const chamber = modPose(idle, { pelvis: v3(-2, -41, 0), lHand: v3(8, -78, -10) });
    const jab = modPose(idle, {
      pelvis: v3(12, -41, 0),
      head: v3(26, -86, 0),
      lShoulder: v3(22, -72, -10),
      lElbow: v3(44, -74, -8),
      lHand: v3(66, -74, -4),
      rHand: v3(0, -78, 11),
      lFoot: v3(44, 0, -10),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, chamber, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(chamber, jab, easeOutCubic(Math.min(1, w.tPhase * 2.2)))
          : lerpPoseLocal(jab, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -2.42, offhandAngle: 0.02 };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 4, r: 7 });
    const pivot = modPose(idle, { pelvis: v3(2, -40, 0), rElbow: v3(-16, -68, 14), rHand: v3(-22, -72, 12) });
    const hook = modPose(idle, {
      pelvis: v3(14, -41, 0),
      head: v3(26, -85, 0),
      lHand: v3(-8, -74, -12),
      rShoulder: v3(22, -72, 10),
      rElbow: v3(44, -72, 6),
      rHand: v3(64, -72, 2),
      lFoot: v3(46, 0, -10),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, pivot, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(pivot, hook, easeOutCubic(Math.min(1, w.tPhase * 2)))
          : lerpPoseLocal(hook, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: w.phase === 'ACTIVE' ? 0.04 : -2.2, offhandAngle: -2.3 };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 10 });
    const chamber = modPose(idle, { pelvis: v3(0, -40, 0), lKnee: v3(18, -32, -10), lFoot: v3(12, -18, -10) });
    const greave = modPose(idle, {
      pelvis: v3(6, -44, 0),
      head: v3(-2, -92, 0),
      lHip: v3(10, -44, -8),
      lKnee: v3(32, -56, -8),
      lFoot: v3(58, -64, -6),
      lHand: v3(-12, -78, -12),
      rHand: v3(14, -84, 10),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, chamber, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(chamber, greave, easeOutCubic(Math.min(1, w.tPhase * 1.9)))
          : lerpPoseLocal(greave, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.65, offhandAngle: -2.35 };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const dip = modPose(idle, { pelvis: v3(2, -33, 0), head: v3(10, -76, 0), rHand: v3(6, -46, 10) });
    const upper = modPose(idle, {
      pelvis: v3(8, -46, 0),
      head: v3(12, -96, 0),
      rShoulder: v3(14, -80, 10),
      rElbow: v3(26, -98, 6),
      rHand: v3(34, -118, 2),
      lHand: v3(-6, -74, -10),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, dip, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(dip, upper, easeOutCubic(Math.min(1, w.tPhase * 2)))
          : lerpPoseLocal(upper, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.42, offhandAngle: -2.4 };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const low = modPose(idle, {
      pelvis: v3(6, -29, 0),
      head: v3(18, -68, 0),
      lKnee: v3(30, -14, -9),
      lFoot: v3(56, -4, -9),
      rFoot: v3(-38, 0, 9),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, low, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? low
          : lerpPoseLocal(low, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.9, offhandAngle: -1.1 };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const spin = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(6, -94, 0),
      lHand: v3(-36, -68, -10),
      rHand: v3(36, -68, 10),
      lKnee: v3(18, -32, -8),
      lFoot: v3(10, -14, -8),
      rKnee: v3(-16, -32, 8),
      rFoot: v3(-8, -14, 8),
    });
    return { pose: spin, weaponAngle: 0.15, offhandAngle: 2.95 };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const cock = modPose(idle, { pelvis: v3(-4, -46, 0), rHand: v3(-20, -76, 12), lFoot: v3(16, -16, -9) });
    const haymaker = modPose(idle, {
      pelvis: v3(14, -44, 0),
      head: v3(30, -82, 0),
      rShoulder: v3(24, -70, 10),
      rElbow: v3(44, -68, 6),
      rHand: v3(66, -66, 2),
      lHand: v3(-14, -64, -12),
      lFoot: v3(18, -18, -9),
      rFoot: v3(-28, -12, 9),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, cock, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(cock, haymaker, easeOutCubic(w.tPhase))
          : lerpPoseLocal(haymaker, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: 0.08, offhandAngle: -2.4 };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const axe = modPose(idle, {
      pelvis: v3(4, -48, 0),
      head: v3(18, -88, 0),
      lKnee: v3(22, -22, -8),
      lFoot: v3(16, 12, -8),
      rKnee: v3(-14, -30, 8),
      rFoot: v3(-20, -14, 8),
      lHand: v3(-12, -84, -10),
      rHand: v3(16, -88, 10),
    });
    const p = w.phase === 'RECOVERY' ? lerpPoseLocal(axe, idle, easeInOutQuad(w.tPhase)) : axe;
    return { pose: p, weaponAngle: -1.8, offhandAngle: -1.4 };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const phoenix = modPose(idle, {
      pelvis: v3(4, -50, 0),
      head: v3(8, -100, 0),
      rShoulder: v3(12, -84, 10),
      rElbow: v3(20, -104, 6),
      rHand: v3(24, -124, 2),
      lHand: v3(-10, -82, -10),
      lKnee: v3(24, -60, -8),
      lFoot: v3(16, -24, -8),
      rFoot: v3(-10, -2, 8),
    });
    return { pose: phoenix, weaponAngle: -1.48, offhandAngle: -1.85 };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const drop = modPose(idle, {
      pelvis: v3(0, -46, 0),
      head: v3(10, -92, 0),
      lFoot: v3(10, 6, -8),
      rFoot: v3(-10, 6, 8),
      lHand: v3(22, -88, -10),
      rHand: v3(-22, -88, 10),
    });
    return { pose: drop, weaponAngle: -2.1, offhandAngle: -0.9 };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 6, r: 14 });
    const coil = modPose(idle, {
      pelvis: v3(-8, -39, 0),
      head: v3(6, -84, 0),
      lHand: v3(-16, -74, -12),
      rHand: v3(-22, -70, 12),
      lFoot: v3(40, 0, -10),
      rFoot: v3(-42, 0, 10),
    });
    const smash = modPose(idle, {
      pelvis: v3(16, -38, 0),
      head: v3(32, -78, 0),
      lShoulder: v3(26, -66, -10),
      lElbow: v3(48, -68, -6),
      lHand: v3(68, -68, -2),
      rShoulder: v3(22, -66, 10),
      rElbow: v3(46, -66, 6),
      rHand: v3(66, -66, 2),
      lFoot: v3(48, 0, -10),
      rFoot: v3(-48, 0, 10),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, coil, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(coil, smash, easeOutCubic(Math.min(1, w.tPhase * 1.8)))
          : lerpPoseLocal(smash, idle, easeInOutQuad(w.tPhase));
    const ang = w.phase === 'ACTIVE' ? 0.04 : -2.4;
    const oAng = w.phase === 'ACTIVE' ? 0.04 : -2.2;
    return { pose: p, weaponAngle: ang, offhandAngle: oAng };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 6, r: 14 });
    const crouch = modPose(idle, { pelvis: v3(0, -32, 0), head: v3(10, -76, 0), rHand: v3(8, -48, 8), lHand: v3(14, -48, -8) });
    const shoryu = modPose(idle, {
      pelvis: v3(6, -54, 0),
      head: v3(6, -106, 0),
      rElbow: v3(22, -104, 6),
      rHand: v3(28, -124, 2),
      lElbow: v3(16, -98, -6),
      lHand: v3(20, -118, -2),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, crouch, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(crouch, shoryu, easeOutCubic(w.tPhase))
          : lerpPoseLocal(shoryu, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.48, offhandAngle: -1.52 };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 10, a: 6, r: 13 });
    const raise = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(10, -98, 0),
      lHand: v3(16, -114, -8),
      rHand: v3(10, -116, 8),
    });
    const groundbreak = modPose(idle, {
      pelvis: v3(12, -29, 0),
      head: v3(28, -66, 0),
      lHand: v3(46, -16, -8),
      rHand: v3(42, -14, 8),
      lFoot: v3(44, 0, -10),
      rFoot: v3(-44, 0, 10),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, raise, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(raise, groundbreak, easeOutCubic(Math.min(1, w.tPhase * 1.7)))
          : lerpPoseLocal(groundbreak, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: w.phase === 'ACTIVE' ? 0.95 : -1.5, offhandAngle: w.phase === 'ACTIVE' ? 0.95 : -1.5 };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 7, a: 7, r: 12 });
    const coil = modPose(idle, { pelvis: v3(-6, -37, 0), rHand: v3(-16, -64, 10), lHand: v3(-10, -64, -10) });
    const surge = modPose(idle, {
      pelvis: v3(18, -39, 0),
      head: v3(36, -78, 0),
      lHand: v3(64, -64, -8),
      rHand: v3(64, -64, 8),
      lFoot: v3(46, 0, -10),
      rFoot: v3(-50, 0, 10),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, coil, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(coil, surge, easeOutCubic(Math.min(1, w.tPhase * 1.8)))
          : lerpPoseLocal(surge, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: 0.0, offhandAngle: 0.0 };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 4, r: 12 });
    const grab = modPose(idle, {
      pelvis: v3(12, -41, 0),
      head: v3(26, -84, 0),
      rHand: v3(60, -70, 4),
      lHand: v3(44, -68, -6),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, grab, w.tPhase) : w.phase === 'ACTIVE' ? grab : lerpPoseLocal(grab, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: 0.05, offhandAngle: 0.1 };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 12, a: 22, r: 18 });
    const flareOpen = modPose(idle, {
      pelvis: v3(-6, -35, 0),
      head: v3(10, -80, 0),
      lShoulder: v3(-2, -66, -14),
      lElbow: v3(-16, -68, -20),
      lHand: v3(-26, -76, -24),
      rShoulder: v3(-2, -66, 14),
      rElbow: v3(-16, -68, 20),
      rHand: v3(-26, -76, 24),
      lFoot: v3(38, 0, -10),
      rFoot: v3(-42, 0, 10),
    });
    const boxerRush = modPose(idle, {
      pelvis: v3(14, -40, 0),
      head: v3(28, -82, 0),
      lShoulder: v3(22, -68, -10),
      lElbow: v3(40, -68, -6),
      lHand: v3(58, -70, -2),
      rShoulder: v3(14, -68, 10),
      rElbow: v3(-8, -64, 14),
      rHand: v3(-14, -68, 14),
      lFoot: v3(44, 0, -10),
      rFoot: v3(-46, 0, 10),
    });
    const clapCrash = modPose(idle, {
      pelvis: v3(18, -38, 0),
      head: v3(34, -78, 0),
      lShoulder: v3(28, -64, -10),
      lElbow: v3(48, -66, -6),
      lHand: v3(68, -66, -2),
      rShoulder: v3(28, -64, 10),
      rElbow: v3(48, -66, 6),
      rHand: v3(68, -66, 2),
      lFoot: v3(48, 0, -10),
      rFoot: v3(-50, 0, 10),
    });
    const phoenixRise = modPose(idle, {
      pelvis: v3(12, -52, 0),
      head: v3(14, -104, 0),
      lShoulder: v3(14, -84, -10),
      lElbow: v3(22, -104, -6),
      lHand: v3(28, -124, -2),
      rShoulder: v3(14, -84, 10),
      rElbow: v3(22, -104, 6),
      rHand: v3(28, -124, 2),
      lFoot: v3(34, -8, -10),
      rFoot: v3(-36, 0, 10),
    });
    if (w.phase === 'STARTUP') {
      const t = easeOutCubic(w.tPhase);
      return {
        pose: lerpPoseLocal(idle, flareOpen, t),
        weaponAngle: lerpNum(-2.4, -2.85, t),
        offhandAngle: lerpNum(-0.7, -2.85, t),
      };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.38) {
        const sub = easeOutCubic(w.tPhase / 0.38);
        return {
          pose: lerpPoseLocal(flareOpen, boxerRush, sub),
          weaponAngle: lerpNum(-2.85, -1.85, sub),
          offhandAngle: lerpNum(-2.85, 0.02, sub),
        };
      }
      if (w.tPhase < 0.72) {
        const sub = easeOutCubic((w.tPhase - 0.38) / 0.34);
        return {
          pose: lerpPoseLocal(boxerRush, clapCrash, sub),
          weaponAngle: lerpNum(-1.85, 0.04, sub),
          offhandAngle: lerpNum(0.02, -0.04, sub),
        };
      }
      const sub = easeOutCubic((w.tPhase - 0.72) / 0.28);
      return {
        pose: lerpPoseLocal(clapCrash, phoenixRise, sub),
        weaponAngle: lerpNum(0.04, -1.48, sub),
        offhandAngle: lerpNum(-0.04, -1.52, sub),
      };
    }
    const t = easeInOutQuad(w.tPhase);
    return {
      pose: lerpPoseLocal(phoenixRise, idle, t),
      weaponAngle: lerpNum(-1.48, -2.42, t),
      offhandAngle: lerpNum(-1.52, -0.72, t),
    };
  }

  return null;
}

/**
 * Fighter #7: CROSSFIRE (Twin Azure Ink Pistols — Marksman)
 * Leaned-back marksman idle aiming white/azure hand-cannon + trailing black pistol, gun-fu CQC & crossfire volleys.
 */
export function evaluateCrossfireCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'IDLE') {
    const aimBreath = Math.sin(sf * 0.068) * 2.0;
    const tilt = Math.cos(sf * 0.034) * 1.8;
    const p = modPose(idle, {
      pelvis: v3(-4 + tilt * 0.5, -46 + aimBreath * 0.5, 0),
      head: v3(-10 + tilt, -96 + aimBreath * 0.8, 0),
      lShoulder: v3(-8 + tilt * 0.5, -80 + aimBreath * 0.6, -10),
      lElbow: v3(-16, -66 + aimBreath * 0.5, -12),
      lHand: v3(-20 + tilt * 0.4, -55 + aimBreath * 0.5, -10),
      rElbow: v3(22 + tilt * 0.5, -78 + aimBreath * 0.4, 10),
      rHand: v3(42 + tilt * 0.4, -78 + Math.sin(sf * 0.068 - 0.5) * 1.4, 6),
    });
    return {
      pose: p,
      weaponAngle: -0.05 + Math.sin(sf * 0.068) * 0.03,
      offhandAngle: 2.02 - Math.sin(sf * 0.068) * 0.04,
    };
  }

  if (f.state === 'WALK') {
    const speedRatio = Math.min(1.18, Math.max(0.4, Math.abs(f.vx) / 6.0));
    const phase = f.walkPhase;
    const sL = Math.sin(phase);
    const cL = Math.cos(phase);
    const sR = -sL;
    const cR = -cL;
    const hipY = -44 + Math.cos(phase * 2) * 2.6 * speedRatio;
    const stride = 28 * speedRatio;
    const liftL = cL > 0 ? Math.pow(cL, 0.72) * 16 * speedRatio : 0;
    const liftR = cR > 0 ? Math.pow(cR, 0.72) * 16 * speedRatio : 0;
    const p = modPose(idle, {
      pelvis: v3(7 * speedRatio, hipY, 0),
      lHip: v3(11 * speedRatio, hipY, -7),
      rHip: v3(3 * speedRatio, hipY, 7),
      lShoulder: v3(11 * speedRatio, hipY - 33, -10),
      rShoulder: v3(9 * speedRatio, hipY - 33, 10),
      head: v3(12 * speedRatio, hipY - 49, 0),
      lElbow: v3(-4 - sL * 6 * speedRatio, hipY - 18, -12),
      lHand: v3(-12 - sL * 9 * speedRatio, hipY - 7, -10),
      rElbow: v3(28, hipY - 26, 10),
      rHand: v3(46, hipY - 24, 6),
      lKnee: v3(sL * stride * 0.54 + 12, hipY * 0.52 - liftL * 0.5, -8),
      lFoot: v3(sL * stride + 4, -liftL, -8),
      rKnee: v3(sR * stride * 0.54 + 10, hipY * 0.52 - liftR * 0.5, 8),
      rFoot: v3(sR * stride - 4, -liftR, 8),
    });
    return {
      pose: p,
      weaponAngle: -0.12 + Math.sin(phase - 0.5) * 0.06,
      offhandAngle: 1.85 - Math.sin(phase - 0.5) * 0.08,
    };
  }

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-4, -42, 0),
      head: v3(8, -88, 0),
      lElbow: v3(16, -68, -10),
      lHand: v3(22, -82, -5),
      rElbow: v3(14, -64, 10),
      rHand: v3(20, -78, 5),
      lFoot: v3(34, 0, -8),
      rFoot: v3(-30, 0, 8),
    });
    return { pose: p, weaponAngle: -1.1, offhandAngle: -1.15 };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(2, -48, 0),
      head: v3(6, -96, 0),
      lHand: v3(22, -102, -5),
      rHand: v3(18, -98, 5),
      lFoot: v3(24, -4, -8),
      rFoot: v3(-20, 0, 8),
    });
    return { pose: p, weaponAngle: -1.62, offhandAngle: -1.42 };
  }

  if (f.state === 'DASH') {
    const slide = modPose(idle, {
      pelvis: v3(16, -34, 0),
      head: v3(38, -68, 0),
      lShoulder: v3(28, -56, -10),
      rShoulder: v3(22, -56, 10),
      lElbow: v3(10, -48, -12),
      lHand: v3(-12, -38, -12),
      rElbow: v3(2, -46, 12),
      rHand: v3(-18, -36, 13),
      lFoot: v3(32, -4, -8),
      rFoot: v3(-48, -8, 8),
    });
    if (sf <= 2) {
      return { pose: lerpPoseLocal(idle, slide, sf / 2), weaponAngle: lerpNum(-0.05, -2.85, sf / 2), offhandAngle: 2.5 };
    }
    if (sf <= 9) {
      return { pose: slide, weaponAngle: -2.85, offhandAngle: 2.68 };
    }
    const u = easeInOutQuad((sf - 9) / 3);
    return { pose: lerpPoseLocal(slide, idle, u), weaponAngle: lerpNum(-2.85, -0.05, u), offhandAngle: lerpNum(2.68, 2.02, u) };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 4, r: 6 });
    const draw = modPose(idle, { pelvis: v3(0, -45, 0), lHand: v3(-8, -66, -10) });
    const whip = modPose(idle, {
      pelvis: v3(12, -44, 0),
      head: v3(22, -88, 0),
      lShoulder: v3(20, -74, -10),
      lElbow: v3(42, -74, -8),
      lHand: v3(62, -72, -4),
      rHand: v3(10, -70, 12),
      lFoot: v3(40, 0, -8),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, draw, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(draw, whip, easeOutCubic(Math.min(1, w.tPhase * 2.1)))
          : lerpPoseLocal(whip, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.9, offhandAngle: 0.04 };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 4, r: 7 });
    const recoil = modPose(idle, { pelvis: v3(0, -44, 0), rHand: v3(18, -78, 10) });
    const muzzle = modPose(idle, {
      pelvis: v3(14, -44, 0),
      head: v3(24, -88, 0),
      rShoulder: v3(22, -74, 10),
      rElbow: v3(44, -76, 6),
      rHand: v3(62, -76, 3),
      lHand: v3(18, -68, -10),
      lFoot: v3(42, 0, -8),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, recoil, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(recoil, muzzle, easeOutCubic(Math.min(1, w.tPhase * 2)))
          : lerpPoseLocal(muzzle, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: 0.02, offhandAngle: -0.25 };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 10 });
    const brace = modPose(idle, { pelvis: v3(2, -43, 0), lHand: v3(30, -72, -6), rHand: v3(24, -76, 6) });
    const hipShot = modPose(idle, {
      pelvis: v3(-8, -44, 0),
      head: v3(-16, -92, 0),
      rShoulder: v3(-2, -76, 10),
      rElbow: v3(20, -74, 8),
      rHand: v3(42, -76, 5),
      lShoulder: v3(0, -76, -10),
      lElbow: v3(24, -70, -8),
      lHand: v3(46, -68, -5),
      lFoot: v3(36, 0, -8),
      rFoot: v3(-34, 0, 8),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, brace, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(brace, hipShot, easeOutCubic(w.tPhase))
          : lerpPoseLocal(hipShot, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -0.06, offhandAngle: 0.04 };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 9 });
    const dip = modPose(idle, { pelvis: v3(0, -39, 0), head: v3(6, -86, 0) });
    const snap = modPose(idle, {
      pelvis: v3(2, -48, 0),
      head: v3(0, -98, 0),
      rElbow: v3(16, -96, 8),
      rHand: v3(24, -118, 4),
      lHand: v3(12, -102, -6),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, dip, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(dip, snap, easeOutCubic(Math.min(1, w.tPhase * 2)))
          : lerpPoseLocal(snap, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.48, offhandAngle: -1.35 };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const low = modPose(idle, {
      pelvis: v3(8, -32, 0),
      head: v3(18, -72, 0),
      rHand: v3(36, -44, 6),
      lHand: v3(26, -42, -8),
      lFoot: v3(42, 0, -8),
      rFoot: v3(-40, 0, 8),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, low, w.tPhase) : w.phase === 'ACTIVE' ? low : lerpPoseLocal(low, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: 0.42, offhandAngle: 0.55 };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const halo = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(4, -96, 0),
      rHand: v3(42, -74, 8),
      lHand: v3(-42, -74, -8),
      lKnee: v3(18, -34, -8),
      lFoot: v3(10, -14, -8),
      rKnee: v3(-16, -34, 8),
      rFoot: v3(-8, -14, 8),
    });
    return { pose: halo, weaponAngle: 0.0, offhandAngle: Math.PI };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const aim = modPose(idle, {
      pelvis: v3(-6, -46, 0),
      head: v3(-14, -92, 0),
      rHand: v3(44, -76, 6),
      lHand: v3(32, -70, -8),
      lFoot: v3(20, -16, -8),
      rFoot: v3(-22, -12, 8),
    });
    const p = w.phase === 'RECOVERY' ? lerpPoseLocal(aim, idle, easeInOutQuad(w.tPhase)) : aim;
    return { pose: p, weaponAngle: -0.02, offhandAngle: 0.08 };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const thruster = modPose(idle, {
      pelvis: v3(4, -48, 0),
      head: v3(16, -90, 0),
      rElbow: v3(12, -52, 8),
      rHand: v3(14, -30, 6),
      lElbow: v3(-10, -52, -8),
      lHand: v3(-12, -32, -6),
      lFoot: v3(18, -12, -8),
      rFoot: v3(-20, -14, 8),
    });
    return { pose: thruster, weaponAngle: 1.5, offhandAngle: 1.62 };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const jet = modPose(idle, {
      pelvis: v3(2, -50, 0),
      head: v3(4, -100, 0),
      rElbow: v3(12, -52, 8),
      rHand: v3(10, -32, 6),
      lElbow: v3(-12, -52, -8),
      lHand: v3(-10, -32, -6),
      lKnee: v3(22, -60, -8),
      lFoot: v3(14, -24, -8),
      rFoot: v3(-10, -2, 8),
    });
    return { pose: jet, weaponAngle: 1.54, offhandAngle: 1.58 };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const dive = modPose(idle, {
      pelvis: v3(0, -46, 0),
      head: v3(10, -94, 0),
      rHand: v3(14, -28, 6),
      lHand: v3(-14, -28, -6),
      lFoot: v3(14, -12, -8),
      rFoot: v3(-14, -12, 8),
    });
    return { pose: dive, weaponAngle: 1.54, offhandAngle: 1.54 };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 6, r: 14 });
    const charge = modPose(idle, {
      pelvis: v3(-4, -43, 0),
      head: v3(-8, -90, 0),
      rHand: v3(28, -76, 6),
      lHand: v3(22, -74, -6),
      lFoot: v3(36, 0, -8),
      rFoot: v3(-34, 0, 8),
    });
    const blast = modPose(idle, {
      pelvis: v3(-12, -45, 0),
      head: v3(-18, -94, 0),
      rShoulder: v3(0, -78, 10),
      rElbow: v3(24, -80, 8),
      rHand: v3(46, -80, 5),
      lShoulder: v3(-4, -76, -10),
      lElbow: v3(16, -74, -8),
      lHand: v3(38, -74, -5),
      lFoot: v3(38, 0, -8),
      rFoot: v3(-38, 0, 8),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, charge, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(charge, blast, easeOutCubic(Math.min(1, w.tPhase * 1.9)))
          : lerpPoseLocal(blast, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -0.02, offhandAngle: 0.04 };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 6, r: 14 });
    const crouch = modPose(idle, { pelvis: v3(0, -35, 0), head: v3(6, -80, 0) });
    const cannonade = modPose(idle, {
      pelvis: v3(2, -48, 0),
      head: v3(-4, -98, 0),
      rElbow: v3(14, -96, 8),
      rHand: v3(20, -118, 4),
      lElbow: v3(6, -94, -8),
      lHand: v3(12, -114, -4),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, crouch, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(crouch, cannonade, easeOutCubic(w.tPhase))
          : lerpPoseLocal(cannonade, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.5, offhandAngle: -1.56 };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 10, a: 6, r: 13 });
    const mortar = modPose(idle, {
      pelvis: v3(6, -33, 0),
      head: v3(20, -72, 0),
      rHand: v3(34, -46, 6),
      lHand: v3(28, -44, -6),
      lFoot: v3(40, 0, -8),
      rFoot: v3(-40, 0, 8),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, mortar, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? mortar
          : lerpPoseLocal(mortar, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: 0.68, offhandAngle: 0.78 };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 7, r: 12 });
    const flash = modPose(idle, {
      pelvis: v3(16, -42, 0),
      head: v3(30, -84, 0),
      rHand: v3(56, -74, 5),
      lHand: v3(46, -68, -6),
      lFoot: v3(44, 0, -8),
      rFoot: v3(-48, 0, 8),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, flash, easeOutCubic(w.tPhase * 0.7))
        : w.phase === 'ACTIVE'
          ? flash
          : lerpPoseLocal(flash, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -0.04, offhandAngle: 0.08 };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 4, r: 12 });
    const grab = modPose(idle, {
      pelvis: v3(10, -44, 0),
      head: v3(22, -88, 0),
      lHand: v3(58, -76, -6),
      rHand: v3(44, -74, 5),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, grab, w.tPhase) : w.phase === 'ACTIVE' ? grab : lerpPoseLocal(grab, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -0.1, offhandAngle: -0.25 };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 26, r: 18 });
    const crossDraw = modPose(idle, {
      pelvis: v3(-6, -38, 0),
      head: v3(-4, -84, 0),
      rElbow: v3(-10, -68, 12),
      rHand: v3(12, -74, 8),
      lElbow: v3(-8, -66, -12),
      lHand: v3(-18, -72, -8),
      lFoot: v3(36, 0, -8),
      rFoot: v3(-38, 0, 8),
    });
    const dualVolley = modPose(idle, {
      pelvis: v3(-8, -44, 0),
      head: v3(-12, -92, 0),
      rShoulder: v3(2, -76, 10),
      rElbow: v3(26, -78, 8),
      rHand: v3(48, -78, 5),
      lShoulder: v3(0, -76, -10),
      lElbow: v3(24, -70, -8),
      lHand: v3(46, -68, -5),
      lFoot: v3(40, 0, -8),
      rFoot: v3(-40, 0, 8),
    });
    const cannonLock = modPose(idle, {
      pelvis: v3(-12, -40, 0),
      head: v3(-14, -86, 0),
      rShoulder: v3(-2, -72, 10),
      rElbow: v3(24, -74, 6),
      rHand: v3(48, -74, 2),
      lShoulder: v3(-4, -72, -10),
      lElbow: v3(18, -64, -8),
      lHand: v3(38, -68, -4),
      lFoot: v3(44, 0, -8),
      rFoot: v3(-44, 0, 8),
    });
    const cannonRecoil = modPose(idle, {
      pelvis: v3(-18, -44, 0),
      head: v3(-24, -92, 0),
      rShoulder: v3(-8, -78, 10),
      rElbow: v3(16, -86, 6),
      rHand: v3(38, -94, 2),
      lShoulder: v3(-10, -78, -10),
      lElbow: v3(12, -76, -8),
      lHand: v3(30, -80, -4),
      lFoot: v3(36, 0, -8),
      rFoot: v3(-46, 0, 8),
    });
    if (w.phase === 'STARTUP') {
      const t = easeOutCubic(w.tPhase);
      return {
        pose: lerpPoseLocal(idle, crossDraw, t),
        weaponAngle: lerpNum(-0.05, -2.25, t),
        offhandAngle: lerpNum(2.02, -0.85, t),
      };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.54) {
        const sub = w.tPhase / 0.54;
        const kick = Math.sin(sub * Math.PI * 6) * 0.16;
        return {
          pose: lerpPoseLocal(crossDraw, dualVolley, Math.min(1, sub * 2.2)),
          weaponAngle: -0.04 + kick,
          offhandAngle: 0.06 - kick,
        };
      }
      if (w.tPhase < 0.78) {
        const sub = (w.tPhase - 0.54) / 0.24;
        return {
          pose: lerpPoseLocal(dualVolley, cannonLock, easeOutCubic(sub)),
          weaponAngle: lerpNum(-0.04, 0.0, sub),
          offhandAngle: lerpNum(0.06, -0.02, sub),
        };
      }
      const sub = (w.tPhase - 0.78) / 0.22;
      return {
        pose: lerpPoseLocal(cannonLock, cannonRecoil, easeOutCubic(Math.min(1, sub * 1.4))),
        weaponAngle: lerpNum(0.0, -0.34, easeOutCubic(sub)),
        offhandAngle: lerpNum(-0.02, -0.26, easeOutCubic(sub)),
      };
    }
    const t = easeInOutQuad(w.tPhase);
    return {
      pose: lerpPoseLocal(cannonRecoil, idle, t),
      weaponAngle: lerpNum(-0.34, -0.05, t),
      offhandAngle: lerpNum(-0.26, 2.02, t),
    };
  }

  return null;
}

/**
 * Fighter #8: KARD (Orbiting Tarot & Playing Cards — Trickster Arcanist)
 * Weightless levitating posture, wide splayed conjurer hands, crossing fan throws, Royal Flush Guillotine.
 */
export function evaluateKardCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;

  if (f.state === 'IDLE') {
    const floatBob = Math.sin(sf * 0.082) * 3.4;
    const sway = Math.cos(sf * 0.055) * 2.2;
    const p = modPose(idle, {
      pelvis: v3(2 + sway * 0.5, -47 + floatBob, 0),
      head: v3(14 + sway * 0.8, -96 + floatBob * 1.15, 0),
      lShoulder: v3(10 + sway * 0.5, -81 + floatBob, -10),
      lElbow: v3(30 + sway, -73 + floatBob * 0.85, -13),
      lHand: v3(46 + sway * 1.2, -55 + Math.sin(sf * 0.095) * 4, -9),
      rShoulder: v3(2 + sway * 0.5, -81 + floatBob, 10),
      rElbow: v3(-16 - sway * 0.8, -73 + floatBob * 0.85, 13),
      rHand: v3(-26 - sway, -87 + Math.cos(sf * 0.095) * 4, 10),
      lKnee: v3(26 + sway * 0.4, -25 + floatBob * 0.6, -8),
      lFoot: v3(24 + sway * 0.4, -3 + floatBob * 0.4, -8),
      rKnee: v3(-14 + sway * 0.4, -23 + floatBob * 0.6, 9),
      rFoot: v3(-26 + sway * 0.4, -1 + floatBob * 0.4, 9),
    });
    return {
      pose: p,
      weaponAngle: -0.36 + Math.sin(sf * 0.07) * 0.16,
      offhandAngle: 0.28 + Math.cos(sf * 0.07) * 0.16,
    };
  }

  if (f.state === 'WALK') {
    const speedRatio = Math.min(1.2, Math.max(0.4, Math.abs(f.vx) / 6.7));
    const phase = f.walkPhase;
    const glideBob = Math.sin(phase * 2) * 3.2 * speedRatio;
    const hipY = -47 + glideBob;
    const stride = 24 * speedRatio;
    const sL = Math.sin(phase);
    const cL = Math.cos(phase);
    const liftL = 5 + (cL > 0 ? cL * 10 * speedRatio : 0);
    const liftR = 7 + (-cL > 0 ? -cL * 10 * speedRatio : 0);
    const p = modPose(idle, {
      pelvis: v3(12 * speedRatio, hipY, 0),
      lHip: v3(15 * speedRatio, hipY, -7),
      rHip: v3(7 * speedRatio, hipY, 7),
      lShoulder: v3(22 * speedRatio, hipY - 32, -10),
      rShoulder: v3(14 * speedRatio, hipY - 32, 10),
      head: v3(28 * speedRatio, hipY - 47, 0),
      lElbow: v3(36, hipY - 22, -12),
      lHand: v3(48, hipY - 14 + sL * 4, -8),
      rElbow: v3(-4, hipY - 24, 13),
      rHand: v3(-20, hipY - 36 - sL * 4, 11),
      lKnee: v3(sL * stride * 0.45 + 16, hipY * 0.52 - liftL * 0.5, -8),
      lFoot: v3(sL * stride * 0.8 + 8, -liftL, -8),
      rKnee: v3(-sL * stride * 0.45 + 8, hipY * 0.52 - liftR * 0.5, 9),
      rFoot: v3(-sL * stride * 0.8 - 10, -liftR, 9),
    });
    return { pose: p, weaponAngle: -2.45 + sL * 0.14, offhandAngle: -0.2 + sL * 0.12 };
  }

  if (f.state === 'BLOCK') {
    const p = modPose(idle, {
      pelvis: v3(-4, -42, 0),
      head: v3(4, -90, 0),
      lElbow: v3(20, -70, -10),
      lHand: v3(30, -82, -4),
      rElbow: v3(12, -68, 10),
      rHand: v3(24, -76, 4),
      lFoot: v3(28, -2, -8),
      rFoot: v3(-28, 0, 9),
    });
    return { pose: p, weaponAngle: -1.18, offhandAngle: -1.96 };
  }

  if (f.state === 'PARRY_ACTIVE') {
    const p = modPose(idle, {
      pelvis: v3(0, -52, 0),
      head: v3(6, -100, 0),
      lHand: v3(30, -104, -6),
      rHand: v3(14, -106, 6),
      lFoot: v3(20, -6, -8),
      rFoot: v3(-18, -2, 8),
    });
    return { pose: p, weaponAngle: -1.52, offhandAngle: -1.62 };
  }

  if (f.state === 'DASH') {
    const glide = modPose(idle, {
      pelvis: v3(16, -42, 0),
      head: v3(44, -76, 0),
      lShoulder: v3(30, -64, -10),
      lElbow: v3(10, -58, -14),
      lHand: v3(-18, -52, -12),
      rShoulder: v3(24, -64, 10),
      rElbow: v3(0, -58, 14),
      rHand: v3(-26, -54, 12),
      lKnee: v3(26, -24, -8),
      lFoot: v3(8, -8, -8),
      rKnee: v3(-12, -26, 9),
      rFoot: v3(-44, -12, 9),
    });
    if (sf <= 2) {
      return { pose: lerpPoseLocal(idle, glide, sf / 2), weaponAngle: -2.8, offhandAngle: -2.9 };
    }
    if (sf <= 9) {
      return { pose: glide, weaponAngle: -2.95, offhandAngle: -3.05 };
    }
    const u = easeInOutQuad((sf - 9) / 3);
    return { pose: lerpPoseLocal(glide, idle, u), weaponAngle: lerpNum(-2.95, -0.36, u), offhandAngle: lerpNum(-3.05, 0.28, u) };
  }

  if (f.state === 'ATTACK_LIGHT_1') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 4, r: 5 });
    const coil = modPose(idle, { pelvis: v3(0, -45, 0), lHand: v3(14, -74, -10) });
    const flick = modPose(idle, {
      pelvis: v3(10, -45, 0),
      head: v3(22, -92, 0),
      lShoulder: v3(20, -76, -10),
      lElbow: v3(42, -74, -8),
      lHand: v3(66, -72, -4),
      rHand: v3(-16, -86, 11),
    });
    const p =
      w.phase === 'STARTUP'
        ? lerpPoseLocal(idle, coil, easeOutCubic(w.tPhase))
        : w.phase === 'ACTIVE'
          ? lerpPoseLocal(coil, flick, easeOutCubic(Math.min(1, w.tPhase * 2)))
          : lerpPoseLocal(flick, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -2.2, offhandAngle: 0.04 };
  }

  if (f.state === 'ATTACK_LIGHT_2') {
    const w = getPhaseWindow(sf, timings, { s: 3, a: 5, r: 6 });
    const draw = modPose(idle, { pelvis: v3(2, -45, 0), rElbow: v3(16, -86, 12), rHand: v3(28, -98, 8) });
    const cross = modPose(idle, {
      pelvis: v3(14, -44, 0),
      head: v3(24, -90, 0),
      rShoulder: v3(22, -76, 10),
      rElbow: v3(42, -72, 6),
      rHand: v3(62, -62, 2),
      lHand: v3(44, -74, -6),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, draw, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(draw, cross, t) : lerpPoseLocal(cross, idle, t);
    return {
      pose: p,
      weaponAngle: w.phase === 'STARTUP' ? lerpNum(-0.4, -1.25, t) : w.phase === 'ACTIVE' ? lerpNum(-1.25, 0.42, t) : lerpNum(0.42, -0.36, t),
      offhandAngle: w.phase === 'ACTIVE' ? -0.18 : 0.25,
    };
  }

  if (f.state === 'ATTACK_LIGHT_3') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 10 });
    const sweepBack = modPose(idle, { pelvis: v3(-4, -44, 0), rElbow: v3(10, -56, 12), rHand: v3(18, -42, 8) });
    const cascade = modPose(idle, {
      pelvis: v3(8, -50, 0),
      head: v3(14, -98, 0),
      rShoulder: v3(16, -84, 10),
      rElbow: v3(36, -92, 8),
      rHand: v3(52, -102, 4),
      lHand: v3(-12, -88, -10),
      lFoot: v3(26, -8, -8),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, sweepBack, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(sweepBack, cascade, t) : lerpPoseLocal(cascade, idle, t);
    return {
      pose: p,
      weaponAngle: w.phase === 'STARTUP' ? lerpNum(-0.36, 0.96, t) : w.phase === 'ACTIVE' ? lerpNum(0.96, -0.78, t) : lerpNum(-0.78, -0.36, t),
      offhandAngle: -2.45,
    };
  }

  if (f.state === 'ATTACK_UP_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const dip = modPose(idle, { pelvis: v3(0, -40, 0), head: v3(10, -86, 0) });
    const toss = modPose(idle, {
      pelvis: v3(4, -50, 0),
      head: v3(6, -100, 0),
      rElbow: v3(16, -96, 8),
      rHand: v3(22, -118, 4),
      lElbow: v3(-6, -94, -8),
      lHand: v3(-10, -114, -4),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, dip, w.tPhase) : w.phase === 'ACTIVE' ? lerpPoseLocal(dip, toss, easeOutCubic(w.tPhase)) : lerpPoseLocal(toss, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.5, offhandAngle: -1.65 };
  }

  if (f.state === 'ATTACK_DOWN_LIGHT') {
    const w = getPhaseWindow(sf, timings, { s: 4, a: 5, r: 8 });
    const skim = modPose(idle, {
      pelvis: v3(10, -33, 0),
      head: v3(24, -74, 0),
      rElbow: v3(34, -48, 8),
      rHand: v3(56, -34, 4),
      lHand: v3(24, -48, -8),
      lFoot: v3(40, 0, -8),
      rFoot: v3(-38, 0, 9),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, skim, w.tPhase) : w.phase === 'ACTIVE' ? skim : lerpPoseLocal(skim, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: 0.34, offhandAngle: 0.45 };
  }

  if (f.state === 'ATTACK_AIR_NEUTRAL') {
    const halo = modPose(idle, {
      pelvis: v3(0, -50, 0),
      head: v3(6, -98, 0),
      rHand: v3(48, -78, 8),
      lHand: v3(-48, -78, -8),
      lKnee: v3(20, -34, -8),
      lFoot: v3(12, -14, -8),
      rKnee: v3(-18, -34, 9),
      rFoot: v3(-10, -14, 9),
    });
    return { pose: halo, weaponAngle: 0.0, offhandAngle: Math.PI };
  }

  if (f.state === 'ATTACK_AIR_SIDE') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const whip = modPose(idle, {
      pelvis: v3(10, -48, 0),
      head: v3(24, -94, 0),
      rShoulder: v3(20, -82, 10),
      rElbow: v3(42, -78, 8),
      rHand: v3(60, -76, 4),
      lHand: v3(-18, -80, -10),
      lFoot: v3(22, -16, -8),
      rFoot: v3(-24, -12, 9),
    });
    const ang = w.phase === 'STARTUP' ? lerpNum(-1.35, -0.8, w.tPhase) : w.phase === 'ACTIVE' ? lerpNum(-0.8, 0.45, easeOutCubic(w.tPhase)) : lerpNum(0.45, -0.36, w.tPhase);
    return { pose: w.phase === 'RECOVERY' ? lerpPoseLocal(whip, idle, easeInOutQuad(w.tPhase)) : whip, weaponAngle: ang, offhandAngle: -2.4 };
  }

  if (f.state === 'ATTACK_AIR_DOWN') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 5, r: 8 });
    const aceDrop = modPose(idle, {
      pelvis: v3(4, -50, 0),
      head: v3(18, -94, 0),
      rElbow: v3(12, -52, 8),
      rHand: v3(14, -30, 5),
      lElbow: v3(-8, -52, -8),
      lHand: v3(-10, -30, -5),
      lFoot: v3(18, -14, -8),
      rFoot: v3(-20, -16, 9),
    });
    const ang = w.phase === 'STARTUP' ? lerpNum(-0.8, 1.48, w.tPhase) : 1.52;
    return { pose: aceDrop, weaponAngle: ang, offhandAngle: ang + 0.14 };
  }

  if (f.state === 'ATTACK_RECOVERY') {
    const mirage = modPose(idle, {
      pelvis: v3(2, -52, 0),
      head: v3(6, -102, 0),
      rElbow: v3(16, -96, 8),
      rHand: v3(20, -120, 4),
      lElbow: v3(-14, -96, -8),
      lHand: v3(-18, -118, -4),
      lKnee: v3(22, -58, -8),
      lFoot: v3(14, -24, -8),
      rFoot: v3(-12, -4, 9),
    });
    return { pose: mirage, weaponAngle: -1.42, offhandAngle: -1.72 };
  }

  if (f.state === 'ATTACK_GROUND_POUND') {
    const spear = modPose(idle, {
      pelvis: v3(0, -48, 0),
      head: v3(8, -96, 0),
      rHand: v3(12, -26, 6),
      lHand: v3(-12, -26, -6),
      lFoot: v3(14, -12, -8),
      rFoot: v3(-14, -12, 9),
    });
    return { pose: spear, weaponAngle: 1.54, offhandAngle: 1.58 };
  }

  if (f.state === 'ATTACK_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 6, r: 13 });
    const shuffle = modPose(idle, {
      pelvis: v3(-8, -46, 0),
      head: v3(-4, -94, 0),
      rElbow: v3(-12, -74, 12),
      rHand: v3(8, -84, 8),
      lElbow: v3(22, -74, -12),
      lHand: v3(12, -82, -8),
    });
    const fanSpread = modPose(idle, {
      pelvis: v3(14, -46, 0),
      head: v3(24, -92, 0),
      rShoulder: v3(22, -80, 10),
      rElbow: v3(44, -78, 8),
      rHand: v3(64, -76, 4),
      lShoulder: v3(10, -78, -10),
      lElbow: v3(-14, -78, -10),
      lHand: v3(-34, -80, -8),
      lFoot: v3(38, -2, -8),
      rFoot: v3(-38, 0, 9),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(Math.min(1, w.tPhase * 1.9)) : easeInOutQuad(w.tPhase);
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, shuffle, t) : w.phase === 'ACTIVE' ? lerpPoseLocal(shuffle, fanSpread, t) : lerpPoseLocal(fanSpread, idle, t);
    return {
      pose: p,
      weaponAngle: w.phase === 'STARTUP' ? lerpNum(-0.36, -1.5, t) : w.phase === 'ACTIVE' ? lerpNum(-1.5, 0.08, t) : lerpNum(0.08, -0.36, t),
      offhandAngle: w.phase === 'ACTIVE' ? -2.95 : 0.28,
    };
  }

  if (f.state === 'ATTACK_UP_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 6, r: 13 });
    const squat = modPose(idle, { pelvis: v3(0, -34, 0), head: v3(8, -78, 0) });
    const fountain = modPose(idle, {
      pelvis: v3(4, -52, 0),
      head: v3(0, -102, 0),
      rElbow: v3(14, -96, 8),
      rHand: v3(20, -120, 4),
      lElbow: v3(-10, -96, -8),
      lHand: v3(-16, -120, -4),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, squat, easeOutCubic(w.tPhase)) : w.phase === 'ACTIVE' ? lerpPoseLocal(squat, fountain, easeOutCubic(w.tPhase)) : lerpPoseLocal(fountain, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -1.52, offhandAngle: -1.62 };
  }

  if (f.state === 'ATTACK_DOWN_HEAVY') {
    const w = getPhaseWindow(sf, timings, { s: 9, a: 6, r: 13 });
    const hover = modPose(idle, { pelvis: v3(2, -52, 0), head: v3(10, -102, 0), rHand: v3(18, -110, 6), lHand: v3(-18, -110, -6) });
    const trapSnap = modPose(idle, {
      pelvis: v3(8, -32, 0),
      head: v3(22, -72, 0),
      rHand: v3(44, -26, 6),
      lHand: v3(-38, -26, -6),
      lFoot: v3(42, 0, -8),
      rFoot: v3(-42, 0, 9),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, hover, easeOutCubic(w.tPhase)) : w.phase === 'ACTIVE' ? lerpPoseLocal(hover, trapSnap, easeOutCubic(Math.min(1, w.tPhase * 1.8))) : lerpPoseLocal(trapSnap, idle, easeInOutQuad(w.tPhase));
    return {
      pose: p,
      weaponAngle: w.phase === 'ACTIVE' ? 0.72 : -1.25,
      offhandAngle: w.phase === 'ACTIVE' ? 2.38 : -1.9,
    };
  }

  if (f.state === 'ATTACK_SPECIAL') {
    const w = getPhaseWindow(sf, timings, { s: 7, a: 8, r: 12 });
    const cyclone = modPose(idle, {
      pelvis: v3(10, -48, 0),
      head: v3(18, -96, 0),
      rHand: v3(52, -78, 8),
      lHand: v3(-46, -78, -8),
      lFoot: v3(28, -8, -8),
      rFoot: v3(-30, -8, 9),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, cyclone, w.tPhase * 0.7) : w.phase === 'ACTIVE' ? cyclone : lerpPoseLocal(cyclone, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -0.22, offhandAngle: 2.9 };
  }

  if (f.state === 'ATTACK_GRAB') {
    const w = getPhaseWindow(sf, timings, { s: 5, a: 4, r: 11 });
    const switchGrab = modPose(idle, {
      pelvis: v3(12, -46, 0),
      head: v3(22, -92, 0),
      rHand: v3(58, -76, 5),
      lHand: v3(44, -70, -6),
    });
    const p = w.phase === 'STARTUP' ? lerpPoseLocal(idle, switchGrab, w.tPhase) : w.phase === 'ACTIVE' ? switchGrab : lerpPoseLocal(switchGrab, idle, easeInOutQuad(w.tPhase));
    return { pose: p, weaponAngle: -0.08, offhandAngle: 0.14 };
  }

  if (f.state === 'ATTACK_SUPER') {
    const w = getPhaseWindow(sf, timings, { s: 11, a: 24, r: 18 });
    const trickBow = modPose(idle, {
      pelvis: v3(-6, -42, 0),
      head: v3(4, -90, 0),
      rElbow: v3(6, -76, 12),
      rHand: v3(-12, -92, 8),
      lElbow: v3(18, -76, -12),
      lHand: v3(30, -90, -8),
      lFoot: v3(28, -4, -8),
      rFoot: v3(-28, -2, 9),
    });
    const cycloneSpread = modPose(idle, {
      pelvis: v3(10, -52, 0),
      head: v3(18, -100, 0),
      rHand: v3(58, -82, 8),
      lHand: v3(-52, -82, -8),
      lFoot: v3(24, -10, -8),
      rFoot: v3(-26, -10, 9),
    });
    const royalHold = modPose(idle, {
      pelvis: v3(8, -56, 0),
      head: v3(12, -106, 0),
      rShoulder: v3(14, -88, 10),
      rElbow: v3(32, -98, 6),
      rHand: v3(46, -112, 4),
      lShoulder: v3(2, -88, -10),
      lElbow: v3(-14, -98, -6),
      lHand: v3(-28, -112, -4),
      lFoot: v3(26, -14, -8),
      rFoot: v3(-26, -14, 9),
    });
    const guillotineSnap = modPose(idle, {
      pelvis: v3(16, -44, 0),
      head: v3(30, -88, 0),
      rShoulder: v3(24, -76, 10),
      rElbow: v3(48, -72, 6),
      rHand: v3(68, -68, 2),
      lShoulder: v3(20, -76, -10),
      lElbow: v3(40, -68, -6),
      lHand: v3(58, -62, -2),
      lFoot: v3(40, 0, -8),
      rFoot: v3(-42, 0, 9),
    });
    if (w.phase === 'STARTUP') {
      const t = easeOutCubic(w.tPhase);
      return {
        pose: lerpPoseLocal(idle, trickBow, t),
        weaponAngle: lerpNum(-0.36, -1.85, t),
        offhandAngle: lerpNum(0.28, -1.25, t),
      };
    }
    if (w.phase === 'ACTIVE') {
      if (w.tPhase < 0.44) {
        const u = w.tPhase / 0.44;
        return {
          pose: lerpPoseLocal(trickBow, cycloneSpread, easeOutCubic(u)),
          weaponAngle: lerpNum(-1.85, -0.15, u),
          offhandAngle: lerpNum(-1.25, 2.95, u),
        };
      }
      if (w.tPhase < 0.74) {
        const u = (w.tPhase - 0.44) / 0.3;
        return {
          pose: lerpPoseLocal(cycloneSpread, royalHold, easeOutCubic(u)),
          weaponAngle: lerpNum(-0.15, -1.35, u),
          offhandAngle: lerpNum(2.95, -1.78, u),
        };
      }
      const u = clamp01((w.tPhase - 0.74) / 0.26);
      return {
        pose: lerpPoseLocal(royalHold, guillotineSnap, easeOutCubic(u)),
        weaponAngle: lerpNum(-1.35, 0.22, u),
        offhandAngle: lerpNum(-1.78, 0.12, u),
      };
    }
    const t = easeInOutQuad(w.tPhase);
    return {
      pose: lerpPoseLocal(guillotineSnap, idle, t),
      weaponAngle: lerpNum(0.22, -0.36, t),
      offhandAngle: lerpNum(0.12, 0.28, t),
    };
  }

  return null;
}

function getWeaponTypeForRig(f: FighterRuntime): NonNullable<FighterRuntime['customSpec']>['weaponType'] {
  if (f.id === 'custom' && f.customSpec) {
    return f.customSpec.weaponType;
  }
  switch (f.id) {
    case 'grimveil':
      return 'scythe';
    case 'onikaze':
      return 'naginata';
    case 'kagero':
      return 'odachi';
    case 'kard':
      return 'cards';
    case 'ignis':
      return 'gauntlets';
    case 'caliber':
      return 'gun';
    case 'sledge':
      return 'sledge';
    default:
      return 'sabre';
  }
}

function evaluateUtilityWeaponRig(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  const sf = f.stateFrame;
  const wt = getWeaponTypeForRig(f);
  const isTwoHand = wt === 'scythe' || wt === 'naginata' || wt === 'odachi' || wt === 'sledge';

  if (f.state === 'CROUCH') {
    const t = easeOutCubic(clamp01(sf / 5));
    const crouchPose = modPose(idle, {
      pelvis: v3(2, -31, 0),
      head: v3(14, -71, 0),
      lShoulder: v3(11, -56, -11),
      rShoulder: v3(6, -56, 11),
      lElbow: v3(24, -48, -14),
      lHand: v3(32, -40, -10),
      rElbow: v3(-8, -44, 14),
      rHand: v3(10, -40, 10),
      lHip: v3(6, -31, -9),
      lKnee: v3(30, -19, -13),
      lFoot: v3(38, 0, -11),
      rHip: v3(-4, -31, 9),
      rKnee: v3(-26, -19, 13),
      rFoot: v3(-36, 0, 11),
    });
    const pose = lerpPoseLocal(idle, crouchPose, t);
    if (isTwoHand) {
      const ang = wt === 'odachi' ? -2.28 : wt === 'scythe' ? -1.48 : -0.36;
      const rearX = wt === 'odachi' ? 14 : wt === 'sledge' ? -6 : 12;
      const spacing = wt === 'odachi' ? 18 : wt === 'sledge' ? 24 : 22;
      return {
        pose,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX, rearY: -44, rearZ: 8, spacing },
      };
    }
    return {
      pose,
      weaponAngle: wt === 'gun' ? -0.08 : wt === 'cards' ? -0.45 : -0.34,
      offhandAngle: wt === 'gun' ? 2.15 : -0.55,
    };
  }

  if (f.state === 'GUARD_STUN') {
    const sway = Math.sin(sf * 0.24) * 8;
    const pose = modPose(idle, {
      pelvis: v3(-4, -42, 0),
      head: v3(-10 + sway, -86, 0),
      lShoulder: v3(-4 + sway * 0.6, -72, -10),
      rShoulder: v3(-8 + sway * 0.6, -72, 10),
      lElbow: v3(-12, -52, -14),
      lHand: v3(-8 + sway * 0.8, -38, -12),
      rElbow: v3(10, -54, 14),
      rHand: v3(16 - sway * 0.8, -40, 12),
      lFoot: v3(28, 0, -10),
      rFoot: v3(-30, 0, 10),
    });
    if (isTwoHand) {
      const ang = -1.15 + sway * 0.025;
      return {
        pose,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 12, rearY: -46, rearZ: 8, spacing: wt === 'odachi' ? 18 : 22 },
      };
    }
    return { pose, weaponAngle: -1.35 + sway * 0.02, offhandAngle: -1.9 };
  }

  if (f.state === 'KNOCKDOWN') {
    const prone = modPose(idle, {
      pelvis: v3(-8, -11, 0),
      head: v3(-44, -14, 0),
      lShoulder: v3(-28, -14, -10),
      lElbow: v3(-36, -7, -14),
      lHand: v3(-46, -5, -12),
      rShoulder: v3(-30, -13, 10),
      rElbow: v3(-14, -7, 14),
      rHand: v3(0, -5, 12),
      lHip: v3(-4, -11, -7),
      lKnee: v3(18, -11, -8),
      lFoot: v3(38, -3, -8),
      rHip: v3(-10, -11, 7),
      rKnee: v3(12, -14, 8),
      rFoot: v3(32, -3, 8),
    });
    const crouchRise = modPose(idle, {
      pelvis: v3(0, -32, 0),
      head: v3(12, -72, 0),
      lShoulder: v3(10, -56, -11),
      rShoulder: v3(4, -56, 11),
      lHand: v3(26, -38, -10),
      rHand: v3(8, -38, 10),
      lFoot: v3(36, 0, -10),
      rFoot: v3(-36, 0, 10),
    });
    let pose = prone;
    let ang = 0.06;
    if (sf >= 26) {
      const u = clamp01((sf - 26) / 12);
      const eased = u * u * (3 - 2 * u);
      if (u < 0.6) {
        pose = lerpPoseLocal(prone, crouchRise, u / 0.6);
        ang = lerpNum(0.06, -0.45, u / 0.6);
      } else {
        pose = lerpPoseLocal(crouchRise, idle, (eased - 0.36) / 0.64);
        ang = lerpNum(-0.45, isTwoHand && wt === 'odachi' ? -2.42 : -0.35, (eased - 0.36) / 0.64);
      }
    }
    return { pose, weaponAngle: ang, offhandAngle: 2.95 };
  }

  if (f.state === 'GETUP_ATTACK') {
    const w = getPhaseWindow(sf, timings, { s: 6, a: 5, r: 12 });
    const coil = modPose(idle, {
      pelvis: v3(-4, -26, 0),
      head: v3(10, -60, 0),
      lFoot: v3(34, 0, -10),
      rFoot: v3(-34, 0, 10),
    });
    const sweep = modPose(idle, {
      pelvis: v3(14, -28, 0),
      head: v3(32, -58, 0),
      lShoulder: v3(26, -50, -10),
      rShoulder: v3(28, -50, 10),
      lElbow: v3(4, -44, -14),
      lHand: v3(-16, -40, -14),
      rElbow: v3(48, -42, 6),
      rHand: v3(66, -34, 4),
      lFoot: v3(46, 0, -9),
      rFoot: v3(-50, 0, 9),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const pose = w.phase === 'STARTUP' ? lerpPoseLocal(coil, sweep, t * 0.25) : w.phase === 'ACTIVE' ? lerpPoseLocal(coil, sweep, Math.min(1, t * 1.6)) : lerpPoseLocal(sweep, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(0.2, -1.65, t) : w.phase === 'ACTIVE' ? lerpNum(-1.65, 0.14, t) : lerpNum(0.14, wt === 'odachi' ? -2.42 : -0.35, t);
    if (isTwoHand) {
      return {
        pose,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? 20 : 4, rearY: -38, rearZ: 8, spacing: wt === 'odachi' ? 18 : 24 },
      };
    }
    return { pose, weaponAngle: ang, offhandAngle: w.phase === 'ACTIVE' ? -0.15 : -2.2 };
  }

  if (f.state === 'LEDGE_HANG' || f.state === 'LEDGE_CLIMB') {
    const bob = Math.sin(sf * 0.1) * 2.0;
    const hangPose = modPose(idle, {
      pelvis: v3(-8, 22 + bob, 0),
      head: v3(0, -24, 0),
      lShoulder: v3(0, -6, -9),
      lElbow: v3(8, -18, -8),
      lHand: v3(10, -26, -5),
      rShoulder: v3(-4, -6, 9),
      rElbow: v3(8, -16, 8),
      rHand: v3(10, -26, 5),
      lHip: v3(-6, 22 + bob, -6),
      lKnee: v3(-2, 44, -7),
      lFoot: v3(-12 + bob * 1.2, 68 + bob, -7),
      rHip: v3(-10, 22 + bob, 6),
      rKnee: v3(-14, 46, 7),
      rFoot: v3(-22 - bob * 1.2, 70 + bob, 7),
    });
    if (f.state === 'LEDGE_CLIMB') {
      const u = clamp01(sf / 14);
      const crouchTop = modPose(idle, {
        pelvis: v3(4, -30, 0),
        head: v3(16, -68, 0),
        lHand: v3(28, -36, -8),
        rHand: v3(16, -36, 8),
        lFoot: v3(36, 0, -10),
        rFoot: v3(-34, 0, 10),
      });
      return { pose: lerpPoseLocal(hangPose, crouchTop, easeOutCubic(u)), weaponAngle: lerpNum(1.78, -0.4, u), offhandAngle: 1.9 };
    }
    return { pose: hangPose, weaponAngle: 1.78, offhandAngle: 1.92 };
  }

  if (f.state === 'LEDGE_ATTACK') {
    const w = getPhaseWindow(sf, timings, { s: 8, a: 6, r: 14 });
    const hoist = modPose(idle, {
      pelvis: v3(-4, -34, 0),
      head: v3(8, -80, 0),
      lShoulder: v3(4, -66, -10),
      rShoulder: v3(-2, -66, 10),
      lElbow: v3(-8, -84, -10),
      lHand: v3(-14, -104, -4),
      rElbow: v3(-16, -84, 10),
      rHand: v3(-22, -102, 4),
      lFoot: v3(34, 0, -10),
      rFoot: v3(-34, 0, 10),
    });
    const cleave = modPose(idle, {
      pelvis: v3(16, -36, 0),
      head: v3(36, -74, 0),
      lShoulder: v3(28, -62, -10),
      rShoulder: v3(32, -62, 10),
      lElbow: v3(10, -56, -14),
      lHand: v3(-10, -52, -14),
      rElbow: v3(52, -56, 6),
      rHand: v3(70, -48, 2),
      lFoot: v3(42, 0, -9),
      rFoot: v3(-48, 0, 9),
    });
    const t = w.phase === 'STARTUP' ? easeOutCubic(w.tPhase) : w.phase === 'ACTIVE' ? easeOutCubic(w.tPhase) : easeInOutQuad(w.tPhase);
    const pose = w.phase === 'STARTUP' ? lerpPoseLocal(hoist, cleave, t * 0.15) : w.phase === 'ACTIVE' ? lerpPoseLocal(hoist, cleave, Math.min(1, t * 1.5)) : lerpPoseLocal(cleave, idle, t);
    const ang = w.phase === 'STARTUP' ? lerpNum(-2.2, -1.9, t) : w.phase === 'ACTIVE' ? lerpNum(-1.9, 0.28, t) : lerpNum(0.28, wt === 'odachi' ? -2.42 : -0.35, t);
    if (isTwoHand) {
      return {
        pose,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: w.phase === 'ACTIVE' ? 22 : -4, rearY: w.phase === 'STARTUP' ? -84 : -50, rearZ: 8, spacing: wt === 'odachi' ? 18 : 24 },
      };
    }
    return { pose, weaponAngle: ang, offhandAngle: w.phase === 'ACTIVE' ? 0.18 : -1.85 };
  }

  return null;
}

export function evaluateFighterCombatPose(
  f: FighterRuntime,
  idle: SkeletonPose,
  timings?: { startup: number; active: number; recovery: number }
): CombatPoseResult | null {
  let res: CombatPoseResult | null = null;
  switch (f.id) {
    case 'kuroblade':
      res = evaluateKurobladeCombatPose(f, idle, timings);
      break;
    case 'onikaze':
      res = evaluateOnikazeCombatPose(f, idle, timings);
      break;
    case 'kagero':
      res = evaluateKageroCombatPose(f, idle, timings);
      break;
    case 'grimveil':
      res = evaluateGrimveilCombatPose(f, idle, timings);
      break;
    case 'sledge':
      res = evaluateSledgeCombatPose(f, idle, timings);
      break;
    case 'ignis':
      res = evaluateIgnisCombatPose(f, idle, timings);
      break;
    case 'caliber':
      res = evaluateCrossfireCombatPose(f, idle, timings);
      break;
    case 'kard':
      res = evaluateKardCombatPose(f, idle, timings);
      break;
    case 'custom': {
      const wt = f.customSpec?.weaponType;
      if (wt === 'naginata') {
        res = evaluateOnikazeCombatPose(f, idle, timings);
      } else if (wt === 'odachi') {
        res = evaluateKageroCombatPose(f, idle, timings);
      } else if (wt === 'scythe') {
        res = evaluateGrimveilCombatPose(f, idle, timings);
      } else if (wt === 'sledge') {
        res = evaluateSledgeCombatPose(f, idle, timings);
      } else if (wt === 'gauntlets') {
        res = evaluateIgnisCombatPose(f, idle, timings);
      } else if (wt === 'gun') {
        res = evaluateCrossfireCombatPose(f, idle, timings);
      } else if (wt === 'cards') {
        res = evaluateKardCombatPose(f, idle, timings);
      } else if (wt === 'sabre' || !wt) {
        res = evaluateKurobladeCombatPose(f, idle, timings);
      }
      break;
    }
    default:
      res = null;
  }

  if (res) {
    return res;
  }
  return evaluateUtilityWeaponRig(f, idle, timings);
}
