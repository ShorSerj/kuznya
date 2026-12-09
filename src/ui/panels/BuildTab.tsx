// «Мастерская»: a shop-like panel of equipment. Tabs on top, a hint box that shows the chosen
// item while it is placed, tiles grouped by trade below; hovering a tile shows a tooltip to the
// left of the panel, a click starts placing it and the panel stays open.
// Moving and taking equipment down sit in the fixed footer. Nothing shifts as you click:
// the hint box has a fixed height and the list scrolls on its own.

import { useState } from 'react';
import { BIN_CAP, CHEST_CAP, GENERAL_STORAGE, ITEMS, MATERIALS, REFUND, STATION_DEFS, UPGRADES } from '../../game/data';
import type { ItemId, StationKind } from '../../game/data';
import { buyUpgrade, knownMaterial, removeBlocker, removeStation, stationBusy, stationName } from '../../game/state';
import type { GameState } from '../../game/state';
import { act, getMode, setMode } from '../../game/store';
import { smithThumb, stationThumb } from '../stationThumbs';

type Tab = 'tools' | 'shop' | 'decor' | 'light' | 'stairs' | 'workers';

const TABS: { id: Tab; name: string; soon?: string }[] = [
  { id: 'tools', name: 'Инструменты' },
  { id: 'shop', name: 'Магазин', soon: 'Прилавок и витрины для торговли прямо из кузни появятся позже.' },
  { id: 'decor', name: 'Декор', soon: 'Убранство мастерской появится позже.' },
  { id: 'light', name: 'Освещение', soon: 'Светильники и факелы появятся позже.' },
  { id: 'stairs', name: 'Лестница', soon: 'Второй этаж и лестница появятся позже.' },
  { id: 'workers', name: 'Работники' },
];

interface Entry {
  kind: StationKind;
  item?: ItemId;
}

const GROUPS: { name: string; entries: Entry[] }[] = [
  { name: 'Обработка металла', entries: [{ kind: 'forge' }, { kind: 'anvil' }, { kind: 'barrel' }] },
  { name: 'Столярное дело', entries: [{ kind: 'workbench' }] },
  { name: 'Разработка', entries: [{ kind: 'drafting' }] },
  {
    name: 'Хранение',
    // the general storage is off (GENERAL_STORAGE): only storages for one material
    entries: [
      { kind: 'chest' },
      ...(GENERAL_STORAGE ? [{ kind: 'storage' as const }] : []),
      ...MATERIALS.map((item) => ({ kind: 'bin' as const, item })),
    ],
  },
];

const HINT = 'Нажмите на предмет снизу, чтобы выбрать его.';
const APPRENTICE = UPGRADES.find((u) => u.id === 'apprentice')!;
const MAX_WORKERS = 3;

// the open tab outlives the window, so reopening it lands where you left
let lastTab: Tab = 'tools';

function entryName(e: Entry) {
  return e.kind === 'bin' && e.item ? `Склад: ${ITEMS[e.item].name.toLowerCase()}` : STATION_DEFS[e.kind].name;
}

function entryDesc(e: Entry) {
  const d = STATION_DEFS[e.kind];
  if (e.kind === 'bin') return `Хранит ещё ${BIN_CAP} шт. этого материала.`;
  if (e.kind === 'chest') return `${d.desc} Вмещает ${CHEST_CAP} изделий.`;
  return d.desc;
}

