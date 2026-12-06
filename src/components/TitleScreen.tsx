import React, { useEffect, useRef, useState } from 'react';
import {
  Swords,
  Users,
  Keyboard,
  ArrowLeft,
  ShoppingBag,
  Lock,
  Check,
  Coins,
  Gamepad2,
  Target,
  Bot,
  ChevronRight,
} from 'lucide-react';
import { solveFighterSkeleton } from '../engine/poses';
import { MangaInkRenderer } from '../engine/renderer';
import { FIGHTER_ROSTER, getFighterProfile } from '../engine/roster';
import {
  AIDifficulty,
  ALL_JOINTS,
  FighterId,
  FighterRuntime,
  GameMode,
  JointName,
  WeaponArchetype,
} from '../engine/types';
import { MangaPortrait } from './MangaPortrait';

export type MenuSection = 'HOME' | 'SELECT' | 'SHOP' | 'CONTROLS';

interface TitleScreenProps {
  initialSection?: MenuSection;
  p1Id: FighterId;
  p2Id: FighterId;
  mode: GameMode;
  difficulty: AIDifficulty;
  matchStocks: 2 | 3 | 5;
  matchSeconds: 120 | 180 | 300;
  inkCoins: number;
  unlockedFighters: FighterId[];
  onSelectP1: (id: FighterId) => void;
  onSelectP2: (id: FighterId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: AIDifficulty) => void;
  onSelectStocks: (stocks: 2 | 3 | 5) => void;
  onSelectTime: (seconds: 120 | 180 | 300) => void;
  onPurchaseFighter: (id: FighterId) => void;
  onStartDuel: (overrideMode?: GameMode) => void;
  onStartPractice: () => void;
}

function createPreviewFighter(id: FighterId, facing: 1 | -1): FighterRuntime {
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
    afterimages: [],
    lastHitFrame: -1,
  };
}

const MenuBackdropCanvas: React.FC<{ pointerX: number }> = ({ pointerX }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MangaInkRenderer | null>(null);
  const pointerRef = useRef(pointerX);
  pointerRef.current = pointerX;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!rendererRef.current) rendererRef.current = new MangaInkRenderer();
    const renderer = rendererRef.current;

    let rafId = 0;
    const startMs = performance.now();

    const tick = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const targetW = Math.max(1, Math.floor(w * dpr));
      const targetH = Math.max(1, Math.floor(h * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      renderer.renderMenuBackdrop(ctx, w, h, (now - startMs) * 0.001, pointerRef.current);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 w-full h-full z-0"
      aria-hidden="true"
    />
  );
};

interface LiveFighterCanvasProps {
  fighterId: FighterId;
  facing: 1 | -1;
  accentColor?: string;
  previewStrikeKey?: number;
}

