// «Мастерская»: a shop-like panel of equipment. Tabs on top, a hint box that shows the chosen
// item while it is placed, tiles grouped by trade below; hovering a tile shows a tooltip to the
// left of the panel, a click starts placing it and the panel stays open.
// Moving and taking equipment down sit in the fixed footer. Nothing shifts as you click:
// the hint box has a fixed height and the list scrolls on its own.

import { useState } from 'react';
import { storeCost, FOOD_KINDS, GENERAL_STORAGE, ITEMS, LIGHT_KINDS, MATERIALS, RECIPE_BY_ID, REFUND, SEAT_KINDS, STATION_AFTER, STATION_DEFS, STATION_UPGRADE, UPGRADES, isRestKind } from '../../game/data';
import type { ItemId, StationKind } from '../../game/data';
import type { Station } from '../../game/state';
import { binCap, canBuild, chestCap, knownMaterial, removeBlocker, removeStation, stationBusy, stationName, stationSize } from '../../game/state';
import type { GameState } from '../../game/state';
import { act, getMode, setMode } from '../../game/store';
import { soonThumb, stationThumb } from '../stationThumbs';
import type { SoonRest } from '../../scene3d/restModels';
import { SideTabs, WallsTab, type Side } from './WallsTab';

/** Tab «Работники»: where workers rest and what they eat; the greyed ones come later. */
const REST_GROUPS: { name: string; kinds: Entry['kind'][]; soon: { id: SoonRest; name: string }[] }[] = [
  {
    name: 'Места',
    kinds: SEAT_KINDS,
    soon: [
      { id: 'pouf', name: 'Мягкий пуф' },
      { id: 'sofa', name: 'Диван' },
    ],
  },
  { name: 'Еда и напитки', kinds: FOOD_KINDS, soon: [{ id: 'banquet', name: 'Пиршественный стол' }] },
];

type Tab = 'tools' | 'shop' | 'decor' | 'light' | 'stairs' | 'workers';

const TABS: { id: Tab; name: string; soon?: string }[] = [
  { id: 'tools', name: 'Инструменты' },
  { id: 'shop', name: 'Магазин', soon: 'Прилавок и витрины для торговли прямо из кузни появятся позже.' },
  { id: 'decor', name: 'Декор', soon: 'Убранство мастерской появится позже.' },
  { id: 'light', name: 'Освещение' },
  { id: 'stairs', name: 'Лестница', soon: 'Второй этаж и лестница появятся позже.' },
  { id: 'workers', name: 'Работники' },
];

interface Entry {
  kind: StationKind;
  item?: ItemId;
  /** 2 for a level-2 storage or chest (needs «Хранилища II»). */
  lvl?: 2;
}

const GROUPS: { name: string; entries: Entry[] }[] = [
  { name: 'Обработка металла', entries: [{ kind: 'forge' }, { kind: 'smelter' }, { kind: 'bloomery' }, { kind: 'anvil' }, { kind: 'barrel' }, { kind: 'grindstone' }] },
  { name: 'Столярное дело', entries: [{ kind: 'workbench' }] },
  { name: 'Разработка', entries: [{ kind: 'drafting' }] },
  {
    name: 'Хранение',
    // the general storage is off (GENERAL_STORAGE): only storages for one material
    entries: [
      { kind: 'chest' },
      ...(GENERAL_STORAGE ? [{ kind: 'storage' as const }] : []),
      ...MATERIALS.map((item) => ({ kind: 'bin' as const, item })),
      { kind: 'chest', lvl: 2 },
      ...MATERIALS.map((item) => ({ kind: 'bin' as const, item, lvl: 2 as const })),
    ],
  },
];

const HINT = 'Нажмите на предмет снизу, чтобы выбрать его.';

// the open tab outlives the window, so reopening it lands where you left
let lastTab: Tab = 'tools';

function entryName(e: Entry) {
  const name = e.kind === 'bin' && e.item ? `Склад: ${ITEMS[e.item].name.toLowerCase()}` : STATION_DEFS[e.kind].name;
  return e.lvl === 2 ? `${name}, 2 ур.` : name;
}

function entryDesc(e: Entry) {
  const d = STATION_DEFS[e.kind];
  if (e.kind === 'bin') return `Хранит ещё ${binCap({ lvl: e.lvl } as Station)} шт. этого материала.${e.lvl === 2 ? ' Крепче и вдвое вместительнее склада 1 ур.' : ''}`;
  if (e.kind === 'chest') return `${d.desc} Вмещает ${chestCap({ lvl: e.lvl } as Station)} изделий.${e.lvl === 2 ? ' Крепче и вдвое вместительнее сундука 1 ур.' : ''}`;
  if (d.seats) return `${d.desc} Мест: ${d.seats}.`;
  return d.desc;
}

