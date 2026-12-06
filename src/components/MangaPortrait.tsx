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
          : fighterId === 'kard'
            ? 'kardHeadGrad'
            : fighterId === 'ignis'
              ? 'ignisHeadGrad'
              : fighterId === 'caliber'
                ? 'caliberHeadGrad'
                : fighterId === 'sledge'
                  ? 'sledgeHeadGrad'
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
        <radialGradient id="kardHeadGrad" cx="62%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#FAF7F0" />
          <stop offset="54%" stopColor="#E4DDD0" />
          <stop offset="100%" stopColor="#1B191B" />
        </radialGradient>
        <radialGradient id="ignisHeadGrad" cx="60%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#7A7269" />
          <stop offset="55%" stopColor="#1D1A18" />
          <stop offset="100%" stopColor="#0D0D0F" />
        </radialGradient>
        <radialGradient id="caliberHeadGrad" cx="62%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#6B7280" />
          <stop offset="50%" stopColor="#1F2937" />
          <stop offset="100%" stopColor="#0D0D0F" />
        </radialGradient>
        <radialGradient id="sledgeHeadGrad" cx="62%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#FAF7F0" />
          <stop offset="50%" stopColor="#D6CFC2" />
          <stop offset="82%" stopColor="#7C756B" />
          <stop offset="100%" stopColor="#141214" />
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
      {fighterId === 'kard' && (
        <g>
          {/* Floating Ace/Spade Cards framing silhouette */}
          <rect x="10" y="16" width="12" height="17" transform="rotate(-14 16 24)" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.8" />
          <rect x="57" y="13" width="13" height="18" transform="rotate(11 63 22)" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.8" />
          <rect x="55" y="45" width="12" height="16" transform="rotate(-8 61 53)" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.6" />
          <path d="M 15 24 L 18 28 L 15 31 L 12 28 Z" fill="#C8232C" />
          <circle cx="63" cy="22" r="2.2" fill="#0D0D0F" />
          <path d="M 25 76 Q 31 56 34 40 L 42 40 Q 45 56 43 76 Z" fill="#EFECE4" stroke="#0D0D0F" strokeWidth="2.2" />
          <circle cx="38" cy="29" r="12.6" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.4" />
        </g>
      )}
      {fighterId === 'ignis' && (
        <g>
          {/* Spectral Flame Gauntlet silhouette framing */}
          <path d="M 10 56 Q 6 32 16 14 Q 24 24 23 38 Q 27 28 30 42 L 22 60 Z" fill="#EA580C" stroke="#0D0D0F" strokeWidth="1.8" />
          <path d="M 69 56 Q 74 30 62 12 Q 56 24 57 38 Q 52 28 50 42 L 58 60 Z" fill="#EA580C" stroke="#0D0D0F" strokeWidth="1.8" />
          <path d="M 28 76 Q 33 56 35 41 L 43 41 Q 45 56 44 76 Z" fill="#181617" stroke="#0D0D0F" strokeWidth="2.2" />
          <circle cx="39" cy="29" r="12.2" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.4" />
          <path d="M 33 27 L 45 27" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {fighterId === 'caliber' && (
        <g>
          {/* Azure Flame Hair Plume + Twin Pistols (White/Azure Hand-Cannon + Sleek Black Sidearm) */}
          <path d="M 30 19 Q 22 8 28 5 Q 32 12 36 7 Q 38 14 43 10 Q 44 19 39 24 Z" fill="#3B82F6" stroke="#0D0D0F" strokeWidth="1.5" />
          <path d="M 10 51 L 26 48 L 28 55 L 18 57 L 16 64 L 11 63 Z" fill="#0D0D0F" stroke="#0D0D0F" strokeWidth="1.4" />
          <path d="M 42 46 L 73 40 L 70 53 L 45 56 Z" fill="#F8FAFC" stroke="#0D0D0F" strokeWidth="2" />
          <path d="M 48 47 L 66 44" stroke="#2563EB" strokeWidth="3.2" />
          <path d="M 24 76 Q 29 56 32 41 L 40 41 Q 42 56 40 76 Z" fill="#141416" stroke="#0D0D0F" strokeWidth="2.2" />
          <circle cx="36" cy="29" r="12.2" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.4" />
        </g>
      )}
      {fighterId === 'sledge' && (
        <g>
          {/* Massive Industrial Sledgehammer across shoulder */}
          <path d="M 10 68 L 58 26" stroke="#0D0D0F" strokeWidth="3.6" strokeLinecap="round" />
          <rect x="44" y="9" width="24" height="28" rx="2" transform="rotate(-38 56 23)" fill="#9CA3AF" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M 21 76 Q 27 54 31 39 L 44 39 Q 48 54 46 76 Z" fill="#E5DEC9" stroke="#0D0D0F" strokeWidth="2.4" />
          <circle cx="36" cy="29" r="13.8" fill={`url(#${gradId})`} stroke="#0D0D0F" strokeWidth="2.5" />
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
