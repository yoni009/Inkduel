import React, { useEffect, useRef } from 'react';
import { DEFAULT_COSMETIC_LOADOUT } from '../engine/cosmetics';
import { PodiumMood } from '../engine/podiumArt';
import { solveFighterSkeleton } from '../engine/poses';
import { MangaInkRenderer } from '../engine/renderer';
import { getFighterProfile } from '../engine/roster';
import {
  SELECTION_SHOWCASE_TOTAL_FRAMES,
  emitShowcaseVfxForFrame,
} from '../engine/selectionShowcases';
import {
  ALL_JOINTS,
  CustomFighterSpec,
  FighterId,
  FighterRuntime,
  InkParticle,
  JointName,
  PlayerCosmeticLoadout,
  VictoryPoseId,
} from '../engine/types';

export function createPreviewFighter(
  id: FighterId,
  facing: 1 | -1,
  cosmetics?: PlayerCosmeticLoadout,
  customSpec?: CustomFighterSpec | null
): FighterRuntime {
  const joints = {} as Record<
    JointName,
    { name: JointName; worldX: number; worldY: number; worldZ: number }
  >;
  for (const j of ALL_JOINTS) {
    joints[j] = { name: j, worldX: 0, worldY: 0, worldZ: 0 };
  }
  const profile = getFighterProfile(id, customSpec);
  return {
    slot: facing === 1 ? 1 : 2,
    id,
    name: profile.name,
    customSpec: id === 'custom' && customSpec ? { ...customSpec } : undefined,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    yawAngle: facing * 1.18,
    targetYaw: facing * 1.18,
    state: 'IDLE',
    stateFrame: 0,
    totalStateFrames: 0,
    damagePercent: 0,
    stocks: 3,
    guardMeter: 100,
    superMeter: 0,
    guardBroken: false,
    jumpsRemaining: 3,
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
    prevInput: {
      left: false,
      right: false,
      up: false,
      down: false,
      light: false,
      heavy: false,
      dash: false,
      guard: false,
      special: false,
    },
    joints,
    weaponBase: { x: 0, y: -50, z: 0 },
    weaponTip: { x: facing * 40, y: -60, z: 0 },
    ikTargetL: { x: -20, y: 0 },
    ikTargetR: { x: 20, y: 0 },
    wasFootGroundedL: true,
    wasFootGroundedR: true,
    smearTrail: [],
    offhandSmearTrail: [],
    afterimages: [],
    lastHitFrame: -1,
    cosmetics: cosmetics ? { ...cosmetics } : { ...DEFAULT_COSMETIC_LOADOUT },
    emoteTimer: 0,
  };
}

function cloneFighterSnapshot(src: FighterRuntime): FighterRuntime {
  const joints = {} as Record<
    JointName,
    { name: JointName; worldX: number; worldY: number; worldZ: number }
  >;
  for (const j of ALL_JOINTS) {
    joints[j] = { ...src.joints[j] };
  }
  return {
    ...src,
    joints,
    weaponBase: { ...src.weaponBase },
    weaponTip: { ...src.weaponTip },
    offhandWeaponBase: src.offhandWeaponBase ? { ...src.offhandWeaponBase } : undefined,
    offhandWeaponTip: src.offhandWeaponTip ? { ...src.offhandWeaponTip } : undefined,
    cosmetics: src.cosmetics ? { ...src.cosmetics } : undefined,
    smearTrail: [],
    offhandSmearTrail: [],
    afterimages: [],
    hitByAttackIds: new Set<number>(),
  };
}

export type ShowcasePoseMode = 'showcase' | 'idle' | 'victory' | 'defeat';

interface LiveFighterCanvasProps {
  fighterId: FighterId;
  facing: 1 | -1;
  accentColor?: string;
  previewStrikeKey?: number;
  previewEmoteKey?: number;
  cosmetics?: PlayerCosmeticLoadout;
  customSpec?: CustomFighterSpec | null;
  victoryPose?: VictoryPoseId;
  poseMode?: ShowcasePoseMode;
  podiumMood?: PodiumMood;
  transparentPedestal?: boolean;
  clickToReplay?: boolean;
  className?: string;
}

const ENTER_FRAMES = 12;
const EXIT_FRAMES = 10;

