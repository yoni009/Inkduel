import { useCallback, useEffect, useRef, useState } from 'react';
import { CombatHud } from './components/CombatHud';
import { PauseOverlay } from './components/PauseOverlay';
import { MenuSection, TitleScreen } from './components/TitleScreen';
import { VictoryOverlay } from './components/VictoryOverlay';
import { audioEngine } from './engine/audio';
import {
  COSMETIC_CATALOG,
  DEFAULT_COSMETIC_LOADOUT,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_OWNED_COSMETICS,
  applyCosmeticToLoadout,
} from './engine/cosmetics';
import { InkDuelGameEngine } from './engine/game';
import { FIGHTER_ROSTER, getFighterProfile } from './engine/roster';
import { getReadyStages, getStageById } from './engine/stages';
import {
  AIDifficulty,
  CosmeticItem,
  FighterId,
  GameMode,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  MatchRewards,
  PlayerCosmeticLoadout,
  StageId,
} from './engine/types';

const COINS_STORAGE_KEY = 'inkduel_ink_coins_v1';
const UNLOCKED_STORAGE_KEY = 'inkduel_unlocked_fighters_v1';
const OWNED_COSMETICS_KEY = 'inkduel_owned_cosmetics_v1';
const P1_COSMETICS_KEY = 'inkduel_p1_cosmetics_v1';
const STAGE_STORAGE_KEY = 'inkduel_selected_stage_v1';
const SETTINGS_STORAGE_KEY = 'inkduel_settings_v1';

const VALID_FIGHTER_IDS = new Set<string>(FIGHTER_ROSTER.map((f) => f.id));

const INITIAL_HUD: HudSnapshot = {
  p1Percent: 0,
  p2Percent: 0,
  p1Stocks: 3,
  p2Stocks: 3,
  maxStocks: 3,
  p1Guard: 100,
  p2Guard: 100,
  p1GuardBroken: false,
  p2GuardBroken: false,
  p1Super: 0,
  p2Super: 0,
  p1ComboCount: 0,
  p1ComboDamage: 0,
  p2ComboCount: 0,
  p2ComboDamage: 0,
  p1HitFlash: false,
  p2HitFlash: false,
  p1Id: 'kuroblade',
  p2Id: 'grimveil',
  winnerSlot: null,
  bannerText: null,
  timeRemainingSec: 180,
  gamepadsConnected: 0,
};

function loadInitialCoins(): number {
  try {
    const raw = window.localStorage.getItem(COINS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 200;
}

function loadUnlockedFighters(): FighterId[] {
  try {
    const raw = window.localStorage.getItem(UNLOCKED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length >= 2) {
        const filtered = parsed.filter(
          (id): id is FighterId => typeof id === 'string' && VALID_FIGHTER_IDS.has(id)
        );
        if (filtered.length >= 2) return filtered;
      }
    }
  } catch {
    // ignore storage errors
  }
  return ['kuroblade', 'grimveil'];
}

function loadOwnedCosmetics(): string[] {
  try {
    const raw = window.localStorage.getItem(OWNED_COSMETICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const validSet = new Set(COSMETIC_CATALOG.map((c) => c.id));
        const merged = new Set<string>([
          ...DEFAULT_OWNED_COSMETICS,
          ...parsed.filter((id): id is string => typeof id === 'string' && validSet.has(id)),
        ]);
        return Array.from(merged);
      }
    }
  } catch {
    // ignore storage errors
  }
  return [...DEFAULT_OWNED_COSMETICS];
}

function loadP1Cosmetics(): PlayerCosmeticLoadout {
  try {
    const raw = window.localStorage.getItem(P1_COSMETICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerCosmeticLoadout>;
      return {
        ...DEFAULT_COSMETIC_LOADOUT,
        ...parsed,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_COSMETIC_LOADOUT };
}

function loadSelectedStageId(): StageId {
  try {
    const raw = window.localStorage.getItem(STAGE_STORAGE_KEY);
    if (raw) {
      const ready = getReadyStages();
      const found = ready.find((s) => s.id === raw);
      if (found) return found.id;
    }
  } catch {
    // ignore storage errors
  }
  return 'moonlit-shrine';
}

function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_GAME_SETTINGS,
        ...parsed,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_GAME_SETTINGS };
}

