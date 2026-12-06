import { CombatPoseResult } from './fighterPoses';
import { FighterRuntime, InkParticle, JointName, SkeletonPose, Vec3 } from './types';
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

export const SELECTION_SHOWCASE_TOTAL_FRAMES = 108;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smooth(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

function lerpPose(a: SkeletonPose, b: SkeletonPose, t: number): SkeletonPose {
  const res = {} as SkeletonPose;
  for (const k of Object.keys(a) as JointName[]) {
    res[k] = lerpVec3(a[k], b[k], t);
  }
  return res;
}

function poseFrom(base: SkeletonPose, ov: Partial<SkeletonPose>): SkeletonPose {
  const res = {} as SkeletonPose;
  for (const k of Object.keys(base) as JointName[]) {
    res[k] = ov[k] ? { ...ov[k]! } : { ...base[k] };
  }
  return res;
}

function shiftY(pose: SkeletonPose, dy: number): SkeletonPose {
  const res = {} as SkeletonPose;
  for (const k of Object.keys(pose) as JointName[]) {
    res[k] = { x: pose[k].x, y: pose[k].y + dy, z: pose[k].z };
  }
  return res;
}

export function evaluateSelectionShowcase(
  f: FighterRuntime,
  idleBase: SkeletonPose,
  frame: number
): CombatPoseResult | null {
  if (frame <= 0 || frame > SELECTION_SHOWCASE_TOTAL_FRAMES) return null;

  const id = f.id;

  // 1. KUROBLADE: Low shadow step -> lightning iaido upward draw -> low follow-through -> blade flick settle
  if (id === 'kuroblade') {
    const stepCoil = poseFrom(idleBase, {
      pelvis: { x: -4, y: -32, z: 0 },
      head: { x: 14, y: -76, z: 0 },
      lShoulder: { x: 4, y: -56, z: 9 },
      lElbow: { x: -4, y: -44, z: 14 },
      lHand: { x: 4, y: -38, z: 14 },
      rShoulder: { x: 6, y: -56, z: -9 },
      rElbow: { x: -6, y: -44, z: -8 },
      rHand: { x: -4, y: -35, z: -10 },
      lFoot: { x: -24, y: 0, z: 7 },
      rFoot: { x: 22, y: 0, z: -7 },
    });
    const iaiSlash = poseFrom(idleBase, {
      pelvis: { x: 8, y: -35, z: 0 },
      head: { x: 20, y: -79, z: 0 },
      lShoulder: { x: 10, y: -61, z: 9 },
      lElbow: { x: -12, y: -52, z: 13 },
      lHand: { x: -26, y: -46, z: 15 },
      rShoulder: { x: 12, y: -60, z: -9 },
      rElbow: { x: 30, y: -68, z: -6 },
      rHand: { x: 48, y: -78, z: -4 },
      lFoot: { x: -28, y: 0, z: 6 },
      rFoot: { x: 28, y: 0, z: -6 },
    });
    const flickPose = poseFrom(idleBase, {
      pelvis: { x: 0, y: -40, z: 0 },
      head: { x: 10, y: -86, z: 0 },
      rShoulder: { x: 4, y: -66, z: -9 },
      rElbow: { x: 18, y: -58, z: -7 },
      rHand: { x: 32, y: -50, z: -6 },
    });

    if (frame <= 22) {
      const t = smooth(frame / 22);
      return { pose: lerpPose(shiftY(stepCoil, -24 * (1 - t)), stepCoil, t), weaponAngle: 2.85 };
    }
    if (frame <= 38) {
      const t = smooth((frame - 22) / 16);
      return { pose: lerpPose(stepCoil, iaiSlash, t), weaponAngle: 2.85 - t * 3.45 };
    }
    if (frame <= 68) {
      return { pose: iaiSlash, weaponAngle: -0.6 };
    }
    if (frame <= 88) {
      const t = smooth((frame - 68) / 20);
      return { pose: lerpPose(iaiSlash, flickPose, t), weaponAngle: -0.6 + t * 0.48 };
    }
    const t = smooth((frame - 88) / 20);
    return { pose: lerpPose(flickPose, idleBase, t), weaponAngle: -0.12 - t * 0.12 };
  }

  // 2. GRIMVEIL: Shadow materialization -> wide scythe flourish -> ground plant slam -> cross-leg reaper lean
  if (id === 'grimveil') {
    const crouchRise = poseFrom(idleBase, {
      pelvis: { x: -4, y: -36, z: 0 },
      head: { x: 4, y: -80, z: 0 },
      lShoulder: { x: 0, y: -64, z: 9 },
      rShoulder: { x: 0, y: -64, z: -9 },
      lFoot: { x: -16, y: 0, z: 6 },
      rFoot: { x: 16, y: 0, z: -6 },
    });
    const highFlourish = poseFrom(idleBase, {
      pelvis: { x: 2, y: -50, z: 0 },
      head: { x: 6, y: -102, z: 0 },
      rShoulder: { x: 4, y: -82, z: -8 },
      rElbow: { x: 16, y: -96, z: -4 },
      rHand: { x: 12, y: -108, z: 0 },
      lShoulder: { x: 0, y: -82, z: 8 },
      lElbow: { x: -10, y: -94, z: 6 },
      lHand: { x: -4, y: -106, z: 3 },
    });
    const plantSlam = poseFrom(idleBase, {
      pelvis: { x: -4, y: -44, z: 0 },
      head: { x: -1, y: -94, z: 0 },
      rHand: { x: -20, y: -54, z: 12 },
      lHand: { x: 4, y: -48, z: -8 },
    });

    if (frame <= 26) {
      const t = smooth(frame / 26);
      return { pose: lerpPose(shiftY(crouchRise, 14 * (1 - t)), highFlourish, t), weaponAngle: -2.4 + t * 2.1 };
    }
    if (frame <= 58) {
      const t = smooth((frame - 26) / 32);
      const ang = -0.3 + t * Math.PI * 1.45;
      return {
        pose: highFlourish,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 6, rearY: -92, rearZ: 2, spacing: 26 },
      };
    }
    if (frame <= 82) {
      const t = smooth((frame - 58) / 24);
      return { pose: lerpPose(highFlourish, plantSlam, t), weaponAngle: 1.38 };
    }
    const t = smooth((frame - 82) / 26);
    return { pose: lerpPose(plantSlam, idleBase, t), weaponAngle: 1.38 };
  }

  // 3. ONIKAZE: Leaping descent -> twin gale lance thrusts -> spinning naginata flourish -> grounded lancer salute
  if (id === 'onikaze') {
    const leapDrop = poseFrom(idleBase, {
      pelvis: { x: 0, y: -62, z: 0 },
      head: { x: 6, y: -110, z: 0 },
      lKnee: { x: -12, y: -42, z: 8 },
      lFoot: { x: -18, y: -22, z: 6 },
      rKnee: { x: 18, y: -42, z: -8 },
      rFoot: { x: 10, y: -18, z: -6 },
      rHand: { x: 18, y: -76, z: -4 },
      lHand: { x: -6, y: -72, z: 6 },
    });
    const thrustPose = poseFrom(idleBase, {
      pelvis: { x: 10, y: -41, z: 0 },
      head: { x: 16, y: -88, z: 0 },
      rShoulder: { x: 10, y: -70, z: -8 },
      rElbow: { x: 26, y: -70, z: -5 },
      rHand: { x: 40, y: -72, z: -2 },
      lShoulder: { x: 4, y: -70, z: 8 },
      lElbow: { x: 12, y: -66, z: 5 },
      lHand: { x: 18, y: -68, z: 2 },
      lFoot: { x: -28, y: 0, z: 7 },
      rFoot: { x: 28, y: 0, z: -7 },
    });
    const twirlPose = poseFrom(idleBase, {
      pelvis: { x: 0, y: -47, z: 0 },
      head: { x: 2, y: -96, z: 0 },
      rHand: { x: 6, y: -88, z: -4 },
      lHand: { x: -6, y: -66, z: 6 },
    });

    if (frame <= 24) {
      const t = smooth(frame / 24);
      return {
        pose: lerpPose(leapDrop, idleBase, t),
        weaponAngle: -0.9 + t * 0.5,
        useTwoHandGrip: { angle: -0.9 + t * 0.5, rearX: 4, rearY: -66, rearZ: 1, spacing: 28 },
      };
    }
    if (frame <= 56) {
      const beat = Math.sin(((frame - 24) / 32) * Math.PI * 2);
      const t = clamp((beat + 1) * 0.5, 0, 1);
      return {
        pose: lerpPose(idleBase, thrustPose, t),
        weaponAngle: -0.14,
        useTwoHandGrip: { angle: -0.14, rearX: 10 + t * 14, rearY: -70, rearZ: 1, spacing: 26 },
      };
    }
    if (frame <= 84) {
      const ang = -0.2 + ((frame - 56) / 28) * Math.PI * 2;
      return {
        pose: twirlPose,
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 2, rearY: -75, rearZ: 0, spacing: 26 },
      };
    }
    const t = smooth((frame - 84) / 24);
    return {
      pose: lerpPose(twirlPose, idleBase, t),
      weaponAngle: -0.35,
      useTwoHandGrip: { angle: -0.35, rearX: 8, rearY: -64, rearZ: 1, spacing: 28 },
    };
  }

  // 4. KAGERO: Heavy shiko sumo leg stomp -> colossal two-hand odachi cleave -> shoulder rest guard
  if (id === 'kagero') {
    const shikoLift = poseFrom(idleBase, {
      pelvis: { x: -4, y: -44, z: 0 },
      head: { x: -2, y: -96, z: 0 },
      rHip: { x: 8, y: -44, z: -10 },
      rKnee: { x: 28, y: -56, z: -12 },
      rFoot: { x: 26, y: -24, z: -10 },
      rHand: { x: -14, y: -92, z: -8 },
      lHand: { x: 14, y: -70, z: 10 },
    });
    const wideCleave = poseFrom(idleBase, {
      pelvis: { x: 8, y: -38, z: 0 },
      head: { x: 14, y: -88, z: 0 },
      rShoulder: { x: 10, y: -69, z: -10 },
      rElbow: { x: 26, y: -64, z: -6 },
      rHand: { x: 38, y: -58, z: -2 },
      lShoulder: { x: 6, y: -69, z: 10 },
      lElbow: { x: 16, y: -62, z: 6 },
      lHand: { x: 24, y: -56, z: 3 },
      lFoot: { x: -30, y: 0, z: 8 },
      rFoot: { x: 30, y: 0, z: -8 },
    });

    if (frame <= 28) {
      const t = smooth(frame / 28);
      return { pose: lerpPose(shikoLift, idleBase, t), weaponAngle: -2.45 };
    }
    if (frame <= 60) {
      const t = smooth((frame - 28) / 32);
      const ang = -2.45 + t * 2.65;
      return {
        pose: lerpPose(idleBase, wideCleave, t),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 16, rearY: -62, rearZ: 2, spacing: 18 },
      };
    }
    const t = smooth((frame - 60) / 48);
    return { pose: lerpPose(wideCleave, idleBase, t), weaponAngle: 0.2 - t * 2.75 };
  }

  // 5. KARD: Levitating descend -> theatrical bow & card fan throw -> card-snap catch -> hovering smirk
  if (id === 'kard') {
    const bowPose = poseFrom(idleBase, {
      pelvis: { x: -4, y: -48, z: 0 },
      head: { x: 14, y: -90, z: 0 },
      lShoulder: { x: 6, y: -73, z: 8 },
      lElbow: { x: 16, y: -56, z: 10 },
      lHand: { x: 26, y: -62, z: 12 },
      rShoulder: { x: 6, y: -73, z: -8 },
      rElbow: { x: -8, y: -62, z: -10 },
      rHand: { x: -16, y: -54, z: -12 },
    });
    const fanThrow = poseFrom(idleBase, {
      pelvis: { x: 4, y: -56, z: 0 },
      head: { x: 8, y: -106, z: 0 },
      rShoulder: { x: 6, y: -84, z: -9 },
      rElbow: { x: 24, y: -88, z: -6 },
      rHand: { x: 42, y: -90, z: -4 },
      lShoulder: { x: -2, y: -84, z: 9 },
      lElbow: { x: -18, y: -86, z: 8 },
      lHand: { x: -34, y: -88, z: 6 },
    });

    if (frame <= 26) {
      const t = smooth(frame / 26);
      return { pose: lerpPose(shiftY(idleBase, -26 * (1 - t)), bowPose, t), weaponAngle: -0.9 };
    }
    if (frame <= 56) {
      const t = smooth((frame - 26) / 30);
      return { pose: lerpPose(bowPose, fanThrow, t), weaponAngle: -0.15, offhandAngle: -2.95 };
    }
    if (frame <= 82) {
      const t = smooth((frame - 56) / 26);
      return { pose: lerpPose(fanThrow, idleBase, t), weaponAngle: -0.25, offhandAngle: -2.6 };
    }
    return { pose: idleBase };
  }

  // 6. IGNIS: Boxer weave -> twin jab + fiery astral uppercut -> flame guard drop
  if (id === 'ignis') {
    const weaveLow = poseFrom(idleBase, {
      pelvis: { x: -4, y: -38, z: 0 },
      head: { x: 4, y: -84, z: 0 },
      rElbow: { x: 10, y: -60, z: -10 },
      rHand: { x: 20, y: -66, z: -8 },
      lElbow: { x: 12, y: -58, z: 10 },
      lHand: { x: 22, y: -64, z: 8 },
    });
    const uppercut = poseFrom(idleBase, {
      pelvis: { x: 6, y: -48, z: 0 },
      head: { x: 8, y: -98, z: 0 },
      rShoulder: { x: 8, y: -76, z: -8 },
      rElbow: { x: 24, y: -90, z: -5 },
      rHand: { x: 28, y: -116, z: -2 },
      lShoulder: { x: -2, y: -74, z: 8 },
      lElbow: { x: -12, y: -62, z: 10 },
      lHand: { x: 4, y: -68, z: 10 },
    });

    if (frame <= 24) {
      const t = smooth(frame / 24);
      return { pose: lerpPose(idleBase, weaveLow, t), weaponAngle: -0.5, offhandAngle: -0.4 };
    }
    if (frame <= 54) {
      const t = smooth((frame - 24) / 30);
      return { pose: lerpPose(weaveLow, uppercut, t), weaponAngle: -1.45, offhandAngle: -0.45 };
    }
    const t = smooth((frame - 54) / 54);
    return { pose: lerpPose(uppercut, idleBase, t), weaponAngle: -1.45 + t * 1.13 };
  }

  // 7. CROSSFIRE (caliber): Slide-in -> dual-pistol cross-aim -> azure cannon blast recoil -> over-shoulder poise
  if (id === 'caliber') {
    const slideLow = poseFrom(idleBase, {
      pelvis: { x: -10, y: -34, z: 0 },
      head: { x: 4, y: -80, z: 0 },
      lFoot: { x: -26, y: -2, z: 6 },
      rFoot: { x: 24, y: 0, z: -6 },
      rHand: { x: 24, y: -56, z: -6 },
      lHand: { x: -16, y: -54, z: 8 },
    });
    const crossVolley = poseFrom(idleBase, {
      pelvis: { x: 2, y: -45, z: 0 },
      head: { x: 6, y: -94, z: 0 },
      rShoulder: { x: 4, y: -72, z: -8 },
      rElbow: { x: 22, y: -74, z: -5 },
      rHand: { x: 38, y: -76, z: -3 },
      lShoulder: { x: -2, y: -72, z: 8 },
      lElbow: { x: 14, y: -64, z: 10 },
      lHand: { x: 28, y: -64, z: 10 },
    });

    if (frame <= 24) {
      const t = smooth(frame / 24);
      return { pose: lerpPose(shiftY(slideLow, -10 * (1 - t)), slideLow, t), weaponAngle: -0.1, offhandAngle: 2.3 };
    }
    if (frame <= 64) {
      const t = smooth((frame - 24) / 20);
      const kick = frame >= 44 && frame <= 52 ? -0.35 : 0;
      return { pose: lerpPose(slideLow, crossVolley, t), weaponAngle: kick, offhandAngle: 0.08 };
    }
    const t = smooth((frame - 64) / 44);
    return { pose: lerpPose(crossVolley, idleBase, t), weaponAngle: -0.06, offhandAngle: 2.02 };
  }

  // 8. SLEDGE: Foundry hoist -> colossal 360 overhead maul whirl -> anvil ground smash -> braced rest pose
  if (id === 'sledge') {
    const hoistPose = poseFrom(idleBase, {
      pelvis: { x: -4, y: -44, z: 0 },
      head: { x: 2, y: -96, z: 0 },
      rHand: { x: 6, y: -94, z: -4 },
      lHand: { x: -6, y: -90, z: 6 },
    });
    const anvilSlam = poseFrom(idleBase, {
      pelvis: { x: 10, y: -34, z: 0 },
      head: { x: 18, y: -80, z: 0 },
      rShoulder: { x: 12, y: -62, z: -9 },
      rElbow: { x: 24, y: -44, z: -6 },
      rHand: { x: 34, y: -26, z: -2 },
      lShoulder: { x: 6, y: -62, z: 9 },
      lElbow: { x: 16, y: -44, z: 6 },
      lHand: { x: 24, y: -28, z: 3 },
    });

    if (frame <= 32) {
      const t = smooth(frame / 32);
      const ang = -0.3 - t * 2.1;
      return { pose: lerpPose(idleBase, hoistPose, t), weaponAngle: ang };
    }
    if (frame <= 62) {
      const t = smooth((frame - 32) / 30);
      const ang = -2.4 + t * 2.95;
      return {
        pose: lerpPose(hoistPose, anvilSlam, t),
        weaponAngle: ang,
        useTwoHandGrip: { angle: ang, rearX: 14, rearY: -62, rearZ: 2, spacing: 20 },
      };
    }
    const t = smooth((frame - 62) / 46);
    return { pose: lerpPose(anvilSlam, idleBase, t), weaponAngle: 0.55 - t * 0.83 };
  }

  // Custom Ronin Showcase
  const flourish = poseFrom(idleBase, {
    pelvis: { x: 6, y: -38, z: 0 },
    head: { x: 12, y: -86, z: 0 },
    rHand: { x: 36, y: -74, z: -4 },
    lHand: { x: -20, y: -54, z: 10 },
  });
  if (frame <= 42) {
    const t = smooth(frame / 42);
    return { pose: lerpPose(idleBase, flourish, t), weaponAngle: -0.4 - t * 0.4 };
  }
  const t = smooth((frame - 42) / 66);
  return { pose: lerpPose(flourish, idleBase, t), weaponAngle: -0.8 + t * 0.5 };
}

