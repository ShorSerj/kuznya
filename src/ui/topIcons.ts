// Pixel icons of the top toolbar (material icons are in materialIcons.ts).

import type { Icon } from './PixelIcon';

const OUT = '#1a1410';
// muted parchment for the button glyphs, as on carved plates
const G = { o: OUT, g: '#cbbda4', d: '#8a7c66' };

export const TOP_ICONS: Record<string, Icon> = {
  idea: {
    pal: { o: OUT, y: '#f2d675', h: '#fff2b8', d: '#c79a3a', m: '#8a8f94', n: '#5c6166' },
    rows: [
      '...oooo...',
      '..ohhyyo..',
      '.ohyyyydo.',
      '.ohyyyydo.',
      '.oyyyyddo.',
      '..oyyddo..',
      '...omno...',
      '...onmo...',
      '...omno...',
      '....oo....',
    ],
  },
  calendar: {
    pal: { ...G, r: '#9c4a24' },
    rows: [
      '.o..o..o..',
      'oooooooooo',
      'orrrrrrrro',
      'oggggggggo',
      'ogdgdgdgdo',
      'oggggggggo',
      'ogdgdgdgdo',
      'oggggggggo',
      'oooooooooo',
      '..........',
    ],
  },
  stats: {
    pal: { ...G, b: '#c7743c', c: '#a9c27a' },
    rows: [
      '..........',
      '.......cc.',
      '.......cc.',
      '....bb.cc.',
      '....bb.cc.',
      '.gg.bb.cc.',
      '.gg.bb.cc.',
      '.gg.bb.cc.',
      'gggggggggg',
      '..........',
    ],
  },
  bug: {
    pal: G,
    rows: [
      '.g......g.',
      '..g.gg.g..',
      '...gggg...',
      'g.gddddg.g',
      '.ggdggdgg.',
      '..gdggdg..',
      'gggdggdggg',
      '..gdggdg..',
      '.g.gddg.g.',
      'g...gg...g',
    ],
  },
  help: {
    pal: G,
    rows: [
      '...gggg...',
      '..gg..gg..',
      '......gg..',
      '.....gg...',
      '....gg....',
      '....gg....',
      '..........',
      '....gg....',
      '....gg....',
      '..........',
    ],
  },
  settings: {
    pal: G,
    rows: [
      '....gg....',
      '.g.gggg.g.',
      '..gggggg..',
      '.gggddggg.',
      'gggd..dggg',
      'gggd..dggg',
      '.gggddggg.',
      '..gggggg..',
      '.g.gggg.g.',
      '....gg....',
    ],
  },
};
