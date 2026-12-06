import { CustomFighterSpec, FighterId, FighterStats, WeaponArchetype } from './types';

export interface FighterProfile {
  id: FighterId;
  name: string;
  katakana: string;
  title: string;
  weapon: string;
  weaponType: WeaponArchetype;
  style: string;
  description: string;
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
    description: 'A disciplined wandering swordsman who cuts from a coiled 35-degree draw before an echo can ring.',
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
    description: 'Cloaked keeper of moonlit shrines who hooks foes from afar and drops guillotine arcs through stone.',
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
    description: 'Swift mountain shrine sentinel vaulting across storm winds with a crimson-tassel naginata.',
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
    description: 'Unmovable temple colossus whose iron stance shatters enemy guards in a single seismic odachi swing.',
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
    description: 'Floating phantom gambler commanding an orbiting razor deck to slice blind spots from impossible angles.',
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
    description: 'Fierce close-quarters striker channeling twin towering astral claw-hands of white-hot ink flame.',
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
    description: 'Cobalt-crested gunslinger pairing a massive hand-cannon with an offhand pistol for lethal gun-fu crossfires.',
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
    description: 'Low-slung foundry powerhouse hefting a riveted iron maul built to cave in armor and shatter terrain.',
    styleTags: ['Heavy Maul', 'Seismic Slam', 'Guard Breaker'],
    superName: 'Tectonic Anvil Drop',
    price: 280,
    isAddition: true,
    referenceSketch: '/assets/aistudio/image_bc10f5c8.png',
    stats: { strength: 10, dexterity: 4, defense: 8, speed: 4 },
  },
];

export interface FighterPhysicsProfile {
  gravityScale: number;
  fallGravityMult: number;
  apexGravityMult: number;
  jumpImpulse: number;
  shortHopCutFactor: number;
  doubleJumpImpulse: number;
  maxFallSpeed: number;
  fastFallSpeed: number;
  groundTraction: number;
  airAccelMult: number;
  maxRunMult: number;
  maxAirMult: number;
  weightFactor: number;
}

const FIGHTER_PHYSICS: Record<Exclude<FighterId, 'custom'>, FighterPhysicsProfile> = {
  kuroblade: {
    gravityScale: 0.98,
    fallGravityMult: 1.24,
    apexGravityMult: 0.76,
    jumpImpulse: -14.0,
    shortHopCutFactor: 0.56,
    doubleJumpImpulse: -12.6,
    maxFallSpeed: 15.2,
    fastFallSpeed: 20.6,
    groundTraction: 0.75,
    airAccelMult: 1.06,
    maxRunMult: 1.1,
    maxAirMult: 1.08,
    weightFactor: 0.96,
  },
  grimveil: {
    gravityScale: 0.88,
    fallGravityMult: 1.16,
    apexGravityMult: 0.72,
    jumpImpulse: -13.4,
    shortHopCutFactor: 0.58,
    doubleJumpImpulse: -12.4,
    maxFallSpeed: 14.0,
    fastFallSpeed: 19.2,
    groundTraction: 0.71,
    airAccelMult: 1.04,
    maxRunMult: 0.96,
    maxAirMult: 1.04,
    weightFactor: 1.04,
  },
  onikaze: {
    gravityScale: 0.92,
    fallGravityMult: 1.22,
    apexGravityMult: 0.74,
    jumpImpulse: -14.1,
    shortHopCutFactor: 0.54,
    doubleJumpImpulse: -12.9,
    maxFallSpeed: 14.6,
    fastFallSpeed: 20.2,
    groundTraction: 0.76,
    airAccelMult: 1.14,
    maxRunMult: 1.14,
    maxAirMult: 1.15,
    weightFactor: 0.93,
  },
  kagero: {
    gravityScale: 1.14,
    fallGravityMult: 1.28,
    apexGravityMult: 0.82,
    jumpImpulse: -14.3,
    shortHopCutFactor: 0.62,
    doubleJumpImpulse: -12.6,
    maxFallSpeed: 16.8,
    fastFallSpeed: 22.4,
    groundTraction: 0.8,
    airAccelMult: 0.86,
    maxRunMult: 0.88,
    maxAirMult: 0.88,
    weightFactor: 1.18,
  },
  kard: {
    gravityScale: 0.85,
    fallGravityMult: 1.15,
    apexGravityMult: 0.7,
    jumpImpulse: -13.3,
    shortHopCutFactor: 0.56,
    doubleJumpImpulse: -12.6,
    maxFallSpeed: 13.6,
    fastFallSpeed: 18.8,
    groundTraction: 0.74,
    airAccelMult: 1.16,
    maxRunMult: 1.08,
    maxAirMult: 1.14,
    weightFactor: 0.92,
  },
  ignis: {
    gravityScale: 1.03,
    fallGravityMult: 1.25,
    apexGravityMult: 0.76,
    jumpImpulse: -14.2,
    shortHopCutFactor: 0.56,
    doubleJumpImpulse: -12.8,
    maxFallSpeed: 15.6,
    fastFallSpeed: 21.2,
    groundTraction: 0.78,
    airAccelMult: 1.04,
    maxRunMult: 1.04,
    maxAirMult: 1.03,
    weightFactor: 1.04,
  },
  caliber: {
    gravityScale: 0.95,
    fallGravityMult: 1.22,
    apexGravityMult: 0.74,
    jumpImpulse: -13.8,
    shortHopCutFactor: 0.55,
    doubleJumpImpulse: -12.5,
    maxFallSpeed: 14.8,
    fastFallSpeed: 20.0,
    groundTraction: 0.75,
    airAccelMult: 1.08,
    maxRunMult: 1.05,
    maxAirMult: 1.06,
    weightFactor: 0.96,
  },
  sledge: {
    gravityScale: 1.16,
    fallGravityMult: 1.3,
    apexGravityMult: 0.84,
    jumpImpulse: -14.4,
    shortHopCutFactor: 0.62,
    doubleJumpImpulse: -12.6,
    maxFallSpeed: 17.2,
    fastFallSpeed: 22.8,
    groundTraction: 0.81,
    airAccelMult: 0.84,
    maxRunMult: 0.86,
    maxAirMult: 0.86,
    weightFactor: 1.22,
  },
};

