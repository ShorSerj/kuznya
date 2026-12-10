// «Мастерская», second red side tab: «Строительство». Tabs like the equipment side; «Построить» sells
// wall segments (a wall, a wall with a door, a wall with a window) and the X that takes one down.
// A click picks the piece and the scene shows the plot's 4x4 blocks: walls go on their edges. The whole plot is
// usable from the start; walls are only for the look and passages (Ser).
// «Пол» lays decorative floor coverings on whole blocks; the look of the upper and lower wall comes later.

import { useState, type ReactNode } from 'react';
import { FLOOR_DEFS, FLOOR_KINDS, PLOT_H, PLOT_W, REFUND, SOON_FLOORS, WALL_DEFS, WALL_KINDS, type FloorKind, type WallKind } from '../../game/data';
import { floorBlocker, parseEdge, removeWallBlocker, wallBlocker, type GameState } from '../../game/state';
import { getMode, getWallHover, setMode } from '../../game/store';
import { floorThumb, wallThumb } from '../stationThumbs';

type Tab = 'build' | 'upper' | 'lower' | 'floor';

const TABS: { id: Tab; name: string; soon?: string }[] = [
  { id: 'build', name: 'Построить' },
  { id: 'upper', name: 'Верхняя стена', soon: 'Отделка верхней части стен появится позже.' },
  { id: 'lower', name: 'Нижняя стена', soon: 'Отделка нижней части стен появится позже.' },
  { id: 'floor', name: 'Пол' },
];

let lastTab: Tab = 'build';

type Pick = WallKind | 'remove';

const pickName = (p: Pick) => (p === 'remove' ? 'Снести стену' : WALL_DEFS[p].name);
const pickDesc = (p: Pick) =>
  p === 'remove'
    ? `Убирает стену, дверь или окно; вернётся половина цены. Кузня может стоять и совсем без стен.`
    : WALL_DEFS[p].desc;

interface Tip {
  title: string;
  text: string;
  price?: number;
  top: number;
  right: number;
}

