import React from 'react';
import { Play, RotateCcw, Users, Home, Keyboard } from 'lucide-react';
import { GameMode } from '../engine/types';

interface PauseOverlayProps {
  mode: GameMode;
  stageName?: string;
  onResume: () => void;
  onRestart: () => void;
  onSwitchCharacters: () => void;
  onMainMenu: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  mode,
  stageName,
  onResume,
  onRestart,
  onSwitchCharacters,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-40 bg-[#0D0D0F]/80 flex items-center justify-center p-4">
      <div className="bg-[#EFECE4] text-[#0D0D0F] border-2 border-[#0D0D0F] max-w-lg w-full p-5 sm:p-6 shadow-[8px_8px_0px_#C8232C] max-h-[90vh] overflow-y-auto">
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b-2 border-[#0D0D0F]">
          <div>
            <h2 className="font-display font-extrabold italic text-3xl sm:text-4xl tracking-wide leading-none">
              PAUSED
            </h2>
            {stageName && (
              <div className="text-[11px] font-mono-tabular text-[#0D0D0F]/70 mt-0.5">{stageName}</div>
            )}
          </div>
          <span className="font-mono-tabular text-xs font-bold text-[#C8232C] shrink-0">
            ESC / P TO RESUME
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#C8232C] text-[#EFECE4] font-display text-xl font-bold clip-slash-btn shadow-[3px_3px_0px_#0D0D0F] hover:bg-[#0D0D0F] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            <span>RESUME DUEL</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0D0D0F] text-[#EFECE4] font-display text-xl font-bold clip-slash-btn hover:bg-[#2A2624] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>RESTART MATCH</span>
          </button>

          <button
            type="button"
            onClick={onSwitchCharacters}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#FAF7F0] text-[#0D0D0F] border-2 border-[#0D0D0F] font-display text-xl font-bold clip-slash-btn hover:bg-[#0D0D0F] hover:text-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>SWITCH FIGHTERS</span>
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#FAF7F0] text-[#0D0D0F] border-2 border-[#0D0D0F] font-display text-xl font-bold clip-slash-btn hover:bg-[#0D0D0F] hover:text-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>MAIN MENU</span>
          </button>
        </div>

        <div className="mt-5 pt-4 border-t-2 border-[#0D0D0F]/20">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0D0D0F] mb-2">
            <Keyboard className="w-4 h-4" />
            <span>Controls & Combat Guide</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-tabular bg-[#FAF7F0] border border-[#0D0D0F]/25 p-3">
            <div className="space-y-1">
              <div className="font-bold text-[#C8232C]">Player 1</div>
              <div>Move: A / D {mode !== '2p_local' ? 'or Arrows' : ''}</div>
              <div>3× Jump / Drop: W / Hold S or S+W</div>
              <div>Ground & Air: J / K (+ Dir)</div>
              <div>Recovery / GP: Air Up+K / Down+K</div>
              <div>Air Dodge / GC: L (Neutral → Atk)</div>
              <div>Guard / Super / Emote: Shift / I / T</div>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-[#1E40AF]">Player 2 & Mechanics</div>
              <div>Move / Jump: Arrow Keys</div>
              <div>Attack: Numpad 1/2 or Z/X</div>
              <div>Dodge / Super: 3/C · 4/V · Guard: 0/B</div>
              <div>Dash Cancel: Jump or Attack in Dash</div>
              <div>Wall Jump: Slide stage stone wall + Jump</div>
              <div>Ukemi & DI: Guard/Dir on land & hit</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
