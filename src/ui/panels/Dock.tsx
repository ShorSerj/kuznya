// Bottom icon dock: each icon opens its section in a window over the scene.
// A second click on the same icon, the × or Esc closes it.

import { learnableCount, type GameState } from '../../game/state';
import { getLocation, getMode, isAssigning, setAssigning } from '../../game/store';
import { ForestShop } from './ForestShop';
import { MineShop } from './MineShop';
import { PixelIcon, type Icon } from '../PixelIcon';
import { QueuePanel, SmithChips } from '../QueuePanel';
import { BlueprintsTab } from './BlueprintsTab';
import { BuildTab } from './BuildTab';
import { GrowTab } from './GrowTab';
import { OrdersTab } from './OrdersTab';
import { StoreTab } from './StoreTab';
import { WorkTab } from './WorkTab';
import { WorkersTab } from './WorkersTab';
import { WORKER_ICON } from '../workerIcons';

export type Section = 'work' | 'store' | 'orders' | 'build' | 'grow' | 'workers' | 'blueprints';

const O = '#1a1410';

// 12x12 pixel icons, same style as the resource strip
const ICONS: Record<Section, Icon> = {
  work: {
    pal: { o: O, m: '#9aa3a8', h: '#c9d0d4', w: '#8a5a32', l: '#b07a48' },
    rows: [
      '............',
      '.oooooo.....',
      'ohhhmmmo....',
      'ommmmmmo....',
      '.ooomwoo....',
      '....owlo....',
      '....owlo....',
      '....owlo....',
      '....owlo....',
      '....owlo....',
      '....oooo....',
      '............',
    ],
  },
  store: {
    pal: { o: O, w: '#8a5a32', l: '#b07a48', d: '#5e3c22', i: '#9aa3a8' },
    rows: [
      '............',
      '............',
      '.oooooooooo.',
      'olllllllllo.',
      'owwwwwwwwwo.',
      'oddddiidddo.',
      'oooooiioooo.',
      'olllllllllo.',
      'owwwwwwwwwo.',
      'owwwwwwwwwo.',
      'oddddddddddo',
      '.oooooooooo.',
    ],
  },
  orders: {
    pal: { o: O, p: '#e8dcc8', s: '#bfae92', t: '#6b5a48', r: '#9c4a24' },
    rows: [
      '............',
      '.ooooooooo..',
      'osppppppppo.',
      '.oppppppppo.',
      '.opttttttpo.',
      '.oppppppppo.',
      '.optttttppo.',
      '.oppppppppo.',
      '.opttttpprro',
      '.oppppppprro',
      '.oooooooooo.',
      '............',
    ],
  },
  build: {
    pal: { o: O, m: '#6c7177', h: '#a9b0b6', d: '#3e3a38' },
    rows: [
      '............',
      '............',
      '............',
      'oooooooooo..',
      'ohhhhhhhhhoo',
      '.ommmmmmmmmo',
      '..oommmmoo..',
      '....ommo....',
      '....ommo....',
      '..oommmmoo..',
      '.odddddddddo',
      '.oooooooooo.',
    ],
  },
  grow: {
    pal: { o: O, e: '#ff8a3d', y: '#f0b84a' },
    rows: [
      '.....oo.....',
      '....oyyo....',
      '...oyeeyo...',
      '..oyeeeeyo..',
      '.oyeeeeeeyo.',
      'ooooeeeeoooo',
      '...oeeeeo...',
      '...oeeeeo...',
      '...oeeeeo...',
      '...oeeeeo...',
      '...oooooo...',
      '............',
    ],
  },
  workers: WORKER_ICON,
  // a rolled-up drawing: paper with a blue sheet and a square-and-compass sketch
  blueprints: {
    pal: { o: O, b: '#3d78b8', l: '#8fc0ee', p: '#e8dcc8' },
    rows: [
      '............',
      '.oooooooooo.',
      'obbbbbbbbbbo',
      'oblllllllbbo',
      'oblbbbbblbbo',
      'oblbllbblbbo',
      'oblbllbblbbo',
      'oblbbbbblbbo',
      'oblllllllbbo',
      'obbbbbbbbbbo',
      '.oooooooooo.',
      '............',
    ],
  },
};

