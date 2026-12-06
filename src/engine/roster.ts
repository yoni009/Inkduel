import { CustomFighterSpec, FighterId, FighterStats, WeaponArchetype } from './types';

export interface FighterProfile {
  id: FighterId;
  name: string;
  katakana: string;
  title: string;
  weapon: string;
  weaponType: WeaponArchetype;
  style: string;
  styleTags: string[];
  superName: string;
  price: number;
  isAddition?: boolean;
  referenceSketch?: string;
  stats: FighterStats;
}

export const FIGHTER_ROSTER: FighterProfile[] = [
  {
    id: 'kuroblade',
    name: 'KUROBLADE',
    katakana: 'クロブレイド',
    title: 'Shadow Iaido Duelist',
    weapon: 'Curved Ink Sabre',
    weaponType: 'sabre',
    style: 'Low-stance iai dash lunges, 3-hit razor strings, 360° whirlwind draw',
    styleTags: ['Agile Iaido', '35° Crouch', 'Curved Sabre'],
    superName: 'Crimson Iaido Blitz',
    price: 0,
    stats: { strength: 6, dexterity: 8, defense: 5, speed: 8 },
  },
  {
    id: 'grimveil',
    name: 'GRIMVEIL',
    katakana: 'グリムヴェイル',
    title: 'Moonlit Crescent Reaper',
    weapon: 'Jagged Crescent Scythe',
    weaponType: 'scythe',
    style: 'Sweeping battle-scythe arcs, inward reaper snare, heavy guillotine cleave',
    styleTags: ['Reaper Reach', 'Pendulum Arc', 'Crescent Scythe'],
    superName: 'Abyssal Crescent Reap',
    price: 0,
    stats: { strength: 8, dexterity: 5, defense: 7, speed: 5 },
  },
  {
    id: 'onikaze',
    name: 'ONIKAZE',
    katakana: 'オニカゼ',
    title: 'Gale Temple Lancer',
    weapon: 'Crimson-Tassel Naginata',
    weaponType: 'naginata',
    style: 'Long-reach polearm pokes, agile crane vault kicks, gale vortex spins',
    styleTags: ['Gale Lancer', 'Long Thrust', 'Tassel Naginata'],
    superName: 'Tempest Pike Barrage',
    price: 150,
    stats: { strength: 5, dexterity: 9, defense: 5, speed: 9 },
  },
  {
    id: 'kagero',
    name: 'KAGERO',
    katakana: 'カゲロウ',
    title: 'Iron Shrine Titan',
    weapon: 'Heavy Ink Odachi',
    weaponType: 'odachi',
    style: 'Wide sumo-warrior footing, high-impact greatsword cleaves, shield-crushing blows',
    styleTags: ['Sumo Titan', 'Guard Crush', 'Heavy Odachi'],
    superName: 'Earthshatter Odachi',
    price: 250,
    stats: { strength: 9, dexterity: 4, defense: 9, speed: 4 },
  },
  {
    id: 'kard',
    name: 'KARD',
    katakana: 'カルド',
    title: 'Phantom Deck Tactician',
    weapon: 'Orbiting Ink Tarot Deck',
    weaponType: 'cards',
    style: 'Floating razor playing-card volleys, acrobatic spade slices, trickster mid-air traps',
    styleTags: ['Card Trickster', 'Orbiting Arcana', 'Razor Deck'],
    superName: 'Royal Flush Guillotine',
    price: 120,
    isAddition: true,
    referenceSketch: '/assets/aistudio/image_407b78d2.png',
    stats: { strength: 6, dexterity: 9, defense: 5, speed: 8 },
  },
  {
    id: 'ignis',
    name: 'IGNIS',
    katakana: 'イグニス',
    title: 'Cinder Palm Brawler',
    weapon: 'Spectral Flame Gauntlets',
    weaponType: 'gauntlets',
    style: 'Twin colossal astral fire-hands, blazing greave kicks, explosive palm uppercuts',
    styleTags: ['Astral Fists', 'Flame Greaves', 'Burst Rush'],
    superName: 'Twin Inferno Clap',
    price: 180,
    isAddition: true,
    referenceSketch: '/assets/aistudio/image_4d86a868.png',
    stats: { strength: 8, dexterity: 7, defense: 6, speed: 7 },
  },
  {
    id: 'caliber',
    name: 'CROSSFIRE',
    katakana: 'クロスファイア',
    title: 'Azure Twin-Gun Marksman',
    weapon: 'Twin Azure Ink Pistols',
    weaponType: 'gun',
    style: 'Oversized azure hand-cannon paired with offhand black pistol, gun-fu CQC, deadeye crossfire volleys',
    styleTags: ['Twin Pistols', 'Blue Flame', 'Deadeye Volley'],
    superName: 'Crossfire Deadeye Volley',
    price: 200,
    isAddition: true,
    referenceSketch: '/assets/aistudio/image_dadfe6d8.png',
    stats: { strength: 7, dexterity: 8, defense: 5, speed: 7 },
  },
  {
    id: 'sledge',
    name: 'SLEDGE',
    katakana: 'スレッジ',
    title: 'Foundry Ironbreaker',
    weapon: 'Colossal Sumi Sledgehammer',
    weaponType: 'sledge',
    style: 'Massive two-handed maul arcs, ground-splitting slams, relentless forward crush',
    styleTags: ['Heavy Maul', 'Seismic Slam', 'Guard Breaker'],
    superName: 'Tectonic Anvil Drop',
    price: 280,
    isAddition: true,
    referenceSketch: '/assets/aistudio/image_bc10f5c8.png',
    stats: { strength: 10, dexterity: 4, defense: 8, speed: 4 },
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
      title: 'Custom Sketch Ronin',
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