/** Tooltip beside a tile, to the left of the panel like in a shop. */
interface Tip {
  title: string;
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

export function BuildTab({ s }: { s: GameState }) {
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
    const locked = e.kind === 'bin' && e.item !== undefined && !knownMaterial(s, e.item);
    const poor = s.coins < d.cost;
    const have = s.stations.filter((x) => x.kind === e.kind && (e.kind !== 'bin' || x.item === e.item)).length;
    const tip = locked
      ? { title: entryName(e), text: 'Этот материал кузне пока неизвестен.' }
      : {
          title: entryName(e),
          text: `${entryDesc(e)} Есть: ${have}.${poor ? ` Не хватает ${d.cost - s.coins} мон.` : ''}`,
          price: d.cost,
        };
    const chosen = mode?.type === 'build' && mode.kind === e.kind && mode.item === e.item;
    return (
      <button
        key={`${e.kind}:${e.item ?? ''}`}
        className={`shop-tile${locked ? ' locked' : ''}${poor && !locked ? ' poor' : ''}${chosen ? ' chosen' : ''}`}
        aria-disabled={locked || poor}
        aria-pressed={chosen}
        aria-label={`${entryName(e)}, ${d.cost} монет`}
        onMouseEnter={(ev) => setHover(tipAt(ev.currentTarget, tip))}
        onMouseLeave={() => setHover(null)}
        onClick={() => {
          if (locked || poor) return;
          // a second click on the chosen tile puts it back
          setMode(chosen ? null : { type: 'build', kind: e.kind, item: e.item });
        }}
      >
        <img src={stationThumb(e.kind, e.item, bellows)} alt="" draggable={false} />
        {!locked && <span className="shop-price">{d.cost}</span>}
      </button>
    );
  };

  const hireFull = s.workers.length >= MAX_WORKERS;
  const hirePoor = s.coins < APPRENTICE.cost;

  // the chosen item while it is being placed, as a card in the hint box
  const chosen = mode?.type === 'build' ? { kind: mode.kind, item: mode.item } : null;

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
              <img src={stationThumb(chosen.kind, chosen.item, bellows)} alt="" draggable={false} />
              <span className="shop-size">{STATION_DEFS[chosen.kind].w}×1</span>
            </div>
            <div className="shop-chosen-text">
              <strong>{entryName(chosen)}</strong>
              <span className="shop-chosen-price">{STATION_DEFS[chosen.kind].cost}</span>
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

        {tab === 'tools' && removing && (
          <section>
            <h4>Разобрать оборудование</h4>
            {s.stations.map((st) => {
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
                    title={why ?? `Вернётся ${Math.floor(STATION_DEFS[st.kind].cost * REFUND)} монет`}
                    onClick={() => act((g) => removeStation(g, st.uid))}
                  >
                    Разобрать
                  </button>
                </div>
              );
            })}
          </section>
        )}

        {tab === 'workers' && (
          <>
            <section>
              <h4>Наём</h4>
              <div className="shop-grid">
                <button
                  className={`shop-tile smith${hireFull ? ' locked' : hirePoor ? ' poor' : ''}`}
                  aria-disabled={hireFull || hirePoor}
                  aria-label={`${APPRENTICE.name}, ${APPRENTICE.cost} монет`}
                  onMouseEnter={(ev) =>
                    setHover(
                      tipAt(ev.currentTarget, {
                        title: 'Подмастерье',
                        text: hireFull
                          ? `В кузне уже ${MAX_WORKERS} кузнеца: больше места нет.`
                          : `${APPRENTICE.desc}${hirePoor ? ` Не хватает ${APPRENTICE.cost - s.coins} мон.` : ''}`,
                        price: hireFull ? undefined : APPRENTICE.cost,
                      }),
                    )
                  }
                  onMouseLeave={() => setHover(null)}
                  onClick={() => !hireFull && !hirePoor && act((g) => buyUpgrade(g, 'apprentice'))}
                >
                  <img src={smithThumb()} alt="" draggable={false} />
                  {!hireFull && <span className="shop-price">{APPRENTICE.cost}</span>}
                </button>
              </div>
            </section>
            <section>
              <h4>В кузне</h4>
              {s.workers.map((w) => (
                <div key={w.id} className="queue-row">
                  <span>{w.name}</span>
                </div>
              ))}
            </section>
          </>
        )}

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
            if (tab !== 'tools') setTab('tools');
            setRemoving(!removing);
          }}
        >
          {removing ? 'Назад к покупке' : 'Разобрать'}
        </button>
      </div>
    </div>
  );
}
