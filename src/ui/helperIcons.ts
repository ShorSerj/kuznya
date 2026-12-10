// Pixel icons of a helper's chores (CHORES): the «Помощник» columns and his info card.

import type { Icon } from './PixelIcon';

const O = '#1a1410';
const SACK = { s: '#a08660', k: '#6e5a3c' };
const ANVIL = { m: '#9aa3a8', h: '#c9d0d4', d: '#5a6066' };

export const CHORE_ICONS: Record<'all' | 'items' | 'restock' | 'smelt', Icon> = {
  // a sack and a chest
  all: {
    pal: { o: O, ...SACK, w: '#8a5a32', b: '#5a3a20', g: '#c9a24a' },
    rows: [
      '..k.........',
      '...k........',
      '..ksso......',
      '.ossssso....',
      '.osssssowwww',
      '.osskssowbbw',
      '..sssssowggw',
      '..ooooo.wbbw',
      '........wwww',
      '............',
    ],
  },
  // a chest with a piece going in
  items: {
    pal: { o: O, w: '#8a5a32', b: '#5a3a20', g: '#c9a24a', m: '#c9d0d4' },
    rows: [
      '.....mm.....',
      '.....mm.....',
      '.....mm.....',
      '..oooooooo..',
      '..owwwwwwo..',
      '..obbbbbbo..',
      '..owwggwwo..',
      '..owwggwwo..',
      '..owwwwwwo..',
      '..oooooooo..',
    ],
  },
  // ingots on the way to the anvil
  restock: {
    pal: { o: O, c: '#c7743c', q: '#8f4f26', ...ANVIL },
    rows: [
      '............',
      '..cccc......',
      '.qqqqqq.....',
      '..cccc..o...',
      '.qqqqqq.oo..',
      '........ooo.',
      'hhhhhhh.oo..',
      '.mmmmmmmo...',
      '...mmd......',
      '..ddddd.....',
    ],
  },
  // a crucible over the fire
  smelt: {
    pal: { o: O, c: '#ffb050', r: '#c4482a', y: '#ffe48a', m: '#6c7177' },
    rows: [
      '............',
      '..o......o..',
      '..ommmmmmo..',
      '..omyyyymo..',
      '..ommmmmmo..',
      '...ommmmo...',
      '....oooo....',
      '..r.c..c.r..',
      '.rcrcyrcyrc.',
      '.rrrrrrrrrr.',
    ],
  },
};
