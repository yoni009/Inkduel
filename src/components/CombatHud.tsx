import React from 'react';
import { Volume2, VolumeX, RotateCcw, Pause, Gamepad2 } from 'lucide-react';
import { getFighterProfile } from '../engine/roster';
import { CustomFighterSpec, GameMode, HudSnapshot } from '../engine/types';
import { MangaPortrait } from './MangaPortrait';

interface CombatHudProps {
  hud: HudSnapshot;
  customSpec?: CustomFighterSpec | null;
  mode: GameMode;
  stageName?: string;
  hasEmote?: boolean;
  trainingDummy?: boolean;
  muted: boolean;
  volume: number;
  onToggleDummy?: () => void;
  onToggleMute: () => void;
  onVolumeChange: (val: number) => void;
  onResetPositions: () => void;
  onOpenPause: () => void;
}

function getPercentVisual(pct: number): { colorClass: string; scale: number; tremble: boolean } {
  const scale = Math.min(1.18, 1 + Math.min(180, pct) * 0.001);
  if (pct < 45) {
    return { colorClass: 'text-[#FAF6EE]', scale, tremble: false };
  }
  if (pct < 95) {
    return {
      colorClass: 'bg-gradient-to-b from-[#FAF6EE] to-[#FBBF24] bg-clip-text text-transparent',
      scale,
      tremble: false,
    };
  }
  if (pct < 140) {
    return {
      colorClass: 'bg-gradient-to-b from-[#FBBF24] via-[#F97316] to-[#DC2626] bg-clip-text text-transparent',
      scale,
      tremble: true,
    };
  }
  return {
    colorClass: 'bg-gradient-to-b from-[#FCA5A5] via-[#EF4444] to-[#991B1B] bg-clip-text text-transparent drop-shadow-[0_0_8px_rgba(200,35,44,0.75)]',
    scale,
    tremble: true,
  };
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const CombatHud: React.FC<CombatHudProps> = ({
  hud,
  customSpec,
  mode,
  stageName,
  hasEmote = false,
  trainingDummy = true,
  muted,
  volume,
  onToggleDummy,
  onToggleMute,
  onVolumeChange,
  onResetPositions,
  onOpenPause,
}) => {
  const p1Name = getFighterProfile(hud.p1Id, customSpec).name;
  const p2Name = getFighterProfile(hud.p2Id, customSpec).name;

  const p1Pct = getPercentVisual(hud.p1Percent);
  const p2Pct = getPercentVisual(hud.p2Percent);
  const p1SuperReady = hud.p1Super >= 100;
  const p2SuperReady = hud.p2Super >= 100;
  const p1GuardDanger = hud.p1GuardBroken || hud.p1Guard < 30;
  const p2GuardDanger = hud.p2GuardBroken || hud.p2Guard < 30;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2 sm:p-4">
      {/* Top Row: Corner Fighter Cards + Center Utility Strip */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-3">
        {/* P1 HUD Card + Combo Meter */}
        <div className="flex flex-col items-start gap-1.5 sm:gap-2 min-w-0">
          <div
            className={`pointer-events-auto flex items-center gap-2 sm:gap-3 bg-[#0D0D0F] text-[#EFECE4] border-2 px-2 py-1.5 sm:px-3 sm:py-2 shadow-[4px_4px_0px_#0D0D0F] sm:shadow-[5px_5px_0px_#0D0D0F] ${
              p1SuperReady ? 'super-ignited border-[#F59E0B]' : 'border-[#0D0D0F]'
            } ${hud.p1HitFlash ? 'animate-hit-shake' : ''}`}
          >
            <MangaPortrait
              fighterId={hud.p1Id}
              customSpec={customSpec}
              damagePercent={hud.p1Percent}
              superMeter={hud.p1Super}
              guardBroken={hud.p1GuardBroken}
              hitFlash={hud.p1HitFlash}
              accentColor="#C8232C"
              className="w-9 h-9 sm:w-13 sm:h-13 shrink-0"
            />
            <div className="min-w-[114px] sm:min-w-[176px]">
              <div className="flex items-baseline justify-between gap-1.5 sm:gap-2">
                <span className="font-display text-xs sm:text-lg font-bold tracking-wide leading-none truncate max-w-[76px] sm:max-w-none">
                  {mode === 'cpu_vs_cpu' ? 'CPU 1' : 'P1'} · {p1Name}
                </span>
                <span
                  className={`font-display font-extrabold italic text-xl sm:text-3xl leading-none tabular-nums inline-block origin-right ${
                    p1Pct.colorClass
                  } ${p1Pct.tremble ? 'animate-danger-tremble' : ''}`}
                  style={{ transform: `scale(${p1Pct.scale})` }}
                >
                  {hud.p1Percent}%
                </span>
              </div>

              {/* Stocks & Guard Status */}
              <div className="mt-1 flex items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-1 sm:gap-1.5" aria-label={`Player 1 stocks: ${hud.p1Stocks}`}>
                  {mode === 'training' ? (
                    <span className="text-[10px] sm:text-[11px] font-mono-tabular text-[#D6CFC2]">Practice</span>
                  ) : (
                    Array.from({ length: hud.maxStocks }).map((_, i) => (
                      <span
                        key={i}
                        className={`inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 border border-[#EFECE4] rotate-45 ${
                          i < hud.p1Stocks ? 'bg-[#C8232C]' : 'bg-transparent opacity-30'
                        }`}
                      />
                    ))
                  )}
                </div>
                <span
                  className={`font-mono-tabular text-[10px] font-bold ${
                    p1GuardDanger ? 'text-[#FCA5A5]' : 'text-[#93C5FD]'
                  }`}
                >
                  {hud.p1GuardBroken ? 'GUARD BROKEN!' : `GUARD ${hud.p1Guard}%`}
                </span>
              </div>

              {/* Angled Ink-Brush Guard Bar */}
              <div
                className={`relative mt-1 h-2 w-full bg-[#2E2A26] clip-manga-blade overflow-hidden ${
                  p1GuardDanger ? 'animate-guard-danger ring-1 ring-[#DC2626]' : ''
                }`}
                title="Guard Gauge"
              >
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.p1GuardBroken
                      ? 'bg-[#DC2626]'
                      : hud.p1Guard < 30
                        ? 'bg-gradient-to-r from-[#DC2626] to-[#F59E0B]'
                        : 'bg-gradient-to-r from-[#3B82F6] to-[#93C5FD]'
                  }`}
                  style={{ width: `${hud.p1Guard}%` }}
                />
                {p1GuardDanger && (
                  <div
                    className="pointer-events-none absolute inset-0 opacity-70"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(125deg, transparent 0 8px, rgba(13,13,15,0.75) 8px 10px)',
                    }}
                  />
                )}
              </div>

              {/* Angled Super Meter (0-100%) */}
              <div className="mt-1.5 flex items-center gap-2">
                <div
                  className={`flex-1 h-2.5 bg-[#232022] border clip-manga-blade overflow-hidden ${
                    p1SuperReady ? 'super-ignited border-[#F59E0B]' : 'border-[#EFECE4]/25'
                  }`}
                >
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      p1SuperReady
                        ? 'bg-gradient-to-r from-[#C8232C] via-[#F59E0B] to-[#FAF7F0]'
                        : 'bg-gradient-to-r from-[#B45309] to-[#F59E0B]'
                    }`}
                    style={{ width: `${hud.p1Super}%` }}
                  />
                </div>
                <span
                  className={`font-mono-tabular text-[10px] font-extrabold leading-none whitespace-nowrap ${
                    p1SuperReady ? 'text-[#FCD34D]' : 'text-[#D6CFC2]'
                  }`}
                >
                  {p1SuperReady ? 'SUPER READY' : `${hud.p1Super}%`}
                </span>
              </div>
            </div>
          </div>

          {/* P1 Combo Meter */}
          {hud.p1ComboCount >= 1 && (
            <div
              key={`p1-combo-${hud.p1ComboCount}`}
              className="animate-combo-pop bg-[#0D0D0F] text-[#EFECE4] border-2 border-[#C8232C] px-3.5 py-1 clip-manga-blade shadow-[4px_4px_0px_#C8232C] -rotate-2"
            >
              <div className="flex items-baseline gap-2">
                <span className="font-display font-extrabold italic text-2xl text-[#C8232C] tabular-nums leading-none">
                  {hud.p1ComboCount} HIT{hud.p1ComboCount > 1 ? 'S' : ''}
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-[#EFECE4]">
                  {hud.p1ComboDamage}% DMG
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Center Compact Utility Bar */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 bg-[#EFECE4]/95 border-2 border-[#0D0D0F] px-2 sm:px-3 py-1 sm:py-1.5 shadow-[3px_3px_0px_#0D0D0F] sm:shadow-[4px_4px_0px_#0D0D0F] clip-manga-blade shrink-0">
          <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#0D0D0F] px-1 sm:px-1.5 whitespace-nowrap">
            {mode === 'training' ? 'PRACTICE' : formatClock(hud.timeRemainingSec)}
          </span>

          {stageName && (
            <>
              <div className="h-4 w-px bg-[#0D0D0F]/25 hidden lg:block" />
              <span className="hidden lg:inline text-[11px] font-mono-tabular font-semibold text-[#0D0D0F]/75 whitespace-nowrap max-w-[140px] truncate">
                {stageName.split(' — ')[0]}
              </span>
            </>
          )}

          {hasEmote && mode !== 'cpu_vs_cpu' && (
            <>
              <div className="h-4 w-px bg-[#0D0D0F]/25 hidden xl:block" />
              <span
                className="hidden xl:inline text-[10px] font-mono-tabular font-bold text-[#C8232C] whitespace-nowrap"
                title="Press T to trigger equipped Emote"
              >
                T: Emote
              </span>
            </>
          )}

          {hud.gamepadsConnected > 0 && (
            <>
              <div className="h-4 w-px bg-[#0D0D0F]/25 hidden sm:block" />
              <span
                className="hidden sm:flex items-center gap-1 text-[11px] font-mono-tabular font-bold text-[#1E40AF] whitespace-nowrap"
                title="Controller / Joystick connected"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{hud.gamepadsConnected} PAD</span>
              </span>
            </>
          )}

          <div className="h-4 w-px bg-[#0D0D0F]/25" />

          {mode === 'training' && (
            <>
              {onToggleDummy && (
                <button
                  type="button"
                  onClick={onToggleDummy}
                  className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    trainingDummy
                      ? 'bg-transparent text-[#0D0D0F] border-[#0D0D0F]/30 hover:bg-[#0D0D0F] hover:text-[#EFECE4]'
                      : 'bg-[#C8232C] text-[#EFECE4] border-[#0D0D0F]'
                  }`}
                  title="Toggle Practice Dummy between Still and Sparring AI"
                >
                  <span>{trainingDummy ? 'Dummy: Still' : 'Dummy: Sparring'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onResetPositions}
                className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-semibold border border-[#0D0D0F]/30 hover:bg-[#0D0D0F] hover:text-[#EFECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Reset fighter positions"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Reset</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="p-1 sm:p-1.5 text-[#0D0D0F] hover:bg-[#0D0D0F]/10 transition-colors cursor-pointer"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#C8232C]" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="w-14 accent-[#0D0D0F] cursor-pointer hidden md:block"
            aria-label="Master Volume"
          />

          <div className="h-4 w-px bg-[#0D0D0F]/25" />

          <button
            type="button"
            onClick={onOpenPause}
            className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-semibold text-[#0D0D0F] hover:bg-[#0D0D0F] hover:text-[#EFECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Pause Menu (Esc or P)"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Pause</span>
          </button>
        </div>

        {/* P2 HUD Card + Combo Meter */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2 min-w-0">
          <div
            className={`pointer-events-auto flex items-center gap-2 sm:gap-3 bg-[#0D0D0F] text-[#EFECE4] border-2 px-2 py-1.5 sm:px-3 sm:py-2 shadow-[4px_4px_0px_#0D0D0F] sm:shadow-[5px_5px_0px_#0D0D0F] ${
              p2SuperReady ? 'super-ignited border-[#F59E0B]' : 'border-[#0D0D0F]'
            } ${hud.p2HitFlash ? 'animate-hit-shake' : ''}`}
          >
            <div className="min-w-[114px] sm:min-w-[176px]">
              <div className="flex items-baseline justify-between gap-1.5 sm:gap-2">
                <span
                  className={`font-display font-extrabold italic text-xl sm:text-3xl leading-none tabular-nums inline-block origin-left ${
                    p2Pct.colorClass
                  } ${p2Pct.tremble ? 'animate-danger-tremble' : ''}`}
                  style={{ transform: `scale(${p2Pct.scale})` }}
                >
                  {hud.p2Percent}%
                </span>
                <span className="font-display text-xs sm:text-lg font-bold tracking-wide leading-none truncate max-w-[76px] sm:max-w-none">
                  {mode === '1p_ai' ? 'CPU' : mode === 'cpu_vs_cpu' ? 'CPU 2' : mode === 'training' ? 'DUMMY' : 'P2'} ·{' '}
                  {p2Name}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2 sm:gap-3">
                <span
                  className={`font-mono-tabular text-[10px] font-bold ${
                    p2GuardDanger ? 'text-[#FCA5A5]' : 'text-[#93C5FD]'
                  }`}
                >
                  {hud.p2GuardBroken ? 'BROKEN!' : `GUARD ${hud.p2Guard}%`}
                </span>
                <div className="flex items-center gap-1 sm:gap-1.5" aria-label={`Player 2 stocks: ${hud.p2Stocks}`}>
                  {mode === 'training' ? (
                    <span className="text-[10px] sm:text-[11px] font-mono-tabular text-[#D6CFC2]">Practice</span>
                  ) : (
                    Array.from({ length: hud.maxStocks }).map((_, i) => (
                      <span
                        key={i}
                        className={`inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 border border-[#EFECE4] rotate-45 ${
                          i < hud.p2Stocks ? 'bg-[#3B82F6]' : 'bg-transparent opacity-30'
                        }`}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* Angled Ink-Brush Guard Bar */}
              <div
                className={`relative mt-1 h-2 w-full bg-[#2E2A26] clip-manga-blade overflow-hidden ${
                  p2GuardDanger ? 'animate-guard-danger ring-1 ring-[#DC2626]' : ''
                }`}
                title="Guard Gauge"
              >
                <div
                  className={`h-full ml-auto transition-[width] duration-75 ${
                    hud.p2GuardBroken
                      ? 'bg-[#DC2626]'
                      : hud.p2Guard < 30
                        ? 'bg-gradient-to-l from-[#DC2626] to-[#F59E0B]'
                        : 'bg-gradient-to-l from-[#3B82F6] to-[#93C5FD]'
                  }`}
                  style={{ width: `${hud.p2Guard}%` }}
                />
                {p2GuardDanger && (
                  <div
                    className="pointer-events-none absolute inset-0 opacity-70"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(125deg, transparent 0 8px, rgba(13,13,15,0.75) 8px 10px)',
                    }}
                  />
                )}
              </div>

              {/* P2 Angled Super Meter */}
              <div className="mt-1.5 flex items-center gap-2">
                <span
                  className={`font-mono-tabular text-[10px] font-extrabold leading-none whitespace-nowrap ${
                    p2SuperReady ? 'text-[#FCD34D]' : 'text-[#D6CFC2]'
                  }`}
                >
                  {p2SuperReady ? 'SUPER READY' : `${hud.p2Super}%`}
                </span>
                <div
                  className={`flex-1 h-2.5 bg-[#232022] border clip-manga-blade overflow-hidden ${
                    p2SuperReady ? 'super-ignited border-[#F59E0B]' : 'border-[#EFECE4]/25'
                  }`}
                >
                  <div
                    className={`h-full ml-auto transition-[width] duration-75 ${
                      p2SuperReady
                        ? 'bg-gradient-to-l from-[#3B82F6] via-[#F59E0B] to-[#FAF7F0]'
                        : 'bg-gradient-to-l from-[#B45309] to-[#F59E0B]'
                    }`}
                    style={{ width: `${hud.p2Super}%` }}
                  />
                </div>
              </div>
            </div>
            <MangaPortrait
              fighterId={hud.p2Id}
              customSpec={customSpec}
              flip
              damagePercent={hud.p2Percent}
              superMeter={hud.p2Super}
              guardBroken={hud.p2GuardBroken}
              hitFlash={hud.p2HitFlash}
              accentColor="#3B82F6"
              className="w-9 h-9 sm:w-13 sm:h-13 shrink-0"
            />
          </div>

          {/* P2 Combo Meter */}
          {hud.p2ComboCount >= 1 && (
            <div
              key={`p2-combo-${hud.p2ComboCount}`}
              className="animate-combo-pop bg-[#0D0D0F] text-[#EFECE4] border-2 border-[#3B82F6] px-3.5 py-1 clip-manga-blade shadow-[4px_4px_0px_#3B82F6] rotate-2"
            >
              <div className="flex items-baseline gap-2">
                <span className="font-display font-extrabold italic text-2xl text-[#60A5FA] tabular-nums leading-none">
                  {hud.p2ComboCount} HIT{hud.p2ComboCount > 1 ? 'S' : ''}
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-[#EFECE4]">
                  {hud.p2ComboDamage}% DMG
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Center Dramatic Manga Callout Banner */}
      {hud.bannerText && (
        <div key={hud.bannerText} className="self-center my-auto pointer-events-none animate-callout-pop">
          <div className="bg-[#0D0D0F] text-[#EFECE4] border-2 border-[#C8232C] px-6 sm:px-9 py-2 sm:py-2.5 clip-manga-blade shadow-[7px_7px_0px_#C8232C] -rotate-2">
            <span className="font-display font-extrabold italic text-4xl sm:text-6xl tracking-wider">
              {hud.bannerText}
            </span>
          </div>
        </div>
      )}

    </div>
  );
};
