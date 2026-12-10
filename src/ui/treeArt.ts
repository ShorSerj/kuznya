// Pictures of the «Дерево мастерства» nodes: a small one on the node and a big one
// in the info card. Stations and people are our own 3D models rendered once
// (stationThumbs.ts); the rest are pixel icons drawn here or borrowed from goods.

import type { ItemId, StationKind } from '../game/data';
import { SHIRT_ENGINEER, SHIRT_HELPER, SHIRT_PLAYER } from '../scene3d/palette';
import { BLAST, FURNACE, SHAFT, WATERWHEEL } from './furnaceIcons';
import { MATERIAL_ICONS } from './materialIcons';
import { ITEM_ICONS, PORTRAITS } from './orderArt';
import type { Icon } from './PixelIcon';
import { ICONS as RES_ICONS } from './ResourceBar';
import { smithFull, smithPortrait, stationShot, stationThumb } from './stationThumbs';
import { TOP_ICONS } from './topIcons';
import { WORK_ICONS } from './workerIcons';

const O = '#1a1410';

/** An ingot in other colours: iron and steel. */
const ingot = (c: string, h: string, d: string): Icon => ({ ...MATERIAL_ICONS.copper_ingot, pal: { o: O, c, h, d } });

const OIL: Icon = {
  pal: { o: O, c: '#7a5a3a', h: '#a07a50', d: '#4e3622', y: '#d9b44a' },
  rows: [
    '..........',
    '...oooo...',
    '...oddo...',
    '..oooooo..',
    '.ohhcccdo.',
    'ohcccccddo',
    'ohcyyyycdo',
    'ohcccccddo',
    '.ooccccdo.',
    '..oooooo..',
  ],
};

const MOLD: Icon = {
  pal: { o: O, s: '#8a8178', l: '#aaa096', d: '#5e5750', b: '#e0a45a' },
  rows: [
    '..........',
    '..........',
    'oooooooooo',
    'olllllllo.',
    'osbbbbbbso',
    'osssbbsssd',
    'osssbbsssd',
    'osssssssso',
    'oddddddddo',
    'oooooooooo',
  ],
};

const PICK: Icon = {
  pal: { o: O, m: '#9aa3a8', h: '#c9d0d4', w: '#8a5a32' },
  rows: [
    '..........',
    '.oooooo...',
    'ohhmmmmoo.',
    '.oo.ow.omo',
    '....ow..oo',
    '...ow.....',
    '..ow......',
    '.ow.......',
    'ow........',
    'o.........',
  ],
};

const WHEEL: Icon = {
  pal: { o: O, s: '#9a948c', l: '#c4beb4', d: '#6a645c', w: '#8a5a32' },
  rows: [
    '...oooo...',
    '..ollsso..',
    '.olssssdo.',
    '.olsswsdo.',
    '.osswwsdo.',
    '.osssssdo.',
    '..osssdo..',
    '...oooo...',
    '.owwwwwwo.',
    'oooooooooo',
  ],
};

const STAIRS: Icon = {
  pal: { o: O, w: '#8a5a32', l: '#b07a48' },
  rows: [
    '.......ooo',
    '.......olo',
    '.....ooowo',
    '.....olwwo',
    '...ooowwwo',
    '...olwwwwo',
    '.ooowwwwwo',
    '.olwwwwwwo',
    'oowwwwwwwo',
    'oooooooooo',
  ],
};

const SHIRT_SCHOLAR = '#3f5a73';
const SHIRT_HIRE = '#6b3f5a';

/** A node's picture: a rendered image or a pixel icon. */
export type Art = { img: string } | { icon: Icon };

type Pic = { station: StationKind; item?: ItemId; bellows?: boolean } | { smith: string } | { icon: Icon };

const PICS: Record<string, Pic> = {
  smithy: { station: 'anvil' },
  barrel: { station: 'barrel' },
  iron: { icon: ingot('#6f7377', '#9aa0a5', '#44484c') },
  steel: { icon: ingot('#9fb0bd', '#d4e0e8', '#66727c') },
  oil: { icon: OIL },
  forging: { icon: ITEM_ICONS.horseshoe! },
  knife: { icon: ITEM_ICONS.knife! },
  axe: { icon: ITEM_ICONS.axe! },
  casting: { icon: MOLD },
  copper: { station: 'smelter' },
  bellows: { station: 'forge', bellows: true },
  bronze: { icon: ITEM_ICONS.bronze_ingot! },
  bellows2: { station: 'forge', bellows: true },
  drafting: { station: 'drafting' },
  scientist: { smith: SHIRT_SCHOLAR },
  orders: { icon: PORTRAITS[0] },
  showcase: { station: 'showcase' },
  cashier: { icon: RES_ICONS.coins },
  routes: { icon: WORK_ICONS.routes },
  storage: { station: 'bin', item: 'copper_ingot' },
  chest: { station: 'chest' },
  storage2: { station: 'bin', item: 'wood' },
  workers: { smith: SHIRT_PLAYER },
  hiring4: { smith: SHIRT_HIRE },
  whetstone: { icon: WHEEL },
  floor2: { icon: STAIRS },
  rest: { station: 'bench' },
  helpers: { smith: SHIRT_HELPER },
  engineers: { smith: SHIRT_ENGINEER },
  miner: { icon: PICK },
  lumber: { icon: MATERIAL_ICONS.wood },
  // the furnace line (game/treeFurnaces.ts)
  lining: { station: 'smelter' },
  bloomery: { icon: FURNACE },
  slag: { icon: FURNACE },
  treadle: { station: 'smelter', bellows: true },
  waterwheel: { icon: WATERWHEEL },
  catalan: { icon: FURNACE },
  stuckofen: { icon: SHAFT },
  blauofen: { icon: SHAFT },
  blast: { icon: BLAST },
  finery: { icon: ingot('#6f7377', '#9aa0a5', '#44484c') },
  hotblast: { icon: BLAST },
  coke: { icon: MATERIAL_ICONS.coal },
};

const FALLBACK: Icon = TOP_ICONS.idea;

/** The small picture on the node. */
export function nodeArt(id: string): Art {
  const p = PICS[id];
  if (!p) return { icon: FALLBACK };
  if ('station' in p) return { img: stationThumb(p.station, p.item, p.bellows) };
  if ('smith' in p) return { img: smithPortrait(p.smith, p.smith === SHIRT_HELPER) };
  return { icon: p.icon };
}

/** The big picture of the info card. */
export function nodeShot(id: string): Art {
  const p = PICS[id];
  if (!p) return { icon: FALLBACK };
  if ('station' in p) return { img: stationShot(p.station, p.item, p.bellows) };
  if ('smith' in p) return { img: smithFull(p.smith, p.smith === SHIRT_HELPER) };
  return { icon: p.icon };
}
