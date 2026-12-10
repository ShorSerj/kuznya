// Pictures and words of the orders window: pixel icons of finished goods, customer
// portraits and what customers say. Pure data, no React. All our own art.

import type { ItemId } from '../game/data';
import { MATERIAL_ICONS } from './materialIcons';
import type { Icon } from './PixelIcon';

const OUT = '#1a1410';
const COPPER = { m: '#c7743c', h: '#e09a5e', d: '#8a4a22' };
const WOOD = { w: '#7a5532', l: '#a87a4a' };

/** Paints an icon pixel by pixel, then rings every painted pixel with the outline colour. */
function sprite(w: number, h: number, pal: Record<string, string>, draw: (set: (x: number, y: number, c: string) => void) => void): Icon {
  const g = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  draw((x, y, c) => {
    if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c;
  });
  const lit = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && g[y][x] !== '.' && g[y][x] !== 'o';
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (g[y][x] === '.' && (lit(x - 1, y) || lit(x + 1, y) || lit(x, y - 1) || lit(x, y + 1))) g[y][x] = 'o';
  return { pal: { o: OUT, ...pal }, rows: g.map((r) => r.join('')) };
}

const nails = sprite(16, 16, COPPER, (set) => {
  for (const [cx, top] of [[4, 2], [8, 4], [12, 1]]) {
    for (let x = cx - 1; x <= cx + 1; x++) set(x, top, 'h');
    for (let y = top + 1; y <= top + 9; y++) set(cx, y, y === top + 9 ? 'd' : 'm');
  }
});

const horseshoe = sprite(16, 16, { ...COPPER, n: '#4a2a14' }, (set) => {
  for (let y = 1; y <= 14; y++)
    for (let x = 1; x <= 14; x++) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      const r = Math.hypot(dx, dy);
      // a ring on top, two straight legs below
      const ring = y <= 7 ? r >= 3.2 && r <= 6.4 : Math.abs(dx) >= 3.2 && Math.abs(dx) <= 6.4;
      if (ring) set(x, y, dx < -1 && y < 7 ? 'h' : dx > 3 ? 'd' : 'm');
    }
  for (const [x, y] of [[3, 6], [12, 6], [3, 10], [12, 10], [5, 3], [10, 3]]) set(x, y, 'n');
});

const knife = sprite(16, 16, { ...COPPER, ...WOOD, g: '#5e3c22' }, (set) => {
  // along the diagonal: handle bottom left, guard, a blade three pixels wide narrowing to the tip
  for (let t = 0; t <= 12; t++) {
    const x = 1 + t;
    const y = 14 - t;
    if (t <= 3) {
      set(x - 1, y, 'w');
      set(x, y, 'w');
      set(x + 1, y, 'l');
    } else if (t === 4) {
      set(x - 1, y - 1, 'g');
      set(x, y, 'g');
      set(x + 1, y + 1, 'g');
      set(x - 2, y - 2, 'g');
      set(x + 2, y + 2, 'g');
    } else {
      if (t < 11) set(x - 1, y, 'd');
      set(x, y, 'm');
      if (t < 12) set(x + 1, y, 'h');
    }
  }
});

const axe = sprite(16, 16, { ...WOOD, b: '#b08a3c', h: '#e0c070', d: '#7a5a22' }, (set) => {
  for (let t = 0; t <= 11; t++) {
    set(2 + Math.round(t * 0.7), 14 - t, 'w');
    set(3 + Math.round(t * 0.7), 14 - t, 'l');
  }
  for (let y = 2; y <= 6; y++) for (let x = 7; x <= 10; x++) set(x, y, y === 2 ? 'h' : 'b');
  for (let y = 1; y <= 8; y++) {
    set(11, y, 'b');
    set(12, y, 'h');
  }
  set(13, 0, 'h');
  set(13, 9, 'h');
  set(6, 4, 'd');
  set(6, 5, 'd');
});

const hoe = sprite(16, 16, { ...COPPER, ...WOOD }, (set) => {
  for (let t = 0; t <= 12; t++) {
    set(2 + t, 14 - t, 'w');
    set(3 + t, 14 - t, 'l');
  }
  // the blade turned toward the worker at the upper end
  for (let y = 1; y <= 4; y++) for (let x = 11; x <= 15; x++) set(x, y + (x - 11) * 0, y === 1 ? 'h' : x > 13 ? 'd' : 'm');
});

const sickle = sprite(16, 16, { ...COPPER, ...WOOD }, (set) => {
  for (let t = 0; t <= 4; t++) {
    set(1 + t, 14 - t, 'w');
    set(2 + t, 14 - t, 'l');
  }
  // the curved blade, an arc around the upper right
  for (let a = 0; a <= 100; a++) {
    const r = (a / 100) * Math.PI * 1.15 - 0.35;
    const x = Math.round(6 + 7 * Math.cos(-r + 0.6));
    const y = Math.round(8 + 6.5 * Math.sin(-r + 0.6));
    set(x, y, a < 40 ? 'm' : a < 80 ? 'h' : 'd');
  }
});