function mapWeaponToRosterId(weaponType?: WeaponArchetype): Exclude<FighterId, 'custom'> {
  switch (weaponType) {
    case 'scythe':
      return 'grimveil';
    case 'naginata':
      return 'onikaze';
    case 'odachi':
      return 'kagero';
    case 'cards':
      return 'kard';
    case 'gauntlets':
      return 'ignis';
    case 'gun':
      return 'caliber';
    case 'sledge':
      return 'sledge';
    case 'sabre':
    default:
      return 'kuroblade';
  }
}

export function getFighterPhysicsProfile(
  id: FighterId,
  customSpec?: CustomFighterSpec | null
): FighterPhysicsProfile {
  if (id === 'custom') {
    const base = FIGHTER_PHYSICS[mapWeaponToRosterId(customSpec?.weaponType)];
    if (!customSpec) return base;
    const bulkScale = Math.max(0.85, Math.min(1.2, customSpec.limbBulkScale ?? 1));
    return {
      ...base,
      weightFactor: Number((base.weightFactor * (0.85 + (bulkScale - 0.85) * 0.65)).toFixed(3)),
    };
  }
  return FIGHTER_PHYSICS[id];
}

export function getFighterProfile(id: FighterId, customSpec?: CustomFighterSpec | null): FighterProfile {
  if (id === 'custom' && customSpec) {
    const template = FIGHTER_ROSTER.find((f) => f.id === mapWeaponToRosterId(customSpec.weaponType)) ?? FIGHTER_ROSTER[0];
    const weaponLabels: Record<WeaponArchetype, string> = {
      sabre: 'Custom Ink Sabre',
      scythe: 'Custom Crescent Scythe',
      naginata: 'Custom Gale Naginata',
      odachi: 'Custom Heavy Odachi',
      cards: 'Custom Razor Tarot Deck',
      gauntlets: 'Custom Flame Gauntlets',
      gun: 'Custom Twin Ink Pistols',
      sledge: 'Custom Sumi Sledgehammer',
    };
    return {
      id: 'custom',
      name: customSpec.name,
      katakana: customSpec.katakana,
      title: 'Custom Sketch Ronin',
      weapon: weaponLabels[customSpec.weaponType] ?? 'Custom Ink Sabre',
      weaponType: customSpec.weaponType,
      style: customSpec.styleSummary || template.style,
      description: 'Custom hand-inked duelist calibrated in stance, mass, and signature weapon balance.',
      styleTags: customSpec.styleSummary ? customSpec.styleSummary.split(' · ').filter(Boolean) : template.styleTags,
      superName: template.superName,
      price: 0,
      stats: { ...template.stats },
    };
  }
  return FIGHTER_ROSTER.find((f) => f.id === id) ?? FIGHTER_ROSTER[0];
}