const TITLES: Record<Section, string> = {
  work: 'Работа',
  store: 'Склад',
  orders: 'Заказы',
  build: 'Мастерская',
  grow: 'Развитие',
  workers: 'Работники',
  blueprints: 'Чертежи',
};

/** Window headings that say more than the dock label. */
const HEADINGS: Partial<Record<Section, string>> = { orders: 'Заказы торговцев', grow: 'Дерево мастерства' };

export const SECTIONS = Object.keys(TITLES) as Section[];

export function Dock({ s, open, onOpen }: { s: GameState; open: Section | null; onOpen: (x: Section | null) => void }) {
  // the badge counts offers waiting for an answer
  const badges: Partial<Record<Section, number>> = {
    orders: s.orders.filter((o) => !o.accepted).length,
    // skills that can be learned right now
    grow: learnableCount(s),
  };
  // while placing equipment other windows step aside so the floor is free; the workshop
  // panel stays (it is placing from it), the scene fits beside it
  const hidden = getMode() !== null && open !== 'build';
  return (
    <>
      {open && !hidden && (
        <div className={`window window-${open}`} role="dialog" aria-label={TITLES[open]}>
          <div className="window-head">
            <h2>{open === 'build' && getLocation() === 'forest' ? 'Мастерская леса' : open === 'build' && getLocation() === 'mine' ? 'Мастерская шахты' : (HEADINGS[open] ?? TITLES[open])}</h2>
            <button className="small ghost" onClick={() => onOpen(null)} title="Закрыть (Esc)" aria-label="Закрыть">
              ×
            </button>
          </div>
          {open === 'work' && (
            // recipes scroll on their own and the queue keeps its place below,
            // so adding tasks never pushes the buttons away
            <div className="window-body work">
              <div className="work-top">
                <label className="toggle" title="Давать задачи конкретным кузнецам, у каждого своя очередь">
                  <input type="checkbox" checked={isAssigning()} onChange={(e) => setAssigning(e.target.checked)} />
                  Распределять задачи по кузнецам
                </label>
                {isAssigning() && <SmithChips s={s} />}
              </div>
              <div className="work-recipes">
                <WorkTab s={s} />
              </div>
              <div className="work-queue">
                <h3>Очередь</h3>
                <QueuePanel s={s} />
              </div>
            </div>
          )}
          <div className="window-body" hidden={open === 'work'}>
            {open === 'store' && <StoreTab s={s} />}
            {open === 'orders' && <OrdersTab s={s} />}
            {/* the forest has its own shop: nothing of the forge is built there */}
            {open === 'build' && (getLocation() === 'forest' ? <ForestShop s={s} /> : getLocation() === 'mine' ? <MineShop s={s} /> : <BuildTab s={s} />)}
            {open === 'grow' && <GrowTab s={s} />}
            {open === 'workers' && <WorkersTab s={s} />}
            {open === 'blueprints' && <BlueprintsTab s={s} />}
          </div>
        </div>
      )}
      <nav className="dock">
        {SECTIONS.map((id, i) => (
          <button
            key={id}
            className={`dock-btn ${open === id ? 'active' : ''}`}
            onClick={() => onOpen(open === id ? null : id)}
            title={`${TITLES[id]} (${i + 1})`}
            aria-pressed={open === id}
          >
            <PixelIcon icon={ICONS[id]} className="dock-icon" />
            <span>{TITLES[id]}</span>
            {badges[id] ? <span className="badge">{badges[id]}</span> : null}
          </button>
        ))}
      </nav>
    </>
  );
}
