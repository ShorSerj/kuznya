// Every picture in the workshop, painted in code at 1 art pixel per unit.
// Sprites are shown at PX x scale. A tile is 16 art pixels.

import { PAL, Painter, seeded, shade } from './pixel';

export const ART_TILE = 16;

const pick = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];

// ---------- floor and back wall ----------

/** forges: centre x and front edge y of each forge, in tiles, for soot marks. */
export function floorArt(gw: number, gh: number, forges: { x: number; y: number }[]) {
  const W = gw * ART_TILE;
  const H = gh * ART_TILE;
  const p = new Painter(W, H);
  const r = seeded(7);

  // square flagstones, one per tile, some split in two; 1px grout
  p.rect(0, 0, W, H, '#33291f');
  const slab = (x: number, y: number, w: number, h: number) => {
    const base = shade(pick(r, ['#5e4e40', '#57483b', '#635244', '#4f4236', '#5a4c42']), (r() - 0.5) * 0.06);
    p.rect(x + 1, y + 1, w - 1, h - 1, base);
    p.rect(x + 1, y + 1, w - 1, 1, shade(base, 0.035));
    p.rect(x + 1, y + 1, 1, h - 1, shade(base, 0.02));
    p.rect(x + 1, y + h - 1, w - 1, 1, shade(base, -0.05));
    // chipped corners
    if (r() < 0.5) p.px(x + 1, y + 1, '#33291f');
    if (r() < 0.5) p.px(x + w - 1, y + h - 1, '#33291f');
    // a crack or two
    if (r() < 0.3) {
      let cx = x + 2 + Math.floor(r() * (w - 4));
      for (let cy = y + 2; cy < y + h - 2; cy++) {
        if (r() < 0.6) p.px(cx, cy, shade(base, -0.09));
        cx += r() < 0.3 ? 1 : r() < 0.3 ? -1 : 0;
      }
    }
  };
  for (let ty = 1; ty < gh; ty++) {
    for (let tx = 0; tx < gw; tx++) {
      const x = tx * ART_TILE;
      const y = ty * ART_TILE;
      const v = r();
      if (v < 0.2) {
        slab(x, y, 8, ART_TILE);
        slab(x + 8, y, 8, ART_TILE);
      } else if (v < 0.4) {
        slab(x, y, ART_TILE, 8);
        slab(x, y + 8, ART_TILE, 8);
      } else {
        slab(x, y, ART_TILE, ART_TILE);
      }
    }
  }
  // packed-earth patches where the flagstones are worn away
  for (let i = 0; i < gw * gh * 0.35; i++) {
    const cx = Math.floor(r() * W);
    const cy = ART_TILE + 4 + Math.floor(r() * (H - ART_TILE - 4));
    for (let j = 0; j < 14; j++) {
      p.px(cx + Math.floor((r() - 0.5) * 9), cy + Math.floor((r() - 0.5) * 5), pick(r, ['#4a3b2e', '#45372b', '#52412f']));
    }
  }
  // dust and grit
  for (let i = 0; i < W * H * 0.01; i++) {
    p.px(Math.floor(r() * W), ART_TILE + Math.floor(r() * (H - ART_TILE)), pick(r, ['#6e6255', '#3e3630', '#7a6a58']));
  }
  // soot around each forge
  for (const forge of forges) {
    const fx = forge.x * ART_TILE;
    const fy = forge.y * ART_TILE;
    for (let i = 0; i < 500; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 1.6) * 40;
      p.px(Math.round(fx + Math.cos(a) * d), Math.round(fy + Math.sin(a) * d * 0.6), 'rgba(20,14,10,0.35)');
    }
  }

  // back wall: vertical planks under a beam
  p.rect(0, 0, W, ART_TILE, PAL.woodDark);
  for (let x = 0; x < W; x += 5) {
    const c = shade(PAL.woodDark, (r() - 0.5) * 0.06);
    p.rect(x, 2, 4, ART_TILE - 4, c);
    if (r() < 0.4) p.px(x + 1 + Math.floor(r() * 2), 4 + Math.floor(r() * 8), shade(c, -0.06)); // knot
  }
  p.rect(0, 0, W, 2, '#2f2219');
  p.rect(0, ART_TILE - 3, W, 3, '#2a1e15');
  // a small window with grey daylight
  const wx = Math.floor(W * 0.45);
  p.box(wx, 3, 14, 9, '#8d98a0', '#2a1e15');
  p.rect(wx + 6, 4, 1, 7, '#2a1e15');
  p.rect(wx + 1, 7, 12, 1, '#2a1e15');
  p.rect(wx + 1, 4, 5, 1, '#b6c0c6');
  // hanging tools on the wall
  for (const [tx, len] of [
    [Math.floor(W * 0.68), 7],
    [Math.floor(W * 0.68) + 5, 9],
    [Math.floor(W * 0.68) + 10, 6],
  ] as const) {
    p.rect(tx, 3, 1, len, PAL.wood);
    p.rect(tx - 1, 3 + len, 3, 2, PAL.metalMid);
  }
  // wall shadow on the floor
  p.rect(0, ART_TILE, W, 2, 'rgba(10,6,4,0.45)');
  p.rect(0, ART_TILE + 2, W, 2, 'rgba(10,6,4,0.2)');
  return p.texture();
}

