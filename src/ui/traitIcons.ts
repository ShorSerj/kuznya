// Pixel icons of the worker traits: the tile frame is green for a strength, red for a weakness.

import type { TraitId } from '../game/state';
import type { Icon } from './PixelIcon';

const O = '#1a1410';

const coins: Icon = {
  pal: { o: O, y: '#e0b040', h: '#f6d878', d: '#9a7020' },
  rows: [
    '............',
    '...oooooo...',
    '..ohhhhhhyo.',
    '..oyyyyyydo.',
    '...oooooo...',
    '..ohhhhhhyo.',
    '..oyyyyyydo.',
    '...oooooo...',
    '..ohhhhhhyo.',
    '..oyyyyyydo.',
    '...oooooo...',
    '............',
  ],
};

const boot: Icon = {
  pal: { o: O, b: '#6b4a2b', l: '#8a6440', s: '#3a2818' },
  rows: [
    '...oooo.....',
    '...obbo.....',
    '...obbo.....',
    '...oblo.....',
    '...obbo.....',
    '...obbo.....',
    '...obbbooo..',
    '...obbbbbbo.',
    '..obbbbbbbbo',
    '..osssssssso',
    '...oooooooo.',
    '............',
  ],
};

const hammer: Icon = {
  pal: { o: O, m: '#9aa3a8', h: '#c9d0d4', w: '#8a5a32' },
  rows: [
    '............',
    '.ooooooo....',
    'ohhhhhhmo...',
    'ommmmmmmo...',
    '.oooowoo....',
    '....owo.....',
    '....owo.....',
    '....owo.....',
    '....owo.....',
    '....owo.....',
    '....ooo.....',
    '............',
  ],
};

const crackedBlade: Icon = {
  pal: { o: O, m: '#c7743c', h: '#e8a070', r: '#ff5030', w: '#6b4a2b' },
  rows: [
    '.........oo.',
    '........ohho',
    '.......ohmo.',
    '......ormo..',
    '.....ohro...',
    '....ohmo....',
    '...ohmo.....',
    '..ooo.......',
    '.owo........',
    'owo.........',
    'oo..........',
    '............',
  ],
};

const xp: Icon = {
  pal: { o: '#c8d060', d: '#6a7020' },
  rows: [
    '............',
    '............',
    'o...o.ooo...',
    'o...o.o..o..',
    '.o.o..o..o..',
    '..o...ooo...',
    '.o.o..o.....',
    'o...o.o.....',
    'o...o.o.....',
    '............',
    '............',
    '............',
  ],
};

const scroll: Icon = {
  pal: { o: O, p: '#e8dcc8', s: '#bfae92', b: '#3a6ea8' },
  rows: [
    '............',
    '.oooooooooo.',
    'ospppppppppo',
    '.opbbbbbbpo.',
    '.opbppppbpo.',
    '.opbpbbpbpo.',
    '.opbppppbpo.',
    '.opbbbbbbpo.',
    '.oppppppppo.',
    'ospppppppppo',
    '.oooooooooo.',
    '............',
  ],
};

export const TRAIT_ICONS: Record<TraitId, Icon> = {
  thrifty: coins,
  greedy: coins,
  swift: boot,
  slow: boot,
  steady: hammer,
  careless: crackedBlade,
  quickLearner: xp,
  slowLearner: xp,
  draftsman: scroll,
  axeman: hammer,
  pickman: hammer,
  frail: xp,
};