export function WallsTab({ s }: { s: GameState }) {
  const [tab, setTabState] = useState<Tab>(lastTab);
  const [hover, setHover] = useState<Tip | null>(null);
  const setTab = (t: Tab) => {
    lastTab = t;
    setTabState(t);
    setHover(null);
  };
  const mode = getMode();
  const picked = mode?.type === 'wall' ? mode.kind : null;
  const floorPick = mode?.type === 'floor' ? mode.kind : null;
  const cur = TABS.find((t) => t.id === tab)!;

  const tile = (p: Pick) => {
    const cost = p === 'remove' ? 0 : WALL_DEFS[p].cost;
    const poor = s.coins < cost;
    const chosen = picked === p;
    const tip = { title: pickName(p), text: `${pickDesc(p)}${poor ? ` Не хватает ${cost - s.coins} мон.` : ''}`, price: cost || undefined };
    return (
      <button
        key={p}
        className={`shop-tile${poor ? ' poor' : ''}${chosen ? ' chosen' : ''}`}
        aria-disabled={poor}
        aria-pressed={chosen}
        aria-label={cost ? `${pickName(p)}, ${cost} монет` : pickName(p)}
        onMouseEnter={(ev) => {
          const tileBox = ev.currentTarget.getBoundingClientRect();
          const panel = ev.currentTarget.closest('.window')?.getBoundingClientRect() ?? tileBox;
          setHover({ ...tip, top: tileBox.top, right: window.innerWidth - panel.left + 8 });
        }}
        onMouseLeave={() => setHover(null)}
        onClick={() => {
          if (poor) return;
          setMode(chosen ? null : { type: 'wall', kind: p });
        }}
      >
        <img src={wallThumb(p === 'remove' ? 'wall' : p)} alt="" draggable={false} />
        {p === 'remove' && <span className="wall-x" aria-hidden />}
        {cost > 0 && <span className="shop-price">{cost}</span>}
      </button>
    );
  };

  /** A «Пол» tile: a covering, or the X that takes one up. */
  const floorTile = (p: FloorKind | 'remove') => {
    const name = p === 'remove' ? 'Снять пол' : FLOOR_DEFS[p].name;
    const cost = p === 'remove' ? 0 : FLOOR_DEFS[p].cost;
    const poor = s.coins < cost;
    const chosen = floorPick === p;
    const desc =
      p === 'remove'
        ? 'Снимает покрытие с огромной клетки; вернётся половина цены.'
        : `${FLOOR_DEFS[p].desc} Кладётся на огромную клетку 4×4, только для красоты.`;
    return (
      <button
        key={p}
        className={`shop-tile${poor ? ' poor' : ''}${chosen ? ' chosen' : ''}`}
        aria-disabled={poor}
        aria-pressed={chosen}
        aria-label={cost ? `${name}, ${cost} монет` : name}
        onMouseEnter={(ev) => {
          const tileBox = ev.currentTarget.getBoundingClientRect();
          const panel = ev.currentTarget.closest('.window')?.getBoundingClientRect() ?? tileBox;
          const text = `${desc}${poor ? ` Не хватает ${cost - s.coins} мон.` : ''}`;
          setHover({ title: name, text, price: cost || undefined, top: tileBox.top, right: window.innerWidth - panel.left + 8 });
        }}
        onMouseLeave={() => setHover(null)}
        onClick={() => !poor && setMode(chosen ? null : { type: 'floor', kind: p })}
      >
        <img src={floorThumb(p === 'remove' ? 'planks' : p)} alt="" draggable={false} />
        {p === 'remove' && <span className="wall-x" aria-hidden />}
        {cost > 0 && <span className="shop-price">{cost}</span>}
      </button>
    );
  };

  // what a click on the wall line or block under the pointer would do
  const edge = getWallHover();
  let status: { ok: boolean; text: string } | null = null;
  if (floorPick && edge?.startsWith('b')) {
    const [i, j] = edge.slice(1).split(',').map(Number);
    if (floorPick === 'remove') {
      const kind = s.floors[`${i},${j}`];
      status = kind
        ? { ok: true, text: `Кликните, чтобы снять (+${Math.floor(FLOOR_DEFS[kind].cost * REFUND)} мон.).` }
        : { ok: false, text: 'Здесь нет покрытия.' };
    } else {
      const why = floorBlocker(s, i, j, floorPick);
      status = why ? { ok: false, text: `Нельзя: ${why}.` } : { ok: true, text: 'Кликните, чтобы уложить.' };
    }
  } else if (picked && edge && !edge.startsWith('b')) {
    const e = parseEdge(edge);
    const why = picked === 'remove' ? removeWallBlocker(s, e) : wallBlocker(s, e, picked);
    const back = picked === 'remove' && s.walls[edge] ? Math.floor(WALL_DEFS[s.walls[edge]].cost * REFUND) : 0;
    status = why
      ? { ok: false, text: `Нельзя: ${why}.` }
      : { ok: true, text: picked === 'remove' ? `Кликните, чтобы снести (+${back} мон.).` : 'Кликните, чтобы построить.' };
  }

  return (
    <div className="shop">
      <div className="shop-tabs walls-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`shop-tab${tab === t.id ? ' active' : ''}${t.soon ? ' soon' : ''}`}
            onClick={() => setTab(t.id)}
            title={t.soon ? 'Скоро' : undefined}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div className="shop-hint">
        {floorPick ? (
          <div className="shop-chosen">
            <div className="shop-chosen-pic">
              <img src={floorThumb(floorPick === 'remove' ? 'planks' : floorPick)} alt="" draggable={false} />
              {floorPick === 'remove' && <span className="wall-x" aria-hidden />}
            </div>
            <div className="shop-chosen-text">
              <strong>{floorPick === 'remove' ? 'Снять пол' : FLOOR_DEFS[floorPick].name}</strong>
              {floorPick !== 'remove' && <span className="shop-chosen-price">{FLOOR_DEFS[floorPick].cost}</span>}
              <span className={status ? (status.ok ? 'wall-ok' : 'wall-no') : ''}>{status?.text ?? 'Наведите на огромную клетку.'}</span>
            </div>
          </div>
        ) : picked ? (
          <div className="shop-chosen">
            <div className="shop-chosen-pic">
              <img src={wallThumb(picked === 'remove' ? 'wall' : picked)} alt="" draggable={false} />
              {picked === 'remove' && <span className="wall-x" aria-hidden />}
            </div>
            <div className="shop-chosen-text">
              <strong>{pickName(picked)}</strong>
              {picked !== 'remove' && <span className="shop-chosen-price">{WALL_DEFS[picked].cost}</span>}
              <span className={status ? (status.ok ? 'wall-ok' : 'wall-no') : ''}>{status?.text ?? 'Наведите на линию огромной клетки.'}</span>
            </div>
          </div>
        ) : cur.soon ? (
          <>
            <strong>Скоро</strong>
            <span>{cur.soon}</span>
          </>
        ) : tab === 'floor' ? (
          <span className="shop-hint-main">Покрытие кладётся на огромную клетку 4×4. Это только для красоты.</span>
        ) : (
          <span className="shop-hint-main">Стены ставятся по линиям огромных клеток 4×4. Они только для вида и проходов: оборудование можно ставить на весь участок.</span>
        )}
      </div>

      {hover && (
        <div className="shop-tip" style={{ top: hover.top, right: hover.right }}>
          <div className="shop-tip-head">
            <strong>{hover.title}</strong>
            {hover.price !== undefined && <span className="shop-tip-price">{hover.price}</span>}
          </div>
          <div>{hover.text}</div>
        </div>
      )}

      <div className="shop-list">
        {tab === 'build' && (
          <section>
            <h4>Стены</h4>
            <div className="shop-grid">{(['remove', ...WALL_KINDS] as Pick[]).map(tile)}</div>
            <p className="walls-size">
              Участок {PLOT_W}×{PLOT_H} огромных клеток: оборудование можно ставить везде, стены — для вида и проходов.
            </p>
          </section>
        )}
        {tab === 'floor' && (
          <section>
            <h4>Напольные покрытия</h4>
            <div className="shop-grid">
              {(['remove', ...FLOOR_KINDS] as (FloorKind | 'remove')[]).map(floorTile)}
              {SOON_FLOORS.map((f) => (
                <button
                  key={f.id}
                  className="shop-tile locked soon"
                  aria-disabled
                  aria-label={`${f.name}, скоро`}
                  onMouseEnter={(ev) => {
                    const tileBox = ev.currentTarget.getBoundingClientRect();
                    const panel = ev.currentTarget.closest('.window')?.getBoundingClientRect() ?? tileBox;
                    setHover({ title: f.name, text: 'Скоро.', top: tileBox.top, right: window.innerWidth - panel.left + 8 });
                  }}
                  onMouseLeave={() => setHover(null)}
                >
                  <img src={floorThumb(f.id)} alt="" draggable={false} />
                </button>
              ))}
            </div>
          </section>
        )}
        {cur.soon && <p className="shop-empty">Скоро</p>}
      </div>
    </div>
  );
}

