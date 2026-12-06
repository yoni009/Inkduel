import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronRight,
  Coins,
  Gamepad2,
  Lock,
  MapPin,
  Settings,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  COSMETIC_CATALOG,
  COSMETIC_CATEGORY_LABELS,
  DEFAULT_COSMETIC_LOADOUT,
  DEFAULT_GAME_SETTINGS,
  applyCosmeticToLoadout,
  isCosmeticEquipped,
} from '../engine/cosmetics';
import { menuAtmosphere } from '../engine/menuAtmosphere';
import { MangaInkRenderer } from '../engine/renderer';
import { FIGHTER_ROSTER, getFighterProfile } from '../engine/roster';
import { STAGE_CATALOG, getStageById } from '../engine/stages';
import {
  AIDifficulty,
  CosmeticCategory,
  CosmeticItem,
  FighterId,
  GameMode,
  GameSettings,
  PlayerCosmeticLoadout,
  StageDefinition,
  StageId,
  StageWeatherKind,
  VictoryPoseId,
} from '../engine/types';
import { LiveFighterCanvas } from './LiveFighterCanvas';
import { MangaPortrait } from './MangaPortrait';
import { WeaponSilhouetteSvg } from './WeaponSilhouetteSvg';

export type MenuSection = 'HOME' | 'SELECT' | 'FIGHTERS' | 'ARMORY' | 'STAGES' | 'SETTINGS';

type ArmoryTab = 'fighters' | CosmeticCategory;

type PendingPurchase =
  | { kind: 'fighter'; id: FighterId; name: string; price: number; subtitle: string }
  | { kind: 'cosmetic'; item: CosmeticItem };

interface TitleScreenProps {
  initialSection?: MenuSection;
  p1Id: FighterId;
  p2Id: FighterId;
  mode: GameMode;
  difficulty: AIDifficulty;
  matchStocks: 2 | 3 | 5;
  matchSeconds: 120 | 180 | 300;
  selectedStageId: StageId;
  inkCoins: number;
  unlockedFighters: FighterId[];
  ownedCosmetics: string[];
  p1Cosmetics: PlayerCosmeticLoadout;
  settings: GameSettings;
  onSelectP1: (id: FighterId) => void;
  onSelectP2: (id: FighterId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: AIDifficulty) => void;
  onSelectStocks: (stocks: 2 | 3 | 5) => void;
  onSelectTime: (seconds: 120 | 180 | 300) => void;
  onSelectStage: (stageId: StageId) => void;
  onPurchaseFighter: (id: FighterId) => void;
  onPurchaseCosmetic: (id: string) => void;
  onEquipCosmetic: (item: CosmeticItem) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onStartDuel: (overrideMode?: GameMode) => void;
  onStartPractice: () => void;
}

const WEATHER_LABELS: Record<StageWeatherKind, string> = {
  petals: 'Drifting Petals',
  rain: 'Ink Rain',
  snow: 'Paper Snowfall',
  leaves: 'Maple Leaves',
  embers: 'Shrine Embers',
  bamboo: 'Bamboo Leaves',
  mist: 'Valley Mist',
};

const ARMORY_TABS: { id: ArmoryTab; label: string }[] = [
  { id: 'fighters', label: 'Fighters' },
  { id: 'weapon_skin', label: COSMETIC_CATEGORY_LABELS.weapon_skin },
  { id: 'appearance', label: COSMETIC_CATEGORY_LABELS.appearance },
  { id: 'victory_pose', label: COSMETIC_CATEGORY_LABELS.victory_pose },
  { id: 'ko_effect', label: COSMETIC_CATEGORY_LABELS.ko_effect },
  { id: 'special_vfx', label: COSMETIC_CATEGORY_LABELS.special_vfx },
  { id: 'emote', label: COSMETIC_CATEGORY_LABELS.emote },
  { id: 'profile', label: COSMETIC_CATEGORY_LABELS.profile },
];

