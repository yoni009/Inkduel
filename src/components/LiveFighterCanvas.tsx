import React, { useEffect, useRef } from 'react';
import { DEFAULT_COSMETIC_LOADOUT } from '../engine/cosmetics';
import { solveFighterSkeleton } from '../engine/poses';
import { MangaInkRenderer } from '../engine/renderer';
import { getFighterProfile } from '../engine/roster';
import {
  ALL_JOINTS,
  FighterId,
  FighterRuntime,
  JointName,
  PlayerCosmeticLoadout,
  VictoryPoseId,
} from '../engine/types';

export function createPreviewFighter(
  id: FighterId,
  facing: 1 | -1,
  cosmetics?: PlayerCosmeticLoadout
): FighterRuntime {
  const joints = {} as Record<JointName, { name: JointName; worldX: number; worldY: number; worldZ: number }>;
  for (const j of ALL_JOINTS) {
    joints[j] = { name: j, worldX: 0, worldY: 0, worldZ: 0 };
  }
  return {
    slot: facing === 1 ? 1 : 2,
    id,
    name: getFighterProfile(id).name,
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

interface LiveFighterCanvasProps {
  fighterId: FighterId;
  facing: 1 | -1;
  accentColor?: string;
  previewStrikeKey?: number;
  previewEmoteKey?: number;
  cosmetics?: PlayerCosmeticLoadout;
  victoryPose?: VictoryPoseId;
  transparentPedestal?: boolean;
  className?: string;
}

export const LiveFighterCanvas: React.FC<LiveFighterCanvasProps> = ({
  fighterId,
  facing,
  accentColor = '#C8232C',
  previewStrikeKey = 0,
  previewEmoteKey = 0,
  cosmetics,
  victoryPose,
  transparentPedestal = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MangaInkRenderer | null>(null);
  const strikeFramesRef = useRef(0);
  const emoteFramesRef = useRef(0);
  const cosmeticsRef = useRef<PlayerCosmeticLoadout | undefined>(cosmetics);
  const victoryPoseRef = useRef<VictoryPoseId | undefined>(victoryPose);

  cosmeticsRef.current = cosmetics;
  victoryPoseRef.current = victoryPose;

  useEffect(() => {
    if (previewStrikeKey > 0) {
      strikeFramesRef.current = 1;
    }
  }, [previewStrikeKey]);

  useEffect(() => {
    if (previewEmoteKey > 0) {
      emoteFramesRef.current = 90;
    }
  }, [previewEmoteKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!rendererRef.current) {
      rendererRef.current = new MangaInkRenderer();
    }
    const renderer = rendererRef.current;
    const fighter = createPreviewFighter(fighterId, facing, cosmeticsRef.current);
    let frameCount = 0;
    let rafId = 0;

    const tick = () => {
      frameCount++;

      fighter.cosmetics = cosmeticsRef.current ? { ...cosmeticsRef.current } : { ...DEFAULT_COSMETIC_LOADOUT };
      if (emoteFramesRef.current > 0) {
        fighter.emoteTimer = emoteFramesRef.current;
        emoteFramesRef.current--;
      } else {
        fighter.emoteTimer = 0;
      }

      const yawBreath = Math.sin(frameCount * 0.022) * 0.12;
      fighter.yawAngle = facing * 1.15 + yawBreath;

      const activeVictoryPose = victoryPoseRef.current;

      if (strikeFramesRef.current > 0 && strikeFramesRef.current <= 28) {
        fighter.state = 'ATTACK_LIGHT_2';
        fighter.stateFrame = strikeFramesRef.current;
        solveFighterSkeleton(fighter, () => 0, { startup: 6, active: 8, recovery: 14 });
        strikeFramesRef.current++;
        if (strikeFramesRef.current > 28) {
          strikeFramesRef.current = 0;
        }
      } else if (!activeVictoryPose) {
        fighter.state = 'IDLE';
        fighter.stateFrame = frameCount;
        solveFighterSkeleton(fighter, () => 0);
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
        transparentPedestal,
        accentColor,
        strikeFramesRef.current > 0 ? undefined : activeVictoryPose,
        frameCount
      );
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [fighterId, facing, accentColor, transparentPedestal]);

  return (
    <canvas
      ref={canvasRef}
      onClick={() => {
        strikeFramesRef.current = 1;
      }}
      title="Click fighter to preview strike"
      className={`block w-full h-full cursor-pointer ${className}`}
    />
  );
};