/** Red bookmark tabs on the left of the «Мастерская» window: equipment (anvil) and building (bricks). */
export type Side = 'equip' | 'walls';

export function SideTabs({ side, onSide }: { side: Side; onSide: (s: Side) => void }) {
  const tabs: { id: Side; title: string; icon: ReactNode }[] = [
    { id: 'equip', title: 'Оборудование', icon: <AnvilIcon /> },
    { id: 'walls', title: 'Строительство: стены, двери, окна', icon: <BricksIcon /> },
  ];
  return (
    <div className="side-tabs">
      {tabs.map((t) => (
        <button
          key={t.id}
          className={`side-tab${side === t.id ? ' active' : ''}`}
          onClick={() => onSide(t.id)}
          aria-pressed={side === t.id}
          aria-label={t.title}
          title={t.title}
        >
          {t.icon}
        </button>
      ))}
    </div>
  );
}

function AnvilIcon() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden>
      <rect x="1" y="2" width="10" height="2" />
      <rect x="0" y="2" width="1" height="1" />
      <rect x="3" y="4" width="6" height="2" />
      <rect x="4" y="6" width="4" height="2" />
      <rect x="2" y="8" width="8" height="2" />
    </svg>
  );
}

function BricksIcon() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden>
      <rect x="0" y="1" width="5" height="2" />
      <rect x="6" y="1" width="6" height="2" />
      <rect x="0" y="4" width="2" height="2" />
      <rect x="3" y="4" width="6" height="2" />
      <rect x="10" y="4" width="2" height="2" />
      <rect x="0" y="7" width="5" height="2" />
      <rect x="6" y="7" width="6" height="2" />
      <rect x="0" y="10" width="2" height="2" />
      <rect x="3" y="10" width="6" height="2" />
      <rect x="10" y="10" width="2" height="2" />
    </svg>
  );
}