export default function App() {
  const [screen, setScreen] = useState<GameScreenState>('TITLE_MENU');
  const [menuSection, setMenuSection] = useState<MenuSection>('HOME');
  const [p1Id, setP1Id] = useState<FighterId>('kuroblade');
  const [p2Id, setP2Id] = useState<FighterId>('grimveil');
  const [mode, setMode] = useState<GameMode>('1p_ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('fierce');
  const [matchStocks, setMatchStocks] = useState<2 | 3 | 5>(3);
  const [matchSeconds, setMatchSeconds] = useState<120 | 180 | 300>(180);

  const [selectedStageId, setSelectedStageId] = useState<StageId>(loadSelectedStageId);
  const [inkCoins, setInkCoins] = useState<number>(loadInitialCoins);
  const [unlockedFighters, setUnlockedFighters] = useState<FighterId[]>(loadUnlockedFighters);
  const [ownedCosmetics, setOwnedCosmetics] = useState<string[]>(loadOwnedCosmetics);
  const [p1Cosmetics, setP1Cosmetics] = useState<PlayerCosmeticLoadout>(loadP1Cosmetics);
  const [settings, setSettings] = useState<GameSettings>(loadSettings);

  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [trainingDummy, setTrainingDummy] = useState(true);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [matchRewards, setMatchRewards] = useState<MatchRewards | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<InkDuelGameEngine | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(COINS_STORAGE_KEY, String(inkCoins));
    } catch {
      // ignore
    }
  }, [inkCoins]);

  useEffect(() => {
    try {
      window.localStorage.setItem(UNLOCKED_STORAGE_KEY, JSON.stringify(unlockedFighters));
    } catch {
      // ignore
    }
  }, [unlockedFighters]);

  useEffect(() => {
    try {
      window.localStorage.setItem(OWNED_COSMETICS_KEY, JSON.stringify(ownedCosmetics));
    } catch {
      // ignore
    }
  }, [ownedCosmetics]);

  useEffect(() => {
    try {
      window.localStorage.setItem(P1_COSMETICS_KEY, JSON.stringify(p1Cosmetics));
    } catch {
      // ignore
    }
  }, [p1Cosmetics]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STAGE_STORAGE_KEY, selectedStageId);
    } catch {
      // ignore
    }
  }, [selectedStageId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    audioEngine.setMuted(settings.muted);
    audioEngine.setVolume(settings.masterVolume);
    engineRef.current?.setSettings(settings);
  }, [settings]);

  const handlePurchaseFighter = useCallback(
    (id: FighterId) => {
      const profile = getFighterProfile(id);
      if (unlockedFighters.includes(id) || inkCoins < profile.price) return;
      audioEngine.init();
      audioEngine.playUISnap(true);
      setInkCoins((c) => c - profile.price);
      setUnlockedFighters((prev) => [...prev, id]);
      setP1Id(id);
    },
    [inkCoins, unlockedFighters]
  );

  const handlePurchaseCosmetic = useCallback(
    (id: string) => {
      const item = COSMETIC_CATALOG.find((c) => c.id === id);
      if (!item || ownedCosmetics.includes(id) || inkCoins < item.price) return;
      audioEngine.init();
      audioEngine.playUISnap(true);
      setInkCoins((c) => c - item.price);
      setOwnedCosmetics((prev) => [...prev, id]);
    },
    [inkCoins, ownedCosmetics]
  );

  const handleEquipCosmetic = useCallback((item: CosmeticItem) => {
    audioEngine.init();
    audioEngine.playUISnap(false);
    setP1Cosmetics((prev) => {
      const next = applyCosmeticToLoadout(prev, item);
      engineRef.current?.setLoadouts(next);
      return next;
    });
  }, []);

  const launchMatch = useCallback(
    (chosenMode: GameMode) => {
      audioEngine.init();
      audioEngine.setMenuPaused(false);
      audioEngine.playUISnap(true);
      setMode(chosenMode);
      setTrainingDummy(chosenMode === 'training');
      setPauseMenuOpen(false);
      setMatchRewards(null);
      setScreen('PLAYING');

      setTimeout(() => {
        const eng = engineRef.current;
        if (eng) {
          eng.setDebugMode(false);
          eng.setStage(selectedStageId);
          eng.setLoadouts(p1Cosmetics);
          eng.setSettings(settings);
          eng.startMatch(
            p1Id,
            p2Id,
            chosenMode,
            difficulty,
            matchStocks,
            null,
            matchSeconds,
            selectedStageId
          );
        }
      }, 0);
    },
    [difficulty, matchSeconds, matchStocks, p1Cosmetics, p1Id, p2Id, selectedStageId, settings]
  );

  useEffect(() => {
    if (screen === 'TITLE_MENU') {
      engineRef.current?.stopLoop();
      engineRef.current = null;
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const eng = new InkDuelGameEngine(canvas, {
      onHudUpdate: (snap) => setHud(snap),
      onDebugUpdate: () => {},
      onMatchEnd: (rewards) => {
        setPauseMenuOpen(false);
        setMatchRewards(rewards);
        setInkCoins((c) => c + rewards.coinsEarned);
        setScreen('GAME_OVER');
      },
    });

    eng.setDebugMode(false);
    eng.setStage(selectedStageId);
    eng.setLoadouts(p1Cosmetics);
    eng.setSettings(settings);
    eng.startMatch(
      p1Id,
      p2Id,
      mode,
      difficulty,
      matchStocks,
      null,
      matchSeconds,
      selectedStageId
    );
    eng.startLoop();
    engineRef.current = eng;

    return () => {
      eng.stopLoop();
      engineRef.current = null;
    };
    // Intentionally initialize once per entry into PLAYING mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen === 'TITLE_MENU']);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.trainingDummy = trainingDummy;
  }, [trainingDummy]);

  const togglePauseMenu = useCallback((open: boolean) => {
    setPauseMenuOpen(open);
    const eng = engineRef.current;
    if (eng) {
      eng.clearKeys();
      eng.setPaused(open);
    }
    audioEngine.setMenuPaused(open);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      audioEngine.init();

      if (
        screen === 'PLAYING' &&
        (e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'Space')
      ) {
        e.preventDefault();
      }

      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && screen === 'PLAYING') {
        e.preventDefault();
        togglePauseMenu(!pauseMenuOpen);
        return;
      }

      if (pauseMenuOpen) return;

      const eng = engineRef.current;
      if (!eng) return;

      eng.setKey(e.code, true);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setKey(e.code, false);
    };

    const handleBlur = () => {
      engineRef.current?.clearKeys();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [pauseMenuOpen, screen, togglePauseMenu]);

  const handleToggleMute = () => {
    audioEngine.init();
    setSettings((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleVolumeChange = (val: number) => {
    audioEngine.init();
    setSettings((prev) => ({
      ...prev,
      masterVolume: val,
      muted: val === 0 ? true : false,
    }));
  };

  const activeStage = getStageById(selectedStageId);

  if (screen === 'TITLE_MENU') {
    return (
      <TitleScreen
        initialSection={menuSection}
        p1Id={p1Id}
        p2Id={p2Id}
        mode={mode}
        difficulty={difficulty}
        matchStocks={matchStocks}
        matchSeconds={matchSeconds}
        selectedStageId={selectedStageId}
        inkCoins={inkCoins}
        unlockedFighters={unlockedFighters}
        ownedCosmetics={ownedCosmetics}
        p1Cosmetics={p1Cosmetics}
        settings={settings}
        onSelectP1={(id) => {
          audioEngine.playUISnap(false);
          setP1Id(id);
        }}
        onSelectP2={(id) => {
          audioEngine.playUISnap(false);
          setP2Id(id);
        }}
        onSelectMode={(m) => {
          audioEngine.playUISnap(false);
          setMode(m);
        }}
        onSelectDifficulty={(d) => {
          audioEngine.playUISnap(false);
          setDifficulty(d);
        }}
        onSelectStocks={(s) => {
          audioEngine.playUISnap(false);
          setMatchStocks(s);
        }}
        onSelectTime={(t) => {
          audioEngine.playUISnap(false);
          setMatchSeconds(t);
        }}
        onSelectStage={(stageId) => {
          const st = getStageById(stageId);
          if (st.assetStatus === 'ready') {
            audioEngine.playUISnap(false);
            setSelectedStageId(stageId);
          }
        }}
        onPurchaseFighter={handlePurchaseFighter}
        onPurchaseCosmetic={handlePurchaseCosmetic}
        onEquipCosmetic={handleEquipCosmetic}
        onUpdateSettings={(next) => {
          audioEngine.playUISnap(false);
          setSettings(next);
        }}
        onStartDuel={(overrideMode) => launchMatch(overrideMode ?? mode)}
        onStartPractice={() => launchMatch('training')}
      />
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#EFECE4]">
      <canvas ref={canvasRef} className="block w-full h-full" onClick={() => audioEngine.init()} />

      <CombatHud
        hud={hud}
        mode={mode}
        stageName={activeStage.name}
        hasEmote={p1Cosmetics.emote !== 'none'}
        trainingDummy={trainingDummy}
        muted={settings.muted}
        volume={settings.masterVolume}
        onToggleDummy={() => {
          audioEngine.playUISnap(false);
          setTrainingDummy((v) => !v);
        }}
        onToggleMute={handleToggleMute}
        onVolumeChange={handleVolumeChange}
        onResetPositions={() => {
          audioEngine.playUISnap(false);
          engineRef.current?.resetTrainingPositions();
        }}
        onOpenPause={() => {
          audioEngine.playUISnap(false);
          togglePauseMenu(true);
        }}
      />

      {pauseMenuOpen && screen === 'PLAYING' && (
        <PauseOverlay
          mode={mode}
          stageName={`${activeStage.number} · ${activeStage.name}`}
          onResume={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(false);
            togglePauseMenu(false);
          }}
          onRestart={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(true);
            setPauseMenuOpen(false);
            engineRef.current?.startMatch(
              p1Id,
              p2Id,
              mode,
              difficulty,
              matchStocks,
              null,
              matchSeconds,
              selectedStageId
            );
          }}
          onSwitchCharacters={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(false);
            setPauseMenuOpen(false);
            setMatchRewards(null);
            setMenuSection('SELECT');
            setScreen('TITLE_MENU');
          }}
          onMainMenu={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(false);
            setPauseMenuOpen(false);
            setMatchRewards(null);
            setMenuSection('HOME');
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {screen === 'GAME_OVER' && matchRewards && (
        <VictoryOverlay
          mode={mode}
          winnerSlot={matchRewards.winnerSlot}
          winnerId={matchRewards.winnerSlot === 1 ? p1Id : p2Id}
          winnerCosmetics={
            matchRewards.winnerSlot === 1 ? p1Cosmetics : DEFAULT_COSMETIC_LOADOUT
          }
          stageName={`${activeStage.number} · ${activeStage.name}`}
          p1Percent={hud.p1Percent}
          p2Percent={hud.p2Percent}
          rewards={matchRewards}
          onRematch={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(true);
            setMatchRewards(null);
            setScreen('PLAYING');
            engineRef.current?.startMatch(
              p1Id,
              p2Id,
              mode,
              difficulty,
              matchStocks,
              null,
              matchSeconds,
              selectedStageId
            );
          }}
          onSwitchFighters={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(false);
            setMatchRewards(null);
            setMenuSection('SELECT');
            setScreen('TITLE_MENU');
          }}
          onSelectStage={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(false);
            setMatchRewards(null);
            setMenuSection('STAGES');
            setScreen('TITLE_MENU');
          }}
          onMainMenu={() => {
            audioEngine.setMenuPaused(false);
            audioEngine.playUISnap(false);
            setMatchRewards(null);
            setMenuSection('HOME');
            setScreen('TITLE_MENU');
          }}
        />
      )}
    </div>
  );
}
