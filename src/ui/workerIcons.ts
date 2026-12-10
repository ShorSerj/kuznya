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

/** A handsaw: carpentry and a woodcutter's sawing. */
const HANDSAW: Icon = {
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
  // a sack tied at the neck
  bag: {
    pal: { o: '#2e241b' },
    rows: [
      '...o..o...',
      '....oo....',
      '...oooo...',
      '..oooooo..',
      '.oooooooo.',
      '.oooooooo.',
      'oooooooooo',
      'oooooooooo',
      '.oooooooo.',
      '..oooooo..',
    ],
  },
  // a light bulb: ideas per day
  research: {
    pal: { o: '#2e241b' },
    rows: [
      '...oooo...',
      '..o....o..',
      '.o......o.',
      '.o......o.',
      '.o......o.',
      '..o....o..',
      '...o..o...',
      '...oooo...',
      '...o..o...',
      '....oo....',
    ],
  },
  // a handshake: cooperation
  coop: {
    pal: { o: '#2e241b' },
    rows: [
      '..........',
      'oo......oo',
      'ooo.oooooo',
      'oooooooooo',
      '.oooooooo.',
      '..oooooo..',
      '...oooo...',
      '....oo....',
      '..........',
      '..........',
    ],
  },
  // an axe: «Рубка»
  chop: {
    pal: { o: '#2e241b' },
    rows: [
      '..oooo....',
      '.ooooooo..',
      'oooooooo..',
      'oooooooo..',
      '.oooooooo.',
      '....oo.oo.',
      '....oo....',
      '...oo.....',
      '...oo.....',
      '..oo......',
    ],
  },
  // a bolt: stamina
  stamina: {
    pal: { o: '#2e241b' },
    rows: [
      '.....oooo.',
      '....ooo...',
      '...ooo....',
      '..ooooooo.',
      '.....ooo..',
      '....ooo...',
      '...oo.....',
      '..oo......',
      '.oo.......',
      '..........',
    ],
  },
  // a pickaxe: «Добыча»
  dig: {
    pal: { o: '#2e241b' },
    rows: [
      '..ooooo...',
      '.ooooooo..',
      'oo..oo.oo.',
      'o...oo..oo',
      '....oo....',
      '....oo....',
      '....oo....',
      '....oo....',
      '....oo....',
      '....oo....',
    ],
  },
  // a hammer on a stone: «Дробление»
  crush: {
    pal: { o: '#2e241b' },
    rows: [
      '.oooooo...',
      '.oooooooo.',
      '.oooooo.oo',
      '....oo....',
      '....oo....',
      '....oo....',
      '.oooooooo.',
      'oooooooooo',
      'oooooooooo',
      '..........',
    ],
  },
  carpentry: HANDSAW,
  saw: HANDSAW,
};

/** What each stat means, for tooltips. */
export const STAT_NAMES: Record<StatId, string> = {
  speed: 'Скорость ходьбы',
  smithing: 'Кузнечное дело: горн и наковальня',
  carpentry: 'Столярное дело: верстак',
  bag: 'Размер сумки: сколько уносит за ходку',
  research: 'Исследование: сколько идей в день он создаёт за чертёжным столом',
  coop: 'Сотрудничество: бонус к идеям, пока работают другие инженеры',
  chop: 'Рубка: сколько ударов топора на дерево и на полено',
  saw: 'Распил: сколько секунд он пилит бревно',
  stamina: 'Выносливость: сколько он работает, прежде чем лечь спать',
  dig: 'Добыча: сколько ударов кайлы на жилу',
  crush: 'Дробление: сколько секунд он дробит породу',
};

/** Specialties: the smith and the helper; each gets a badge in the card's top right corner. */
export type Specialty = 'smith' | 'helper' | 'engineer' | 'lumberjack' | 'miner';

const SACK = { s: '#a08660', k: '#6e5a3c' };