// ---------- smith ----------

const SMITH_HEAD = [
  '................',
  '.....oooooo.....',
  '....ohhhhhho....',
  '....ohhhhhho....',
  '....osssssso....',
  '....oseSSeso....',
  '....osssssso....',
  '.....ossSso.....',
];
const SMITH_BODY = [
  '...orrraarrro...',
  '..orrRaaaaRrro..',
  '..osrRaaaaRrso..',
  '..osoaaAaaaoso..',
  '...oaaaAaaaao...',
];
const LEGS = [
  ['....oppoopppo...', '....obbo.obbo...'],
  ['....oppo.oppo...', '...obbo...obbo..'],
  ['.....opppppo....', '.....obbobbo....'],
];

export function smithArt(shirt: string, frame: 0 | 1 | 2) {
  const p = new Painter(16, 16);
  const pal: Record<string, string> = {
    o: PAL.outline,
    h: PAL.hair,
    s: PAL.skin,
    S: PAL.skinDark,
    e: PAL.outline,
    r: shirt,
    R: shade(shirt, -0.1),
    a: PAL.leather,
    A: PAL.leatherDark,
    p: PAL.pants,
    b: PAL.boots,
  };
  p.map(0, 0, SMITH_HEAD, pal);
  p.map(0, 8, SMITH_BODY, pal);
  p.map(0, 13, LEGS[frame], pal);
  return p.texture();
}

export function hammerArt() {
  const p = new Painter(8, 10);
  p.map(
    0,
    0,
    ['.oooooo.', 'oMMMMMMo', 'ommmmmmo', '.ooowoo.', '....w...', '....w...', '....w...', '....w...', '....W...', '....o...'],
    { o: PAL.outline, M: PAL.metal, m: PAL.metalMid, w: PAL.wood, W: PAL.woodDark },
  );
  return p.texture();
}

// ---------- stations ----------

/** Forge, 32 x 30, base sits on the bottom edge. */
export function forgeArt(bellows: boolean) {
  const p = new Painter(32, 30);
  const r = seeded(11);
  // hood and chimney
  p.box(12, 0, 8, 5, PAL.metalDark);
  p.box(8, 4, 16, 7, PAL.metalDark);
  p.rect(9, 5, 14, 1, shade(PAL.metalDark, 0.08));
  for (const x of [10, 15, 21]) p.px(x, 8, PAL.metalMid);
  // stone body with brick courses
  p.rect(4, 10, 24, 20, PAL.outline);
  for (let y = 11, row = 0; y < 29; y += 3, row++) {
    for (let x = 5 - (row % 2) * 3; x < 27; x += 6) {
      const x0 = Math.max(5, x);
      const x1 = Math.min(27, x + 5);
      if (x1 > x0) p.rect(x0, y, x1 - x0, 2, shade(PAL.stone, (r() - 0.5) * 0.08));
    }
  }
  p.rect(4, 10, 24, 2, PAL.stoneLight); // top ledge
  p.rect(4, 10, 24, 1, PAL.outline);
  // fire pit
  p.box(9, 14, 14, 9, PAL.soot);
  for (let y = 18; y < 22; y++) {
    for (let x = 10; x < 22; x++) {
      const v = r();
      if (v < 0.55) p.px(x, y, v < 0.15 ? PAL.emberHot : v < 0.4 ? PAL.ember : PAL.emberDeep);
      else if (v < 0.75) p.px(x, y, '#141010'); // coal
    }
  }
  p.rect(13, 19, 6, 1, PAL.emberHot);
  if (bellows) {
    p.box(0, 17, 7, 9, PAL.leather);
    for (const y of [19, 21, 23]) p.rect(1, y, 5, 1, PAL.leatherDark);
    p.box(0, 15, 7, 3, PAL.wood);
    p.box(0, 25, 7, 3, PAL.wood);
    p.rect(6, 21, 3, 2, PAL.metalDark); // nozzle into the forge
  }
  return p.texture();
}

