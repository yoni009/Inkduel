import React from 'react';
import { WeaponArchetype } from '../engine/types';

interface WeaponSilhouetteSvgProps {
  weaponType: WeaponArchetype;
  accentColor?: string;
  className?: string;
}

export const WeaponSilhouetteSvg: React.FC<WeaponSilhouetteSvgProps> = ({
  weaponType,
  accentColor = '#C8232C',
  className = 'w-20 h-5 shrink-0',
}) => {
  return (
    <svg viewBox="0 0 120 28" className={className} aria-hidden="true">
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
      {weaponType === 'cards' && (
        <g>
          <rect x="20" y="6" width="16" height="19" rx="1.5" transform="rotate(-14 28 15)" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="2" />
          <rect x="46" y="4" width="16" height="19" rx="1.5" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="2" />
          <rect x="74" y="6" width="16" height="19" rx="1.5" transform="rotate(14 82 15)" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="2" />
          <path d="M 54 9 L 58 14 L 54 18 L 50 14 Z" fill={accentColor} />
          <circle cx="27" cy="14" r="2.2" fill="#0D0D0F" />
          <circle cx="83" cy="14" r="2.2" fill="#0D0D0F" />
        </g>
      )}
      {weaponType === 'gauntlets' && (
        <g>
          <path d="M 18 22 L 24 8 L 34 11 L 42 5 L 50 13 L 52 22 Z" fill={accentColor} stroke="#0D0D0F" strokeWidth="2" />
          <path d="M 68 22 L 70 13 L 78 5 L 86 11 L 96 8 L 102 22 Z" fill={accentColor} stroke="#0D0D0F" strokeWidth="2" />
          <path d="M 28 18 L 40 16 M 80 16 L 92 18" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {weaponType === 'gun' && (
        <g>
          {/* Sleek Black Offhand Pistol */}
          <path d="M 8 17 L 36 16 L 36 22 L 19 22 L 16 28 L 9 28 Z" fill="#0D0D0F" />
          {/* Oversized White & Azure-Cross Hand-Cannon */}
          <path d="M 42 15 L 54 15 L 60 25 L 48 25 Z" fill="#0D0D0F" />
          <path d="M 49 6 L 112 4 L 112 17 L 49 17 Z" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M 72 6 L 79 6 L 79 17 L 72 17 Z" fill="#3B82F6" />
          <path d="M 59 10 L 100 10 L 100 13 L 59 13 Z" fill="#3B82F6" />
          <circle cx="106" cy="10.5" r="2.2" fill="#0D0D0F" />
        </g>
      )}
      {weaponType === 'sledge' && (
        <g>
          <path d="M 8 15 L 84 15" stroke="#0D0D0F" strokeWidth="3.8" strokeLinecap="round" />
          <rect x="78" y="3" width="24" height="22" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="2.4" />
          <rect x="82" y="6" width="16" height="4" fill={accentColor} />
          <circle cx="84" cy="18" r="2" fill="#0D0D0F" />
          <circle cx="96" cy="18" r="2" fill="#0D0D0F" />
        </g>
      )}
    </svg>
  );
};