const chisel = sprite(16, 16, { ...COPPER, h: '#e0a870' }, (set) => {
  for (let t = 0; t <= 12; t++) {
    set(1 + t, 14 - t, 'm');
    set(2 + t, 14 - t, t > 8 ? 'h' : 'd');
  }
  // the striking head, a flat end at the bottom left
  set(0, 15, 'h');
  set(1, 15, 'h');
  set(0, 14, 'h');
  set(14, 1, 'h');
  set(13, 0, 'h');
});

const mallet = sprite(16, 16, WOOD, (set) => {
  for (let t = 0; t <= 11; t++) {
    set(2 + t, 14 - t, 'w');
    set(3 + t, 14 - t, 'l');
  }
  // the wooden head, a block across the handle's upper end
  for (let y = 1; y <= 6; y++) for (let x = 8; x <= 14; x++) if (x - y >= 5 && x - y <= 10) set(x, y, y + x < 17 ? 'l' : 'w');
});

const woodStool = sprite(16, 16, WOOD, (set) => {
  for (let x = 2; x <= 13; x++) {
    set(x, 4, 'l');
    set(x, 5, 'l');
    set(x, 6, 'w');
  }
  for (const [x0, dx] of [[3, -1], [7, 0], [12, 1]]) for (let y = 7; y <= 14; y++) set(x0 + Math.round(((y - 7) / 7) * dx), y, y > 12 ? 'w' : 'l');
});

const bucket = sprite(16, 16, { ...COPPER, ...WOOD }, (set) => {
  for (let y = 3; y <= 14; y++) {
    const half = 5 + Math.floor((y - 3) / 5);
    for (let x = 8 - half; x < 8 + half; x++) set(x, y, (x + y) % 3 === 0 ? 'w' : 'l');
  }
  // two copper hoops
  for (const y of [5, 11]) {
    const half = 5 + Math.floor((y - 3) / 5);
    for (let x = 8 - half; x < 8 + half; x++) set(x, y, y === 5 ? 'h' : 'm');
  }
  // the handle
  for (let x = 4; x <= 11; x++) set(x, x === 4 || x === 11 ? 3 : 1, 'd');
  set(4, 2, 'd');
  set(11, 2, 'd');
});

const shovel = sprite(16, 16, { ...COPPER, ...WOOD }, (set) => {
  for (let t = 0; t <= 9; t++) {
    set(13 - t, 1 + t, 'w');
    set(12 - t, 1 + t, 'l');
  }
  // the blade, a rounded plate at the lower left
  for (let y = 9; y <= 14; y++) for (let x = 1; x <= 7; x++) if (x + (15 - y) >= 7 && x + (15 - y) <= 12) set(x, y, y === 9 || x === 1 ? 'h' : x > 5 ? 'd' : 'm');
});

const pitchfork = sprite(16, 16, { ...COPPER, ...WOOD }, (set) => {
  for (let t = 0; t <= 8; t++) {
    set(1 + t, 15 - t, 'w');
    set(2 + t, 15 - t, 'l');
  }
  // the socket, a crossbar and three tines along the handle's line
  for (let k = -2; k <= 2; k++) set(10 + k, 6 + k, 'd');
  for (const k of [-2, 0, 2]) for (let t = 1; t <= 5; t++) set(10 + k + t, 6 + k - t, t === 5 ? 'h' : 'm');
});

const casket = sprite(16, 16, { ...COPPER, ...WOOD }, (set) => {
  for (let y = 4; y <= 13; y++) for (let x = 1; x <= 14; x++) set(x, y, y < 7 ? 'l' : 'w');
  // the lid line, copper bands and a clasp
  for (let x = 1; x <= 14; x++) set(x, 7, 'd');
  for (const x of [3, 12]) for (let y = 4; y <= 13; y++) set(x, y, y === 7 ? 'd' : 'm');
  for (const y of [7, 8]) set(7, y, 'h');
  set(8, 8, 'h');
});

/** Icon of any item: goods drawn here, materials from the toolbar set. */
export const ITEM_ICONS: Partial<Record<ItemId, Icon>> = { ...MATERIAL_ICONS, nails, horseshoe, knife, axe, hoe, sickle, chisel, mallet, wood_stool: woodStool, bucket, pitchfork, shovel, casket };

export const ARROW: Icon = {
  pal: { o: '#2c241d', a: '#4f4338' },
  rows: [
    '......o...',
    '......oo..',
    'oooooooao.',
    'oaaaaaaaao',
    'oaaaaaaaao',
    'oooooooao.',
    '......oo..',
    '......o...',
  ],
};

// Customer faces: one drawing, different hair, skin, clothes; some wear a beard, some a hood.
const FACE = [
  '.....hhhhhh.....',
  '....hhhhhhhh....',
  '...hhhhhhhhhh...',
  '...hhssssssh....',
  '...hsesssesh....',
  '...hssssdssh....',
  '...hbbsmmsbb....',
  '...hbbbbbbbb....',
  '....bbbbbbb.....',
  '......sss.......',
  '..cccckckcccc...',
  '.ccccccccccccc..',
  'cccccccckccccccc',
  'cccccccckccccccc',
  'cccccccckccccccc',
  'cccccccckccccccc',
];

