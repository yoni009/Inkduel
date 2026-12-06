import React from 'react';
import { CustomFighterSpec, FighterId } from '../engine/types';

interface MangaPortraitProps {
  fighterId: FighterId;
  customSpec?: CustomFighterSpec | null;
  flip?: boolean;
  className?: string;
  damagePercent?: number;
  superMeter?: number;
  guardBroken?: boolean;
  hitFlash?: boolean;
  accentColor?: string;
}

export const MangaPortrait: React.FC<MangaPortraitProps> = ({
  fighterId,
  customSpec,
  flip = false,
  className = 'w-14 h-14',
  damagePercent = 0,
  superMeter = 0,
  guardBroken = false,
  hitFlash = false,
  accentColor = '#C8232C',
}) => {
  const gradId =
    fighterId === 'kuroblade'
      ? 'kuroHeadGrad'
      : fighterId === 'grimveil'
        ? 'grimHeadGrad'
        : fighterId === 'onikaze'
          ? 'oniHeadGrad'
          : fighterId === 'custom'
            ? 'customHeadGrad'
            : 'kageroHeadGrad';

  const customAccent = customSpec?.accentColor ?? '#C8232C';
  const customWeapon = customSpec?.weaponType ?? 'sabre';
  const isSuperReady = superMeter >= 100;
  const isDistressed = damagePercent >= 100 || guardBroken;
  const isCritical = damagePercent >= 145;

  const paperFill = hitFlash ? '#FDE2E2' : isSuperReady ? '#FDF4DE' : '#EFECE4';

  return (
    <svg
      viewBox="0 0 80 80"
      className={`${className} ${isSuperReady ? 'drop-shadow-[0_0_8px_rgba(245,158,11,0.75)]' : ''}`}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-label={`${fighterId} ink portrait`}
    >
      <defs>
        <radialGradient id="kuroHeadGrad" cx="62%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#F5F1E8" />
          <stop offset="48%" stopColor="#DDD5C5" />
          <stop offset="78%" stopColor="#7C756B" />
          <stop offset="100%" stopColor="#141214" />
        </radialGradient>
        <radialGradient id="grimHeadGrad" cx="60%" cy="35%" r="68%">
          <stop offset="0%" stopColor="#CFC8BA" />
          <stop offset="42%" stopColor="#7A736A" />
          <stop offset="78%" stopColor="#2A2725" />
          <stop offset="100%" stopColor="#0D0D0F" />
        </radialGradient>
        <radialGradient id="oniHeadGrad" cx="62%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#F5F1E8" />
          <stop offset="48%" stopColor="#D6CCBA" />
          <stop offset="78%" stopColor="#84786A" />
          <stop offset="100%" stopColor="#161414" />
        </radialGradient>
        <radialGradient id="kageroHeadGrad" cx="60%" cy="35%" r="68%">
          <stop offset="0%" stopColor="#EAE3D4" />
          <stop offset="42%" stopColor="#A89F92" />
          <stop offset="76%" stopColor="#4A453F" />
          <stop offset="100%" stopColor="#0D0D0F" />
        </radialGradient>
        <radialGradient id="customHeadGrad" cx="62%" cy="34%" r="68%">
          <stop offset="0%" stopColor={customSpec?.inkTone === 'charcoal' ? '#CFC8BA' : '#F5F1E8'} />
          <stop offset="48%" stopColor={customSpec?.inkTone === 'charcoal' ? '#7A736A' : '#DDD5C5'} />
          <stop offset="100%" stopColor="#121012" />
        </radialGradient>
        <radialGradient id="superAuraGrad" cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.48" />
          <stop offset="60%" stopColor={accentColor} stopOpacity="0.24" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Washi Paper Frame */}
      <rect
        x="2"
        y="2"
        width="76"
        height="76"
        fill={paperFill}
        stroke={hitFlash ? '#C8232C' : isSuperReady ? '#D97706' : '#0D0D0F'}
        strokeWidth={isSuperReady || hitFlash ? '3.2' : '2.5'}
      />

      {/* Super-Charged Aura & Radiating Energy Strokes */}
      {isSuperReady && (
        <g>
          <rect x="4" y="4" width="72" height="72" fill="url(#superAuraGrad)" />
          <g stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
            <line x1="38" y1="28" x2="10" y2="8" />
            <line x1="38" y1="28" x2="68" y2="9" />
            <line x1="38" y1="28" x2="6" y2="34" />
            <line x1="38" y1="28" x2="72" y2="36" />
          </g>
          <path
            d="M 18 76 Q 22 48 16 32 Q 25 42 26 56 M 58 76 Q 56 46 64 28 Q 54 40 52 54"
            stroke="#C8232C"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
            opacity="0.72"
          />
        </g>
      )}

      {/* Fighter Portrait Silhouette */}
      {fighterId === 'kuroblade' && (
        <g>
          <path d="M 10 62 Q 44 50 72 20 Q 46 42 12 56 Z" fill="#181617" stroke="#0D0D0F" strokeWidth="1.5" />
          <path d="M 15 53 L 22 65" stroke="#0D0D0F" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 24 76 Q 30 56 34 40 L 42 40 Q 46 56 42 76 Z" fill="#EAE5D9" stroke="#0D0D0F" strokeWidth="2.2" />
          <circle cx="38" cy="29" r="13.2" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.4" />
          <path d="M 52 38 L 62 34 M 53 41 L 64 41 M 52 44 L 60 48" stroke="#0D0D0F" strokeWidth="2.1" strokeLinecap="round" />
        </g>
      )}
      {fighterId === 'grimveil' && (
        <g>
          <path d="M 55 12 Q 52 44 50 76" stroke="#0D0D0F" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M 55 24 Q 24 26 9 52 Q 28 36 53 34 Z" fill="#0D0D0F" />
          <path
            d="M 43 28 L 38 33 M 36 30 L 31 36 M 29 33 L 24 39 M 22 37 L 17 44"
            stroke="#EFECE4"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path d="M 35 76 Q 40 54 34 40 L 42 40 Q 46 56 43 76 Z" fill="#1B191B" stroke="#0D0D0F" strokeWidth="2.0" />
          <circle cx="37" cy="28" r="12.2" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.4" />
        </g>
      )}
      {fighterId === 'onikaze' && (
        <g>
          <path d="M 10 66 L 56 26" stroke="#0D0D0F" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 52 29 Q 64 14 72 11 Q 67 24 56 32 Z" fill="#141214" stroke="#0D0D0F" strokeWidth="1.4" />
          <path d="M 50 32 Q 44 40 38 43" stroke="#C8232C" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <path d="M 25 76 Q 31 56 34 40 L 42 40 Q 45 56 42 76 Z" fill="#E8E0D2" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M 27 25 Q 17 27 12 33" stroke="#C8232C" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <circle cx="38" cy="28" r="12.6" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.4" />
        </g>
      )}
      {fighterId === 'kagero' && (
        <g>
          <path d="M 14 14 Q 44 38 72 68 Q 48 34 20 10 Z" fill="#151415" stroke="#0D0D0F" strokeWidth="1.8" />
          <path d="M 20 76 Q 27 54 30 39 L 44 39 Q 48 54 46 76 Z" fill="#D7D0C2" stroke="#0D0D0F" strokeWidth="2.4" />
          <circle cx="37" cy="28" r="14.0" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.6" />
        </g>
      )}
      {fighterId === 'custom' && (
        <g>
          {customWeapon === 'scythe' ? (
            <>
              <path d="M 54 12 L 49 75" stroke="#0D0D0F" strokeWidth="4" strokeLinecap="round" />
              <path d="M 54 22 Q 22 25 10 49 Q 28 36 52 33 Z" fill="#0D0D0F" />
            </>
          ) : customWeapon === 'naginata' ? (
            <>
              <path d="M 11 66 L 56 26" stroke="#0D0D0F" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M 52 29 Q 64 14 72 11 Q 67 24 56 32 Z" fill="#141214" />
            </>
          ) : customWeapon === 'odachi' ? (
            <path d="M 14 14 Q 44 38 72 68 Q 48 34 20 10 Z" fill="#151415" stroke="#0D0D0F" strokeWidth="1.8" />
          ) : (
            <path d="M 10 62 Q 44 50 72 20 Q 46 42 12 56 Z" fill="#181617" stroke="#0D0D0F" strokeWidth="1.5" />
          )}
          <path d="M 28 28 Q 16 25 10 31" stroke={customAccent} strokeWidth="3" strokeLinecap="round" fill="none" />
          <path
            d="M 23 76 Q 29 55 33 40 L 43 40 Q 46 55 44 76 Z"
            fill={customSpec?.inkTone === 'charcoal' ? '#2B282A' : '#EAE5D9'}
            stroke="#0D0D0F"
            strokeWidth="2.3"
          />
          <circle cx="38" cy="28" r="13.0" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.4" />
        </g>
      )}

      {/* High-Damage Distressed Ink Cracks & Scuff Cross-Hatching */}
      {isDistressed && (
        <g>
          {/* Manga sweat drop */}
          <path
            d="M 54 17 Q 58 23 54 26 Q 50 23 54 17 Z"
            fill="#93C5FD"
            stroke="#0D0D0F"
            strokeWidth="1.2"
          />
          {/* Scuff cross-hatching on brow & shoulder */}
          <path
            d="M 30 22 L 36 25 M 31 25 L 37 28 M 29 50 L 36 53 M 30 54 L 37 56"
            stroke="#C8232C"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.82"
          />
          {/* Corner ink fracture cracks */}
          <path
            d="M 4 18 L 15 24 L 11 32 L 22 36 M 76 62 L 64 56 L 67 48"
            stroke="#0D0D0F"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity="0.8"
          />
        </g>
      )}

      {/* Critical Danger / Guard Shattered Overlay */}
      {(isCritical || guardBroken) && (
        <g>
          <path
            d="M 6 6 L 26 22 L 19 35 L 34 44"
            stroke="#C8232C"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {guardBroken && (
            <path
              d="M 72 8 L 54 26 L 62 39 L 44 52"
              stroke="#C8232C"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          )}
        </g>
      )}

      {/* Hit-Flash Slash Glint */}
      {hitFlash && (
        <path
          d="M 8 70 L 72 10"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity="0.92"
        />
      )}
    </svg>
  );
};
