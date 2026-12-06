import React from 'react';
import { RotateCcw, Home, Coins, Users } from 'lucide-react';
import { getFighterProfile } from '../engine/roster';
import { FighterId, GameMode, MatchRewards } from '../engine/types';
import { MangaPortrait } from './MangaPortrait';

interface VictoryOverlayProps {
  mode: GameMode;
  winnerSlot: 1 | 2;
  winnerId: FighterId;
  p1Percent: number;
  p2Percent: number;
  rewards: MatchRewards | null;
  onRematch: () => void;
  onSwitchFighters: () => void;
  onMainMenu: () => void;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  mode,
  winnerSlot,
  winnerId,
  p1Percent,
  p2Percent,
  rewards,
  onRematch,
  onSwitchFighters,
  onMainMenu,
}) => {
  const winnerName = getFighterProfile(winnerId).name;
  const p1Label = mode === 'cpu_vs_cpu' ? 'CPU 1' : 'Player 1';
  const p2Label = mode === 'cpu_vs_cpu' ? 'CPU 2' : mode === '1p_ai' ? 'CPU Rival' : 'Player 2';
  const winnerPrefix = winnerSlot === 1 ? (mode === 'cpu_vs_cpu' ? 'CPU 1' : 'P1') : mode === 'cpu_vs_cpu' ? 'CPU 2' : mode === '1p_ai' ? 'CPU' : 'P2';

  return (
    <div className="fixed inset-0 z-40 bg-[#161412]/70 flex items-center justify-center p-4">
      <div className="bg-[#F3EDE0] text-[#161412] border-2 border-[#161412] max-w-md w-full p-5 sm:p-6 shadow-[8px_8px_0px_#C8232C] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-4 pb-4 border-b-2 border-[#161412]">
          <MangaPortrait fighterId={winnerId} className="w-14 h-14 sm:w-16 sm:h-16 shrink-0" />
          <div>
            <div className="text-xs font-semibold text-[#C8232C]">Match Complete</div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-none mt-0.5">
              {winnerPrefix} · {winnerName} Wins
            </h2>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm font-mono-tabular">
          <div className="bg-[#FAF6EE] border border-[#161412]/30 p-3">
            <div className="text-xs text-[#575047]">{p1Label} Damage</div>
            <div className="text-2xl font-bold mt-0.5">{p1Percent}%</div>
          </div>
          <div className="bg-[#FAF6EE] border border-[#161412]/30 p-3">
            <div className="text-xs text-[#575047]">{p2Label} Damage</div>
            <div className="text-2xl font-bold mt-0.5">{p2Percent}%</div>
          </div>
        </div>

        {rewards && (
          <div className="mt-3 bg-[#0D0D0F] text-[#EFECE4] p-3 border border-[#0D0D0F] flex items-center justify-between text-xs font-mono-tabular">
            <div className="flex items-center gap-2 font-bold text-[#FBBF24]">
              <Coins className="w-4 h-4" />
              <span>+{rewards.coinsEarned} Ink Coins</span>
            </div>
            <div className="text-[#D6CFC2]">
              Max Combo {rewards.maxCombo} · Parries {rewards.parriesLanded}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRematch}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#C8232C] text-[#F3EDE0] font-display text-xl font-bold border-2 border-[#161412] shadow-[3px_3px_0px_#161412] hover:bg-[#A91B23] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onSwitchFighters}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#FAF6EE] text-[#161412] font-display text-lg font-bold border-2 border-[#161412] hover:bg-[#EAE2D2] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>Switch Fighters</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#FAF6EE] text-[#161412] font-display text-lg font-bold border-2 border-[#161412] hover:bg-[#EAE2D2] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
