import {
  CosmeticCategory,
  CosmeticItem,
  GameSettings,
  PlayerCosmeticLoadout,
} from './types';

export const DEFAULT_COSMETIC_LOADOUT: PlayerCosmeticLoadout = {
  weaponSkin: 'standard',
  appearance: 'classic_washi',
  victoryPose: 'calm_guard',
  koEffect: 'ink_pillar',
  specialVfx: 'sumi_brush',
  emote: 'none',
  profile: 'wandering_blade',
};

export const DEFAULT_OWNED_COSMETICS: string[] = [
  'weapon:standard',
  'appearance:classic_washi',
  'pose:calm_guard',
  'ko:ink_pillar',
  'vfx:sumi_brush',
  'emote:none',
  'profile:wandering_blade',
];

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  masterVolume: 0.65,
  muted: false,
  screenShake: true,
  environmentalParticles: true,
  backgroundParallax: true,
  hitCallouts: true,
  controllerNavigation: true,
};

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // WEAPON SKINS
  {
    id: 'weapon:standard',
    category: 'weapon_skin',
    name: 'Forged Sumi Steel',
    jpLabel: '標準鍛造',
    description: 'Traditional hand-inked iron and cold-tempered edge.',
    price: 0,
    previewSwatch: '#181617',
    previewAccent: '#EFECE4',
  },
  {
    id: 'weapon:vermilion_lacquer',
    category: 'weapon_skin',
    name: 'Vermilion Lacquer Trim',
    jpLabel: '朱漆仕上げ',
    description: 'Crimson-lacquered hilt wraps and red edge highlights in battle.',
    price: 90,
    featured: true,
    previewSwatch: '#181617',
    previewAccent: '#C8232C',
  },
  {
    id: 'weapon:obsidian_gold',
    category: 'weapon_skin',
    name: 'Gilded Obsidian',
    jpLabel: '金箔黒鉄',
    description: 'Royal gold inlay spine and shimmering metallic gleam across strikes.',
    price: 140,
    previewSwatch: '#0D0D0F',
    previewAccent: '#F59E0B',
  },

  // APPEARANCES
  {
    id: 'appearance:classic_washi',
    category: 'appearance',
    name: 'Washi Paper Original',
    jpLabel: '和紙白墨',
    description: 'Classic warm off-white paper shading with stark sumi ink boots.',
    price: 0,
    previewSwatch: '#EFEAE0',
    previewAccent: '#0D0D0F',
  },
  {
    id: 'appearance:midnight_sumi',
    category: 'appearance',
    name: 'Midnight Sumi Eclipse',
    jpLabel: '漆黒影衣',
    description: 'Full charcoal shadow wash silhouette with high-contrast silver rim.',
    price: 110,
    featured: true,
    previewSwatch: '#1D1B1A',
    previewAccent: '#93C5FD',
  },
  {
    id: 'appearance:scarlet_ronin',
    category: 'appearance',
    name: 'Scarlet Ronin Band',
    jpLabel: '緋色帯',
    description: 'Deep vermilion waist sash, headband, and flowing scarf accent.',
    price: 130,
    previewSwatch: '#EFEAE0',
    previewAccent: '#C8232C',
  },

  // VICTORY POSES
  {
    id: 'pose:calm_guard',
    category: 'victory_pose',
    name: 'Composed Combat Stance',
    jpLabel: '残心',
    description: 'Classic disciplined post-duel weapon readiness.',
    price: 0,
    previewSwatch: '#0D0D0F',
    previewAccent: '#EFECE4',
  },
  {
    id: 'pose:blade_salute',
    category: 'victory_pose',
    name: 'Skyward Blade Salute',
    jpLabel: '勝鬨の一礼',
    description: 'Raises signature weapon upright in dramatic victory salute.',
    price: 85,
    previewSwatch: '#0D0D0F',
    previewAccent: '#C8232C',
  },
  {
    id: 'pose:meditation_kneel',
    category: 'victory_pose',
    name: 'Low Temple Kneel',
    jpLabel: '静寂蹲踞',
    description: 'Drops into a calm low stance after sealing the match.',
    price: 100,
    previewSwatch: '#0D0D0F',
    previewAccent: '#F59E0B',
  },

  // KO EFFECTS
  {
    id: 'ko:ink_pillar',
    category: 'ko_effect',
    name: 'Sumi Blast Pillar',
    jpLabel: '墨柱',
    description: 'Piercing crimson-and-ink shock beam on blast-zone ringouts.',
    price: 0,
    previewSwatch: '#0D0D0F',
    previewAccent: '#C8232C',
  },
  {
    id: 'ko:sakura_tempest',
    category: 'ko_effect',
    name: 'Crimson Petal Tempest',
    jpLabel: '桜嵐撃破',
    description: 'Explodes blast-zone ringouts in sweeping vermilion ink & petals.',
    price: 120,
    featured: true,
    previewSwatch: '#C8232C',
    previewAccent: '#FDE68A',
  },
  {
    id: 'ko:shatter_seal',
    category: 'ko_effect',
    name: 'Shattered Seal Stamp',
    jpLabel: '破印爆散',
    description: 'Fires twin fracture rings and glowing hanko spark bursts on KO.',
    price: 160,
    previewSwatch: '#1E40AF',
    previewAccent: '#F59E0B',
  },

  // SPECIAL VFX
  {
    id: 'vfx:sumi_brush',
    category: 'special_vfx',
    name: 'Calligraphy Ink Arc',
    jpLabel: '筆致軌跡',
    description: 'Tapered black sumi brush smear with traditional crimson edge.',
    price: 0,
    previewSwatch: '#0D0D0F',
    previewAccent: '#C8232C',
  },
  {
    id: 'vfx:gold_leaf_arc',
    category: 'special_vfx',
    name: 'Gold-Leaf Brushstroke',
    jpLabel: '金箔筆閃',
    description: 'Infuses weapon smear trails and heavy sparks with radiant gold.',
    price: 150,
    featured: true,
    previewSwatch: '#0D0D0F',
    previewAccent: '#F59E0B',
  },
  {
    id: 'vfx:blood_moon_flare',
    category: 'special_vfx',
    name: 'Blood Moon Eclipse Flare',
    jpLabel: '紅月閃光',
    description: 'Saturated crimson-violet super trail and intense spark burst.',
    price: 180,
    previewSwatch: '#7F1D1D',
    previewAccent: '#EF4444',
  },

  // EMOTES
  {
    id: 'emote:none',
    category: 'emote',
    name: 'Silent Bow',
    jpLabel: '無言',
    description: 'Subtle ready nod without callout stamp (Press T in battle).',
    price: 0,
    previewSwatch: '#575047',
    previewAccent: '#EFECE4',
  },
  {
    id: 'emote:osu_stamp',
    category: 'emote',
    name: 'Osu! Respect Stamp',
    jpLabel: '押忍！',
    description: 'Triggers a stylized "OSU! 押忍" ink brush stamp burst in combat & lobby.',
    price: 60,
    previewSwatch: '#0D0D0F',
    previewAccent: '#C8232C',
  },
  {
    id: 'emote:draw_challenge',
    category: 'emote',
    name: 'Come Forth! Stamp',
    jpLabel: '抜刀！',
    description: 'Triggers a fiery "COME FORTH! 抜刀" manga callout burst (Press T).',
    price: 75,
    previewSwatch: '#0D0D0F',
    previewAccent: '#F59E0B',
  },

  // PROFILE CUSTOMIZATION
  {
    id: 'profile:wandering_blade',
    category: 'profile',
    name: 'Wandering Duelist',
    jpLabel: '流浪の剣士',
    description: 'Minimal charcoal name plaque in lobby and victory screens.',
    price: 0,
    previewSwatch: '#EFECE4',
    previewAccent: '#0D0D0F',
  },
  {
    id: 'profile:shogunate_seal',
    category: 'profile',
    name: 'Crimson Hanko Seal',
    jpLabel: '朱印将軍',
    description: 'Adds traditional stamped red hanko insignia to your fighter card.',
    price: 70,
    previewSwatch: '#FAF7F0',
    previewAccent: '#C8232C',
  },
  {
    id: 'profile:phantom_inksmith',
    category: 'profile',
    name: 'Grand Inkmaster Frame',
    jpLabel: '墨匠大師',
    description: 'Gold-bordered master banner on profile header and match victory.',
    price: 95,
    previewSwatch: '#0D0D0F',
    previewAccent: '#F59E0B',
  },
];

