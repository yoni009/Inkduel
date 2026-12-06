import { StageDefinition, StageId } from './types';

import stage01OldTokyo from '../assets/images/stage_01_old_tokyo_1796549014273.jpg';
import stage02ShrineStairs from '../assets/images/stage_02_shrine_stairs_1796549016529.jpg';
import stage03AbandonedDojo from '../assets/images/stage_03_abandoned_dojo_1796549018506.jpg';
import stage04MoonlitShrine from '../assets/images/stage_04_moonlit_shrine_1796549021005.jpg';
import stage05KyotoMarket from '../assets/images/stage_05_kyoto_market_1796549019931.jpg';
import stage06BambooForest from '../assets/images/stage_06_bamboo_forest_1796549020489.jpg';
import stage07RainyTokyo from '../assets/images/stage_rainy_tokyo_1796550231715.jpg';
import stage08MountainTemple from '../assets/images/stage_mountain_temple_1796550233205.jpg';
import stage09TrainStation from '../assets/images/stage_train_station_1796550234443.jpg';
import stage10AutumnCourtyard from '../assets/images/stage_autumn_courtyard_1796550234104.jpg';
import stage11SnowShrine from '../assets/images/stage_snow_shrine_1796550236833.jpg';
import stage12Rooftops from '../assets/images/stage_japanese_rooftops_1796550238193.jpg';
import stage13Riverside from '../assets/images/stage_riverside_district_1796550417572.jpg';
import stage14AncientCastle from '../assets/images/stage_ancient_castle_1796550418376.jpg';
import stage15InkGarden from '../assets/images/stage_ink_garden_1796550418127.jpg';