/** Emits showcase-only canvas VFX particles synced to key character beats */
export function emitShowcaseVfxForFrame(
  f: FighterRuntime,
  frame: number,
  particles: InkParticle[]
): void {
  const dir = f.facing;
  if (f.id === 'kuroblade' && frame === 29) {
    spawnSlashArc(particles, f.x + dir * 24, f.y - 54, dir === 1 ? -0.35 : Math.PI + 0.35, 1.85, 68, '#0D0D0F', '#C8232C', 11, 14);
    spawnSpeedStreaks(particles, f.x, f.y - 52, dir === 1 ? 0 : Math.PI, 5, 75, '#C8232C');
  } else if (f.id === 'grimveil' && frame === 66) {
    spawnDistortionRing(particles, f.x - dir * 10, f.y - 4, 44, '#9333EA', 16);
    spawnDustCloud(particles, f.x, f.y, dir, 4, 0.85);
  } else if (f.id === 'onikaze' && (frame === 34 || frame === 46)) {
    spawnSlashArc(particles, f.x + dir * 32, f.y - 68, dir === 1 ? 0 : Math.PI, 0.9, 64, '#0D0D0F', '#C8232C', 9, 11);
    spawnSpeedStreaks(particles, f.x + dir * 18, f.y - 68, dir === 1 ? 0 : Math.PI, 4, 65, '#0D0D0F');
  } else if (f.id === 'kagero' && frame === 26) {
    spawnGroundCracks(particles, f.x + dir * 18, f.y, 48, '#D97706', 26);
    spawnDustCloud(particles, f.x, f.y, dir, 5, 1.0);
  } else if (f.id === 'kard' && (frame === 38 || frame === 48)) {
    const suits = ['♠', '♥', '♦', '♣'];
    const ranks = ['A', 'K', 'Q', 'J'];
    for (let i = 0; i < 3; i++) {
      spawnCardShard(
        particles,
        f.x + dir * 24,
        f.y - 76,
        dir * (2.8 + i * 1.1),
        -1.5 + (i - 1) * 1.1,
        ranks[(frame + i) % 4],
        suits[(frame + i) % 4],
        i % 2 === 1,
        20
      );
    }
  } else if (f.id === 'ignis' && (frame === 34 || frame === 44)) {
    spawnFlamePlume(particles, f.x + dir * 26, f.y - 98, dir * 1.6, -2.5, 5, 0.95);
    if (frame === 44) spawnDistortionRing(particles, f.x + dir * 20, f.y - 95, 34, '#F97316', 14);
  } else if (f.id === 'caliber' && (frame === 34 || frame === 45)) {
    const col = frame === 45 ? '#3B82F6' : '#0D0D0F';
    spawnMuzzleFlash(particles, f.x + dir * 56, f.y - 72, dir === 1 ? 0 : Math.PI, frame === 45 ? 48 : 30, col, 10);
    if (frame === 45) spawnSpeedStreaks(particles, f.x + dir * 40, f.y - 72, dir === 1 ? 0 : Math.PI, 4, 70, '#3B82F6');
  } else if (f.id === 'sledge' && frame === 56) {
    spawnGroundCracks(particles, f.x + dir * 32, f.y, 64, '#F59E0B', 28);
    spawnDistortionRing(particles, f.x + dir * 32, f.y - 10, 46, '#F59E0B', 16);
    spawnDustCloud(particles, f.x + dir * 26, f.y, dir, 5, 1.1);
  }
}
