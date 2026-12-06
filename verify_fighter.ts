import { DEFAULT_CUSTOM_FIGHTER } from './src/engine/customFighter';
import { getMoveData } from './src/engine/moves';
import { solveFighterSkeleton } from './src/engine/poses';
import { ALL_JOINTS, FighterId, FighterRuntime, FighterState, JointName } from './src/engine/types';

function makeDummy(id: FighterId, x = 0): FighterRuntime {
  const joints = {} as Record<JointName, { name: JointName; worldX: number; worldY: number; worldZ: number }>;
  for (const j of ALL_JOINTS) joints[j] = { name: j, worldX: 0, worldY: 0, worldZ: 0 };
  return {
    slot: 1,
    id,
    name: id,
    x,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    yawAngle: 1.25,
    targetYaw: 1.25,
    state: 'IDLE',
    stateFrame: 0,
    totalStateFrames: 0,
    damagePercent: 0,
    stocks: 3,
    guardMeter: 100,
    superMeter: 100,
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
    hitByAttackIds: new Set(),
    inputBuffer: null,
    prevInput: { left: false, right: false, up: false, down: false, light: false, heavy: false, dash: false, guard: false, special: false },
    joints,
    weaponBase: { x: 0, y: 0, z: 0 },
    weaponTip: { x: 0, y: 0, z: 0 },
    ikTargetL: { x: 0, y: 0 },
    ikTargetR: { x: 0, y: 0 },
    wasFootGroundedL: true,
    wasFootGroundedR: true,
    smearTrail: [],
    offhandSmearTrail: [],
    afterimages: [],
    lastHitFrame: -1,
  };
}

const TEST_STATES: FighterState[] = [
  'IDLE',
  'WALK',
  'CROUCH',
  'DASH',
  'BLOCK',
  'PARRY_ACTIVE',
  'GUARD_STUN',
  'AIRBORNE',
  'HITSTUN',
  'KNOCKDOWN',
  'TECH_ROLL',
  'GETUP_ATTACK',
  'LEDGE_HANG',
  'LEDGE_CLIMB',
  'LEDGE_ROLL',
  'LEDGE_ATTACK',
  'ATTACK_LIGHT_1',
  'ATTACK_LIGHT_2',
  'ATTACK_LIGHT_3',
  'ATTACK_UP_LIGHT',
  'ATTACK_DOWN_LIGHT',
  'ATTACK_AIR_NEUTRAL',
  'ATTACK_AIR_SIDE',
  'ATTACK_AIR_DOWN',
  'ATTACK_RECOVERY',
  'ATTACK_GROUND_POUND',
  'ATTACK_HEAVY',
  'ATTACK_UP_HEAVY',
  'ATTACK_DOWN_HEAVY',
  'ATTACK_SPECIAL',
  'ATTACK_GRAB',
  'ATTACK_SUPER',
];

function distPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export function verifyFighterRig(id: FighterId, customWeapon?: NonNullable<FighterRuntime['customSpec']>['weaponType']): void {
  const f = makeDummy(id, 0);
  if (id === 'custom') {
    f.customSpec = {
      ...DEFAULT_CUSTOM_FIGHTER,
      name: 'Test Custom',
      weaponType: customWeapon ?? 'sabre',
      accentColor: '#C8232C',
    };
  }
  for (const st of TEST_STATES) {
    const move = getMoveData(id, st, f.customSpec?.weaponType);
    const total = move ? move.startupFrames + move.activeFrames + move.recoveryFrames : st === 'KNOCKDOWN' ? 38 : 16;
    const timings = move
      ? { startup: move.startupFrames, active: move.activeFrames, recovery: move.recoveryFrames }
      : undefined;

    if (move?.multiHitFrames) {
      for (const mh of move.multiHitFrames) {
        if (mh < 0 || mh >= move.activeFrames) {
          throw new Error(`${id} ${st} multiHitFrame=${mh} out of activeFrames=${move.activeFrames}`);
        }
      }
    }

    for (let fr = 0; fr <= total; fr += Math.max(1, Math.floor(total / 5))) {
      f.state = st;
      f.stateFrame = fr;
      f.walkPhase = fr * 0.4;
      f.grounded =
        !st.includes('AIR') &&
        st !== 'ATTACK_RECOVERY' &&
        st !== 'ATTACK_GROUND_POUND' &&
        st !== 'LEDGE_HANG';
      solveFighterSkeleton(f, () => 0, timings);

      for (const j of ALL_JOINTS) {
        const pt = f.joints[j];
        if (!Number.isFinite(pt.worldX) || !Number.isFinite(pt.worldY) || !Number.isFinite(pt.worldZ)) {
          throw new Error(`${id} ${st} f=${fr} NaN joint ${j}`);
        }
      }
      if (!Number.isFinite(f.weaponBase.x) || !Number.isFinite(f.weaponTip.x)) {
        throw new Error(`${id} ${st} f=${fr} NaN weapon`);
      }
      const wLen = Math.hypot(f.weaponTip.x - f.weaponBase.x, f.weaponTip.y - f.weaponBase.y);
      if (wLen < 12) {
        throw new Error(`${id} ${st} f=${fr} collapsed weapon length ${wLen.toFixed(1)}`);
      }

      const dShaftR = distPointToSegment(
        f.joints.rHand.worldX,
        f.joints.rHand.worldY,
        f.weaponBase.x,
        f.weaponBase.y,
        f.weaponTip.x,
        f.weaponTip.y
      );
      if (dShaftR > 10) {
        throw new Error(`${id} ${st} f=${fr} rHand off weapon shaft! dist=${dShaftR.toFixed(1)}`);
      }

      if (f.offhandWeaponBase && f.offhandWeaponTip) {
        if (!Number.isFinite(f.offhandWeaponBase.x) || !Number.isFinite(f.offhandWeaponTip.x)) {
          throw new Error(`${id} ${st} f=${fr} NaN offhand weapon`);
        }
        const offLen = Math.hypot(f.offhandWeaponTip.x - f.offhandWeaponBase.x, f.offhandWeaponTip.y - f.offhandWeaponBase.y);
        if (offLen < 12) {
          throw new Error(`${id} ${st} f=${fr} collapsed offhand length ${offLen.toFixed(1)}`);
        }
        const dOff = distPointToSegment(
          f.joints.lHand.worldX,
          f.joints.lHand.worldY,
          f.offhandWeaponBase.x,
          f.offhandWeaponBase.y,
          f.offhandWeaponTip.x,
          f.offhandWeaponTip.y
        );
        if (dOff > 10) {
          throw new Error(`${id} ${st} f=${fr} detached offhand weapon! dOff=${dOff.toFixed(1)}`);
        }
      }
    }
  }

  // Verify selection showcase animation frames 1..108
  for (let sf = 1; sf <= 108; sf += 6) {
    f.state = sf >= 23 && sf <= 65 ? 'ATTACK_LIGHT_2' : 'IDLE';
    f.stateFrame = sf;
    f.grounded = true;
    solveFighterSkeleton(f, () => 0, undefined, undefined, sf);
    const dShaftR = distPointToSegment(
      f.joints.rHand.worldX,
      f.joints.rHand.worldY,
      f.weaponBase.x,
      f.weaponBase.y,
      f.weaponTip.x,
      f.weaponTip.y
    );
    if (dShaftR > 10) {
      throw new Error(`${id} showcase f=${sf} rHand off weapon shaft! dist=${dShaftR.toFixed(1)}`);
    }
  }

  const label = customWeapon ? `custom(${customWeapon})` : id;
  console.log(`VERIFIED ${label}: all ${TEST_STATES.length} combat/utility states & showcases tight.`);
}

const arg = process.argv[2] || 'kuroblade';
if (arg === '--all') {
  const roster: FighterId[] = ['kuroblade', 'onikaze', 'kagero', 'grimveil', 'sledge', 'ignis', 'caliber', 'kard'];
  for (const id of roster) verifyFighterRig(id);
  const customWeapons: NonNullable<FighterRuntime['customSpec']>['weaponType'][] = [
    'sabre', 'naginata', 'odachi', 'scythe', 'sledge', 'gauntlets', 'gun', 'cards',
  ];
  for (const wt of customWeapons) verifyFighterRig('custom', wt);
} else {
  verifyFighterRig(arg as FighterId);
}
