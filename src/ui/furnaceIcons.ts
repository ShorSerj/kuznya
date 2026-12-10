// Pixel icons of the furnace line in «Дерево мастерства» (game/treeFurnaces.ts): clay shafts,
// the water wheel, the blast furnace. Drawn like the other tree icons, 10x10.

import type { Icon } from './PixelIcon';

const O = '#1a1410';
const CLAY = { o: O, c: '#8a5a3c', l: '#a8724c', d: '#5e3c28', f: '#ff8a3d', y: '#ffd08a' };

/** A low clay shaft furnace with the glow at its tap hole. */
export const FURNACE: Icon = {
  pal: CLAY,
  rows: ['...oooo...', '...oddo...', '..olccdo..', '..olccdo..', '.olcccddo.', '.olcccddo.', '.olcffcdo.', 'olccyfccdo', 'oooooooooo', '..........'],
};

/** A tall shaft (stückofen, blauofen). */
export const SHAFT: Icon = {
  pal: CLAY,
  rows: ['...oooo...', '...oddo...', '...olcdo..', '..olccdo..', '..olccdo..', '..olccdo..', '.olcccddo.', '.olcffcdo.', 'olccyfccdo', 'oooooooooo'],
};

/** A stone blast furnace with flame over its throat. */
export const BLAST: Icon = {
  pal: { o: O, s: '#7d756c', l: '#9a9188', d: '#48423d', f: '#ff8a3d', y: '#ffd08a' },
  rows: ['....yf....', '...oyfo...', '...olsdo..', '..olssdo..', '..olssdo..', '.olsssddo.', '.olsssddo.', 'olssffssdo', 'olsfyyfsdo', 'oooooooooo'],
};

/** A water wheel over the stream: it works the bellows. */
export const WATERWHEEL: Icon = {
  pal: { o: O, w: '#8a5a32', b: '#4f7590' },
  rows: ['...oooo...', '..owwwwo..', '.ow.ow.wo.', 'ow..ow..wo', 'owoooooowo', 'ow..ow..wo', '.ow.ow.wo.', '..owwwwo..', 'bbboooobbb', 'bbbbbbbbbb'],
};