/** Anvil on a stump, 24 x 20. */
export function anvilArt() {
  const p = new Painter(24, 20);
  // stump
  p.box(7, 10, 11, 10, PAL.wood);
  for (const x of [9, 12, 15]) p.rect(x, 13, 1, 6, PAL.woodDark);
  p.rect(8, 10, 9, 2, PAL.woodLight);
  // anvil: horn, face, waist, feet
  p.rect(1, 4, 21, 5, PAL.outline);
  p.rect(2, 6, 3, 2, PAL.metalMid);
  p.rect(4, 5, 17, 3, PAL.metalMid);
  p.rect(5, 5, 16, 1, PAL.metal); // polished face
  p.rect(0, 6, 2, 1, PAL.outline);
  p.rect(9, 8, 7, 3, PAL.outline);
  p.rect(10, 8, 5, 2, PAL.metalDark);
  p.rect(7, 10, 11, 2, PAL.outline);
  p.rect(8, 10, 9, 1, PAL.metalDark);
  return p.texture();
}

/** Workbench with tools, 40 x 22. */
export function workbenchArt() {
  const p = new Painter(40, 22);
  const r = seeded(5);
  for (const x of [2, 34]) p.box(x, 12, 4, 10, PAL.woodDark);
  p.box(0, 5, 40, 9, PAL.wood);
  for (let y = 6; y < 13; y += 3) p.rect(1, y + 2, 38, 1, PAL.woodDark); // plank seams
  for (let i = 0; i < 18; i++) p.px(1 + Math.floor(r() * 38), 6 + Math.floor(r() * 7), PAL.woodLight);
  // saw
  p.rect(4, 6, 10, 3, PAL.metal);
  for (let x = 4; x < 14; x += 2) p.px(x, 9, PAL.metalMid);
  p.box(14, 6, 4, 4, PAL.leatherDark);
  // tongs
  p.rect(21, 7, 8, 1, PAL.metalDark);
  p.rect(21, 9, 8, 1, PAL.metalDark);
  p.rect(28, 8, 2, 1, PAL.metalDark);
  // vise
  p.box(33, 2, 6, 6, PAL.metalMid);
  p.rect(34, 3, 4, 1, PAL.metal);
  return p.texture();
}

/** Drafting table: a slanted board with a pinned sheet, ruler and candle, 40 x 22. */
export function draftingArt() {
  const p = new Painter(40, 22);
  for (const x of [3, 33]) p.box(x, 12, 4, 10, PAL.woodDark);
  p.box(0, 3, 40, 11, PAL.woodLight);
  p.rect(1, 12, 38, 1, PAL.woodDark); // board ledge
  // the sheet with a sketched part
  p.box(6, 4, 20, 8, '#e8dcc8');
  p.rect(9, 6, 8, 1, '#6b5a48');
  p.rect(9, 6, 1, 4, '#6b5a48');
  p.rect(13, 8, 9, 1, '#9c4a24');
  p.rect(19, 5, 1, 5, '#6b5a48');
  for (const [x, y] of [[7, 5], [24, 5], [7, 10], [24, 10]]) p.px(x, y, PAL.metalDark); // pins
  // ruler and dividers
  p.rect(28, 5, 9, 1, PAL.metal);
  for (let x = 28; x < 37; x += 2) p.px(x, 6, PAL.metalMid);
  p.rect(30, 8, 1, 4, PAL.metalDark);
  p.rect(33, 8, 1, 4, PAL.metalDark);
  p.rect(31, 7, 2, 1, PAL.metalDark);
  // candle
  p.box(2, 0, 3, 5, '#e8dcc8');
  p.px(3, 0, PAL.emberHot);
  return p.texture();
}

export interface StockView {
  ore: number;
  coal: number;
  wood: number;
  ingots: number;
}