/** Tooltip beside a tile, to the left of the panel like in a shop. */
interface Tip {
  title: string;
  /** «(Уровень комфорта: N)» under the title, for the rest corner. */
  sub?: string;
  text: string;
  price?: number;
  /** screen top of the tile and left edge of the panel */
  top: number;
  right: number;
}

function tipAt(el: HTMLElement, t: Omit<Tip, 'top' | 'right'>): Tip {
  const tile = el.getBoundingClientRect();
  const panel = el.closest('.window')?.getBoundingClientRect() ?? tile;
  return { ...t, top: tile.top, right: window.innerWidth - panel.left + 8 };
}

let lastSide: Side = 'equip';

/** The window: red side tabs on its left switch between equipment and «Строительство» (walls). */
export function BuildTab({ s }: { s: GameState }) {
  const [side, setSideState] = useState<Side>(lastSide);
  const setSide = (x: Side) => {
    lastSide = x;
    setSideState(x);
    // what was being placed belongs to the other side
    if (getMode()) setMode(null);
  };
  return (
    <>
      <SideTabs side={side} onSide={setSide} />
      {side === 'equip' ? <EquipShop s={s} /> : <WallsTab s={s} />}
    </>
  );
}

function EquipShop({ s }: { s: GameState }) {
  const [tab, setTabState] = useState<Tab>(lastTab);
  const [hover, setHover] = useState<Tip | null>(null);
  const [removing, setRemoving] = useState(false);
  const setTab = (t: Tab) => {
    lastTab = t;
    setTabState(t);
    setRemoving(false);
    setHover(null);
  };
  const mode = getMode();
  const moving = mode?.type === 'move';
  const cur = TABS.find((t) => t.id === tab)!;
  const bellows = s.upgrades.includes('bellows');

  const tile = (e: Entry) => {
    const d = STATION_DEFS[e.kind];
    const unknown = e.kind === 'bin' && e.item !== undefined && !knownMaterial(s, e.item);
    // the smelter waits for «Плавка меди» in «Дерево мастерства»
    const lvl2Locked = e.lvl === 2 && !s.upgrades.includes('storage2');
    const unstudied = !canBuild(s, e.kind) || lvl2Locked;
    const locked = unknown || unstudied;
    const cost = storeCost(e.kind, e.lvl);
    const poor = s.coins < cost;
    const have = s.stations.filter((x) => x.kind === e.kind && (e.kind !== 'bin' || x.item === e.item) && x.lvl === e.lvl).length;
    const after = RECIPE_BY_ID[STATION_AFTER[e.kind] ?? ''];
    const tip = lvl2Locked
      ? { title: entryName(e), text: `${entryDesc(e)} Сначала изучите «Хранилища II» в «Дереве мастерства».` }
      : unstudied
      ? { title: entryName(e), text: `${d.desc} Сначала изучите «${after?.study ?? after?.name ?? UPGRADES.find((u) => u.id === STATION_UPGRADE[e.kind])?.name}» в «Дереве мастерства».` }
      : unknown
      ? { title: entryName(e), text: 'Этот материал кузне пока неизвестен.' }
      : {
          title: entryName(e),
          sub: isRestKind(e.kind) ? `(Уровень комфорта: ${d.comfort ?? 0})` : d.light ? `(Светит на ${d.light} ${cells(d.light)})` : undefined,
          text: `${entryDesc(e)} Есть: ${have}.${poor ? ` Не хватает ${cost - s.coins} мон.` : ''}`,
          price: cost,
        };
    const chosen = mode?.type === 'build' && mode.kind === e.kind && mode.item === e.item && mode.lvl === e.lvl;
    return (
      <button
        key={`${e.kind}:${e.item ?? ''}:${e.lvl ?? 1}`}
        className={`shop-tile${locked ? ' locked' : ''}${poor && !locked ? ' poor' : ''}${chosen ? ' chosen' : ''}`}
        aria-disabled={locked || poor}
        aria-pressed={chosen}
        aria-label={`${entryName(e)}, ${cost} монет`}
        onMouseEnter={(ev) => setHover(tipAt(ev.currentTarget, tip))}
        onMouseLeave={() => setHover(null)}
        onClick={() => {
          if (locked || poor) return;
          // a second click on the chosen tile puts it back
          setMode(chosen ? null : { type: 'build', kind: e.kind, item: e.item, lvl: e.lvl });
        }}
      >
        <img src={stationThumb(e.kind, e.item, bellows, undefined, e.lvl)} alt="" draggable={false} />
        {e.lvl === 2 && <span className="shop-lvl">2 ур.</span>}
        {d.seats && <span className="shop-seats">+{d.seats}<SeatIcon /></span>}
        {!locked && <span className="shop-price">{cost}</span>}
      </button>
    );
  };

  const soonTile = (x: { id: SoonRest; name: string }) => (
    <button
      key={x.id}
      className="shop-tile locked soon"
      aria-disabled
      aria-label={`${x.name}, скоро`}
      onMouseEnter={(ev) => setHover(tipAt(ev.currentTarget, { title: x.name, text: 'Скоро.' }))}
      onMouseLeave={() => setHover(null)}
    >
      <img src={soonThumb(x.id)} alt="" draggable={false} />
    </button>
  );


  // the chosen item while it is being placed, as a card in the hint box
  const chosen = mode?.type === 'build' ? { kind: mode.kind, item: mode.item, lvl: mode.lvl } : null;

  return (
    <div className="shop">
      <div className="shop-tabs">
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
        {chosen ? (
          <div className="shop-chosen">
            <div className="shop-chosen-pic">
              <img src={stationThumb(chosen.kind, chosen.item, bellows, undefined, chosen.lvl)} alt="" draggable={false} />
              <span className="shop-size">{stationSize(chosen.kind, chosen.item).w}×{stationSize(chosen.kind, chosen.item).d}</span>
            </div>
            <div className="shop-chosen-text">
              <strong>{entryName(chosen)}</strong>
              <span className="shop-chosen-price">{storeCost(chosen.kind, chosen.lvl)}</span>
            </div>
          </div>
        ) : cur.soon ? (
          <>
            <strong>Скоро</strong>
            <span>{cur.soon}</span>
          </>
        ) : (
          <span className="shop-hint-main">{moving ? 'Кликните оборудование на сцене, затем клетку, куда его поставить.' : HINT}</span>
        )}
      </div>

      {hover && (
        <div className="shop-tip" style={{ top: hover.top, right: hover.right }}>
          <div className="shop-tip-head">
            <strong>{hover.title}</strong>
            {hover.price !== undefined && <span className="shop-tip-price">{hover.price}</span>}
          </div>
          {hover.sub && <div>{hover.sub}</div>}
          <div>{hover.text}</div>
        </div>
      )}

      <div className="shop-list">
        {tab === 'tools' &&
          !removing &&
          GROUPS.map((g) => (
            <section key={g.name}>
              <h4>{g.name}</h4>
              <div className="shop-grid">{g.entries.map(tile)}</div>
            </section>
          ))}

        {(tab === 'tools' || tab === 'workers' || tab === 'light') && removing && (
          <section>
            <h4>Разобрать оборудование</h4>
            {s.stations.filter((st) => !STATION_DEFS[st.kind].fixed).map((st) => {
              const why = removeBlocker(s, st.uid);
              return (
                <div key={st.uid} className="queue-row">
                  <span>
                    {stationName(st)}
                    {stationBusy(s, st.uid) && <span className="muted"> · занято</span>}
                  </span>
                  <button
                    className="small"
                    disabled={why !== null}
                    title={why ?? `Вернётся ${Math.floor(storeCost(st.kind, st.lvl) * REFUND)} монет`}
                    onClick={() => act((g) => removeStation(g, st.uid))}
                  >
                    Разобрать
                  </button>
                </div>
              );
            })}
          </section>
        )}

        {tab === 'light' && !removing && (
          <section>
            <h4>Светильники</h4>
            <div className="shop-grid">{LIGHT_KINDS.map((kind) => tile({ kind }))}</div>
          </section>
        )}

        {tab === 'workers' &&
          !removing &&
          REST_GROUPS.map((g) => (
            <section key={g.name}>
              <h4>{g.name}</h4>
              <div className="shop-grid">
                {g.kinds.map((kind) => tile({ kind }))}
                {g.soon.map(soonTile)}
              </div>
            </section>
          ))}

        {cur.soon && <p className="shop-empty">Скоро</p>}
      </div>

      {/* always there, so switching tabs does not change the list's height */}
      <div className="shop-foot">
        <button
          className={moving ? 'primary' : ''}
          title="Кликните оборудование на сцене, затем клетку, куда его поставить. Q/E — повернуть."
          onClick={() => setMode(moving ? null : { type: 'move', uid: null })}
        >
          Переставить
        </button>
        <button
          className={removing ? 'primary' : ''}
          onClick={() => {
            if (tab !== 'tools' && tab !== 'workers' && tab !== 'light') setTab('tools');
            setRemoving(!removing);
          }}
        >
          {removing ? 'Назад к покупке' : 'Разобрать'}
        </button>
      </div>
    </div>
  );
}

/** «клетку / клетки / клеток» after a number. */
function cells(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'клетку';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'клетки';
  return 'клеток';
}

/** A little person, beside «+N» on seat tiles: how many sit there. */
function SeatIcon() {
  return (
    <svg className="seat-icon" viewBox="0 0 8 8" aria-hidden>
      <rect x="3" y="0" width="2" height="2" />
      <rect x="2" y="3" width="4" height="2" />
      <rect x="1" y="5" width="6" height="3" />
    </svg>
  );
}
