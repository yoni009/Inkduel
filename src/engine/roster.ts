import { CustomFighterSpec, FighterId, FighterStats, WeaponArchetype } from './types';

export interface FighterProfile {
  id: FighterId;
  name: string;
  katakana: string;
  weapon: string;
  weaponType: WeaponArchetype;
  style: string;
  styleTags: string[];
  superName: string;
  price: number;
  stats: FighterStats;
}

export const FIGHTER_ROSTER: FighterProfile[] = [
  {
    id: 'kuroblade',
    name: 'KUROBLADE',
    katakana: 'クロブレイド',
    weapon: 'Curved Ink Sabre',
    weaponType: 'sabre',
    style: 'Low-stance iai dash lunges, 3-hit razor strings, 360° whirlwind draw',
    styleTags: ['Agile Iaido', '35° Crouch', 'Curved Sabre'],
    superName: 'Crimson Iaido Blitz (Ink Afterimage Dash)',
    price: 0,
    stats: { strength: 6, dexterity: 8, defense: 5, speed: 8 },
  },
  {
    id: 'grimveil',
    name: 'GRIMVEIL',
    katakana: 'グリムヴェイル',
    weapon: 'Jagged Crescent Scythe',
    weaponType: 'scythe',
    style: 'Sweeping battle-scythe arcs, inward reaper snare, heavy guillotine cleave',
    styleTags: ['Reaper Reach', 'Pendulum Arc', 'Crescent Scythe'],
    superName: 'Abyssal Crescent Reap (Dark Ink Shockwave)',
    price: 0,
    stats: { strength: 8, dexterity: 5, defense: 7, speed: 5 },
  },
  {
    id: 'onikaze',
    name: 'ONIKAZE',
    katakana: 'オニカゼ',
    weapon: 'Crimson-Tassel Naginata',
    weaponType: 'naginata',
    style: 'Long-reach polearm pokes, agile crane vault kicks, gale vortex spins',
    styleTags: ['Gale Lancer', 'Long Thrust', 'Tassel Naginata'],
    superName: 'Tempest Pike Barrage (High-Speed Glaive Rush)',
    price: 150,
    stats: { strength: 5, dexterity: 9, defense: 5, speed: 9 },
  },
  {
    id: 'kagero',
    name: 'KAGERO',
    katakana: 'カゲロウ',
    weapon: 'Heavy Ink Odachi',
    weaponType: 'odachi',
    style: 'Wide sumo-warrior footing, high-impact greatsword cleaves, shield-crushing blows',
    styleTags: ['Sumo Titan', 'Guard Crush', 'Heavy Odachi'],
    superName: 'Earthshatter Odachi (Seismic Crescent Cleave)',
    price: 250,
    stats: { strength: 9, dexterity: 4, defense: 9, speed: 4 },
  },
];

export function getFighterProfile(id: FighterId, customSpec?: CustomFighterSpec | null): FighterProfile {
  if (id === 'custom' && customSpec) {
    const weaponLabel =
      customSpec.weaponType === 'scythe'
        ? 'Custom Crescent Scythe'
        : customSpec.weaponType === 'naginata'
          ? 'Custom Gale Naginata'
          : customSpec.weaponType === 'odachi'
            ? 'Custom Heavy Odachi'
            : 'Custom Ink Sabre';
    const baseStats: FighterStats =
      customSpec.weaponType === 'odachi'
        ? { strength: 8, dexterity: 5, defense: 8, speed: 5 }
        : customSpec.weaponType === 'naginata'
          ? { strength: 6, dexterity: 8, defense: 5, speed: 8 }
          : customSpec.weaponType === 'scythe'
            ? { strength: 7, dexterity: 6, defense: 7, speed: 6 }
            : { strength: 7, dexterity: 7, defense: 6, speed: 7 };
    return {
      id: 'custom',
      name: customSpec.name,
      katakana: customSpec.katakana,
      weapon: weaponLabel,
      weaponType: customSpec.weaponType,
      style: customSpec.styleSummary,
      styleTags: customSpec.styleSummary.split(' · '),
      superName: 'Custom Ink Overdrive',
      price: 0,
      stats: baseStats,
    };
  }
  return FIGHTER_ROSTER.find((f) => f.id === id) ?? FIGHTER_ROSTER[0];
}