const MenuBackdropCanvas: React.FC<{
  pointerX: number;
  stage: StageDefinition;
  settings: GameSettings;
}> = ({ pointerX, stage, settings }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MangaInkRenderer | null>(null);
  const pointerRef = useRef(pointerX);
  const stageRef = useRef(stage);
  const settingsRef = useRef(settings);

  pointerRef.current = pointerX;
  stageRef.current = stage;
  settingsRef.current = settings;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!rendererRef.current) rendererRef.current = new MangaInkRenderer();
    const renderer = rendererRef.current;

    let rafId = 0;
    const startMs = performance.now();
    const motionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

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
      renderer.renderMenuBackdrop(
        ctx,
        w,
        h,
        (now - startMs) * 0.001,
        pointerRef.current,
        stageRef.current,
        settingsRef.current,
        Boolean(motionQuery?.matches)
      );
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      menuAtmosphere.reset();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 w-full h-full z-0"
      aria-hidden="true"
    />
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
  selectedStageId,
  inkCoins,
  unlockedFighters,
  ownedCosmetics,
  p1Cosmetics,
  settings,
  onSelectP1,
  onSelectP2,
  onSelectMode,
  onSelectDifficulty,
  onSelectStocks,
  onSelectTime,
  onSelectStage,
  onPurchaseFighter,
  onPurchaseCosmetic,
  onEquipCosmetic,
  onUpdateSettings,
  onStartDuel,
  onStartPractice,
}) => {
  const [section, setSection] = useState<MenuSection>(initialSection);
  const [homeFocusIdx, setHomeFocusIdx] = useState(0);
  const [gamepadNames, setGamepadNames] = useState<string[]>([]);
  const [pointerParallaxX, setPointerParallaxX] = useState(0);
  const [p1StrikeTick, setP1StrikeTick] = useState(0);
  const [p1EmoteTick, setP1EmoteTick] = useState(0);
  const [p2StrikeTick, setP2StrikeTick] = useState(0);
  const [activeSelectSlot, setActiveSelectSlot] = useState<1 | 2>(1);

  // Fighters Codex state
  const [codexFighterId, setCodexFighterId] = useState<FighterId>(p1Id);
  const [codexPoseMode, setCodexPoseMode] = useState<'idle' | 'victory'>('idle');
  const [codexStrikeTick, setCodexStrikeTick] = useState(0);

  // Armory Store state
  const [armoryTab, setArmoryTab] = useState<ArmoryTab>('fighters');
  const [previewCosmetic, setPreviewCosmetic] = useState<CosmeticItem | null>(null);
  const [armoryStrikeTick, setArmoryStrikeTick] = useState(0);
  const [armoryEmoteTick, setArmoryEmoteTick] = useState(0);
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase | null>(null);

  // Stages Showcase state
  const [inspectedStageId, setInspectedStageId] = useState<StageId>(selectedStageId);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    menuAtmosphere.pulse('transition', { nx: 0.5, ny: 0.45, accentColor: '#C8232C' });
  }, [section]);

  useEffect(() => {
    setInspectedStageId(selectedStageId);
  }, [selectedStageId]);

  // Gamepad detection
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

  const homeActions = useMemo(
    () => [
      {
        id: 'play',
        label: 'PLAY',
        sub: '1P · 2P · CPU Duel',
        action: () => {
          setActiveSelectSlot(1);
          setSection('SELECT');
        },
      },
      {
        id: 'fighters',
        label: 'FIGHTERS',
        sub: '8 Ink Warriors',
        action: () => {
          setCodexFighterId(p1Id);
          setSection('FIGHTERS');
        },
      },
      {
        id: 'armory',
        label: 'ARMORY',
        sub: `${inkCoins} Coins`,
        action: () => setSection('ARMORY'),
      },
      {
        id: 'stages',
        label: 'STAGES',
        sub: `${getStageById(selectedStageId).number} · ${getStageById(selectedStageId).name.split(' — ')[0]}`,
        action: () => setSection('STAGES'),
      },
      {
        id: 'practice',
        label: 'PRACTICE',
        sub: 'Training Dojo',
        action: () => onStartPractice(),
      },
      {
        id: 'settings',
        label: 'SETTINGS',
        sub: 'Audio & Controls',
        action: () => setSection('SETTINGS'),
      },
    ],
    [inkCoins, onStartPractice, p1Id, selectedStageId]
  );

  // Keyboard menu navigation (Home stack + Escape back)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pendingPurchase) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setPendingPurchase(null);
        }
        return;
      }

      if (section !== 'HOME') {
        if (e.code === 'Escape') {
          e.preventDefault();
          setSection('HOME');
        }
        return;
      }

      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setHomeFocusIdx((i) => (i + 1) % homeActions.length);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setHomeFocusIdx((i) => (i - 1 + homeActions.length) % homeActions.length);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        const activeEl = document.activeElement;
        if (activeEl && activeEl.tagName === 'BUTTON') return;
        e.preventDefault();
        homeActions[homeFocusIdx]?.action();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [homeActions, homeFocusIdx, pendingPurchase, section]);

  // Gamepad menu navigation when enabled
  useEffect(() => {
    if (!settings.controllerNavigation || pendingPurchase) return;
    let rafId = 0;
    let lastUp = false;
    let lastDown = false;
    let lastConfirm = false;
    let lastBack = false;

    const poll = () => {
      const pads = navigator.getGamepads?.();
      if (pads) {
        for (let i = 0; i < pads.length; i++) {
          const gp = pads[i];
          if (!gp || !gp.connected) continue;
          const axisY = gp.axes[1] ?? 0;
          const up = Boolean(gp.buttons[12]?.pressed || axisY < -0.55);
          const down = Boolean(gp.buttons[13]?.pressed || axisY > 0.55);
          const confirm = Boolean(gp.buttons[0]?.pressed);
          const back = Boolean(gp.buttons[1]?.pressed);

          if (section === 'HOME') {
            if (down && !lastDown) setHomeFocusIdx((idx) => (idx + 1) % homeActions.length);
            if (up && !lastUp) setHomeFocusIdx((idx) => (idx - 1 + homeActions.length) % homeActions.length);
            if (confirm && !lastConfirm) homeActions[homeFocusIdx]?.action();
          } else if (back && !lastBack) {
            setSection('HOME');
          }

          lastUp = up;
          lastDown = down;
          lastConfirm = confirm;
          lastBack = back;
          break;
        }
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [homeActions, homeFocusIdx, pendingPurchase, section, settings.controllerNavigation]);

  const activeStage = getStageById(selectedStageId);
  const inspectedStage = getStageById(inspectedStageId);
  const p1Info = getFighterProfile(p1Id);
  const p2Info = getFighterProfile(p2Id);
  const codexInfo = getFighterProfile(codexFighterId);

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
      menuAtmosphere.pulse('navigate');
      setArmoryTab('fighters');
      setSection('ARMORY');
      return;
    }
    menuAtmosphere.pulse('select', {
      nx: isP1 ? 0.28 : 0.72,
      ny: 0.62,
      accentColor: isP1 ? '#C8232C' : '#1E40AF',
    });
    if (isP1) {
      onSelectP1(fighterId);
      setP1StrikeTick((t) => t + 1);
    } else {
      onSelectP2(fighterId);
      setP2StrikeTick((t) => t + 1);
    }
  };

  const featuredCosmetics = useMemo(
    () => COSMETIC_CATALOG.filter((item) => item.featured),
    []
  );

  const armoryCosmeticList = useMemo(() => {
    if (armoryTab === 'fighters') return [];
    return COSMETIC_CATALOG.filter((item) => item.category === armoryTab);
  }, [armoryTab]);

  const armoryPreviewLoadout = useMemo(() => {
    if (!previewCosmetic) return p1Cosmetics;
    return applyCosmeticToLoadout(p1Cosmetics, previewCosmetic);
  }, [p1Cosmetics, previewCosmetic]);

  const armoryVictoryPose: VictoryPoseId | undefined =
    armoryTab === 'victory_pose'
      ? armoryPreviewLoadout.victoryPose
      : previewCosmetic?.category === 'victory_pose'
        ? (previewCosmetic.id.split(':')[1] as VictoryPoseId)
        : undefined;

  const profileClass =
    p1Cosmetics.profile === 'phantom_inksmith'
      ? 'bg-[#0D0D0F] text-[#FAF7F0] border-[#F59E0B] shadow-[3px_3px_0px_#F59E0B]'
      : p1Cosmetics.profile === 'shogunate_seal'
        ? 'bg-[#FAF7F0]/95 text-[#0D0D0F] border-[#C8232C] shadow-[3px_3px_0px_#C8232C]'
        : 'bg-[#EFECE4]/92 text-[#0D0D0F] border-[#0D0D0F] shadow-[3px_3px_0px_#0D0D0F]';

  const confirmPurchase = () => {
    if (!pendingPurchase) return;
    if (pendingPurchase.kind === 'fighter') {
      onPurchaseFighter(pendingPurchase.id);
    } else {
      onPurchaseCosmetic(pendingPurchase.item.id);
      onEquipCosmetic(pendingPurchase.item);
    }
    setPendingPurchase(null);
  };

  return (
    <div
      onPointerMove={(e) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        setPointerParallaxX(nx);
      }}
      className="relative z-30 h-[100dvh] w-full text-[#0D0D0F] flex flex-col justify-between overflow-x-hidden overflow-y-auto"
    >
      <MenuBackdropCanvas pointerX={pointerParallaxX} stage={activeStage} settings={settings} />

      {/* Top Navigation Bar on Sub-Screens */}
      {section !== 'HOME' && (
        <header className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-8 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSection('HOME')}
              className="flex items-center gap-1.5 px-3 py-1 bg-[#EFECE4]/95 border-2 border-[#0D0D0F] text-[#0D0D0F] font-display font-bold text-sm sm:text-base clip-manga-blade hover:bg-[#0D0D0F] hover:text-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Menu</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('HOME')}
              className="text-left cursor-pointer whitespace-nowrap shrink-0 group"
            >
              <h1 className="font-display font-extrabold italic text-2xl sm:text-3xl tracking-tight text-[#0D0D0F] leading-none drop-shadow-[2px_2px_0px_rgba(244,239,230,0.95)] group-hover:text-[#C8232C] transition-colors">
                INK DUEL
              </h1>
            </button>
          </div>

          <nav
            className="flex flex-wrap items-center gap-1 order-3 md:order-2 w-full md:w-auto"
            aria-label="Section Quick Links"
          >
            {(
              [
                { id: 'SELECT', label: 'Play' },
                { id: 'FIGHTERS', label: 'Fighters' },
                { id: 'ARMORY', label: 'Armory' },
                { id: 'STAGES', label: 'Stages' },
                { id: 'SETTINGS', label: 'Settings' },
              ] as { id: MenuSection; label: string }[]
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setSection(nav.id)}
                className={`px-3 py-1 font-display font-bold text-sm sm:text-base clip-manga-blade transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  section === nav.id
                    ? 'bg-[#C8232C] text-[#FAF7F0]'
                    : 'bg-[#EFECE4]/88 text-[#0D0D0F] border border-[#0D0D0F]/35 hover:bg-[#0D0D0F] hover:text-[#FAF7F0]'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSection('STAGES')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#0D0D0F] bg-[#EFECE4]/92 border border-[#0D0D0F]/35 px-2.5 py-1 clip-manga-blade hover:border-[#C8232C] cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-[#C8232C]" />
              <span>
                {activeStage.number} · {activeStage.name.split(' — ')[0]}
              </span>
            </button>

            <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#0D0D0F] bg-[#EFECE4]/95 border-2 border-[#0D0D0F] px-2.5 py-1 clip-manga-blade">
              <Coins className="w-3.5 h-3.5 text-[#B45309]" />
              <span>{inkCoins} Coins</span>
            </span>
          </div>
        </header>
      )}

      {/* SECTION 1: HOME MENU */}
      {section === 'HOME' && (
        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-10 py-5 flex-1 flex flex-col justify-between">
          {/* Compact Top Status & Profile Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className={`inline-flex items-center gap-3 px-3.5 py-1.5 border-2 ${profileClass}`}>
              <MangaPortrait
                fighterId={p1Id}
                accentColor={p1Cosmetics.profile === 'phantom_inksmith' ? '#F59E0B' : '#C8232C'}
                className="w-8 h-8 shrink-0"
              />
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <span className="font-display font-extrabold italic text-base tracking-wide">
                    {p1Info.name}
                  </span>
                  {p1Cosmetics.profile === 'shogunate_seal' && (
                    <span className="manga-hanko-stamp text-[10px] font-bold text-[#C8232C] px-1 leading-none">
                      朱印
                    </span>
                  )}
                  {p1Cosmetics.profile === 'phantom_inksmith' && (
                    <span className="text-[10px] font-mono-tabular font-bold text-[#F59E0B]">
                      MASTER
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono-tabular opacity-75">
                  {unlockedFighters.length}/{FIGHTER_ROSTER.length} Fighters Unlocked
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSection('STAGES')}
                className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#0D0D0F] bg-[#EFECE4]/92 border-2 border-[#0D0D0F] px-3 py-1.5 clip-manga-blade hover:bg-[#0D0D0F] hover:text-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#C8232C]" />
                <span>
                  Stage {activeStage.number} · {activeStage.name.split(' — ')[0]}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSection('ARMORY')}
                className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#0D0D0F] bg-[#EFECE4]/95 border-2 border-[#0D0D0F] px-3 py-1.5 clip-manga-blade hover:border-[#C8232C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Coins className="w-3.5 h-3.5 text-[#B45309]" />
                <span>{inkCoins} Coins</span>
              </button>
            </div>
          </div>

          <main className="my-auto py-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center animate-manga-enter">
            {/* Left Column: Manga Ink Title + Clean 6-Item Vertical Navigation */}
            <div className="lg:col-span-5 flex flex-col items-start gap-6">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="h-1.5 w-14 bg-[#C8232C]" aria-hidden="true" />
                  <span className="manga-hanko-stamp text-[11px] font-bold text-[#C8232C] px-1.5 py-0.5 bg-[#FAF7F0]/90">
                    墨闘
                  </span>
                </div>
                <h1 className="font-display font-extrabold italic text-6xl sm:text-7xl xl:text-8xl leading-[0.84] tracking-tight text-[#0D0D0F] drop-shadow-[4px_4px_0px_rgba(244,239,230,0.96)]">
                  INK DUEL
                </h1>
                <p className="mt-2.5 text-sm font-semibold text-[#0D0D0F]/85 bg-[#EFECE4]/70 inline-block px-2 py-0.5">
                  Hand-inked manga platform weapon fighting.
                </p>
              </div>

              <nav className="w-full max-w-[310px] flex flex-col items-stretch gap-2" aria-label="Main Menu">
                {homeActions.map((item, idx) => {
                  const isPrimary = idx === 0;
                  const isFocused = homeFocusIdx === idx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => {
                        setHomeFocusIdx(idx);
                        menuAtmosphere.pulse('focus', {
                          nx: 0.24,
                          ny: 0.36 + idx * 0.08,
                          accentColor: isPrimary ? '#C8232C' : '#0D0D0F',
                        });
                      }}
                      onFocus={() => {
                        setHomeFocusIdx(idx);
                        menuAtmosphere.pulse('focus', {
                          nx: 0.24,
                          ny: 0.36 + idx * 0.08,
                        });
                      }}
                      onClick={() => {
                        menuAtmosphere.pulse('navigate', { nx: 0.24, ny: 0.36 + idx * 0.08 });
                        item.action();
                      }}
                      className={`group flex items-center justify-between px-5 py-2.5 clip-manga-menu-item transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        isPrimary
                          ? 'py-3 bg-[#C8232C] text-[#FAF7F0] shadow-[5px_5px_0px_#0D0D0F] hover:bg-[#0D0D0F] hover:translate-x-2'
                          : isFocused
                            ? 'bg-[#0D0D0F] text-[#FAF7F0] border-2 border-[#0D0D0F] shadow-[4px_4px_0px_#C8232C] translate-x-1.5'
                            : 'bg-[#EFECE4]/94 text-[#0D0D0F] border-2 border-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#FAF7F0] hover:translate-x-1.5'
                      }`}
                    >
                      <span className="font-display font-extrabold italic text-xl sm:text-2xl tracking-wide">
                        {item.label}
                      </span>
                      <span className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold opacity-80">
                        <span>{item.sub}</span>
                        <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Right Column: Live Equipped Fighter on Stage Horizon */}
            <div className="lg:col-span-7 flex flex-col items-center justify-end">
              <div className="relative w-full max-w-xl h-[clamp(300px,56vh,490px)] flex items-end justify-center">
                <div
                  className="pointer-events-none absolute inset-6 opacity-85"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 52%, rgba(250,247,240,0.72) 0%, rgba(200,35,44,0.06) 46%, rgba(200,35,44,0) 72%)',
                  }}
                  aria-hidden="true"
                />
                <div className="relative z-10 w-full h-full">
                  <LiveFighterCanvas
                    fighterId={p1Id}
                    facing={-1}
                    accentColor="#C8232C"
                    cosmetics={p1Cosmetics}
                    previewStrikeKey={p1StrikeTick}
                    previewEmoteKey={p1EmoteTick}
                  />
                </div>
              </div>

              <div className="relative z-10 mt-1 flex flex-wrap items-center justify-center gap-3 text-[#EFECE4] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                <span className="font-display font-extrabold italic text-2xl tracking-wide">{p1Info.name}</span>
                <span className="text-xs font-mono-tabular text-[#D6CFC2]">{p1Info.katakana}</span>
                <span className="text-xs font-mono-tabular text-[#D6CFC2]">· {p1Info.weapon}</span>
                {p1Cosmetics.emote !== 'none' && (
                  <button
                    type="button"
                    onClick={() => setP1EmoteTick((t) => t + 1)}
                    className="ml-1 px-2.5 py-0.5 bg-[#C8232C] text-[#FAF7F0] text-[11px] font-mono-tabular font-bold clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap"
                  >
                    Emote
                  </button>
                )}
              </div>
            </div>
          </main>

          <footer className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular font-semibold text-[#EFECE4]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <span>Click fighter for showcase · Arrows/Enter to navigate</span>
            {gamepadNames.length > 0 && (
              <span className="flex items-center gap-1.5">
                <Gamepad2 className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>{gamepadNames.length} Controller Connected</span>
              </span>
            )}
          </footer>
        </div>
      )}

      {/* SECTION 2: PLAY LOBBY (MATCH SETUP & 8-FIGHTER SELECT) */}
      {section === 'SELECT' && (
        <main className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-8 py-2 flex-1 flex flex-col justify-between gap-3 animate-manga-enter">
          {/* Mode, Rules & Active Stage Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0D0D0F]/75 pb-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: '1p_ai', label: '1P vs CPU' },
                  { id: '2p_local', label: '2P Local' },
                  { id: 'cpu_vs_cpu', label: 'CPU vs CPU' },
                  { id: 'training', label: 'Practice' },
                ] as { id: GameMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`px-3.5 py-1 font-display text-base sm:text-lg font-bold tracking-wide clip-manga-blade transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === m.id
                      ? 'bg-[#0D0D0F] text-[#EFECE4]'
                      : 'bg-[#EFECE4]/88 text-[#0D0D0F] border border-[#0D0D0F]/40 hover:bg-[#0D0D0F]/15'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mode !== 'training' && (
                <>
                  <div className="flex items-center gap-1 bg-[#EFECE4]/92 border border-[#0D0D0F]/35 px-2 py-0.5">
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

                  <div className="flex items-center gap-1 bg-[#EFECE4]/92 border border-[#0D0D0F]/35 px-2 py-0.5">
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
                          : 'bg-[#EFECE4]/88 text-[#0D0D0F] border border-[#0D0D0F]/35 hover:bg-[#0D0D0F] hover:text-[#EFECE4]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSection('STAGES')}
                className="flex items-center gap-1.5 px-3 py-1 bg-[#FAF7F0] border-2 border-[#0D0D0F] text-xs font-mono-tabular font-bold clip-manga-blade hover:bg-[#0D0D0F] hover:text-[#FAF7F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5 text-[#C8232C]" />
                <span>
                  Stage {activeStage.number}: {activeStage.name.split(' — ')[0]}
                </span>
              </button>
            </div>
          </div>

          {/* 8-Fighter Roster Grid */}
          <section className="bg-[#EFECE4]/90 border-2 border-[#0D0D0F] p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[#0D0D0F]/80">
                Select Fighter Slot — 8 Ink Warriors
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
                  {p1SlotLabel} · {p1Info.name}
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
                  {p2SlotLabel} · {p2Info.name}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FIGHTER_ROSTER.map((f) => {
                const isP1Selected = p1Id === f.id;
                const isP2Selected = p2Id === f.id;
                const isCpuSlot =
                  (activeSelectSlot === 1 && mode === 'cpu_vs_cpu') ||
                  (activeSelectSlot === 2 && mode !== '2p_local');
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
                              : 'bg-[#D6CFC2] text-[#0D0D0F]/70 border-[#0D0D0F]/35 hover:border-[#0D0D0F]'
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
                          : `Unlock · ${f.price} Coins`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Duel Matchup Podium Presentation */}
          <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-stretch flex-1">
            {(
              [
                {
                  slot: 1 as const,
                  label: p1SlotLabel,
                  fighterId: p1Id,
                  info: p1Info,
                  facing: 1 as const,
                  accent: '#C8232C',
                  cosmetics: p1Cosmetics,
                  strikeTick: p1StrikeTick,
                  triggerReplay: () => setP1StrikeTick((t) => t + 1),
                },
                {
                  slot: 2 as const,
                  label: p2SlotLabel,
                  fighterId: p2Id,
                  info: p2Info,
                  facing: -1 as const,
                  accent: '#1E40AF',
                  cosmetics: DEFAULT_COSMETIC_LOADOUT,
                  strikeTick: p2StrikeTick,
                  triggerReplay: () => setP2StrikeTick((t) => t + 1),
                },
              ] as const
            ).map((panel, panelIdx) => {
              const isSlotActive = activeSelectSlot === panel.slot;
              return (
                <React.Fragment key={panel.slot}>
                  <section
                    onClick={() => setActiveSelectSlot(panel.slot)}
                    className={`lg:col-span-5 flex flex-col justify-between bg-[#FAF7F0]/90 border-2 p-3 transition-all cursor-pointer ${
                      isSlotActive
                        ? panel.slot === 1
                          ? 'border-[#C8232C] shadow-[5px_5px_0px_#C8232C]'
                          : 'border-[#1E40AF] shadow-[5px_5px_0px_#1E40AF]'
                        : 'border-[#0D0D0F]/75 shadow-[3px_3px_0px_#0D0D0F] opacity-95 hover:opacity-100'
                    }`}
                  >
                    {/* Header: Slot, Fighter Name, Katakana & Epithet */}
                    <div
                      className="flex items-start justify-between gap-2 pb-1.5 border-b-2"
                      style={{ borderColor: panel.accent }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-mono-tabular font-bold">
                          <span style={{ color: panel.accent }}>{panel.label}</span>
                          <span className="text-[#0D0D0F]/55">·</span>
                          <span className="text-[#0D0D0F]/75 truncate">{panel.info.title}</span>
                        </div>
                        <div className="flex items-baseline gap-2 mt-0.5">
                          <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none text-[#0D0D0F] truncate">
                            {panel.info.name}
                          </h2>
                          <span className="text-[11px] font-mono-tabular text-[#0D0D0F]/60 shrink-0">
                            {panel.info.katakana}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0 gap-1">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono-tabular font-bold clip-manga-blade ${
                            isSlotActive
                              ? 'bg-[#0D0D0F] text-[#FAF7F0]'
                              : 'bg-[#EFECE4] text-[#0D0D0F]/70 border border-[#0D0D0F]/25'
                          }`}
                        >
                          {isSlotActive ? 'EDITING SLOT' : 'CLICK TO EDIT'}
                        </span>
                        <span className="text-[11px] font-semibold text-[#0D0D0F]/80">
                          {panel.info.weapon}
                        </span>
                      </div>
                    </div>

                    {/* Tiered Japanese Manga Podium Stage */}
                    <div className="relative w-full h-[clamp(185px,27vh,275px)] my-1.5 bg-gradient-to-b from-[#EFECE4]/70 via-[#FAF7F0]/45 to-[#DFD8CA]/80 border border-[#0D0D0F]/25 overflow-hidden">
                      <LiveFighterCanvas
                        fighterId={panel.fighterId}
                        facing={panel.facing}
                        accentColor={panel.accent}
                        cosmetics={panel.cosmetics}
                        previewStrikeKey={panel.strikeTick}
                        podiumMood="select"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          panel.triggerReplay();
                        }}
                        className="absolute bottom-2 right-2 px-2 py-0.5 bg-[#0D0D0F]/85 text-[#FAF7F0] text-[10px] font-mono-tabular font-bold hover:bg-[#C8232C] transition-colors cursor-pointer"
                      >
                        Showcase
                      </button>
                    </div>

                    {/* Fighting Style, Short Description & Combat Stats */}
                    <div className="space-y-2 border-t border-[#0D0D0F]/20 pt-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-tabular font-bold text-[#0D0D0F] truncate">
                          {panel.info.styleTags.join(' · ')}
                        </span>
                        <WeaponSilhouetteSvg
                          weaponType={panel.info.weaponType}
                          className="w-16 h-4 shrink-0"
                        />
                      </div>

                      <p className="text-[11px] leading-snug text-[#0D0D0F]/80 line-clamp-2 min-h-[28px]">
                        {panel.info.description}
                      </p>

                      <div className="grid grid-cols-4 gap-2 pt-1 font-mono-tabular text-[10px]">
                        {(
                          [
                            { label: 'STR', val: panel.info.stats.strength },
                            { label: 'DEX', val: panel.info.stats.dexterity },
                            { label: 'DEF', val: panel.info.stats.defense },
                            { label: 'SPD', val: panel.info.stats.speed },
                          ] as const
                        ).map((st) => (
                          <div key={st.label}>
                            <div className="flex items-center justify-between text-[#0D0D0F]/75 font-bold mb-0.5">
                              <span>{st.label}</span>
                              <span className="text-[#0D0D0F]">{st.val}</span>
                            </div>
                            <div className="h-1.5 bg-[#D6CFC2] border border-[#0D0D0F]/25 overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${st.val * 10}%`,
                                  backgroundColor: panel.accent,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  {panelIdx === 0 && (
                    <div className="lg:col-span-1 flex flex-col items-center justify-center py-1">
                      <div className="bg-[#0D0D0F] text-[#EFECE4] font-display font-extrabold italic text-3xl px-4 py-1 -rotate-6 clip-manga-blade shadow-[3px_3px_0px_#C8232C]">
                        VS
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pb-3">
            <button
              type="button"
              onClick={() => onStartDuel()}
              className="flex items-center gap-3 px-12 py-2.5 bg-[#C8232C] text-[#EFECE4] font-display font-extrabold italic text-2xl sm:text-3xl tracking-wider clip-manga-blade shadow-[5px_5px_0px_#0D0D0F] hover:bg-[#0D0D0F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Swords className="w-6 h-6" />
              <span>
                {mode === 'cpu_vs_cpu'
                  ? 'Start CPU Match'
                  : mode === 'training'
                    ? 'Enter Practice'
                    : 'Start Duel'}
              </span>
            </button>
          </div>
        </main>
      )}

      {/* SECTION 3: FIGHTERS CODEX & WEAPON SHOWCASE */}
      {section === 'FIGHTERS' && (
        <main className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-8 py-3 flex-1 flex flex-col gap-4 animate-manga-enter">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-[#0D0D0F] pb-2.5">
            <div>
              <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none">
                Fighters Showcase
              </h2>
              <p className="text-xs font-medium text-[#0D0D0F]/80 mt-1">
                Inspect all 8 hand-inked fighters, their signature weapons, Super Arts, and stats.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSection('SELECT')}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#C8232C] text-[#EFECE4] font-display font-bold text-base clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Swords className="w-4 h-4" />
                <span>Play Lobby</span>
              </button>
            </div>
          </div>

          {/* 8-Fighter Horizontal Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {FIGHTER_ROSTER.map((f) => {
              const selected = codexFighterId === f.id;
              const unlocked = unlockedFighters.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    menuAtmosphere.pulse('select', { nx: 0.35, ny: 0.55, accentColor: '#C8232C' });
                    setCodexFighterId(f.id);
                    setCodexStrikeTick((t) => t + 1);
                  }}
                  className={`flex items-center gap-2 p-2 border-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0D0D0F] text-[#EFECE4] border-[#C8232C] shadow-[3px_3px_0px_#C8232C]'
                      : 'bg-[#EFECE4]/92 text-[#0D0D0F] border-[#0D0D0F]/60 hover:border-[#0D0D0F]'
                  }`}
                >
                  <MangaPortrait fighterId={f.id} className="w-9 h-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-extrabold italic text-sm leading-none truncate">
                      {f.name}
                    </div>
                    <div className="text-[10px] font-mono-tabular opacity-75 mt-0.5 flex items-center gap-1">
                      {!unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                      <span className="truncate">{unlocked ? 'Owned' : `${f.price}c`}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Codex Inspection Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch flex-1">
            <section className="lg:col-span-6 bg-[#EFECE4]/90 border-2 border-[#0D0D0F] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono-tabular font-bold text-[#C8232C]">
                  {codexInfo.isAddition ? 'SKETCHBOOK EDITION' : 'CORE ROSTER'} · {codexInfo.katakana}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCodexPoseMode('idle')}
                    className={`px-2.5 py-0.5 text-xs font-mono-tabular font-bold border cursor-pointer ${
                      codexPoseMode === 'idle'
                        ? 'bg-[#0D0D0F] text-[#EFECE4] border-[#0D0D0F]'
                        : 'bg-[#FAF7F0] text-[#0D0D0F] border-[#0D0D0F]/35'
                    }`}
                  >
                    Idle
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodexStrikeTick((t) => t + 1)}
                    className="px-2.5 py-0.5 text-xs font-mono-tabular font-bold border border-[#0D0D0F]/35 bg-[#FAF7F0] text-[#0D0D0F] hover:bg-[#C8232C] hover:text-[#FAF7F0] cursor-pointer"
                  >
                    Showcase
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodexPoseMode('victory')}
                    className={`px-2.5 py-0.5 text-xs font-mono-tabular font-bold border cursor-pointer ${
                      codexPoseMode === 'victory'
                        ? 'bg-[#C8232C] text-[#FAF7F0] border-[#C8232C]'
                        : 'bg-[#FAF7F0] text-[#0D0D0F] border-[#0D0D0F]/35'
                    }`}
                  >
                    Victory
                  </button>
                </div>
              </div>

              <div className="relative w-full h-[clamp(240px,38vh,360px)] my-2">
                <LiveFighterCanvas
                  fighterId={codexFighterId}
                  facing={1}
                  accentColor="#C8232C"
                  cosmetics={unlockedFighters.includes(codexFighterId) ? p1Cosmetics : DEFAULT_COSMETIC_LOADOUT}
                  previewStrikeKey={codexStrikeTick}
                  victoryPose={codexPoseMode === 'victory' ? p1Cosmetics.victoryPose : undefined}
                />
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#0D0D0F]/20 pt-2.5">
                <span className="text-xs font-semibold text-[#0D0D0F]">{codexInfo.weapon}</span>
                <WeaponSilhouetteSvg weaponType={codexInfo.weaponType} className="w-24 h-6 shrink-0" />
              </div>
            </section>

            <section className="lg:col-span-6 bg-[#FAF7F0]/95 border-2 border-[#0D0D0F] p-5 flex flex-col justify-between gap-4 shadow-[6px_6px_0px_#0D0D0F]">
              <div>
                <div className="flex items-start justify-between gap-3 border-b-2 border-[#0D0D0F] pb-3">
                  <div>
                    <div className="text-xs font-mono-tabular font-bold text-[#C8232C]">
                      {codexInfo.title}
                    </div>
                    <h3 className="font-display font-extrabold italic text-4xl sm:text-5xl leading-none mt-0.5">
                      {codexInfo.name}
                    </h3>
                  </div>
                  <MangaPortrait fighterId={codexFighterId} className="w-16 h-16 shrink-0" />
                </div>

                <p className="mt-3 text-sm font-medium text-[#0D0D0F]/85 leading-relaxed">
                  {codexInfo.style}
                </p>

                <div className="mt-3 bg-[#0D0D0F] text-[#EFECE4] px-3.5 py-2.5 border-l-4 border-[#C8232C] flex items-center justify-between gap-2">
                  <span className="text-xs font-mono-tabular text-[#D6CFC2]">SUPER ART</span>
                  <span className="font-display font-extrabold italic text-xl text-[#FBBF24]">
                    {codexInfo.superName}
                  </span>
                </div>

                {/* Stat Bars */}
                <div className="mt-4 space-y-2.5">
                  {(
                    [
                      { key: 'strength', label: 'STRENGTH', val: codexInfo.stats.strength },
                      { key: 'dexterity', label: 'DEXTERITY', val: codexInfo.stats.dexterity },
                      { key: 'defense', label: 'DEFENSE', val: codexInfo.stats.defense },
                      { key: 'speed', label: 'SPEED', val: codexInfo.stats.speed },
                    ] as const
                  ).map((st) => (
                    <div key={st.key} className="flex items-center gap-3">
                      <span className="w-24 text-xs font-mono-tabular font-bold text-[#0D0D0F]/75">
                        {st.label}
                      </span>
                      <div className="flex-1 h-2.5 bg-[#D6CFC2] border border-[#0D0D0F]/30 overflow-hidden">
                        <div
                          className="h-full bg-[#0D0D0F]"
                          style={{ width: `${st.val * 10}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono-tabular text-xs font-extrabold">
                        {st.val}/10
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t-2 border-[#0D0D0F]/20 flex flex-wrap gap-2.5">
                {unlockedFighters.includes(codexFighterId) ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectP1(codexFighterId);
                        setSection('SELECT');
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#C8232C] text-[#FAF7F0] font-display font-extrabold italic text-xl clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      <span>{p1Id === codexFighterId ? 'Equipped P1 · Play' : 'Equip as P1'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectP2(codexFighterId);
                        setSection('SELECT');
                      }}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#0D0D0F] text-[#FAF7F0] font-display font-bold text-lg clip-manga-blade hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap"
                    >
                      <span>Set as Rival</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setArmoryTab('fighters');
                      setSection('ARMORY');
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#C8232C] text-[#FAF7F0] font-display font-extrabold italic text-xl clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Unlock in Armory · {codexInfo.price} Coins</span>
                  </button>
                )}
              </div>
            </section>
          </div>
        </main>
      )}

      {/* SECTION 4: ARMORY STORE & LOADOUTS */}
      {section === 'ARMORY' && (
        <main className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-8 py-3 flex-1 flex flex-col gap-3.5 animate-manga-enter">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#0D0D0F] pb-2.5">
            <div>
              <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none">
                Armory & Ink Forge
              </h2>
              <p className="text-xs font-medium text-[#0D0D0F]/80 mt-1">
                Unlock new fighters, weapon skins, victory poses, KO effects, slash trails, emotes, and profile seals with earned Ink Coins.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSection('SELECT')}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#C8232C] text-[#EFECE4] font-display font-bold text-base clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Swords className="w-4 h-4" />
                <span>Play Lobby</span>
              </button>
            </div>
          </div>

          {/* Featured Banner */}
          <div className="bg-[#0D0D0F] text-[#EFECE4] border-2 border-[#0D0D0F] p-3 flex flex-wrap items-center justify-between gap-3 shadow-[4px_4px_0px_#C8232C]">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span className="font-display font-extrabold italic text-lg tracking-wide">
                FEATURED INK COLLECTION
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {featuredCosmetics.map((item) => {
                const owned = ownedCosmetics.includes(item.id);
                const equipped = isCosmeticEquipped(p1Cosmetics, item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setArmoryTab(item.category);
                      setPreviewCosmetic(item);
                      setArmoryStrikeTick((t) => t + 1);
                    }}
                    className="flex items-center gap-2 px-3 py-1 bg-[#FAF7F0]/10 border border-[#FAF7F0]/25 hover:border-[#F59E0B] text-xs font-mono-tabular cursor-pointer whitespace-nowrap"
                  >
                    <span
                      className="w-2.5 h-2.5 inline-block border border-[#FAF7F0]/60"
                      style={{ backgroundColor: item.previewAccent }}
                    />
                    <span className="font-bold text-[#FAF7F0]">{item.name}</span>
                    <span className="text-[#FBBF24]">
                      {equipped ? 'Equipped' : owned ? 'Owned' : `${item.price}c`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Armory Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Armory Categories">
            {ARMORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={armoryTab === tab.id}
                onClick={() => {
                  setArmoryTab(tab.id);
                  setPreviewCosmetic(null);
                }}
                className={`px-3 py-1.5 font-display font-bold text-sm sm:text-base clip-manga-blade transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  armoryTab === tab.id
                    ? 'bg-[#C8232C] text-[#FAF7F0]'
                    : 'bg-[#EFECE4]/92 text-[#0D0D0F] border border-[#0D0D0F]/45 hover:bg-[#0D0D0F] hover:text-[#FAF7F0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: 8-Fighter Store */}
          {armoryTab === 'fighters' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pb-4">
              {FIGHTER_ROSTER.map((fighter) => {
                const unlocked = unlockedFighters.includes(fighter.id);
                const canAfford = inkCoins >= fighter.price;

                return (
                  <article
                    key={fighter.id}
                    className="flex flex-col justify-between bg-[#EFECE4]/94 border-2 border-[#0D0D0F] p-3"
                  >
                    <div>
                      <div className="flex items-baseline justify-between border-b border-[#0D0D0F]/30 pb-1.5">
                        <div>
                          <h3 className="font-display font-extrabold italic text-2xl leading-none">
                            {fighter.name}
                          </h3>
                          <span className="text-[10px] font-mono-tabular text-[#0D0D0F]/65">
                            {fighter.katakana}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-xs font-bold text-[#0D0D0F]/80">
                          {unlocked ? 'Owned' : `${fighter.price} Coins`}
                        </span>
                      </div>

                      <div className="h-[clamp(145px,22vh,200px)] w-full my-1">
                        <LiveFighterCanvas
                          fighterId={fighter.id}
                          facing={1}
                          accentColor="#C8232C"
                          cosmetics={unlocked ? p1Cosmetics : DEFAULT_COSMETIC_LOADOUT}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 mb-1.5">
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
                            <span>{p1Id === fighter.id ? 'P1 Ready' : 'Equip P1'}</span>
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
                            <span>{p2Id === fighter.id ? 'P2 Ready' : 'Equip P2'}</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() =>
                            setPendingPurchase({
                              kind: 'fighter',
                              id: fighter.id,
                              name: fighter.name,
                              price: fighter.price,
                              subtitle: `${fighter.weapon} · ${fighter.title}`,
                            })
                          }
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
          ) : (
            /* Tabs 2-8: Functional Cosmetic Categories with Live Preview Stage */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-4 flex-1">
              <div className="lg:col-span-5 bg-[#EFECE4]/94 border-2 border-[#0D0D0F] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono-tabular font-bold text-[#C8232C]">
                      LIVE EQUIPPED PREVIEW
                    </div>
                    <div className="font-display font-extrabold italic text-2xl leading-none">
                      {previewCosmetic ? previewCosmetic.name : p1Info.name}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setArmoryStrikeTick((t) => t + 1)}
                      className="px-2.5 py-1 bg-[#0D0D0F] text-[#FAF7F0] text-xs font-mono-tabular font-bold cursor-pointer hover:bg-[#C8232C]"
                    >
                      Test Strike
                    </button>
                    <button
                      type="button"
                      onClick={() => setArmoryEmoteTick((t) => t + 1)}
                      className="px-2.5 py-1 bg-[#FAF7F0] border border-[#0D0D0F] text-[#0D0D0F] text-xs font-mono-tabular font-bold cursor-pointer hover:bg-[#0D0D0F] hover:text-[#FAF7F0]"
                    >
                      Emote
                    </button>
                  </div>
                </div>

                <div className="h-[clamp(220px,34vh,320px)] w-full my-2">
                  <LiveFighterCanvas
                    fighterId={p1Id}
                    facing={1}
                    accentColor={previewCosmetic?.previewAccent ?? '#C8232C'}
                    cosmetics={armoryPreviewLoadout}
                    victoryPose={armoryVictoryPose}
                    previewStrikeKey={armoryStrikeTick}
                    previewEmoteKey={armoryEmoteTick}
                  />
                </div>

                <div className="text-xs font-mono-tabular text-[#0D0D0F]/75 border-t border-[#0D0D0F]/20 pt-2">
                  {previewCosmetic
                    ? previewCosmetic.description
                    : 'Select or hover an Armory item to preview it live on your fighter.'}
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 content-start">
                {armoryCosmeticList.map((item) => {
                  const owned = ownedCosmetics.includes(item.id);
                  const equipped = isCosmeticEquipped(p1Cosmetics, item);
                  const canAfford = inkCoins >= item.price;

                  return (
                    <article
                      key={item.id}
                      onMouseEnter={() => {
                        setPreviewCosmetic(item);
                        if (item.category === 'emote') setArmoryEmoteTick((t) => t + 1);
                      }}
                      className={`flex flex-col justify-between p-3.5 border-2 transition-colors ${
                        equipped
                          ? 'bg-[#0D0D0F] text-[#EFECE4] border-[#C8232C] shadow-[4px_4px_0px_#C8232C]'
                          : 'bg-[#FAF7F0]/95 text-[#0D0D0F] border-[#0D0D0F] hover:border-[#C8232C]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-mono-tabular opacity-70">{item.jpLabel}</div>
                            <h3 className="font-display font-extrabold italic text-xl leading-tight">
                              {item.name}
                            </h3>
                          </div>
                          <div
                            className="w-7 h-7 border-2 border-current shrink-0 flex items-center justify-center"
                            style={{ backgroundColor: item.previewSwatch }}
                            aria-hidden="true"
                          >
                            <span
                              className="w-3 h-3 block"
                              style={{ backgroundColor: item.previewAccent }}
                            />
                          </div>
                        </div>

                        <p className="mt-2 text-xs leading-snug opacity-80 min-h-[42px]">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-current/15 flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-bold">
                          {equipped ? 'Equipped' : owned ? 'Owned' : `${item.price} Coins`}
                        </span>

                        {equipped ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#C8232C] text-[#FAF7F0] text-xs font-display font-bold clip-manga-blade">
                            <Check className="w-3.5 h-3.5" />
                            <span>Active</span>
                          </span>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewCosmetic(item);
                              onEquipCosmetic(item);
                              setArmoryStrikeTick((t) => t + 1);
                            }}
                            className="px-3.5 py-1 bg-[#0D0D0F] text-[#FAF7F0] font-display font-bold text-sm clip-manga-blade hover:bg-[#C8232C] cursor-pointer whitespace-nowrap"
                          >
                            Equip
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              setPreviewCosmetic(item);
                              setPendingPurchase({ kind: 'cosmetic', item });
                            }}
                            className={`px-3.5 py-1 font-display font-bold text-sm clip-manga-blade whitespace-nowrap ${
                              canAfford
                                ? 'bg-[#C8232C] text-[#FAF7F0] hover:bg-[#0D0D0F] cursor-pointer'
                                : 'bg-[#C5BDB0] text-[#0D0D0F]/55 cursor-not-allowed'
                            }`}
                          >
                            {canAfford ? 'Unlock' : 'Locked'}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      )}

      {/* SECTION 5: 15 MANGA BATTLE STAGES */}
      {section === 'STAGES' && (
        <main className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-8 py-3 flex-1 flex flex-col gap-4 animate-manga-enter">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#0D0D0F] pb-2.5">
            <div>
              <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none">
                Manga Battle Stages
              </h2>
              <p className="text-xs font-medium text-[#0D0D0F]/80 mt-1">
                {STAGE_CATALOG.filter((s) => s.assetStatus === 'ready').length === STAGE_CATALOG.length
                  ? `All ${STAGE_CATALOG.length} hand-inked manga stages are illustrated and playable. Choose any arena and weather atmosphere.`
                  : `${STAGE_CATALOG.filter((s) => s.assetStatus === 'ready').length} of ${STAGE_CATALOG.length} stages are illustrated and playable now.`}
              </p>
            </div>
            <div className="text-xs font-mono-tabular font-bold bg-[#EFECE4]/95 border border-[#0D0D0F] px-3 py-1">
              Active Arena: {activeStage.number} · {activeStage.name}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-4 flex-1">
            {/* Stage Grid (01-15) */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5 content-start">
              {STAGE_CATALOG.map((stage) => {
                const isSelected = selectedStageId === stage.id;
                const isInspected = inspectedStageId === stage.id;
                const isReady = stage.assetStatus === 'ready';

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => {
                      setInspectedStageId(stage.id);
                      if (isReady) {
                        onSelectStage(stage.id);
                      }
                    }}
                    className={`flex flex-col justify-between p-2.5 border-2 text-left transition-colors cursor-pointer ${
                      isInspected
                        ? 'bg-[#0D0D0F] text-[#EFECE4] border-[#C8232C] shadow-[4px_4px_0px_#C8232C]'
                        : isReady
                          ? 'bg-[#EFECE4]/94 text-[#0D0D0F] border-[#0D0D0F] hover:border-[#C8232C]'
                          : 'bg-[#D6CFC2]/88 text-[#0D0D0F]/75 border-[#0D0D0F]/35 hover:border-[#0D0D0F]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular font-bold">
                        <span className={isInspected ? 'text-[#FCA5A5]' : 'text-[#C8232C]'}>
                          STAGE {stage.number}
                        </span>
                        <span>
                          {isSelected ? 'ACTIVE' : isReady ? 'READY' : 'PENDING ART'}
                        </span>
                      </div>
                      <div className="font-display font-extrabold italic text-lg leading-tight mt-0.5 truncate">
                        {stage.name}
                      </div>
                      <div className="text-[11px] font-mono-tabular opacity-75 truncate">
                        {stage.jpName} · {WEATHER_LABELS[stage.weather]}
                      </div>
                    </div>

                    {isReady && stage.backdropUrl ? (
                      <div className="mt-2 h-14 w-full overflow-hidden border border-current/25 bg-[#F4EFE6]">
                        <img
                          src={stage.backdropUrl}
                          alt={stage.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="mt-2 h-14 w-full border border-dashed border-current/30 flex items-center justify-center text-[10px] font-mono-tabular opacity-75">
                        Batch 3 Manga Art Pending
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Stage Detail & Preview Panel */}
            <section className="lg:col-span-5 bg-[#FAF7F0]/95 border-2 border-[#0D0D0F] p-4 flex flex-col justify-between shadow-[6px_6px_0px_#0D0D0F]">
              <div>
                <div className="flex items-baseline justify-between gap-2 border-b-2 border-[#0D0D0F] pb-2">
                  <div>
                    <div className="text-xs font-mono-tabular font-bold text-[#C8232C]">
                      STAGE {inspectedStage.number} · {inspectedStage.jpName}
                    </div>
                    <h3 className="font-display font-extrabold italic text-3xl leading-none mt-0.5">
                      {inspectedStage.name}
                    </h3>
                  </div>
                  <span className="text-xs font-mono-tabular font-bold px-2 py-0.5 border border-[#0D0D0F]">
                    {WEATHER_LABELS[inspectedStage.weather]}
                  </span>
                </div>

                {inspectedStage.assetStatus === 'ready' && inspectedStage.backdropUrl ? (
                  <div className="mt-3 aspect-video w-full border-2 border-[#0D0D0F] overflow-hidden bg-[#EFECE4]">
                    <img
                      src={inspectedStage.backdropUrl}
                      alt={inspectedStage.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="mt-3 aspect-video w-full border-2 border-dashed border-[#0D0D0F]/45 bg-[#EFECE4] p-4 flex flex-col items-center justify-center text-center gap-2">
                    <Lock className="w-6 h-6 text-[#0D0D0F]/60" />
                    <div className="font-display font-extrabold italic text-xl">
                      Illustration Queued (Batch 3)
                    </div>
                    <p className="text-xs text-[#0D0D0F]/75 max-w-xs">
                      This stage definition and weather profile are wired in the catalog and await its hand-inked manga backdrop plate.
                    </p>
                  </div>
                )}

                <p className="mt-3 text-sm font-medium text-[#0D0D0F]/85 leading-relaxed">
                  {inspectedStage.description}
                </p>
                <div className="mt-2 text-xs font-mono-tabular text-[#0D0D0F]/70">
                  Visual Direction: {inspectedStage.visualIdentity}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t-2 border-[#0D0D0F]/20 flex flex-wrap gap-2.5">
                {inspectedStage.assetStatus === 'ready' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        menuAtmosphere.pulse('select', {
                          nx: 0.65,
                          ny: 0.5,
                          accentColor: inspectedStage.accentColor,
                        });
                        onSelectStage(inspectedStage.id);
                      }}
                      className={`flex-1 py-2.5 px-4 font-display font-extrabold italic text-xl clip-manga-blade cursor-pointer whitespace-nowrap ${
                        selectedStageId === inspectedStage.id
                          ? 'bg-[#0D0D0F] text-[#FAF7F0]'
                          : 'bg-[#FAF7F0] border-2 border-[#0D0D0F] text-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#FAF7F0]'
                      }`}
                    >
                      {selectedStageId === inspectedStage.id ? 'Selected Stage' : 'Select Stage'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        menuAtmosphere.pulse('select', {
                          nx: 0.65,
                          ny: 0.5,
                          accentColor: inspectedStage.accentColor,
                        });
                        onSelectStage(inspectedStage.id);
                        setSection('SELECT');
                      }}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-[#C8232C] text-[#FAF7F0] font-display font-extrabold italic text-xl clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer whitespace-nowrap"
                    >
                      <Swords className="w-4 h-4" />
                      <span>Duel Here</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-4 bg-[#C5BDB0] text-[#0D0D0F]/60 font-display font-bold text-lg clip-manga-blade cursor-not-allowed whitespace-nowrap"
                  >
                    Pending Artwork Generation — Select Ready Stage to Play
                  </button>
                )}
              </div>
            </section>
          </div>
        </main>
      )}

      {/* SECTION 6: SETTINGS & CONTROLS */}
      {section === 'SETTINGS' && (
        <main className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-8 py-4 flex-1 flex flex-col justify-center gap-4 animate-manga-enter">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0D0D0F] pb-3">
            <div>
              <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none">
                Settings & Controls
              </h2>
              <p className="text-xs font-medium text-[#0D0D0F]/80 mt-1">
                Configure audio, visual atmosphere, and review full keyboard & controller bindings.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...DEFAULT_GAME_SETTINGS })}
              className="px-4 py-1.5 bg-[#FAF7F0] border-2 border-[#0D0D0F] font-display font-bold text-base clip-manga-blade hover:bg-[#0D0D0F] hover:text-[#FAF7F0] cursor-pointer whitespace-nowrap"
            >
              Reset Defaults
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Audio & Visual Settings */}
            <section className="bg-[#FAF7F0]/95 border-2 border-[#0D0D0F] p-4 sm:p-5 shadow-[5px_5px_0px_#0D0D0F] space-y-4">
              <div className="flex items-center gap-2 border-b border-[#0D0D0F]/20 pb-2">
                <Settings className="w-4 h-4 text-[#C8232C]" />
                <h3 className="font-display font-extrabold italic text-2xl">Audio & Presentation</h3>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-mono-tabular font-bold">Master Volume</span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, muted: !settings.muted })}
                    className="p-1.5 border border-[#0D0D0F]/40 bg-[#EFECE4] hover:bg-[#0D0D0F] hover:text-[#EFECE4] cursor-pointer"
                    aria-label={settings.muted ? 'Unmute Audio' : 'Mute Audio'}
                  >
                    {settings.muted ? <VolumeX className="w-4 h-4 text-[#C8232C]" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.muted ? 0 : settings.masterVolume}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      onUpdateSettings({
                        ...settings,
                        masterVolume: val,
                        muted: val === 0 ? true : false,
                      });
                    }}
                    className="w-32 accent-[#C8232C] cursor-pointer"
                    aria-label="Master Volume Slider"
                  />
                  <span className="w-10 text-right font-mono-tabular text-xs font-bold">
                    {settings.muted ? '0%' : `${Math.round(settings.masterVolume * 100)}%`}
                  </span>
                </div>
              </div>

              {(
                [
                  { key: 'screenShake', label: 'Combat Screen Shake' },
                  { key: 'environmentalParticles', label: 'Stage Weather & Ink Particles' },
                  { key: 'backgroundParallax', label: 'Menu & Stage Camera Parallax' },
                  { key: 'hitCallouts', label: 'Manga KO & Parry Callout Banners' },
                  { key: 'controllerNavigation', label: 'Gamepad Menu Navigation' },
                ] as const
              ).map((toggle) => {
                const active = settings[toggle.key];
                return (
                  <div key={toggle.key} className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs font-mono-tabular font-semibold">{toggle.label}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          [toggle.key]: !active,
                        })
                      }
                      className={`px-3.5 py-1 text-xs font-mono-tabular font-bold clip-manga-blade cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#C8232C] text-[#FAF7F0]'
                          : 'bg-[#D6CFC2] text-[#0D0D0F]/75'
                      }`}
                    >
                      {active ? 'ON' : 'OFF'}
                    </button>
                  </div>
                );
              })}
            </section>

            {/* Controls Reference */}
            <div className="space-y-3">
              <div className="bg-[#0D0D0F]/95 text-[#EFECE4] p-4 clip-slash-panel shadow-[4px_4px_0px_#C8232C]">
                <div className="font-mono-tabular text-xs font-bold text-[#C8232C]">Player 1 Keyboard</div>
                <ul className="mt-2 space-y-1 text-xs font-mono-tabular">
                  <li>Move: A / D (or Arrows in 1P) · 3× Jump: W / Space</li>
                  <li>Drop Platform: Hold S, 2×S, or S+W</li>
                  <li>Light / Heavy: J / K (+ Up/Down tilts & Aerials)</li>
                  <li>Dash / Air Dodge: L · Guard / Parry: Shift</li>
                  <li>Super Art: I or U · Emote Stamp: T · Pause: Esc / P</li>
                </ul>
              </div>

              <div className="bg-[#0D0D0F]/95 text-[#EFECE4] p-4 clip-slash-panel-alt shadow-[4px_4px_0px_#1E40AF]">
                <div className="font-mono-tabular text-xs font-bold text-[#60A5FA]">
                  Player 2 & Controller
                </div>
                <ul className="mt-2 space-y-1 text-xs font-mono-tabular">
                  <li>P2 Move / Jump: Arrow Keys · Atk: Numpad 1/2 or Z/X</li>
                  <li>P2 Dodge: 3/C · Super: 4/V · Guard: 0/B</li>
                  <li>Gamepad: Stick/D-Pad Move · A Jump · X Light · Y Heavy</li>
                  <li>Gamepad: B/L1 Guard · R1 Dodge · R2/L2 Super</li>
                  <li className="text-[#93C5FD]">
                    {gamepadNames.length > 0
                      ? `Connected: ${gamepadNames[0].slice(0, 32)}`
                      : 'Plug in any USB / PlayStation / Xbox controller'}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* UNLOCK CONFIRMATION MODAL */}
      {pendingPurchase && (
        <div
          className="fixed inset-0 z-50 bg-[#0D0D0F]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Armory Purchase"
        >
          <div className="bg-[#FAF7F0] text-[#0D0D0F] border-2 border-[#0D0D0F] max-w-md w-full p-5 shadow-[8px_8px_0px_#C8232C]">
            <div className="text-xs font-mono-tabular font-bold text-[#C8232C]">CONFIRM UNLOCK</div>
            <h3 className="font-display font-extrabold italic text-3xl leading-none mt-1">
              {pendingPurchase.kind === 'fighter' ? pendingPurchase.name : pendingPurchase.item.name}
            </h3>
            <p className="mt-2 text-xs font-medium text-[#0D0D0F]/80">
              {pendingPurchase.kind === 'fighter'
                ? pendingPurchase.subtitle
                : pendingPurchase.item.description}
            </p>

            <div className="mt-4 bg-[#EFECE4] border border-[#0D0D0F]/30 p-3 font-mono-tabular text-xs space-y-1">
              <div className="flex justify-between">
                <span>Unlock Cost</span>
                <span className="font-bold text-[#C8232C]">
                  {pendingPurchase.kind === 'fighter' ? pendingPurchase.price : pendingPurchase.item.price} Coins
                </span>
              </div>
              <div className="flex justify-between">
                <span>Remaining Balance</span>
                <span className="font-bold">
                  {inkCoins -
                    (pendingPurchase.kind === 'fighter'
                      ? pendingPurchase.price
                      : pendingPurchase.item.price)}{' '}
                  Coins
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingPurchase(null)}
                className="px-4 py-2 bg-[#EFECE4] border-2 border-[#0D0D0F] font-display font-bold text-base clip-manga-blade hover:bg-[#0D0D0F] hover:text-[#EFECE4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPurchase}
                className="px-5 py-2 bg-[#C8232C] text-[#FAF7F0] font-display font-extrabold italic text-lg clip-manga-blade hover:bg-[#0D0D0F] cursor-pointer"
              >
                Confirm Unlock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
