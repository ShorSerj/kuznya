// Pixel icons of the materials: the toolbar counters and the count tags over storages
// in both scenes use them. Pure data, no React, so the scenes can draw them too.

import type { Icon } from './PixelIcon';

const OUT = '#1a1410';

export const MATERIAL_ICONS: Record<string, Icon> = {
  // not a material: the count tag over a chest (finished pieces in it)
  chest: {
    pal: { o: OUT, w: '#7a5532', l: '#93683f', i: '#43474c', g: '#c9a24a' },
    rows: [
      '..........',
      '.oooooooo.',
      'ollllllllo',
      'oiwwwwwwio',
      'oooooggooo',
      'oiwwwggwio',
      'oiwwwwwwio',
      'oiwwwwwwio',
      'oooooooooo',
      '..........',
    ],
  },
  copper_ore: {
    pal: { o: OUT, s: '#6b645d', l: '#857c72', c: '#c7743c', h: '#e09a5e' },
    rows: [
      '..........',
      '...oooo...',
      '..olslso..',
      '.olschsso.',
      '.osscsslo.',
      'oslsssccso',
      'osshcsssso',
      'osssslssco',
      '.oooooooo.',
      '..........',
    ],
  },
  iron_ore: {
    pal: { o: OUT, s: '#4f4540', l: '#6a5d56', c: '#9a5632', h: '#c27a4c' },
    rows: [
      '..........',
      '...oooo...',
      '..olslso..',
      '.olschsso.',
      '.osscsslo.',
      'oslsssccso',
      'osshcsssso',
      'osssslssco',
      '.oooooooo.',
      '..........',
    ],
  },
  iron_bloom: {
    pal: { o: OUT, g: '#6f7377', h: '#9aa0a5', d: '#44484c' },
    rows: [
      '..........',
      '...oooo...',
      '..ohgggo..',
      '.ohggdggo.',
      'ohgdgggdgo',
      'ogggdgggdo',
      'ogdgggdddo',
      '.odgdddddo',
      '..oooooooo',
      '..........',
    ],
  },
  iron_bar: {
    pal: { o: OUT, g: '#8a9096', h: '#b8bdc2', d: '#575c61' },
    rows: [
      '..........',
      '..........',
      '..........',
      '..........',
      'oooooooooo',
      'ohhhhhhhgo',
      'oggggggggo',
      'oddddddddo',
      'oooooooooo',
      '..........',
    ],
  },
  tin: {
    pal: { o: OUT, t: '#a9b0b6', h: '#d4d9dd', d: '#6c7177' },
    rows: [
      '..........',
      '..........',
      '...oooo...',
      '..ohhtto..',
      '.ohttttdo.',
      '.otttttdo.',
      'oottttddoo',
      'ohtttddddo',
      'oooooooooo',
      '..........',
    ],
  },
  coal: {
    pal: { o: '#0e0b09', c: '#2c2724', h: '#4f4844' },
    rows: [
      '..........',
      '..........',
      '....ooo...',
      '...ohcco..',
      '..ohccco..',
      '.oocccooo.',
      'ohcccohcco',
      'occccoccco',
      '.oooo.ooo.',
      '..........',
    ],
  },
  wood: {
    pal: { o: OUT, w: '#7a5532', l: '#93683f', r: '#c9a26b', d: '#4d3520' },
    rows: [
      '..........',
      '.oooooooo.',
      'orrowwwwlo',
      'ordrowwwwo',
      '.oooooooo.',
      '.oooooooo.',
      'orrowwwwlo',
      'ordrowwwwo',
      '.oooooooo.',
      '..........',
    ],
  },
  copper_ingot: {
    pal: { o: OUT, c: '#c7743c', h: '#e8a46a', d: '#8f4f26' },
    rows: [
      '..........',
      '..........',
      '..........',
      '..oooooo..',
      '.ohhhhhco.',
      '.ohcccccdo',
      'occcccccdo',
      'oddddddddo',
      'oooooooooo',
      '..........',
    ],
  },
  bronze_ingot: {
    pal: { o: OUT, c: '#b08a3e', h: '#d8b46a', d: '#7a5e26' },
    rows: [
      '..........',
      '..........',
      '..........',
      '..oooooo..',
      '.ohhhhhco.',
      '.ohcccccdo',
      'occcccccdo',
      'oddddddddo',
      'oooooooooo',
      '..........',
    ],
  },
};

/** The icon as an SVG string, for places without React (the 3D scene's tags). */
export function iconSvg(icon: Icon, cls = 'tag-icon') {
  const h = icon.rows.length;
  const w = icon.rows[0].length;
  let rects = '';
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const fill = icon.pal[icon.rows[y][x]];
      if (fill) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`;
    }
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}
