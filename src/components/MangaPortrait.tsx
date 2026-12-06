import React from 'react';
import { CustomFighterSpec, FighterId } from '../engine/types';

interface MangaPortraitProps {
  fighterId: FighterId;
  customSpec?: CustomFighterSpec | null;
  flip?: boolean;
  damagePercent?: number;
  superMeter?: number;
  guardBroken?: boolean;
  hitFlash?: boolean;
  accentColor?: string;
  className?: string;
}

export const MangaPortrait: React.FC<MangaPortraitProps> = ({
  fighterId,
  customSpec,
  flip = false,
  damagePercent = 0,
  superMeter = 0,
  guardBroken = false,
  hitFlash = false,
  accentColor = '#C8232C',
  className = 'w-14 h-14',
}) => {
  const isCritical = damagePercent >= 145;
  const isDistressed = damagePercent >= 100 || guardBroken;
  const isSuperReady = superMeter >= 100;
  const uid = React.useId().replace(/:/g, '');

  const resolvedType =
    fighterId === 'custom' && customSpec ? customSpec.weaponType : null;

  return (
    <div
      className={`relative overflow-hidden border-2 border-[#0D0D0F] bg-[#EFECE4] select-none ${
        isSuperReady ? 'ring-2 ring-[#F59E0B]' : ''
      } ${className}`}
    >
      <svg
        viewBox="0 0 88 88"
        className="w-full h-full block"
        style={{ transform: flip ? 'scaleX(-1)' : undefined }}
        aria-hidden="true"
      >
        <defs>
          <pattern id={`halftone-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="1.6" cy="1.6" r="0.85" fill="#0D0D0F" opacity="0.2" />
            <circle cx="4.6" cy="4.6" r="0.85" fill="#0D0D0F" opacity="0.14" />
          </pattern>
          <clipPath id={`frame-${uid}`}>
            <rect x="0" y="0" width="88" height="88" />
          </clipPath>
        </defs>

        <g clipPath={`url(#frame-${uid})`}>
          {/* Manga Paper Wash Backdrop + Halftone Shade */}
          <rect
            x="0"
            y="0"
            width="88"
            height="88"
            fill={hitFlash ? '#FEE2E2' : isSuperReady ? '#FFF7ED' : '#EFECE4'}
          />
          <rect x="0" y="0" width="88" height="88" fill={`url(#halftone-${uid})`} />

          {/* Diagonal Action Speedlines */}
          <g stroke={isSuperReady ? '#F59E0B' : accentColor} opacity={isSuperReady ? 0.58 : 0.25} strokeWidth="2.1">
            <line x1="-10" y1="84" x2="72" y2="-10" />
            <line x1="12" y1="96" x2="96" y2="10" />
            {isSuperReady && <line x1="0" y1="54" x2="54" y2="0" strokeWidth="1.4" />}
          </g>

          {/* Character Bust Illustration */}
          {renderCharacterPortraitBust(fighterId, resolvedType, isDistressed || hitFlash, isCritical, customSpec, accentColor)}

          {/* Guard Broken Stagger / Hit-Flash Comic Indicators */}
          {(guardBroken || hitFlash) && (
            <g stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" fill="none">
              <path d="M12 18 L18 24 M18 18 L12 24" />
              <path d="M68 14 L74 20 M74 14 L68 20" />
            </g>
          )}

          {/* Distressed Battle Sweat / Scuff Marks at >=100% */}
          {isDistressed && !guardBroken && (
            <g>
              <path
                d="M17 31 Q14 39 17 42 Q20 39 17 31 Z"
                fill="#FFFFFF"
                stroke="#0D0D0F"
                strokeWidth="1.3"
              />
              <line x1="56" y1="50" x2="62" y2="48" stroke="#0D0D0F" strokeWidth="1.2" />
              <line x1="57" y1="53" x2="61" y2="51" stroke="#0D0D0F" strokeWidth="1.2" />
            </g>
          )}

          {/* Crisp Manga Panel Inner Border */}
          <rect x="2" y="2" width="84" height="84" fill="none" stroke="#0D0D0F" strokeWidth="1.5" opacity="0.22" />
        </g>
      </svg>
    </div>
  );
};

function renderCharacterPortraitBust(
  fighterId: FighterId,
  customWeapon: CustomFighterSpec['weaponType'] | null,
  hurt: boolean,
  critical: boolean,
  customSpec: CustomFighterSpec | null | undefined,
  accentColor: string
) {
  const eyeStyle = (cx: number, cy: number, color = '#0D0D0F') =>
    hurt ? (
      <path
        d={`M${cx - 4} ${cy - 2.5} L${cx + 2} ${cy} L${cx - 4} ${cy + 2.5}`}
        fill="none"
        stroke="#0D0D0F"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    ) : (
      <g>
        <path
          d={`M${cx - 5} ${cy - 1.5} L${cx + 5} ${cy - 0.5} L${cx + 3} ${cy + 2.6} L${cx - 4} ${cy + 2.2} Z`}
          fill="#FFFFFF"
          stroke="#0D0D0F"
          strokeWidth="1.6"
        />
        <circle cx={cx + 0.8} cy={cy + 0.6} r="1.9" fill={color} />
      </g>
    );

  const mouth = (x: number, y: number, smirk = false) =>
    hurt || critical ? (
      <rect x={x - 5} y={y - 2} width="10" height="4.2" rx="1" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.5" />
    ) : smirk ? (
      <path d={`M${x - 4} ${y + 0.5} Q${x + 1} ${y + 2.5} ${x + 5} ${y - 1.5}`} fill="none" stroke="#0D0D0F" strokeWidth="1.7" strokeLinecap="round" />
    ) : (
      <line x1={x - 4} y1={y} x2={x + 4} y2={y - 0.8} stroke="#0D0D0F" strokeWidth="1.7" strokeLinecap="round" />
    );

  switch (fighterId) {
    case 'kuroblade':
      return (
        <g>
          {/* Sabre Blade Behind Shoulder */}
          <path d="M58 84 Q70 50 76 14 L81 16 Q75 54 66 84 Z" fill="#0D0D0F" />
          <path d="M62 84 Q72 52 78 16" fill="none" stroke="#FAF7F0" strokeWidth="1.4" />
          {/* Open Haori + Kimono Collar + Crimson Sash */}
          <path d="M10 88 L22 58 L62 58 L72 88 Z" fill="#181619" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M29 58 L42 78 L53 58 Z" fill="#EFEAE0" stroke="#0D0D0F" strokeWidth="2" />
          <path d="M28 58 L42 80 L54 58" fill="none" stroke="#C8232C" strokeWidth="2.5" />
          {/* Neck & Sculpted Jaw */}
          <path d="M35 48 L35 61 L49 61 L49 48 Z" fill="#D5CCB8" stroke="#0D0D0F" strokeWidth="1.8" />
          <path d="M27 33 Q27 16 44 16 Q59 16 58 37 L53 50 L41 55 L30 48 Z" fill="#F4EFE6" stroke="#0D0D0F" strokeWidth="2.2" />
          {/* Cheek Scar */}
          <line x1="40" y1="40" x2="46" y2="46" stroke="#C8232C" strokeWidth="1.7" />
          {/* Eyes & Brows */}
          {eyeStyle(37, 36, '#991B1B')}
          {eyeStyle(52, 36, '#991B1B')}
          <path d="M31 32 L41 34 M47 34 L56 31" stroke="#0D0D0F" strokeWidth="2.2" strokeLinecap="round" />
          {mouth(45, 47)}
          {/* Spiky Ronin Hair */}
          <path
            d="M23 36 L17 20 L29 22 L33 9 L44 17 L56 8 L58 21 L67 24 L59 35 L53 26 L44 35 L39 24 L29 33 Z"
            fill="#121013"
            stroke="#0D0D0F"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'grimveil':
      return (
        <g>
          {/* Crescent Scythe Behind */}
          <path d="M18 86 L25 14" stroke="#0D0D0F" strokeWidth="3.5" />
          <path d="M23 16 Q58 6 78 30 Q52 20 24 24 Z" fill="#121015" stroke="#0D0D0F" strokeWidth="1.8" />
          <path d="M26 17 Q56 9 75 29" fill="none" stroke="#FAF7F0" strokeWidth="1.4" />
          {/* Tattered Shinigami Cloak & X-Bandages */}
          <path d="M12 88 L22 54 L66 54 L76 88 Z" fill="#131115" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M28 56 L58 84 M58 56 L28 84" stroke="#D6CFC2" strokeWidth="3" />
          {/* Deep Reaper Hood & Shadowed Face */}
          <path
            d="M20 62 Q18 22 44 10 Q68 20 64 60 L54 54 L44 58 L30 54 Z"
            fill="#151318"
            stroke="#0D0D0F"
            strokeWidth="2.2"
          />
          <ellipse cx="44" cy="36" rx="13" ry="15" fill="#0B0A0D" />
          {/* Bandaged Lower Mask */}
          <path d="M32 39 L56 38 L52 51 L35 50 Z" fill="#1E1B24" stroke="#0D0D0F" strokeWidth="1.5" />
          {/* Single Glowing Violet Eye */}
          <ellipse cx="49" cy="33" rx="4.5" ry="2.2" fill="#E9D5FF" />
          <circle cx="50" cy="33" r="1.4" fill="#9333EA" />
        </g>
      );

    case 'onikaze':
      return (
        <g>
          {/* Naginata Polearm */}
          <line x1="20" y1="86" x2="72" y2="14" stroke="#0D0D0F" strokeWidth="3.2" />
          <path d="M62 28 Q75 10 80 8 Q73 24 66 32 Z" fill="#181619" stroke="#FAF7F0" strokeWidth="1.2" />
          {/* Ponytail */}
          <path d="M26 24 Q10 18 8 42 Q18 38 24 32 Z" fill="#141214" stroke="#0D0D0F" strokeWidth="1.8" />
          {/* Shrine Lancer Vest + Sode Shoulder Guard */}
          <path d="M12 88 L22 57 L64 57 L74 88 Z" fill="#EAE2D3" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M12 63 L28 57 L26 76 L10 79 Z" fill="#181619" stroke="#C8232C" strokeWidth="1.8" />
          <path d="M31 57 L43 76 L55 57 Z" fill="#0D0D0F" />
          {/* Face */}
          <path d="M36 48 L36 60 L50 60 L50 48 Z" fill="#D5CCB8" stroke="#0D0D0F" strokeWidth="1.8" />
          <path d="M28 33 Q28 17 44 17 Q59 17 58 37 L53 50 L42 54 L31 48 Z" fill="#F4EFE6" stroke="#0D0D0F" strokeWidth="2.2" />
          {eyeStyle(38, 36, '#991B1B')}
          {eyeStyle(52, 36, '#991B1B')}
          <path d="M32 31 L42 33 M47 33 L56 31" stroke="#0D0D0F" strokeWidth="2" />
          {mouth(45, 46)}
          {/* Hair + Red Hachimaki Headband */}
          <path d="M26 30 L28 14 L44 12 L59 18 L58 29 Z" fill="#121013" stroke="#0D0D0F" strokeWidth="1.8" />
          <path d="M26 26 L60 25" stroke="#C8232C" strokeWidth="4.2" />
        </g>
      );

    case 'kagero':
      return (
        <g>
          {/* Massive Odachi Hilt & Broad Blade */}
          <path d="M62 84 L74 10 L82 14 L72 84 Z" fill="#151415" stroke="#0D0D0F" strokeWidth="2" />
          <line x1="74" y1="14" x2="66" y2="82" stroke="#FAF7F0" strokeWidth="1.5" />
          {/* Broad Muscular Chest & Open Shrine Haori */}
          <path d="M6 88 L18 54 L70 54 L82 88 Z" fill="#181617" stroke="#0D0D0F" strokeWidth="2.4" />
          <path d="M26 54 L30 88 L58 88 L62 54 Z" fill="#DDD4C5" stroke="#0D0D0F" strokeWidth="1.8" />
          {/* Chest Scar & Pectoral Hatch */}
          <path d="M32 68 Q44 74 56 68" fill="none" stroke="#0D0D0F" strokeWidth="2" />
          <line x1="34" y1="62" x2="49" y2="75" stroke="#C8232C" strokeWidth="2.2" />
          {/* Heavy Square Jaw */}
          <path d="M25 32 Q25 14 44 14 Q62 14 61 36 L57 52 L44 56 L30 52 Z" fill="#E8DFCE" stroke="#0D0D0F" strokeWidth="2.4" />
          {eyeStyle(36, 36)}
          {eyeStyle(52, 36)}
          <line x1="49" y1="29" x2="54" y2="42" stroke="#C8232C" strokeWidth="1.8" />
          <path d="M29 31 L40 34 M47 34 L58 30" stroke="#0D0D0F" strokeWidth="3" strokeLinecap="round" />
          {mouth(44, 47)}
          {/* Lion-Mane Hair + Topknot */}
          <path
            d="M23 32 L18 18 L32 14 L42 6 L53 14 L64 20 L60 32 L50 25 L34 25 Z"
            fill="#121013"
            stroke="#0D0D0F"
            strokeWidth="2"
          />
        </g>
      );

    case 'kard':
      return (
        <g>
          {/* Floating Orbiting Cards */}
          <rect x="10" y="14" width="13" height="19" rx="1.5" transform="rotate(-14 16 23)" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.8" />
          <text x="15" y="27" fontSize="9" fontWeight="800" fill="#C8232C">♥</text>
          <rect x="65" y="16" width="13" height="19" rx="1.5" transform="rotate(14 71 25)" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.8" />
          <text x="69" y="29" fontSize="9" fontWeight="800" fill="#0D0D0F">♠</text>
          {/* Upturned Magician Tailcoat Collar + Diamond Vest + Crimson Tie */}
          <path d="M12 88 L20 56 L68 56 L76 88 Z" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M24 56 L30 46 L36 60 L52 60 L58 46 L64 56 Z" fill="#17151A" stroke="#0D0D0F" strokeWidth="1.8" />
          <polygon points="44,61 48,69 44,78 40,69" fill="#C8232C" stroke="#0D0D0F" strokeWidth="1.4" />
          {/* Aristocratic Face + Masquerade Domino Half-Mask */}
          <path d="M29 33 Q29 17 44 17 Q58 17 57 37 L52 50 L43 54 L32 48 Z" fill="#FAF6EE" stroke="#0D0D0F" strokeWidth="2" />
          <path d="M31 32 L56 31 L54 39 L33 38 Z" fill="#0D0D0F" />
          <ellipse cx="38" cy="35" rx="3.2" ry="1.5" fill="#FAF7F0" />
          <ellipse cx="50" cy="35" rx="3.2" ry="1.5" fill="#FAF7F0" />
          {mouth(44, 46, true)}
          {/* Tousled Side-Swept Hair */}
          <path d="M27 33 Q25 14 44 13 L61 24 L53 31 L42 25 L34 36 Z" fill="#1C1921" stroke="#0D0D0F" strokeWidth="1.8" />
        </g>
      );

    case 'ignis':
      return (
        <g>
          {/* Rising Blaze Halo */}
          <path d="M14 78 Q8 48 22 30 Q18 12 36 18 Q46 2 56 18 Q74 12 68 34 Q80 50 72 78 Z" fill="#F97316" opacity="0.28" />
          {/* Torn Sleeveless Martial Gi + Chest Wraps */}
          <path d="M12 88 L22 57 L66 57 L76 88 Z" fill="#1D1918" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M30 57 L44 82 L58 57 Z" fill="#DDD2C2" stroke="#0D0D0F" strokeWidth="1.8" />
          <line x1="33" y1="67" x2="55" y2="69" stroke="#0D0D0F" strokeWidth="1.5" />
          <line x1="36" y1="73" x2="52" y2="75" stroke="#0D0D0F" strokeWidth="1.5" />
          {/* Brawler Face */}
          <path d="M28 33 Q28 17 44 17 Q59 17 58 37 L53 50 L44 54 L31 49 Z" fill="#F4EFE6" stroke="#0D0D0F" strokeWidth="2.2" />
          {eyeStyle(38, 36, '#EA580C')}
          {eyeStyle(51, 36, '#EA580C')}
          <path d="M31 31 L42 34 M47 34 L57 30" stroke="#0D0D0F" strokeWidth="2.4" strokeLinecap="round" />
          {mouth(44, 46, true)}
          {/* Flame-Spike Hair + Orange Headband */}
          <path
            d="M25 32 L16 14 L30 18 L34 6 L45 14 L56 5 L60 19 L70 15 L60 32 Z"
            fill="#121013"
            stroke="#0D0D0F"
            strokeWidth="1.8"
          />
          <line x1="27" y1="27" x2="59" y2="26" stroke="#F97316" strokeWidth="4.2" />
        </g>
      );

    case 'caliber':
      return (
        <g>
          {/* Azure Flame Crown */}
          <path
            d="M26 24 L20 7 L34 14 L44 3 L53 15 L66 8 L58 24 Z"
            fill="#3B82F6"
            stroke="#0D0D0F"
            strokeWidth="1.8"
          />
          {/* High-Collar Charcoal Trench + Crossed Azure Harness */}
          <path d="M12 88 L22 55 L66 55 L76 88 Z" fill="#171A21" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M26 55 L44 76 L62 55" fill="none" stroke="#FAF7F0" strokeWidth="2" />
          <line x1="24" y1="60" x2="62" y2="84" stroke="#3B82F6" strokeWidth="3.2" />
          {/* Hand-Cannon Barrel Tip in Corner */}
          <polygon points="62,64 84,54 84,72 62,76" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.8" />
          <line x1="65" y1="68" x2="82" y2="63" stroke="#3B82F6" strokeWidth="3.2" />
          {/* Marksman Face + Azure Visor */}
          <path d="M28 33 Q28 17 44 17 Q59 17 58 37 L52 50 L43 54 L31 48 Z" fill="#EFEAE0" stroke="#0D0D0F" strokeWidth="2.1" />
          <rect x="31" y="31" width="25" height="7" fill="rgba(59,130,246,0.42)" stroke="#0D0D0F" strokeWidth="1.5" />
          {eyeStyle(38, 35, '#2563EB')}
          {eyeStyle(51, 35, '#2563EB')}
          {mouth(44, 46)}
          {/* Swept Hair */}
          <path d="M26 30 L26 16 L45 13 L61 23 L54 30 L34 28 Z" fill="#14161D" stroke="#0D0D0F" strokeWidth="1.7" />
        </g>
      );

    case 'sledge':
      return (
        <g>
          {/* Colossal Foundry Maul Behind */}
          <line x1="60" y1="84" x2="72" y2="26" stroke="#3F3A34" strokeWidth="4.2" />
          <rect x="57" y="10" width="24" height="22" rx="1.5" fill="#D6CFC2" stroke="#0D0D0F" strokeWidth="2.2" />
          <circle cx="63" cy="16" r="1.7" fill="#0D0D0F" />
          <circle cx="75" cy="16" r="1.7" fill="#0D0D0F" />
          {/* Blacksmith Apron + Riveted Pauldron */}
          <path d="M8 88 L19 55 L69 55 L80 88 Z" fill="#E5DEC9" stroke="#0D0D0F" strokeWidth="2.2" />
          <path d="M27 57 L60 57 L64 88 L23 88 Z" fill="#332C26" stroke="#0D0D0F" strokeWidth="2" />
          <ellipse cx="20" cy="64" rx="11" ry="8" fill="#3B3530" stroke="#0D0D0F" strokeWidth="2" />
          <circle cx="20" cy="64" r="2" fill="#F59E0B" />
          {/* Square Rugged Face */}
          <path d="M26 33 Q26 15 44 15 Q61 15 60 37 L56 51 L44 55 L30 51 Z" fill="#EDE4D3" stroke="#0D0D0F" strokeWidth="2.3" />
          {eyeStyle(37, 36)}
          {eyeStyle(51, 36)}
          <path d="M30 32 L40 34 M47 34 L57 32" stroke="#0D0D0F" strokeWidth="2.6" strokeLinecap="round" />
          {mouth(44, 46)}
          {/* Spiky Crop + Foundry Goggles on Brow */}
          <path d="M25 30 L22 15 L36 11 L47 12 L62 18 L59 30 Z" fill="#181617" stroke="#0D0D0F" strokeWidth="1.8" />
          <rect x="26" y="22" width="35" height="6" fill="#181617" />
          <circle cx="37" cy="25" r="4.8" fill="#F59E0B" stroke="#0D0D0F" strokeWidth="1.8" />
          <circle cx="51" cy="25" r="4.8" fill="#F59E0B" stroke="#0D0D0F" strokeWidth="1.8" />
        </g>
      );

    default: {
      const custColor = customSpec?.accentColor ?? accentColor;
      const isLight = customSpec ? customSpec.inkTone === 'light' : true;
      return (
        <g>
          {/* Dynamic Custom Weapon Motif Behind */}
          {customWeapon === 'scythe' ? (
            <path d="M22 18 Q58 10 74 30 Q48 22 22 25 Z" fill="#121013" stroke={custColor} strokeWidth="1.6" />
          ) : customWeapon === 'naginata' ? (
            <line x1="20" y1="86" x2="74" y2="12" stroke="#0D0D0F" strokeWidth="3.2" />
          ) : customWeapon === 'sledge' ? (
            <rect x="58" y="12" width="22" height="20" fill="#D6CFC2" stroke="#0D0D0F" strokeWidth="2" />
          ) : customWeapon === 'gun' ? (
            <polygon points="62,64 82,56 82,70 62,74" fill="#FAF7F0" stroke="#0D0D0F" strokeWidth="1.8" />
          ) : (
            <path d="M62 84 Q70 52 76 16 L80 18 Q74 54 67 84 Z" fill="#0D0D0F" />
          )}
          <path
            d="M12 88 L22 57 L66 57 L76 88 Z"
            fill={isLight ? '#EFEAE0' : '#1E1B1C'}
            stroke="#0D0D0F"
            strokeWidth="2.2"
          />
          <path d="M30 57 L44 76 L58 57" fill="none" stroke={custColor} strokeWidth="3" />
          <path d="M28 33 Q28 17 44 17 Q59 17 58 37 L53 50 L44 54 L31 48 Z" fill="#F4EFE6" stroke="#0D0D0F" strokeWidth="2.2" />
          {eyeStyle(38, 36)}
          {eyeStyle(51, 36)}
          {mouth(44, 46)}
          <path d="M26 31 L22 15 L44 11 L64 19 L59 31 Z" fill="#141215" stroke="#0D0D0F" strokeWidth="1.8" />
          <line x1="26" y1="27" x2="60" y2="26" stroke={custColor} strokeWidth="3.6" />
        </g>
      );
    }
  }
}