export const COSMETIC_CATEGORY_LABELS: Record<CosmeticCategory, string> = {
  weapon_skin: 'Weapon Skins',
  appearance: 'Appearances',
  victory_pose: 'Victory Poses',
  ko_effect: 'KO Effects',
  special_vfx: 'Special VFX',
  emote: 'Emotes',
  profile: 'Profile Banners',
};

export function applyCosmeticToLoadout(
  loadout: PlayerCosmeticLoadout,
  item: CosmeticItem
): PlayerCosmeticLoadout {
  const shortId = item.id.split(':')[1];
  switch (item.category) {
    case 'weapon_skin':
      return { ...loadout, weaponSkin: shortId as PlayerCosmeticLoadout['weaponSkin'] };
    case 'appearance':
      return { ...loadout, appearance: shortId as PlayerCosmeticLoadout['appearance'] };
    case 'victory_pose':
      return { ...loadout, victoryPose: shortId as PlayerCosmeticLoadout['victoryPose'] };
    case 'ko_effect':
      return { ...loadout, koEffect: shortId as PlayerCosmeticLoadout['koEffect'] };
    case 'special_vfx':
      return { ...loadout, specialVfx: shortId as PlayerCosmeticLoadout['specialVfx'] };
    case 'emote':
      return { ...loadout, emote: shortId as PlayerCosmeticLoadout['emote'] };
    case 'profile':
      return { ...loadout, profile: shortId as PlayerCosmeticLoadout['profile'] };
  }
}

export function isCosmeticEquipped(loadout: PlayerCosmeticLoadout, item: CosmeticItem): boolean {
  const shortId = item.id.split(':')[1];
  switch (item.category) {
    case 'weapon_skin':
      return loadout.weaponSkin === shortId;
    case 'appearance':
      return loadout.appearance === shortId;
    case 'victory_pose':
      return loadout.victoryPose === shortId;
    case 'ko_effect':
      return loadout.koEffect === shortId;
    case 'special_vfx':
      return loadout.specialVfx === shortId;
    case 'emote':
      return loadout.emote === shortId;
    case 'profile':
      return loadout.profile === shortId;
  }
}