export const SPECIALTIES: Record<Specialty, { name: string; icon: Icon }> = {
  // a light bulb
  engineer: {
    name: 'Инженер',
    icon: {
      pal: { o: O, y: '#f2d35a', h: '#fff3b0', m: '#8a8f94' },
      rows: [
        '...oooo...',
        '..oyhyyo..',
        '.oyhyyyyo.',
        '.oyhyyyyo.',
        '.oyyyyyyo.',
        '..oyyyyo..',
        '...oyyo...',
        '...ommo...',
        '...ommo...',
        '....oo....',
      ],
    },
  },
  // a pickaxe
  miner: {
    name: 'Шахтёр',
    icon: {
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
    },
  },
  // a log with its rings
  lumberjack: {
    name: 'Лесоруб',
    icon: {
      pal: { o: O, w: '#93683f', r: '#c79a63', d: '#6b4a2b' },
      rows: [
        '..........',
        '..oooooo..',
        '.owrrrrwo.',
        'owrwwwwrwo',
        'owrwrrwrwo',
        'owrwrrwrwo',
        'owrwwwwrwo',
        '.owrrrrwo.',
        '..oddddo..',
        '..........',
      ],
    },
  },
  // a sack
  helper: {
    name: 'Помощник',
    icon: {
      pal: { o: O, ...SACK },
      rows: [
        '....k.k...',
        '.....k....',
        '....kkk...',
        '...osssso.',
        '..osssssso',
        '.ossssksso',
        '.osssssss.',
        '.ossskssso',
        '..osssssso',
        '...ooooo..',
      ],
    },
  },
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

const ANVIL = { m: '#9aa3a8', h: '#c9d0d4', d: '#5a6066' };

const GOLD = { g: '#f0c040', y: '#ffe48a', k: '#a8781c' };

/** «Изменить тип задачи»: a picture per kind of work (Worker.work), plus trade routes for later. */
export const WORK_ICONS: Record<'all' | 'orders' | 'stock' | 'research' | 'routes', Icon> = {
  // anvil with hammer
  all: {
    pal: { o: O, ...ANVIL, w: '#8a5a32' },
    rows: [
      '.......ddd..',
      '.......dmd..',
      '........w...',
      '.......w....',
      'hhhhhhhhh...',
      '.mmmmmmmmo..',
      '..ommmmmo...',
      '....mmd.....',
      '....mmd.....',
      '...mmmdd....',
      '..dddddddo..',
      '............',
    ],
  },
  // anvil and a handcart: goods for a trader
  orders: {
    pal: { o: O, ...ANVIL, w: '#8a5a32', b: '#5a3a20' },
    rows: [
      '............',
      'hhhhhhh.....',
      '.mmmmmmo....',
      '..ommmo.....',
      '...mmd......',
      '...mmd..w...',
      '..mmmdd.ww..',
      '.dddddd.wwww',
      '.......wwwww',
      '.......wwwww',
      '........b.b.',
      '............',
    ],
  },
  // anvil and a coin: goods for sale
  stock: {
    pal: { o: O, ...ANVIL, ...GOLD },
    rows: [
      '............',
      'hhhhhhh.....',
      '.mmmmmmo....',
      '..ommmo.....',
      '...mmd......',
      '...mmd.kggk.',
      '..mmmddgyygk',
      '.dddddkgyggk',
      '.......gyggk',
      '.......kggk.',
      '............',
      '............',
    ],
  },
  research: {
    pal: { o: O, y: '#f2d675', h: '#fff2b8', d: '#c79a3a', m: '#8a8f94', n: '#5c6166' },
    rows: [
      '....oooo....',
      '...ohhyyo...',
      '..ohyyyydo..',
      '..ohyyyydo..',
      '..oyyyyddo..',
      '...oyyddo...',
      '....omno....',
      '....onmo....',
      '....omno....',
      '.....oo.....',
      '............',
      '............',
    ],
  },
  // a folded map with a red route
  routes: {
    pal: { o: O, p: '#d8c898', q: '#b8a878', r: '#b03a2a' },
    rows: [
      '............',
      '.oooooooooo.',
      '.oppqqppqqo.',
      '.oprqqppqqo.',
      '.oppqrppqqo.',
      '.oppqqrrqqo.',
      '.oppqqpprqo.',
      '.oppqqppqro.',
      '.oppqqppqqo.',
      '.oooooooooo.',
      '............',
      '............',
    ],
  },
};

/** «Порядок создания»: a small picture per choice (none has the check mark only). */
export const PICK_ICONS: Partial<Record<'pricey' | 'cheap' | 'hard' | 'easy' | 'metal' | 'wood', Icon>> = {
  pricey: {
    pal: { ...GOLD },
    rows: [
      '...kggk...',
      '..kgyygk..',
      '..kggggk..',
      'kggkkkggk.',
      'gyygkgyygk',
      'kggggkgggk',
      '.kkkk.kkk.',
      '..........',
    ],
  },
  cheap: {
    pal: { ...GOLD },
    rows: [
      '..........',
      '..........',
      '...kggk...',
      '..kgyygk..',
      '..kggggk..',
      '...kkkk...',
      '..........',
      '..........',
    ],
  },
  // a gear: intricate work
  hard: {
    pal: { a: '#c9d0d4', b: '#7a8288' },
    rows: [
      '...a..a...',
      '..aaaaaa..',
      '.aabbbbaa.',
      'aab....baa',
      '.ab....ba.',
      '.ab....ba.',
      'aab....baa',
      '.aabbbbaa.',
      '..aaaaaa..',
      '...a..a...',
    ],
  },
  // a plain triangle: simple work
  easy: {
    pal: { a: '#e8dcc8' },
    rows: [
      '....aa....',
      '....aa....',
      '...a..a...',
      '...a..a...',
      '..a....a..',
      '..a....a..',
      '.a......a.',
      '.aaaaaaaa.',
      '..........',
      '..........',
    ],
  },
  // a dark iron-grey bar
  metal: {
    pal: { o: O, h: '#8a9096', m: '#5a6066', d: '#3a3e44' },
    rows: [
      '..........',
      '..........',
      '...hhhhhh.',
      '..hmmmmmmd',
      '.hmmmmmmdo',
      'mmmmmmmdo.',
      'dddddddo..',
      '..........',
    ],
  },
  wood: {
    pal: { o: O, l: '#c89a5a', w: '#8a5a32', r: '#e0c08a' },
    rows: [
      '..........',
      '......llr.',
      '....llwlr.',
      '..llwllwo.',
      'rllwllwo..',
      'rlwllwo...',
      '.wwwwo....',
      '..........',
    ],
  },
};

const face = (mouth: string[], skin: string) => ({
  pal: { o: O, y: skin, e: O },
  rows: ['..oooooo..', '.oyyyyyyo.', 'oyyyyyyyyo', 'oyyeyyeyyo', 'oyyyyyyyyo', ...mouth, '.oyyyyyyo.', '..oooooo..'],
});

/** «Удовлетворённость»: a face per mood level. */
export const MOOD_ICONS: Record<'happy' | 'ok' | 'sad', Icon> = {
  happy: face(['oyeyyyyeyo', 'oyyeeeeyyo'], '#f2c94c'),
  ok: face(['oyyyyyyyyo', 'oyyeeeeyyo'], '#d9b85a'),
  sad: face(['oyyeeeeyyo', 'oyeyyyyeyo'], '#c98a4a'),
};

export const MOOD_TEXT: Record<'happy' | 'ok' | 'sad', string> = {
  happy: 'доволен',
  ok: 'терпит',
  sad: 'недоволен',
};