export const LiveFighterCanvas: React.FC<LiveFighterCanvasProps> = ({
  fighterId,
  facing,
  accentColor = '#C8232C',
  previewStrikeKey = 0,
  previewEmoteKey = 0,
  cosmetics,
  customSpec,
  victoryPose,
  poseMode,
  podiumMood,
  transparentPedestal = true,
  clickToReplay = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MangaInkRenderer | null>(null);

  const resolvedMode: ShowcasePoseMode =
    poseMode ?? (victoryPose ? 'victory' : 'showcase');

  const activeFighterRef = useRef<FighterRuntime | null>(null);
  const exitingFighterRef = useRef<FighterRuntime | null>(null);
  const particlesRef = useRef<InkParticle[]>([]);

  const enterFrameRef = useRef(ENTER_FRAMES);
  const exitFrameRef = useRef(EXIT_FRAMES);
  const showcaseFramesRef = useRef(resolvedMode === 'showcase' ? 1 : 0);
  const emoteFramesRef = useRef(0);
  const modeFrameRef = useRef(0);

  const propsRef = useRef({
    fighterId,
    facing,
    accentColor,
    cosmetics,
    customSpec,
    victoryPose,
    resolvedMode,
    podiumMood,
    transparentPedestal,
  });
  propsRef.current = {
    fighterId,
    facing,
    accentColor,
    cosmetics,
    customSpec,
    victoryPose,
    resolvedMode,
    podiumMood,
    transparentPedestal,
  };

  // Smooth enter/exit transition on fighter swap (handles rapid clicks without RAF restart)
  useEffect(() => {
    const prev = activeFighterRef.current;
    if (prev && (prev.id !== fighterId || prev.facing !== facing)) {
      exitingFighterRef.current = cloneFighterSnapshot(prev);
      exitFrameRef.current = 0;
      particlesRef.current.length = 0;
    }

    const next = createPreviewFighter(fighterId, facing, cosmetics, customSpec);
    solveFighterSkeleton(next, () => 0);
    activeFighterRef.current = next;
    enterFrameRef.current = prev ? 0 : ENTER_FRAMES;
    modeFrameRef.current = 0;

    if (resolvedMode === 'showcase') {
      showcaseFramesRef.current = 1;
    } else {
      showcaseFramesRef.current = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fighterId, facing, customSpec]);

  useEffect(() => {
    modeFrameRef.current = 0;
    if (resolvedMode === 'showcase') {
      showcaseFramesRef.current = 1;
    } else {
      showcaseFramesRef.current = 0;
    }
  }, [resolvedMode, victoryPose]);

  useEffect(() => {
    if (previewStrikeKey > 0 && resolvedMode !== 'defeat') {
      showcaseFramesRef.current = 1;
    }
  }, [previewStrikeKey, resolvedMode]);

  useEffect(() => {
    if (previewEmoteKey > 0) {
      emoteFramesRef.current = 90;
    }
  }, [previewEmoteKey]);

  // Persistent RAF loop (never torn down mid-switch)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!rendererRef.current) {
      rendererRef.current = new MangaInkRenderer();
    }
    const renderer = rendererRef.current;

    if (!activeFighterRef.current) {
      const init = createPreviewFighter(
        propsRef.current.fighterId,
        propsRef.current.facing,
        propsRef.current.cosmetics,
        propsRef.current.customSpec
      );
      solveFighterSkeleton(init, () => 0);
      activeFighterRef.current = init;
    }

    let rafId = 0;

    const tick = () => {
      const cfg = propsRef.current;
      const fighter = activeFighterRef.current!;
      const particles = particlesRef.current;

      modeFrameRef.current++;
      if (enterFrameRef.current < ENTER_FRAMES) {
        enterFrameRef.current++;
      }
      if (exitingFighterRef.current) {
        exitFrameRef.current++;
        if (exitFrameRef.current >= EXIT_FRAMES) {
          exitingFighterRef.current = null;
        }
      }

      fighter.cosmetics = cfg.cosmetics
        ? { ...cfg.cosmetics }
        : { ...DEFAULT_COSMETIC_LOADOUT };
      if (emoteFramesRef.current > 0) {
        fighter.emoteTimer = emoteFramesRef.current;
        emoteFramesRef.current--;
      } else {
        fighter.emoteTimer = 0;
      }

      const yawAmp = cfg.resolvedMode === 'defeat' ? 0.04 : 0.12;
      const yawBreath = Math.sin(modeFrameRef.current * 0.022) * yawAmp;
      fighter.yawAngle = cfg.facing * 1.15 + yawBreath;

      const playingShowcase =
        showcaseFramesRef.current > 0 &&
        showcaseFramesRef.current <= SELECTION_SHOWCASE_TOTAL_FRAMES;

      let activeVictoryPose: VictoryPoseId | undefined;
      let defeatFrame: number | undefined;

      if (playingShowcase) {
        const sFrame = showcaseFramesRef.current;
        fighter.state = sFrame > 22 && sFrame < 66 ? 'ATTACK_LIGHT_2' : 'IDLE';
        fighter.stateFrame = sFrame;
        solveFighterSkeleton(fighter, () => 0, undefined, undefined, sFrame);
        emitShowcaseVfxForFrame(fighter, sFrame, particles);
        showcaseFramesRef.current++;
        if (showcaseFramesRef.current > SELECTION_SHOWCASE_TOTAL_FRAMES) {
          showcaseFramesRef.current = 0;
        }
      } else if (cfg.resolvedMode === 'defeat') {
        fighter.state = 'IDLE';
        fighter.stateFrame = modeFrameRef.current;
        defeatFrame = modeFrameRef.current;
      } else if (cfg.resolvedMode === 'victory' || cfg.victoryPose) {
        activeVictoryPose = cfg.victoryPose ?? 'calm_guard';
      } else {
        fighter.state = 'IDLE';
        fighter.stateFrame = modeFrameRef.current;
        solveFighterSkeleton(fighter, () => 0);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life--;
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === 'dust_cloud') {
          p.vx *= 0.92;
          p.vy -= 0.02;
        }
        if (p.life <= 0) particles.splice(i, 1);
      }
      if (particles.length > 90) {
        particles.splice(0, particles.length - 90);
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      renderer.renderShowcaseFighter(
        ctx,
        rect.width,
        rect.height,
        fighter,
        cfg.transparentPedestal,
        cfg.accentColor,
        activeVictoryPose,
        modeFrameRef.current,
        particles,
        {
          mood:
            cfg.podiumMood ??
            (cfg.resolvedMode === 'defeat'
              ? 'defeat'
              : cfg.resolvedMode === 'victory'
                ? 'victory'
                : 'select'),
          defeatFrame,
          enterProgress: enterFrameRef.current / ENTER_FRAMES,
          exitingFighter: exitingFighterRef.current,
          exitProgress: exitingFighterRef.current ? exitFrameRef.current / EXIT_FRAMES : 1,
        }
      );
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      onClick={() => {
        if (clickToReplay && resolvedMode !== 'defeat') {
          showcaseFramesRef.current = 1;
        }
      }}
      title={clickToReplay ? 'Click fighter to replay signature showcase' : undefined}
      className={`block w-full h-full ${clickToReplay ? 'cursor-pointer' : ''} ${className}`}
    />
  );
};