export const STAGE_CATALOG: StageDefinition[] = [
  {
    id: 'old-tokyo',
    number: '01',
    name: 'Old Tokyo — Narrow Street',
    jpName: '旧東京・路地裏',
    description: 'Timber machiya houses, concrete garden walls, utility poles, and crisscrossing overhead power lines opening onto a paved stone street.',
    visualIdentity: 'Pen-and-ink neighborhood perspective with crisp midday cross-hatched eaves',
    weather: 'petals',
    accentColor: '#C8232C',
    backdropUrl: stage01OldTokyo,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/old-tokyo/',
    generationPrompt:
      'Black-and-white Japanese manga street illustration with wooden homes, utility poles, overhead wires, flat paved combat road in foreground, open airy sky.',
  },
  {
    id: 'shrine-stairs',
    number: '02',
    name: 'The Shrine Stairs',
    jpName: '神社の大階段',
    description: 'Monumental stone stairway rising toward a sacred torii summit, flanked by festival lanterns, steel handrails, and ancient trees.',
    visualIdentity: 'Steep upward manga perspective with bright paper courtyard ground',
    weather: 'petals',
    accentColor: '#C8232C',
    backdropUrl: stage02ShrineStairs,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/shrine-stairs/',
    generationPrompt:
      'Black-and-white Japanese manga illustration of massive shrine stairs, flanking stone lanterns, hanging festival lanterns, iron railings, open stone combat terrace.',
  },
  {
    id: 'abandoned-dojo',
    number: '03',
    name: 'Abandoned Dojo',
    jpName: '廃墟の道場',
    description: 'A forgotten martial hall with torn shoji screens, weathered timber pillars, moss-lined flagstones, and creeping courtyard vines.',
    visualIdentity: 'Dramatic woodgrain hatching and shattered shoji silhouettes',
    weather: 'mist',
    accentColor: '#B45309',
    backdropUrl: stage03AbandonedDojo,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/abandoned-dojo/',
    generationPrompt:
      'Black-and-white Japanese manga dojo courtyard with damaged wooden walls, torn shoji doors, kawara roofs, flat cracked stone arena floor.',
  },
  {
    id: 'moonlit-shrine',
    number: '04',
    name: 'Moonlit Shrine',
    jpName: '月夜の社',
    description: 'High hillside sanctuary beneath a towering crimson-haloed full moon, framed by ancient gnarled pines and stone lanterns.',
    visualIdentity: 'Signature Ink Duel high-contrast nocturnal sumi wash with subtle red rim',
    weather: 'embers',
    accentColor: '#C8232C',
    backdropUrl: stage04MoonlitShrine,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/moonlit-shrine/',
    generationPrompt:
      'Black-and-white Japanese manga night shrine terrace beneath giant moon with drifting ink clouds and pines.',
  },
  {
    id: 'kyoto-market',
    number: '05',
    name: 'Kyoto Market',
    jpName: '京都・商いの通り',
    description: 'Traditional wooden merchant storefronts with lattice screens and unlit paper lanterns bordering a spacious cobblestone battle lane.',
    visualIdentity: 'Dense wooden latticework and rhythmic kawara roof lines',
    weather: 'petals',
    accentColor: '#C8232C',
    backdropUrl: stage05KyotoMarket,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/kyoto-market/',
    generationPrompt:
      'Black-and-white manga Kyoto shopping alley with lattice storefronts, hanging lanterns, open cobblestone plaza.',
  },
  {
    id: 'bamboo-forest',
    number: '06',
    name: 'Bamboo Forest',
    jpName: '霧の竹林',
    description: 'Towering bamboo groves parting to reveal misty distant mountain peaks and a quiet stone bridge terrace in the clearing.',
    visualIdentity: 'Vertical ink stalk rhythm framing an open paper-white mountain center',
    weather: 'bamboo',
    accentColor: '#1E40AF',
    backdropUrl: stage06BambooForest,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/bamboo-forest/',
    generationPrompt:
      'Black-and-white manga towering bamboo forest opening onto misty peaks with stone lanterns and flat stone bridge floor.',
  },
  {
    id: 'rainy-tokyo',
    number: '07',
    name: 'Rainy Tokyo',
    jpName: '雨夜の東京',
    description: 'Slick midnight asphalt reflecting storefront awnings and utility poles under driving black-ink rain streaks.',
    visualIdentity: 'Slanted G-pen rain sheets and wet street reflections',
    weather: 'rain',
    accentColor: '#1E40AF',
    backdropUrl: stage07RainyTokyo,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/rainy-tokyo/',
    generationPrompt:
      'Black-and-white Japanese manga street during heavy rain, slick reflective pavement combat floor, wooden storefronts, utility poles, dramatic rain hatching, zero characters/text.',
  },
  {
    id: 'mountain-temple',
    number: '08',
    name: 'Mountain Temple',
    jpName: '霊山の古刹',
    description: 'Cliffside sanctuary overlooking billowing valley clouds and layered jagged peaks in deep atmospheric perspective.',
    visualIdentity: 'Elevated cliffstone terrace and sweeping panoramic ridges',
    weather: 'mist',
    accentColor: '#0D0D0F',
    backdropUrl: stage08MountainTemple,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/mountain-temple/',
    generationPrompt:
      'Black-and-white Japanese manga cliffside temple terrace overlooking vast mountain peaks and drifting valley clouds, fine ink hatching, zero characters/text.',
  },
  {
    id: 'train-station',
    number: '09',
    name: 'Abandoned Train Station',
    jpName: '廃駅ホーム',
    description: 'A quiet rural timber platform overgrown with weeds beside rusted rails, overhead catenary wires, and hazy countryside.',
    visualIdentity: 'Long horizontal rail perspective with crisp station canopy beams',
    weather: 'leaves',
    accentColor: '#B45309',
    backdropUrl: stage09TrainStation,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/train-station/',
    generationPrompt:
      'Black-and-white Japanese manga abandoned wooden railway platform, overhead cables, rusted tracks below edge, open concrete platform foreground, zero characters/text.',
  },
  {
    id: 'autumn-courtyard',
    number: '10',
    name: 'Autumn Courtyard',
    jpName: '紅葉の中庭',
    description: 'Stone garden paths scattered with fallen maple leaves between engawa verandas and carved timber gates.',
    visualIdentity: 'Delicate maple leaf silhouettes over warm textured paper stones',
    weather: 'leaves',
    accentColor: '#C8232C',
    backdropUrl: stage10AutumnCourtyard,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/autumn-courtyard/',
    generationPrompt:
      'Black-and-white Japanese manga courtyard filled with maple trees, drifting leaves, open stone garden path, wooden veranda buildings on sides, zero characters/text.',
  },
  {
    id: 'snow-shrine',
    number: '11',
    name: 'Snowfall Shrine',
    jpName: '雪化粧の拝殿',
    description: 'Silent cedar forest and heavy snowdrifts blanketing sacred roofs under soft, hushed paper-white snowfall.',
    visualIdentity: 'Negative-space white snowcaps contrasting crisp ink shadows',
    weather: 'snow',
    accentColor: '#3B82F6',
    backdropUrl: stage11SnowShrine,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/snow-shrine/',
    generationPrompt:
      'Black-and-white Japanese manga shrine during heavy snowfall, thick snow-covered kawara roofs and cedars, wide snow-dusted stone courtyard floor, zero characters/text.',
  },
  {
    id: 'rooftops',
    number: '12',
    name: 'Japanese Rooftops',
    jpName: '瓦屋根の連なり',
    description: 'High above the town across interlocking kawara-tiled ridges, water towers, utility wires, and sprawling skyline.',
    visualIdentity: 'Elevated diagonal roof-tile grid with sprawling urban horizon',
    weather: 'petals',
    accentColor: '#C8232C',
    backdropUrl: stage12Rooftops,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/rooftops/',
    generationPrompt:
      'Black-and-white Japanese manga rooftop arena, flat tiled ridge combat deck in foreground, overlapping traditional roofs, distant Tokyo skyline and power lines, zero characters/text.',
  },
  {
    id: 'riverside',
    number: '13',
    name: 'Riverside District',
    jpName: '川沿いの町並み',
    description: 'Stone canal promenade with an arched timber footbridge, riverside townhouses, and calm ink water reflections.',
    visualIdentity: 'Rippling horizontal water hatching and arched bridge silhouette',
    weather: 'mist',
    accentColor: '#1E40AF',
    backdropUrl: stage13Riverside,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/riverside/',
    generationPrompt:
      'Black-and-white Japanese manga riverside promenade, flat stone quay foreground, arched wooden bridge, traditional riverside houses, ink water reflections, zero characters/text.',
  },
  {
    id: 'ancient-castle',
    number: '14',
    name: 'Ancient Castle',
    jpName: '古城の石垣',
    description: 'Towering multi-tiered keep overlooking battered fortress walls, pine-clad ramparts, and jagged mountain passes.',
    visualIdentity: 'Monumental stone-wall masonry and commanding tenshu silhouette',
    weather: 'embers',
    accentColor: '#C8232C',
    backdropUrl: stage14AncientCastle,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/ancient-castle/',
    generationPrompt:
      'Black-and-white Japanese manga castle courtyard, towering stone fortress walls, majestic multi-tiered Japanese castle keep in background, flat courtyard floor, zero characters/text.',
  },
  {
    id: 'ink-garden',
    number: '15',
    name: 'The Ink Garden',
    jpName: '墨の庭園',
    description: 'A surreal monochrome sanctuary of twisted black pines, weathered guardian statues, and a mirror-calm koi pond.',
    visualIdentity: 'Pure sumi-e contrast with calm reflective pond & twisted pine',
    weather: 'mist',
    accentColor: '#0D0D0F',
    backdropUrl: stage15InkGarden,
    assetStatus: 'ready',
    assetDirectory: 'public/assets/backgrounds/ink-garden/',
    generationPrompt:
      'Black-and-white Japanese manga zen garden, weathered stone statues, twisted pine trees, reflective pond in background, open flat stone bridge arena foreground, zero characters/text.',
  },
];

export function getStageById(id: StageId): StageDefinition {
  return STAGE_CATALOG.find((s) => s.id === id) ?? STAGE_CATALOG[3]; // default Moonlit Shrine
}

export function getReadyStages(): StageDefinition[] {
  return STAGE_CATALOG.filter((s) => s.assetStatus === 'ready' && !!s.backdropUrl);
}
