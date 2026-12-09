// Pixel icons of the «Работники» window: the dock button (a bearded smith), the three stats
// and the specialty badges. Pure data, drawn by PixelIcon.

import type { StatId } from '../game/state';
import type { Icon } from './PixelIcon';

const O = '#1a1410';

/** Dock button: a smith's head with a beard and an apron strap. */
export const WORKER_ICON: Icon = {
  pal: { o: O, h: '#4a2f1e', s: '#d9b38c', d: '#b48a66', b: '#6b4a2b', e: '#1a1410', a: '#8a6a44' },
  rows: [
    '...oooooo...',
    '..ohhhhhho..',
    '..ohsssssho.',
    '..osesseso..',
    '..ossddsso..',
    '..obbsssbo..',
    '..obbbbbbo..',
    '...obbbbo...',
    '.oooobboooo.',
    'oaaaaooaaaao',
    'oaaaoaaoaaao',
    'oaaaoaaoaaao',
  ],
};

export const STAT_ICONS: Record<StatId, Icon> = {
  // a walking man
  speed: {
    pal: { o: '#2e241b' },
    rows: [
      '....oo....',
      '....oo....',
      '...ooo....',
      '..o.oo.o..',
      '.o..oooo..',
      '....oo....',
      '...o.o....',
      '..o...o...',
      '.o....o...',
      '.......o..',
    ],
  },
  // an anvil
  smithing: {
    pal: { o: '#2e241b' },
    rows: [
      '..........',
      '..........',
      'oooooooooo',
      '.ooooooooo',
      '...ooooo..',
      '....ooo...',
      '....ooo...',
      '...ooooo..',
      '..ooooooo.',
      '..........',
    ],
  },
  // a handsaw
  carpentry: {
    pal: { o: '#2e241b' },
    rows: [
      '.oo.......',
      'o..o......',
      'o..oo.....',
      '.oooooo...',
      '...oooooo.',
      '....oooooo',
      '.....o.o.o',
      '..........',
      '..........',
      '..........',
    ],
  },
};

/** What each stat means, for tooltips. */
export const STAT_NAMES: Record<StatId, string> = {
  speed: 'Скорость ходьбы',
  smithing: 'Кузнечное дело: горн и наковальня',
  carpentry: 'Столярное дело: верстак',
};

/** Specialties: only the smith so far; each gets a badge in the card's top right corner. */
export type Specialty = 'smith';

export const SPECIALTIES: Record<Specialty, { name: string; icon: Icon }> = {
  smith: {
    name: 'Кузнец',
    icon: {
      pal: { o: O, m: '#9aa3a8', h: '#c9d0d4', d: '#5a6066' },
      rows: [
        '..........',
        '..........',
        'hhhhhhhhh.',
        '.mmmmmmmmo',
        '..ommmmmo.',
        '....mmd...',
        '....mmd...',
        '...mmmdd..',
        '..dddddddo',
        '..........',
      ],
    },
  },
};