const LiveFighterCanvas: React.FC<LiveFighterCanvasProps> = ({
  fighterId,
  facing,
  accentColor = '#C8232C',
  previewStrikeKey = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MangaInkRenderer | null>(null);
  const strikeFramesRef = useRef(0);

  useEffect(() => {
    if (previewStrikeKey > 0) {
      strikeFramesRef.current = 1;
    }
  }, [previewStrikeKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!rendererRef.current) {
      rendererRef.current = new MangaInkRenderer();
    }
    const renderer = rendererRef.current;
    const fighter = createPreviewFighter(fighterId, facing);
    let frameCount = 0;
    let rafId = 0;

    const tick = () => {
      frameCount++;

      const yawBreath = Math.sin(frameCount * 0.022) * 0.12;
      fighter.yawAngle = facing * 1.15 + yawBreath;

      if (strikeFramesRef.current > 0 && strikeFramesRef.current <= 28) {
        fighter.state = 'ATTACK_LIGHT_2';
        fighter.stateFrame = strikeFramesRef.current;
        solveFighterSkeleton(fighter, () => 0, { startup: 6, active: 8, recovery: 14 });
        strikeFramesRef.current++;
        if (strikeFramesRef.current > 28) {
          strikeFramesRef.current = 0;
        }
      } else {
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
      renderer.renderShowcaseFighter(ctx, rect.width, rect.height, fighter, true, accentColor);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [fighterId, facing, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      onClick={() => {
        strikeFramesRef.current = 1;
      }}
      className="block w-full h-full cursor-pointer"
    />
  );
};

const WeaponSilhouetteSvg: React.FC<{ weaponType: WeaponArchetype; accentColor?: string }> = ({
  weaponType,
  accentColor = '#C8232C',
}) => {
  return (
    <svg viewBox="0 0 120 28" className="w-20 h-5 shrink-0" aria-hidden="true">
      {weaponType === 'sabre' && (
        <g>
          <path d="M 8 20 Q 52 19 112 6 Q 82 22 24 23 Z" fill="#0D0D0F" />
          <path d="M 10 21 L 24 18 M 22 14 L 25 25" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {weaponType === 'scythe' && (
        <g>
          <path d="M 10 18 L 98 11" stroke="#0D0D0F" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M 84 11 Q 112 4 116 24 Q 98 15 80 14 Z" fill="#0D0D0F" />
          <path d="M 94 12 L 106 16" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}
      {weaponType === 'naginata' && (
        <g>
          <path d="M 6 16 L 86 14" stroke="#0D0D0F" strokeWidth="3" strokeLinecap="round" />
          <path d="M 84 14 Q 104 8 116 11 Q 103 18 84 17 Z" fill="#0D0D0F" />
          <path d="M 82 16 Q 74 22 68 24" stroke={accentColor} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        </g>
      )}
      {weaponType === 'odachi' && (
        <g>
          <path d="M 8 18 L 28 17" stroke="#0D0D0F" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="29" y1="9" x2="29" y2="24" stroke={accentColor} strokeWidth="3" />
          <path d="M 30 14 Q 76 13 116 7 Q 90 19 30 19 Z" fill="#0D0D0F" />
        </g>
      )}
    </svg>
  );
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  initialSection = 'HOME',
  p1Id,
  p2Id,
  mode,
  difficulty,
  matchStocks,
  matchSeconds,
  inkCoins,
  unlockedFighters,
  onSelectP1,
  onSelectP2,
  onSelectMode,
  onSelectDifficulty,
  onSelectStocks,
  onSelectTime,
  onPurchaseFighter,
  onStartDuel,
  onStartPractice,
}) => {
  const [section, setSection] = useState<MenuSection>(initialSection);
  const [gamepadNames, setGamepadNames] = useState<string[]>([]);
  const [pointerParallaxX, setPointerParallaxX] = useState(0);
  const [p1StrikeTick, setP1StrikeTick] = useState(0);
  const [p2StrikeTick, setP2StrikeTick] = useState(0);
  const [activeSelectSlot, setActiveSelectSlot] = useState<1 | 2>(1);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const scan = () => {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const active: string[] = [];
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (gp && gp.connected) active.push(gp.id);
      }
      setGamepadNames(active);
    };
    scan();
    const timer = window.setInterval(scan, 800);
    window.addEventListener('gamepadconnected', scan);
    window.addEventListener('gamepaddisconnected', scan);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('gamepadconnected', scan);
      window.removeEventListener('gamepaddisconnected', scan);
    };
  }, []);

  const p1Info = getFighterProfile(p1Id);
  const p2Info = getFighterProfile(p2Id);

  const p1SlotLabel = mode === 'cpu_vs_cpu' ? 'CPU 1' : 'Player 1';
  const p2SlotLabel =
    mode === '1p_ai'
      ? 'CPU Rival'
      : mode === 'cpu_vs_cpu'
        ? 'CPU 2'
        : mode === 'training'
          ? 'Practice Dummy'
          : 'Player 2';

  const handleRosterCardClick = (fighterId: FighterId) => {
    const isP1 = activeSelectSlot === 1;
    const isCpuSlot = (isP1 && mode === 'cpu_vs_cpu') || (!isP1 && mode !== '2p_local');
    const unlocked = unlockedFighters.includes(fighterId) || isCpuSlot;
    if (!unlocked) {
      setSection('SHOP');
      return;
    }
    if (isP1) {
      onSelectP1(fighterId);
      setP1StrikeTick((t) => t + 1);
    } else {
      onSelectP2(fighterId);
      setP2StrikeTick((t) => t + 1);
    }
  };

  return (
    <div
      onPointerMove={(e) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        setPointerParallaxX(nx);
      }}
      className="relative z-30 min-h-screen w-full text-[#0D0D0F] flex flex-col justify-between overflow-x-hidden overflow-y-auto"
    >
      <MenuBackdropCanvas pointerX={pointerParallaxX} />

      {/* Sub-Screen Top Navigation Bar */}
      {section !== 'HOME' && (
        <header className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-8 pt-4 pb-2 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setSection('HOME')}
            className="flex items-baseline gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0 group"
          >
            <h1 className="font-display font-extrabold italic text-3xl sm:text-4xl tracking-tight text-[#0D0D0F] leading-none group-hover:text-[#C8232C] transition-colors">
              INK DUEL
            </h1>
          </button>

          <div className="flex items-center gap-4 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#0D0D0F] bg-[#EFECE4]/90 border border-[#0D0D0F]/35 px-2.5 py-1 clip-manga-blade">
              <Coins className="w-3.5 h-3.5 text-[#B45309]" />
              <span>{inkCoins} Coins</span>
            </span>
          </div>
        </header>
      )}

      {/* SECTION 1: BRAWLHALLA-INSPIRED CLEAN TITLE MENU */}
      {section === 'HOME' && (
        <main className="relative z-10 max-w-7xl w-full mx-auto px-6 sm:px-10 py-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Column: Commanding Title + Structured Angled Menu Stack */}
          <div className="lg:col-span-5 flex flex-col items-start gap-7">
            <div>
              <div className="h-1.5 w-16 bg-[#C8232C] mb-3" aria-hidden="true" />
              <h1 className="font-display font-extrabold italic text-6xl sm:text-7xl xl:text-8xl leading-[0.84] tracking-tight text-[#0D0D0F] drop-shadow-[4px_4px_0px_rgba(244,239,230,0.95)]">
                INK DUEL
              </h1>
              <p className="mt-2.5 text-sm font-semibold text-[#0D0D0F]/80 max-w-xs">
                Platform weapon fighting under the moonlit shrine.
              </p>
            </div>

            <nav className="w-full max-w-[300px] flex flex-col items-stretch gap-2" aria-label="Main Menu">
              <button
                type="button"
                onClick={() => {
                  onSelectMode('1p_ai');
                  setActiveSelectSlot(1);
                  setSection('SELECT');
                }}
                className="group flex items-center justify-between px-5 py-3 bg-[#C8232C] text-[#FAF7F0] font-display font-extrabold italic text-2xl tracking-wide clip-manga-menu-item shadow-[5px_5px_0px_#0D0D0F] hover:bg-[#0D0D0F] hover:translate-x-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Play</span>
                <ChevronRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectMode('2p_local');
                  setActiveSelectSlot(1);
                  setSection('SELECT');
                }}
                className="group flex items-center justify-between px-5 py-2.5 bg-[#0D0D0F]/92 text-[#FAF7F0] font-display font-bold italic text-xl tracking-wide clip-manga-menu-item shadow-[4px_4px_0px_rgba(200,35,44,0.85)] hover:bg-[#C8232C] hover:translate-x-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Local 2P</span>
                <Users className="w-4 h-4 opacity-80 group-hover:opacity-100" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectMode('cpu_vs_cpu');
                  setActiveSelectSlot(1);
                  setSection('SELECT');
                }}
                className="group flex items-center justify-between px-5 py-2.5 bg-[#EFECE4]/95 text-[#0D0D0F] border-2 border-[#0D0D0F] font-display font-bold italic text-xl tracking-wide clip-manga-menu-item hover:bg-[#0D0D0F] hover:text-[#FAF7F0] hover:translate-x-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>CPU vs CPU</span>
                <Bot className="w-4 h-4 opacity-80 group-hover:opacity-100" />
              </button>

              <button
                type="button"
                onClick={onStartPractice}
                className="group flex items-center justify-between px-5 py-2.5 bg-[#EFECE4]/95 text-[#0D0D0F] border-2 border-[#0D0D0F] font-display font-bold italic text-xl tracking-wide clip-manga-menu-item hover:bg-[#0D0D0F] hover:text-[#FAF7F0] hover:translate-x-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Practice</span>
                <Target className="w-4 h-4 opacity-80 group-hover:opacity-100" />
              </button>

              <button
                type="button"
                onClick={() => setSection('SHOP')}
                className="group flex items-center justify-between px-5 py-2.5 bg-[#EFECE4]/95 text-[#0D0D0F] border-2 border-[#0D0D0F] font-display font-bold italic text-xl tracking-wide clip-manga-menu-item hover:bg-[#0D0D0F] hover:text-[#FAF7F0] hover:translate-x-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Armory</span>
                <span className="font-mono-tabular text-xs font-bold opacity-80">{inkCoins} Coins</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('CONTROLS')}
                className="group flex items-center justify-between px-5 py-2.5 bg-[#EFECE4]/95 text-[#0D0D0F] border-2 border-[#0D0D0F] font-display font-bold italic text-xl tracking-wide clip-manga-menu-item hover:bg-[#0D0D0F] hover:text-[#FAF7F0] hover:translate-x-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>Controls</span>
                <Keyboard className="w-4 h-4 opacity-80 group-hover:opacity-100" />
              </button>
            </nav>
          </div>

          {/* Right Column: Open-Scene Fighter Showcase Grounded on Moonlit Courtyard */}
          <div className="lg:col-span-7 flex flex-col items-center justify-end">
            <div className="relative w-full max-w-xl h-[clamp(310px,58vh,510px)] flex items-end justify-center">
              <div
                className="pointer-events-none absolute inset-6 opacity-85"
                style={{
                  background:
                    'radial-gradient(circle at 50% 52%, rgba(250,247,240,0.78) 0%, rgba(200,35,44,0.08) 46%, rgba(200,35,44,0) 72%)',
                }}
                aria-hidden="true"
              />
              <div className="relative z-10 w-full h-full">
                <LiveFighterCanvas
                  fighterId={p1Id}
                  facing={-1}
                  accentColor="#C8232C"
                  previewStrikeKey={p1StrikeTick}
                />
              </div>
            </div>
            <div className="relative z-10 mt-1 flex items-baseline gap-3 text-[#EFECE4] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
              <span className="font-display font-extrabold italic text-2xl tracking-wide">{p1Info.name}</span>
              <span className="text-xs font-mono-tabular text-[#D6CFC2]">{p1Info.weapon}</span>
            </div>
          </div>
        </main>
      )}

      {/* SECTION 2: FIGHTER SELECT & MATCH LOBBY */}
      {section === 'SELECT' && (
        <main className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-8 py-2 flex-1 flex flex-col justify-between gap-3">
          {/* Mode & Rules Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0D0D0F]/70 pb-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSection('HOME')}
                className="flex items-center gap-1 px-3 py-1 font-display text-sm sm:text-base font-bold bg-[#EFECE4]/95 border-2 border-[#0D0D0F] clip-manga-blade hover:bg-[#0D0D0F] hover:text-[#EFECE4] cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              {[
                { id: '1p_ai' as GameMode, label: '1P vs CPU' },
                { id: '2p_local' as GameMode, label: '2P Local' },
                { id: 'cpu_vs_cpu' as GameMode, label: 'CPU vs CPU' },
                { id: 'training' as GameMode, label: 'Practice' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`px-3.5 py-1 font-display text-base sm:text-lg font-bold tracking-wide clip-manga-blade transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === m.id
                      ? 'bg-[#0D0D0F] text-[#EFECE4]'
                      : 'bg-[#EFECE4]/85 text-[#0D0D0F] border border-[#0D0D0F]/40 hover:bg-[#0D0D0F]/15'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mode !== 'training' && (
                <>
                  <div className="flex items-center gap-1 bg-[#EFECE4]/90 border border-[#0D0D0F]/35 px-2 py-0.5">
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#0D0D0F]/75">Stocks</span>
                    {([2, 3, 5] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => onSelectStocks(s)}
                        className={`px-2 py-0.5 text-xs font-mono-tabular font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                          matchStocks === s
                            ? 'bg-[#0D0D0F] text-[#EFECE4]'
                            : 'text-[#0D0D0F] hover:bg-[#0D0D0F]/15'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 bg-[#EFECE4]/90 border border-[#0D0D0F]/35 px-2 py-0.5">
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#0D0D0F]/75">Time</span>
                    {([120, 180, 300] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onSelectTime(sec)}
                        className={`px-2 py-0.5 text-xs font-mono-tabular font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                          matchSeconds === sec
                            ? 'bg-[#0D0D0F] text-[#EFECE4]'
                            : 'text-[#0D0D0F] hover:bg-[#0D0D0F]/15'
                        }`}
                      >
                        {sec / 60}m
                      </button>
                    ))}
                  </div>
                </>
              )}

              {(mode === '1p_ai' || mode === 'cpu_vs_cpu') && (
                <div className="flex items-center gap-1">
                  {(['calm', 'fierce', 'master'] as AIDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onSelectDifficulty(d)}
                      className={`px-2.5 py-1 font-display text-sm font-bold capitalize clip-manga-blade transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        difficulty === d
                          ? 'bg-[#C8232C] text-[#EFECE4]'
                          : 'bg-[#EFECE4]/85 text-[#0D0D0F] border border-[#0D0D0F]/35 hover:bg-[#0D0D0F] hover:text-[#EFECE4]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Fighter Roster Bar */}
          <section className="bg-[#EFECE4]/88 border-2 border-[#0D0D0F] p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[#0D0D0F]/80">
                Choose Fighters — Click Slot or Portrait
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSelectSlot(1)}
                  className={`px-3 py-0.5 font-display text-sm font-bold clip-manga-blade cursor-pointer whitespace-nowrap shrink-0 ${
                    activeSelectSlot === 1
                      ? 'bg-[#C8232C] text-[#EFECE4]'
                      : 'bg-[#0D0D0F]/10 text-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#EFECE4]'
                  }`}
                >
                  {mode === 'cpu_vs_cpu' ? 'CPU 1' : 'P1'} · {p1Info.name}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSelectSlot(2)}
                  className={`px-3 py-0.5 font-display text-sm font-bold clip-manga-blade cursor-pointer whitespace-nowrap shrink-0 ${
                    activeSelectSlot === 2
                      ? 'bg-[#1E40AF] text-[#EFECE4]'
                      : 'bg-[#0D0D0F]/10 text-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#EFECE4]'
                  }`}
                >
                  {mode === '1p_ai' ? 'CPU' : mode === 'cpu_vs_cpu' ? 'CPU 2' : mode === 'training' ? 'Dummy' : 'P2'} ·{' '}
                  {p2Info.name}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FIGHTER_ROSTER.map((f) => {
                const isP1Selected = p1Id === f.id;
                const isP2Selected = p2Id === f.id;
                const isCpuSlot = (activeSelectSlot === 1 && mode === 'cpu_vs_cpu') || (activeSelectSlot === 2 && mode !== '2p_local');
                const unlockedForActive = unlockedFighters.includes(f.id) || isCpuSlot;

                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleRosterCardClick(f.id)}
                    className={`flex items-center gap-2 p-2 text-left border-2 transition-colors cursor-pointer ${
                      isP1Selected && isP2Selected
                        ? 'bg-[#0D0D0F] text-[#EFECE4] border-[#C8232C]'
                        : isP1Selected
                          ? 'bg-[#0D0D0F] text-[#EFECE4] border-[#C8232C]'
                          : isP2Selected
                            ? 'bg-[#0D0D0F] text-[#EFECE4] border-[#1E40AF]'
                            : unlockedForActive
                              ? 'bg-[#FAF7F0] text-[#0D0D0F] border-[#0D0D0F]/55 hover:border-[#0D0D0F]'
                              : 'bg-[#D6CFC2] text-[#0D0D0F]/65 border-[#0D0D0F]/35 hover:border-[#0D0D0F]'
                    }`}
                  >
                    <MangaPortrait
                      fighterId={f.id}
                      accentColor={isP2Selected && !isP1Selected ? '#3B82F6' : '#C8232C'}
                      className="w-10 h-10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-extrabold italic text-base leading-none truncate">
                          {f.name}
                        </span>
                        {!unlockedForActive && <Lock className="w-3 h-3 shrink-0" />}
                      </div>
                      <div className="text-[11px] font-mono-tabular opacity-75 truncate mt-0.5">
                        {unlockedForActive
                          ? isP1Selected && isP2Selected
                            ? 'Slot 1 · Slot 2'
                            : isP1Selected
                              ? mode === 'cpu_vs_cpu'
                                ? 'CPU 1'
                                : 'P1'
                              : isP2Selected
                                ? mode === 'cpu_vs_cpu'
                                  ? 'CPU 2'
                                  : mode === '1p_ai'
                                    ? 'CPU'
                                    : 'P2'
                                : f.weapon
                          : `${f.price} Coins`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Clean Duel Matchup Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-11 gap-2 items-center flex-1">
            <section
              onClick={() => setActiveSelectSlot(1)}
              className="lg:col-span-5 flex flex-col items-center cursor-pointer"
            >
              <div className="w-full max-w-sm flex items-end justify-between border-b-2 border-[#C8232C] pb-1 px-1">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono-tabular font-bold text-[#C8232C]">{p1SlotLabel}</div>
                  <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none text-[#0D0D0F] truncate">
                    {p1Info.name}
                  </h2>
                </div>
                <span className="text-xs font-medium text-[#0D0D0F]/80 shrink-0">{p1Info.weapon}</span>
              </div>

              <div className="relative w-full h-[clamp(180px,29vh,300px)] flex items-center justify-center">
                <LiveFighterCanvas
                  fighterId={p1Id}
                  facing={1}
                  accentColor="#C8232C"
                  previewStrikeKey={p1StrikeTick}
                />
              </div>
            </section>

            <div className="lg:col-span-1 flex flex-col items-center justify-center py-1">
              <div className="bg-[#0D0D0F] text-[#EFECE4] font-display font-extrabold italic text-3xl px-4 py-1 -rotate-6 clip-manga-blade">
                VS
              </div>
            </div>

            <section
              onClick={() => setActiveSelectSlot(2)}
              className="lg:col-span-5 flex flex-col items-center cursor-pointer"
            >
              <div className="w-full max-w-sm flex items-end justify-between border-b-2 border-[#1E40AF] pb-1 px-1">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono-tabular font-bold text-[#1E40AF]">{p2SlotLabel}</div>
                  <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none text-[#0D0D0F] truncate">
                    {p2Info.name}
                  </h2>
                </div>
                <span className="text-xs font-medium text-[#0D0D0F]/80 shrink-0">{p2Info.weapon}</span>
              </div>

              <div className="relative w-full h-[clamp(180px,29vh,300px)] flex items-center justify-center">
                <LiveFighterCanvas
                  fighterId={p2Id}
                  facing={-1}
                  accentColor="#1E40AF"
                  previewStrikeKey={p2StrikeTick}
                />
              </div>
            </section>
          </div>

          <div className="flex items-center justify-center pb-3">
            <button
              type="button"
              onClick={() => onStartDuel()}
              className="flex items-center gap-3 px-12 py-2.5 bg-[#C8232C] text-[#EFECE4] font-display font-extrabold italic text-2xl sm:text-3xl tracking-wider clip-manga-blade shadow-[5px_5px_0px_#0D0D0F] hover:bg-[#0D0D0F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Swords className="w-6 h-6" />
              <span>{mode === 'cpu_vs_cpu' ? 'Start CPU Match' : mode === 'training' ? 'Enter Practice' : 'Start Duel'}</span>
            </button>
          </div>
        </main>
      )}

      {/* SECTION 3: ARMORY */}
      {section === 'SHOP' && (
        <main className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-8 py-3 flex-1 flex flex-col justify-center gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0D0D0F] pb-3">
            <div>
              <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none">
                Armory
              </h2>
              <p className="text-xs font-medium text-[#0D0D0F]/75 mt-1">
                Spend Ink Coins earned in battle to unlock new blades.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSection('SELECT')}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#C8232C] text-[#EFECE4] font-display font-bold text-base sm:text-lg clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Swords className="w-4 h-4" />
                <span>Fighter Select</span>
              </button>
              <button
                type="button"
                onClick={() => setSection('HOME')}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#EFECE4] border-2 border-[#0D0D0F] text-[#0D0D0F] font-display font-bold text-base sm:text-lg clip-manga-blade hover:bg-[#0D0D0F] hover:text-[#EFECE4] cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Menu</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FIGHTER_ROSTER.map((fighter) => {
              const unlocked = unlockedFighters.includes(fighter.id);
              const canAfford = inkCoins >= fighter.price;

              return (
                <article
                  key={fighter.id}
                  className="flex flex-col justify-between bg-[#EFECE4]/92 border-2 border-[#0D0D0F] p-3"
                >
                  <div>
                    <div className="flex items-baseline justify-between border-b border-[#0D0D0F]/30 pb-1.5">
                      <h3 className="font-display font-extrabold italic text-2xl leading-none">
                        {fighter.name}
                      </h3>
                      <span className="font-mono-tabular text-xs font-bold text-[#0D0D0F]/75">
                        {unlocked ? 'Owned' : `${fighter.price} Coins`}
                      </span>
                    </div>

                    <div className="h-[clamp(155px,24vh,220px)] w-full my-1">
                      <LiveFighterCanvas fighterId={fighter.id} facing={1} accentColor="#C8232C" />
                    </div>

                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-[#0D0D0F] truncate">{fighter.weapon}</span>
                      <WeaponSilhouetteSvg weaponType={fighter.weaponType} />
                    </div>

                    <p className="text-[11px] leading-snug text-[#0D0D0F]/75 mb-2 min-h-[30px]">
                      {fighter.style}
                    </p>

                    <div className="grid grid-cols-4 gap-1 text-center font-mono-tabular text-[11px] border-t border-[#0D0D0F]/15 pt-2">
                      <div>
                        <div className="text-[#0D0D0F]/60">STR</div>
                        <div className="font-bold">{fighter.stats.strength}</div>
                      </div>
                      <div>
                        <div className="text-[#0D0D0F]/60">DEX</div>
                        <div className="font-bold">{fighter.stats.dexterity}</div>
                      </div>
                      <div>
                        <div className="text-[#0D0D0F]/60">DEF</div>
                        <div className="font-bold">{fighter.stats.defense}</div>
                      </div>
                      <div>
                        <div className="text-[#0D0D0F]/60">SPD</div>
                        <div className="font-bold">{fighter.stats.speed}</div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-[#0D0D0F]/20">
                    {unlocked ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectP1(fighter.id);
                            setSection('SELECT');
                          }}
                          className={`flex-1 flex items-center justify-center gap-1 py-1.5 font-display text-base font-bold clip-manga-blade cursor-pointer whitespace-nowrap ${
                            p1Id === fighter.id
                              ? 'bg-[#C8232C] text-[#EFECE4]'
                              : 'bg-[#0D0D0F] text-[#EFECE4] hover:bg-[#C8232C]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{p1Id === fighter.id ? 'P1' : 'Equip P1'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectP2(fighter.id);
                            setSection('SELECT');
                          }}
                          className={`flex-1 flex items-center justify-center gap-1 py-1.5 font-display text-base font-bold clip-manga-blade cursor-pointer whitespace-nowrap ${
                            p2Id === fighter.id
                              ? 'bg-[#1E40AF] text-[#EFECE4]'
                              : 'bg-[#0D0D0F] text-[#EFECE4] hover:bg-[#1E40AF]'
                          }`}
                        >
                          <span>{p2Id === fighter.id ? 'P2' : 'Equip P2'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onPurchaseFighter(fighter.id)}
                        className={`w-full flex items-center justify-center gap-2 py-2 font-display text-lg font-bold clip-manga-blade transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-[#C8232C] text-[#EFECE4] hover:bg-[#0D0D0F] cursor-pointer'
                            : 'bg-[#C5BDB0] text-[#0D0D0F]/55 cursor-not-allowed'
                        }`}
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>{canAfford ? `Unlock · ${fighter.price} Coins` : `Need ${fighter.price} Coins`}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      )}

      {/* SECTION 4: CONTROLS & COMBAT GUIDE */}
      {section === 'CONTROLS' && (
        <main className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-8 py-4 flex-1 flex flex-col justify-center gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0D0D0F] pb-3">
            <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl">
              Controls & Combat Guide
            </h2>
            <button
              type="button"
              onClick={() => setSection('HOME')}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-[#0D0D0F] text-[#EFECE4] font-display font-bold text-base sm:text-lg clip-manga-blade hover:bg-[#C8232C] cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Menu</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-[#0D0D0F]/95 text-[#EFECE4] p-4 sm:p-5 clip-slash-panel shadow-[5px_5px_0px_#C8232C]">
              <div className="font-mono-tabular text-xs font-bold text-[#C8232C]">Player 1 Keyboard</div>
              <h3 className="font-display text-2xl font-extrabold mt-0.5 mb-2.5">Movement & Strikes</h3>
              <ul className="space-y-1.5 text-xs font-mono-tabular">
                <li>Move: A / D (or Left/Right in 1P)</li>
                <li>Triple Jump: W / Space</li>
                <li>Drop Platform: Hold Down, 2×S, or S+W</li>
                <li>Ground Attacks: J / K (+ Up/Down tilts)</li>
                <li>Aerials: Air J / K (Recovery & Ground Pound)</li>
                <li>Dash & Air Dodge: L (+8 directions)</li>
                <li>Guard / Parry: Shift · Super: I or U</li>
              </ul>
            </div>

            <div className="bg-[#0D0D0F]/95 text-[#EFECE4] p-4 sm:p-5 clip-slash-panel-alt shadow-[5px_5px_0px_#1E40AF]">
              <div className="font-mono-tabular text-xs font-bold text-[#60A5FA]">Player 2 & Mechanics</div>
              <h3 className="font-display text-2xl font-extrabold mt-0.5 mb-2.5">2P, DI & Cancels</h3>
              <ul className="space-y-1.5 text-xs font-mono-tabular">
                <li>P2 Move / Jump: Arrow Keys</li>
                <li>P2 Attack: Numpad 1/2 or Z/X</li>
                <li>P2 Dodge / Super: 3/C · 4/V · Guard: 0/B</li>
                <li>Gravity Cancel: Neutral Air Dodge → Attack</li>
                <li>Dash Cancel: Jump or Attack during Dash</li>
                <li>Chase Dodge: Dash after landing a hit</li>
                <li>Survival DI & Tech: Hold Dir / Guard on hit</li>
              </ul>
            </div>

            <div className="bg-[#0D0D0F]/95 text-[#EFECE4] p-4 sm:p-5 clip-slash-panel shadow-[5px_5px_0px_#D97706]">
              <div className="font-mono-tabular text-xs font-bold text-[#FBBF24]">Controllers</div>
              <h3 className="font-display text-2xl font-extrabold mt-0.5 mb-2.5">Gamepad Mapping</h3>
              <ul className="space-y-1.5 text-xs font-mono-tabular">
                <li>Move / Fast-Fall / DI: Left Stick or D-Pad</li>
                <li>Jump / Wall Jump: Cross / A</li>
                <li>Light Attack: Square / X</li>
                <li>Heavy / Recovery / Ground Pound: Triangle / Y</li>
                <li>Guard / Parry: Circle / B or L1</li>
                <li>Dash / Air Dodge: R1 · Super: R2/L2</li>
                <li className="pt-1 text-[#93C5FD]">
                  {gamepadNames.length > 0
                    ? `Connected: ${gamepadNames[0].slice(0, 28)}`
                    : 'Plug in any USB / PS / Xbox controller'}
                </li>
              </ul>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSection('SELECT')}
              className="px-6 py-2 bg-[#C8232C] text-[#EFECE4] font-display font-bold text-lg clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap shrink-0"
            >
              Go to Fighter Select
            </button>
          </div>
        </main>
      )}

      {gamepadNames.length > 0 && (
        <footer className="relative z-10 max-w-7xl w-full mx-auto px-6 sm:px-10 pb-3 text-xs font-mono-tabular font-semibold text-[#EFECE4]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] flex items-center gap-1.5">
          <Gamepad2 className="w-3.5 h-3.5 text-[#60A5FA]" />
          <span>{gamepadNames.length} Controller Connected</span>
        </footer>
      )}
    </div>
  );
};