interface Look { skin: string; hair: string; cloth: string; beard: boolean; hood: boolean }

const LOOKS: Look[] = [
  { skin: '#d9a77c', hair: '#4a3020', cloth: '#9c6a3a', beard: false, hood: false },
  { skin: '#c79064', hair: '#2a201a', cloth: '#5a6a3a', beard: true, hood: false },
  { skin: '#e0b48a', hair: '#8a5a2a', cloth: '#6a4a6a', beard: true, hood: true },
  { skin: '#b07850', hair: '#1a1410', cloth: '#7a3a2a', beard: false, hood: false },
  { skin: '#d9a77c', hair: '#9a9088', cloth: '#4a5a6a', beard: true, hood: false },
  { skin: '#c79064', hair: '#6a3a1a', cloth: '#8a7a4a', beard: false, hood: true },
];

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0');
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

// the outline is the same for every look, so it is worked out once
const FACE_ROWS = sprite(16, 17, {}, (set) =>
  FACE.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && set(x, y + 1, c))),
).rows;

export const PORTRAITS: Icon[] = LOOKS.map((l) => ({
  rows: FACE_ROWS,
  pal: {
    o: OUT,
    h: l.hood ? shade(l.cloth, 0.75) : l.hair,
    s: l.skin,
    d: shade(l.skin, 0.8),
    e: '#2a1e16',
    m: shade(l.skin, 0.65),
    b: l.beard ? l.hair : l.skin,
    c: l.cloth,
    k: shade(l.cloth, 0.7),
  },
}));

// What customers say: by what they want. Harsh times, plain folk, no magic.
const LINES: Partial<Record<ItemId, string[]>> = {
  nails: [
    'Крышу перекрываю, а гвоздей ни одного. Выручай.',
    'Сарай по доскам расползается. Гвоздей бы покрепче.',
    'Гробы сколачиваю. Работы нынче много, гвоздей мало.',
  ],
  horseshoe: [
    'Кобыла захромала: старые подковы стёрлись до дыр.',
    'Обоз уходит на рассвете, а лошади не кованы.',
    'Без подков по нашим камням и до торга не дойти.',
  ],
  knife: [
    'Говорят, у тебя ножи хорошо выходят. Хочу купить.',
    'На промысле без ножа делать нечего.',
    'Мой нож сломался о кость. Нужен новый, крепкий.',
  ],
  axe: [
    'Зима близко, а дров не нарублено. Нужен топор.',
    'Артель идёт валить лес, топоров не хватает.',
    'Плотничаем у мельника. Старые топоры совсем затупились.',
  ],
  hoe: [
    'Огород сам себя не вскопает, а мотыга треснула.',
    'Весной всей деревней сажаем репу. Нужны мотыги.',
    'Мотыга у меня одна на троих. Выкуй ещё.',
  ],
  sickle: [
    'Жатва на носу, а серпы затупились.',
    'Рожь поспела. Нужен хороший серп.',
    'Жена просит серп: старый потерялся в поле.',
  ],
  chisel: [
    'Каменотёсу нужно зубило: старое сточилось.',
    'Делаю резной столб, нужно зубило потвёрже.',
    'Ищу бронзовое зубило, чтобы камень не крошился.',
  ],
  mallet: [
    'Плотнику нужна киянка: стамеску в дерево колотить нечем.',
    'Старая киянка раскололась. Нужна новая, тяжёлая.',
    'Бондарю нужна киянка, чтобы обручи осаживать.',
  ],
  wood_stool: [
    'В доме одна лавка на всех. Хочу табурет.',
    'Старый табурет подо мной развалился. Нужен прочный.',
    'Для ткацкого стана нужен низкий табурет.',
  ],
  bucket: [
    'Деревянное ведро рассохлось, течёт. Нужно с обручами.',
    'К колодцу идти не с чем: ведро развалилось.',
    'Ведро нужно надёжное: чтобы обручи держали, а не верёвка.',
  ],
  pitchfork: [
    'Сено метать нечем: вилы сломались пополам.',
    'Сенокос на носу, а вилы только деревянные. Нужны с зубьями.',
    'В хлеву убирать нечем: нужны вилы.',
  ],
  shovel: [
    'Колодец копаем, а лопата одна, да и та погнулась.',
    'Нужна лопата с острым краем: земля твёрдая.',
    'Огород пора копать. Лопату бы покрепче.',
  ],
  casket: [
    'Мне нужен сундук с замком, чтобы добро в доме хранить.',
    'К свадьбе дочери нужен сундук с красивой отделкой.',
    'Купец ищет окованный сундук: товар от воров беречь.',
  ],
};

/** The same customer and words for an order every time it is drawn. */
export function customerOf(id: number, item: ItemId) {
  const lines = LINES[item] ?? ['Нужна твоя работа, кузнец.'];
  return { face: PORTRAITS[id % PORTRAITS.length], line: lines[Math.floor(id / PORTRAITS.length) % lines.length] };
}
