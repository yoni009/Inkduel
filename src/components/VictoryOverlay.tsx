import React, { useEffect } from 'react';
import { Coins, Home, MapPin, RotateCcw, Users } from 'lucide-react';
import { audioEngine } from '../engine/audio';
import { getFighterPodiumPalette } from '../engine/podiumArt';
import { getFighterProfile } from '../engine/roster';
import {
  FighterId,
  GameMode,
  MatchRewards,
  PlayerCosmeticLoadout,
} from '../engine/types';
import { LiveFighterCanvas } from './LiveFighterCanvas';
import { MangaPortrait } from './MangaPortrait';

interface VictoryOverlayProps {
  mode: GameMode;
  winnerCosmetics: PlayerCosmeticLoadout;
  loserCosmetics: PlayerCosmeticLoadout;
  stageName?: string;
  rewards: MatchRewards;
  onRematch: () => void;
  onSwitchFighters: () => void;
  onSelectStage?: () => void;
  onMainMenu: () => void;
}

function getSlotTitle(mode: GameMode, slot: 1 | 2): string {
  if (slot === 1) {
    return mode === 'cpu_vs_cpu' ? 'CPU 1' : 'PLAYER 1';
  }
  if (mode === 'cpu_vs_cpu') return 'CPU 2';
  if (mode === '1p_ai') return 'CPU RIVAL';
  if (mode === 'training') return 'PRACTICE DUMMY';
  return 'PLAYER 2';
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  mode,
  winnerCosmetics,
  loserCosmetics,
  stageName,
  rewards,
  onRematch,
  onSwitchFighters,
  onSelectStage,
  onMainMenu,
}) => {
  const winnerId: FighterId = rewards.winnerSlot === 1 ? rewards.p1Id : rewards.p2Id;
  const loserId: FighterId = rewards.loserSlot === 1 ? rewards.p1Id : rewards.p2Id;

  const winnerProfile = getFighterProfile(winnerId);
  const loserProfile = getFighterProfile(loserId);

  const winnerSlotLabel = getSlotTitle(mode, rewards.winnerSlot);
  const loserSlotLabel = getSlotTitle(mode, rewards.loserSlot);

  const winnerPal = getFighterPodiumPalette(winnerId);
  const winnerAccent =
    rewards.winnerSlot === 1 ? '#C8232C' : '#1E40AF';
  const loserAccent = '#57534E';

  const winnerDamageDealt =
    rewards.winnerSlot === 1 ? rewards.p1DamageDealt : rewards.p2DamageDealt;
  const loserDamageDealt =
    rewards.loserSlot === 1 ? rewards.p1DamageDealt : rewards.p2DamageDealt;

  const winnerDamageReceived =
    rewards.winnerSlot === 1 ? rewards.p1DamageReceived : rewards.p2DamageReceived;
  const loserDamageReceived =
    rewards.loserSlot === 1 ? rewards.p1DamageReceived : rewards.p2DamageReceived;

  const winnerKOs = rewards.winnerSlot === 1 ? rewards.p1KOs : rewards.p2KOs;
  const loserKOs = rewards.loserSlot === 1 ? rewards.p1KOs : rewards.p2KOs;

  useEffect(() => {
    audioEngine.playVictoryCue(winnerId);
  }, [winnerId]);

  const outerFrame =
    winnerCosmetics.profile === 'phantom_inksmith'
      ? 'border-[#F59E0B] shadow-[10px_10px_0px_#F59E0B]'
      : 'border-[#0D0D0F] shadow-[10px_10px_0px_#C8232C]';

  return (
    <div
      className="fixed inset-0 z-40 bg-[#0D0D0F]/82 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Match Results"
    >
      <div
        className={`relative bg-[#F3EDE0] text-[#0D0D0F] border-2 max-w-5xl w-full p-4 sm:p-6 max-h-[95vh] overflow-y-auto animate-manga-enter ${outerFrame}`}
      >
        {/* Top Result Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#0D0D0F] pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="manga-hanko-stamp px-2 py-0.5 text-sm font-bold text-[#C8232C] bg-[#FAF7F0] shrink-0">
              勝敗
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-mono-tabular font-bold tracking-wider text-[#575047]">
                MATCH COMPLETE{stageName ? ` · ${stageName}` : ''}
              </div>
              <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none truncate">
                {winnerSlotLabel} · {winnerProfile.name} PREVAILS
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono-tabular text-xs">
            <div className="bg-[#FAF7F0] border border-[#0D0D0F]/35 px-3 py-1.5 text-right">
              <div className="text-[10px] text-[#575047]">DURATION</div>
              <div className="text-sm font-bold">{formatDuration(rewards.matchDurationSeconds)}</div>
            </div>
            <div className="bg-[#0D0D0F] text-[#FBBF24] border border-[#0D0D0F] px-3 py-1.5 flex items-center gap-1.5 font-bold">
              <Coins className="w-4 h-4 shrink-0" />
              <span>+{rewards.coinsEarned} Ink Coins</span>
            </div>
          </div>
        </header>

        {/* Winner (Foreground Prominent) & Loser (Secondary Defeat Stage) */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* WINNER PRESENTATION (7 Columns) */}
          <section
            className="lg:col-span-7 flex flex-col justify-between bg-[#FAF7F0] border-2 border-[#0D0D0F] p-3.5 relative overflow-hidden"
            style={{ boxShadow: `6px 6px 0px ${winnerPal.primary}` }}
          >
            {/* Subtle character-accent diagonal speedline scrim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-12"
              style={{
                background: `repeating-linear-gradient(-24deg, ${winnerPal.primary}, ${winnerPal.primary} 2px, transparent 2px, transparent 14px)`,
              }}
            />

            <div className="relative z-10 flex items-center justify-between gap-3 border-b-2 pb-2" style={{ borderColor: winnerPal.primary }}>
              <div className="flex items-center gap-3 min-w-0">
                <MangaPortrait
                  fighterId={winnerId}
                  accentColor={winnerAccent}
                  className="w-12 h-12 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 text-[11px] font-mono-tabular font-extrabold text-[#FAF7F0] clip-manga-blade"
                      style={{ backgroundColor: winnerPal.primary }}
                    >
                      VICTORY
                    </span>
                    <span className="text-xs font-mono-tabular font-bold" style={{ color: winnerAccent }}>
                      {winnerSlotLabel}
                    </span>
                    {winnerCosmetics.profile === 'shogunate_seal' && (
                      <span className="manga-hanko-stamp text-[10px] font-bold text-[#C8232C] px-1">
                        朱印
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <h3 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none truncate">
                      {winnerProfile.name}
                    </h3>
                    <span className="text-xs font-mono-tabular text-[#575047] shrink-0">
                      {winnerProfile.katakana}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right hidden sm:block shrink-0">
                <div className="text-[11px] font-mono-tabular font-bold text-[#575047]">
                  {winnerProfile.title}
                </div>
                <div className="text-xs font-semibold">{winnerProfile.weapon}</div>
              </div>
            </div>

            <div className="relative z-10 my-2 h-[clamp(210px,30vh,280px)] w-full bg-gradient-to-b from-[#EFECE4] to-[#E3DCCD] border border-[#0D0D0F]/25 overflow-hidden">
              <LiveFighterCanvas
                fighterId={winnerId}
                facing={1}
                accentColor={winnerAccent}
                cosmetics={winnerCosmetics}
                poseMode="victory"
                victoryPose={winnerCosmetics.victoryPose}
                podiumMood="victory"
                clickToReplay={false}
              />
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-2 font-mono-tabular text-xs border-t border-[#0D0D0F]/20 pt-2">
              <div className="bg-[#EFECE4] px-2.5 py-1.5 border border-[#0D0D0F]/20">
                <div className="text-[10px] text-[#575047]">DAMAGE DEALT</div>
                <div className="text-base font-extrabold">{winnerDamageDealt}%</div>
              </div>
              <div className="bg-[#EFECE4] px-2.5 py-1.5 border border-[#0D0D0F]/20">
                <div className="text-[10px] text-[#575047]">DAMAGE TAKEN</div>
                <div className="text-base font-extrabold">{winnerDamageReceived}%</div>
              </div>
              <div className="bg-[#EFECE4] px-2.5 py-1.5 border border-[#0D0D0F]/20">
                <div className="text-[10px] text-[#575047]">KOs SCORED</div>
                <div className="text-base font-extrabold" style={{ color: winnerAccent }}>
                  {winnerKOs}
                </div>
              </div>
            </div>
          </section>

          {/* LOSER PRESENTATION (5 Columns) */}
          <section className="lg:col-span-5 flex flex-col justify-between bg-[#E7E1D3] border-2 border-[#0D0D0F]/75 p-3.5 text-[#1C1917] shadow-[4px_4px_0px_#44403C]">
            <div className="flex items-center justify-between gap-2.5 border-b border-[#0D0D0F]/30 pb-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <MangaPortrait
                  fighterId={loserId}
                  accentColor={loserAccent}
                  className="w-11 h-11 shrink-0 grayscale-[35%]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-[#292524] text-[#E7E5E4] text-[10px] font-mono-tabular font-bold clip-manga-blade">
                      LOSER
                    </span>
                    <span className="text-[11px] font-mono-tabular font-bold text-[#57534E]">
                      {loserSlotLabel}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <h3 className="font-display font-extrabold italic text-2xl sm:text-3xl leading-none truncate text-[#292524]">
                      {loserProfile.name}
                    </h3>
                    <span className="text-[10px] font-mono-tabular text-[#57534E] shrink-0">
                      {loserProfile.katakana}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="my-2 h-[clamp(185px,26vh,250px)] w-full bg-gradient-to-b from-[#DBD4C5] to-[#C8C0B0] border border-[#0D0D0F]/25 overflow-hidden">
              <LiveFighterCanvas
                fighterId={loserId}
                facing={-1}
                accentColor={loserAccent}
                cosmetics={loserCosmetics}
                poseMode="defeat"
                podiumMood="defeat"
                clickToReplay={false}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono-tabular text-xs border-t border-[#0D0D0F]/20 pt-2">
              <div className="bg-[#F3EDE0]/80 px-2 py-1.5 border border-[#0D0D0F]/20">
                <div className="text-[10px] text-[#57534E]">DEALT</div>
                <div className="text-sm font-bold">{loserDamageDealt}%</div>
              </div>
              <div className="bg-[#F3EDE0]/80 px-2 py-1.5 border border-[#0D0D0F]/20">
                <div className="text-[10px] text-[#57534E]">TAKEN</div>
                <div className="text-sm font-bold">{loserDamageReceived}%</div>
              </div>
              <div className="bg-[#F3EDE0]/80 px-2 py-1.5 border border-[#0D0D0F]/20">
                <div className="text-[10px] text-[#57534E]">KOs</div>
                <div className="text-sm font-bold">{loserKOs}</div>
              </div>
            </div>
          </section>
        </div>

        {/* Shared Match Telemetry & Highlights */}
        <div className="mt-3.5 bg-[#0D0D0F] text-[#EFECE4] px-4 py-2.5 border border-[#0D0D0F] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-tabular">
          <div>
            <span className="text-[#A8A29E] block text-[10px]">MAX COMBO</span>
            <span className="font-bold text-sm">{rewards.maxCombo} Hits</span>
          </div>
          <div>
            <span className="text-[#A8A29E] block text-[10px]">PARRIES LANDED</span>
            <span className="font-bold text-sm">{rewards.parriesLanded}</span>
          </div>
          <div>
            <span className="text-[#A8A29E] block text-[10px]">GUARD BREAKS</span>
            <span className="font-bold text-sm">{rewards.guardBreaksLanded}</span>
          </div>
          <div>
            <span className="text-[#A8A29E] block text-[10px]">MATCH DURATION</span>
            <span className="font-bold text-sm">{formatDuration(rewards.matchDurationSeconds)}</span>
          </div>
        </div>

        {/* Cohesive Navigation Action Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRematch}
            className="flex-1 min-w-[160px] flex items-center justify-center gap-2 px-5 py-2.5 bg-[#C8232C] text-[#FAF7F0] font-display text-xl font-extrabold italic tracking-wide clip-manga-blade shadow-[4px_4px_0px_#0D0D0F] hover:bg-[#0D0D0F] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Rematch</span>
          </button>
          <button
            type="button"
            onClick={onSwitchFighters}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#FAF6EE] text-[#0D0D0F] font-display text-lg font-bold border-2 border-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#FAF7F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>Character Select</span>
          </button>
          {onSelectStage && (
            <button
              type="button"
              onClick={onSelectStage}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#FAF6EE] text-[#0D0D0F] font-display text-lg font-bold border-2 border-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#FAF7F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" />
              <span>Stage Select</span>
            </button>
          )}
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#FAF6EE] text-[#0D0D0F] font-display text-lg font-bold border-2 border-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#FAF7F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
