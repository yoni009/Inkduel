import React from 'react';
import { Coins, Home, MapPin, RotateCcw, Users } from 'lucide-react';
import { getFighterProfile } from '../engine/roster';
import { FighterId, GameMode, MatchRewards, PlayerCosmeticLoadout } from '../engine/types';
import { LiveFighterCanvas } from './LiveFighterCanvas';
import { MangaPortrait } from './MangaPortrait';

interface VictoryOverlayProps {
  mode: GameMode;
  winnerSlot: 1 | 2;
  winnerId: FighterId;
  winnerCosmetics: PlayerCosmeticLoadout;
  stageName?: string;
  p1Percent: number;
  p2Percent: number;
  rewards: MatchRewards | null;
  onRematch: () => void;
  onSwitchFighters: () => void;
  onSelectStage?: () => void;
  onMainMenu: () => void;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  mode,
  winnerSlot,
  winnerId,
  winnerCosmetics,
  stageName,
  p1Percent,
  p2Percent,
  rewards,
  onRematch,
  onSwitchFighters,
  onSelectStage,
  onMainMenu,
}) => {
  const winnerProfile = getFighterProfile(winnerId);
  const p1Label = mode === 'cpu_vs_cpu' ? 'CPU 1' : 'Player 1';
  const p2Label = mode === 'cpu_vs_cpu' ? 'CPU 2' : mode === '1p_ai' ? 'CPU Rival' : 'Player 2';
  const winnerPrefix =
    winnerSlot === 1
      ? mode === 'cpu_vs_cpu'
        ? 'CPU 1'
        : 'P1'
      : mode === 'cpu_vs_cpu'
        ? 'CPU 2'
        : mode === '1p_ai'
          ? 'CPU'
          : 'P2';

  const frameAccent =
    winnerCosmetics.profile === 'phantom_inksmith'
      ? 'border-[#F59E0B] shadow-[8px_8px_0px_#F59E0B]'
      : 'border-[#0D0D0F] shadow-[8px_8px_0px_#C8232C]';

  return (
    <div className="fixed inset-0 z-40 bg-[#0D0D0F]/75 flex items-center justify-center p-4">
      <div
        className={`bg-[#F3EDE0] text-[#0D0D0F] border-2 max-w-xl w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto animate-manga-enter ${frameAccent}`}
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-[#0D0D0F]">
          <div className="flex items-center gap-3.5 min-w-0">
            <MangaPortrait
              fighterId={winnerId}
              accentColor={winnerSlot === 1 ? '#C8232C' : '#1E40AF'}
              className="w-14 h-14 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono-tabular font-bold text-[#C8232C]">MATCH COMPLETE</span>
                {winnerCosmetics.profile === 'shogunate_seal' && (
                  <span className="manga-hanko-stamp text-[10px] font-bold text-[#C8232C] px-1">
                    朱印
                  </span>
                )}
              </div>
              <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl leading-none mt-0.5 truncate">
                {winnerPrefix} · {winnerProfile.name} Wins
              </h2>
              {stageName && (
                <div className="text-[11px] font-mono-tabular text-[#575047] mt-0.5 truncate">
                  {stageName}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Animated Victory Pose Showcase */}
        <div className="mt-3 h-48 w-full bg-[#EFECE4] border-2 border-[#0D0D0F]/25 relative overflow-hidden">
          <LiveFighterCanvas
            fighterId={winnerId}
            facing={1}
            accentColor={winnerSlot === 1 ? '#C8232C' : '#1E40AF'}
            cosmetics={winnerCosmetics}
            victoryPose={winnerCosmetics.victoryPose}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 text-sm font-mono-tabular">
          <div className="bg-[#FAF6EE] border border-[#0D0D0F]/30 p-3">
            <div className="text-xs text-[#575047]">{p1Label} Damage</div>
            <div className="text-2xl font-bold mt-0.5">{p1Percent}%</div>
          </div>
          <div className="bg-[#FAF6EE] border border-[#0D0D0F]/30 p-3">
            <div className="text-xs text-[#575047]">{p2Label} Damage</div>
            <div className="text-2xl font-bold mt-0.5">{p2Percent}%</div>
          </div>
        </div>

        {rewards && (
          <div className="mt-3 bg-[#0D0D0F] text-[#EFECE4] p-3 border border-[#0D0D0F] flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
            <div className="flex items-center gap-2 font-bold text-[#FBBF24]">
              <Coins className="w-4 h-4" />
              <span>+{rewards.coinsEarned} Ink Coins</span>
            </div>
            <div className="text-[#D6CFC2]">
              Max Combo {rewards.maxCombo} · Parries {rewards.parriesLanded}
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRematch}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#C8232C] text-[#F3EDE0] font-display text-xl font-bold clip-manga-blade shadow-[3px_3px_0px_#0D0D0F] hover:bg-[#0D0D0F] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onSwitchFighters}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#FAF6EE] text-[#0D0D0F] font-display text-lg font-bold border-2 border-[#0D0D0F] hover:bg-[#EAE2D2] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>Fighters</span>
          </button>
          {onSelectStage && (
            <button
              type="button"
              onClick={onSelectStage}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#FAF6EE] text-[#0D0D0F] font-display text-lg font-bold border-2 border-[#0D0D0F] hover:bg-[#EAE2D2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" />
              <span>Stages</span>
            </button>
          )}
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#FAF6EE] text-[#0D0D0F] font-display text-lg font-bold border-2 border-[#0D0D0F] hover:bg-[#EAE2D2] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