/** Crates, barrel, and piles that grow with what is in stock. 48 x 34. */
export function storageArt(s: StockView) {
  const p = new Painter(48, 34);
  const r = seeded(3);
  const crate = (x: number, y: number) => {
    p.box(x, y, 14, 12, PAL.wood);
    p.rect(x + 1, y + 1, 12, 1, PAL.woodLight);
    p.rect(x + 1, y + 6, 12, 1, PAL.woodDark);
    for (let i = 1; i < 11; i++) p.px(x + 1 + i, y + 1 + Math.floor(i * 0.9), PAL.woodDark);
  };
  crate(16, 2);
  crate(8, 12);
  crate(23, 12);
  // barrel
  p.box(38, 6, 9, 18, PAL.wood);
  for (const y of [9, 15, 21]) p.rect(38, y, 9, 1, PAL.metalDark);
  p.rect(40, 7, 1, 16, PAL.woodLight);

  // coal heap (left), copper ore heap (front), wood logs, ingot stack
  const heap = (cx: number, base: number, n: number, colors: string[]) => {
    const count = Math.min(60, n * 4);
    for (let i = 0; i < count; i++) {
      const w = 2 + Math.sqrt(count) * 0.9;
      const dx = (r() - 0.5) * 2 * w;
      const hgt = Math.max(1, (1 - Math.abs(dx) / (w + 0.01)) * Math.sqrt(count) * 0.7);
      p.px(Math.round(cx + dx), Math.round(base - r() * hgt), pick(r, colors));
    }
  };
  heap(5, 32, s.coal, ['#1b1715', '#2b2522', '#383230']);
  heap(19, 33, s.ore, [PAL.copper, PAL.copperDark, '#6b5a4c', '#a0603a']);
  for (let i = 0; i < Math.min(5, s.wood); i++) {
    const y = 31 - (i % 3) * 2;
    const x = 30 + Math.floor(i / 3) * 4 + (i % 3);
    p.box(x, y - 1, 7, 3, PAL.woodLight, PAL.woodDark);
  }
  for (let i = 0; i < Math.min(8, s.ingots); i++) {
    const x = 40 + (i % 2) * 4 - Math.floor(i / 4);
    const y = 31 - Math.floor(i / 2) * 2;
    p.box(x - 4, y, 5, 3, PAL.copper, PAL.copperDark);
  }
  return p.texture();
}

/** Colours of each material's pile in a resource storage. */
const BIN_COLORS: Record<string, string[]> = {
  copper_ore: [PAL.copper, PAL.copperDark, '#6b5a4c', '#a0603a'],
  tin: ['#a9b0b6', '#d4d9dd', '#6c7177'],
  coal: ['#1b1715', '#2b2522', '#383230'],
  wood: [PAL.woodLight, PAL.wood, PAL.woodDark],
  copper_ingot: [PAL.copper, PAL.copperDark, '#e8a46a'],
  bronze_ingot: [PAL.bronze, '#7a5e26', '#d8b46a'],
};

/** Open bin for one material, 18 x 20; the pile grows with how full it is (0..1). */
export function binArt(item: string, fill: number) {
  const p = new Painter(18, 20);
  const r = seeded(item.length * 13 + 1);
  const colors = BIN_COLORS[item] ?? [PAL.stone];
  // back wall of the bin
  p.box(1, 6, 16, 6, PAL.woodDark);
  // the pile, drawn before the front boards
  const f = Math.max(0, Math.min(1, fill));
  const n = f > 0 ? Math.round(14 + f * 70) : 0;
  for (let i = 0; i < n; i++) {
    const dx = (r() - 0.5) * 13;
    const h = Math.max(1, (1 - Math.abs(dx) / 7) * (2 + f * 8));
    p.px(Math.round(9 + dx), Math.round(13 - r() * h), pick(r, colors));
  }
  // front boards
  p.box(0, 12, 18, 8, PAL.wood);
  p.rect(1, 13, 16, 1, PAL.woodLight);
  p.rect(1, 16, 16, 1, PAL.woodDark);
  // a sample of the material on the front, like a sign
  p.box(7, 14, 4, 4, colors[0]);
  return p.texture();
}

/** Quench barrel seen from above and in front: oak staves, iron hoops, water (or dark oil) on top. 18 x 22. */
export function barrelArt(oil: boolean) {
  const p = new Painter(18, 22);
  // body: staves bulge a little in the middle
  p.box(2, 6, 14, 15, PAL.wood);
  p.rect(1, 9, 1, 9, PAL.outline);
  p.rect(16, 9, 1, 9, PAL.outline);
  p.rect(2, 9, 14, 9, PAL.wood);
  for (const x of [5, 9, 13]) p.rect(x, 7, 1, 13, PAL.woodDark); // stave seams
  p.rect(3, 8, 1, 11, PAL.woodLight);
  for (const y of [8, 13, 18]) p.rect(1, y, 16, 1, PAL.metalDark); // hoops
  // the open top: rim and the surface
  p.box(1, 1, 16, 7, PAL.woodDark);
  const top = oil ? '#2e2414' : '#2f4a52';
  const shine = oil ? '#6b5530' : '#6f9aa3';
  p.rect(2, 2, 14, 5, top);
  p.rect(4, 3, 5, 1, shine);
  p.rect(11, 5, 3, 1, shine);
  return p.texture();
}
