import { useState } from 'react';
import {
  ITEMS,
  QUALITY_NAMES,
  QUALITY_PRICE,
  RECIPES,
  RECIPE_BY_ID,
  MATERIALS,
  SHOP,
  STATION_DEFS,
  UPGRADES,
  type StationKind,
  MASTERY_CRAFTS,
  BIN_CAP,
  REFUND,
  type ItemId,
} from '../game/data';
import {
  buy,
  buyUpgrade,
  canUnlock,
  count,
  enqueue,
  fulfill,
  hasInputs,
  hasRoom,
  pendingOutput,
  isMastered,
  parseKey,
  removeBlocker,
  removeStation,
  sell,
  stationBusy,
  stationName,
  storageCap,
  unlock,
  xpForNext,
  type GameState,
} from '../game/state';
import { act, getMode, getSelected, select, setMode } from '../game/store';

type Tab = 'work' | 'store' | 'orders' | 'build' | 'grow';

export function SidePanel({ s }: { s: GameState }) {
  const [tab, setTab] = useState<Tab>('work');
  const tabs: [Tab, string, number?][] = [
    ['work', 'Работа'],
    ['store', 'Склад'],
    ['orders', 'Заказы', s.orders.length],
    ['build', 'Мастерская'],
    ['grow', 'Развитие'],
  ];
  return (
    <aside className="panel">
      <nav className="tabs">
        {tabs.map(([id, label, badge]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            {label}
            {badge ? <span className="badge">{badge}</span> : null}
          </button>
        ))}
      </nav>
      <div className="tab-body">
        {tab === 'work' && <Work s={s} />}
        {tab === 'store' && <Store s={s} />}
        {tab === 'orders' && <Orders s={s} />}
        {tab === 'build' && <Build s={s} />}
        {tab === 'grow' && <Grow s={s} />}
      </div>
    </aside>
  );
}

function inputsText(inputs: Partial<Record<ItemId, number>>) {
  return Object.entries(inputs)
    .map(([id, n]) => `${ITEMS[id as ItemId].name} ×${n}`)
    .join(', ');
}

function Work({ s }: { s: GameState }) {
  const sel = getSelected();
  const w = sel === null ? undefined : s.workers.find((x) => x.id === sel);
  const player = s.workers.find((x) => x.isPlayer)!;
  const known = RECIPES.filter((r) => s.unlocked.includes(r.id));
  return (
    <>
      <h3>Задачи для: {w ? w.name : 'любого свободного'}</h3>
      <p className="muted">
        Кликните кузнеца на сцене или выберите его под сценой, затем добавляйте задачи в его очередь.
      </p>
      {known.map((r) => {
        const smith = w ?? player;
        const mastered = isMastered(s, smith, r);
        const practiced = (s.mastery[r.id] ?? 0) >= MASTERY_CRAFTS;
        const mode =
          r.level === 0
            ? 'плавка'
            : mastered
              ? practiced
                ? 'освоено: кует сам'
                : 'по навыку: кует сам'
              : !w
                ? 'зависит от кузнеца'
                : w.isPlayer
                  ? 'мини-игра'
                  : r.level > w.level
                    ? 'кует сам, риск брака'
                    : 'кует сам';
        const room = hasRoom(s, r);
        const pending = pendingOutput(s, r.output);
        return (
          <div key={r.id} className="card">
            <div className="card-head">
              <strong>{r.name}</strong>
              <span
                className={`tag ${mastered ? 'tag-ok' : ''}`}
                title={
                  mastered && !practiced && r.level > 0
                    ? `Уровень кузнеца ${smith.level} намного выше сложности ${r.level}: рецепт освоен без практики`
                    : undefined
                }
              >
                {mode}
              </span>
            </div>
            <div className="muted">
              {inputsText(r.inputs)}
              {r.level > 0 && ` · сложность ${r.level} · освоение ${Math.min(s.mastery[r.id] ?? 0, MASTERY_CRAFTS)}/${MASTERY_CRAFTS}`}
            </div>
            {!room && (
              <div className="muted warn">
                Нет места на складе: {ITEMS[r.output].name.toLowerCase()} {count(s, r.output)}
                {pending > 0 && ` + ${pending} в очереди`} из {storageCap(s, r.output)}. Постройте склад под этот
                ресурс во вкладке «Мастерская».
              </div>
            )}
            {room && !hasInputs(s, r) && (
              <div className="muted">Материалов на складе пока нет: задача подождёт в очереди, пока их не купят.</div>
            )}
            <div className="row">
              <button
                disabled={!room}
                onClick={() => act((g) => enqueue(g, r.id, false, sel))}
              >
                В очередь
              </button>
              {r.level > 0 && mastered && w?.isPlayer && (
                <button
                  disabled={!room}
                  title="Ковать вручную ради шанса на шедевр"
                  onClick={() => act((g) => enqueue(g, r.id, true, sel))}
                >
                  Вручную
                </button>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

function Store({ s }: { s: GameState }) {
  const keys = Object.keys(s.inv).sort();
  return (
    <>
      <h3>Торговец: купить</h3>
      {(Object.keys(SHOP) as ItemId[]).map((id) => (
        <div key={id} className="queue-row">
          <span>
            {ITEMS[id].name} <span className="muted">({SHOP[id]} мон.) · {count(s, id)}/{storageCap(s, id)}</span>
          </span>
          <span className="row">
            <button
              className="small"
              disabled={count(s, id) + 1 > storageCap(s, id)}
              onClick={() => act((g) => buy(g, id, 1))}
            >
              +1
            </button>
            <button
              className="small"
              disabled={count(s, id) + 5 > storageCap(s, id)}
              onClick={() => act((g) => buy(g, id, 5))}
            >
              +5
            </button>
          </span>
        </div>
      ))}

      <p className="muted">Места на складе мало? Постройте склад под ресурс во вкладке «Мастерская».</p>
      <h3>Склад</h3>
      {keys.length === 0 && <p className="muted">Пусто.</p>}
      {keys.map((k) => {
        const { item, quality } = parseKey(k);
        const mult = quality === undefined ? 1 : QUALITY_PRICE[quality];
        const price = Math.max(1, Math.round(ITEMS[item].price * mult));
        return (
          <div key={k} className="queue-row">
            <span>
              {ITEMS[item].name}
              {quality !== undefined && (
                <span className={`q q${quality}`}> {QUALITY_NAMES[quality]}</span>
              )}{' '}
              ×{s.inv[k]}
            </span>
            <button className="small" onClick={() => act((g) => sell(g, k))}>
              Продать за {price}
            </button>
          </div>
        );
      })}
    </>
  );
}

function Orders({ s }: { s: GameState }) {
  if (s.orders.length === 0) return <p className="muted">Заказов пока нет. Скоро кто-нибудь зайдёт.</p>;
  return (
    <>
      {s.orders.map((o) => {
        const have = Object.keys(s.inv)
          .filter((k) => {
            const p = parseKey(k);
            return p.item === o.item && (p.quality ?? 1) >= o.minQuality;
          })
          .reduce((a, k) => a + s.inv[k], 0);
        const left = Math.max(0, Math.ceil(o.expiresAt - s.time));
        return (
          <div key={o.id} className="card">
            <div className="card-head">
              <strong>
                {ITEMS[o.item].name} ×{o.qty}
              </strong>
              <span className="tag">{o.reward} мон.</span>
            </div>
            <div className="muted">
              Качество не ниже «{QUALITY_NAMES[o.minQuality]}»
            </div>
            <div className="card-foot">
              {have >= o.qty ? (
                <button onClick={() => act((g) => fulfill(g, o.id))}>Отдать</button>
              ) : (
                <span className="progress-count" title="Сколько подходящих вещей есть на складе">
                  {have}/{o.qty}
                </span>
              )}
              <span className={`timer ${left <= 20 ? 'timer-soon' : ''}`} title="Заказчик уйдёт через это время">
                уйдёт через {left} с
              </span>
            </div>
          </div>
        );
      })}
    </>
  );
}

const BUILDABLE: StationKind[] = ['forge', 'anvil', 'workbench', 'storage', 'bin'];

function Build({ s }: { s: GameState }) {
  const [binItem, setBinItem] = useState<ItemId>('copper_ore');
  const mode = getMode();
  const moving = mode?.type === 'move';
  return (
    <>
      <h3>Перестановка</h3>
      <p className="muted">
        Кликните оборудование на сцене, затем клетку, куда его поставить. Занятое кузнецом не двигается.
      </p>
      <button className={moving ? 'primary' : ''} onClick={() => setMode(moving ? null : { type: 'move', uid: null })}>
        {moving ? 'Готово' : 'Переставить оборудование'}
      </button>

      <h3>Построить</h3>
      <p className="muted">На одном месте работает один кузнец: больше горнов и наковален — меньше ожидания.</p>
      {BUILDABLE.map((kind) => {
        const d = STATION_DEFS[kind];
        const active = mode?.type === 'build' && mode.kind === kind;
        return (
          <div key={kind} className="card">
            <div className="card-head">
              <strong>{d.name}</strong>
              <span className="tag">{d.cost} мон.</span>
            </div>
            <div className="muted">
              {kind === 'bin' ? `Хранит ещё ${BIN_CAP} выбранного материала.` : d.desc} Есть:{' '}
              {s.stations.filter((x) => x.kind === kind).length}.
            </div>
            <div className="row">
              {kind === 'bin' && (
                <select className="small" value={binItem} onChange={(e) => setBinItem(e.target.value as ItemId)}>
                  {MATERIALS.map((id) => (
                    <option key={id} value={id}>
                      {ITEMS[id].name}
                    </option>
                  ))}
                </select>
              )}
              <button
                className={active ? 'primary' : ''}
                disabled={!active && s.coins < d.cost}
                onClick={() =>
                  setMode(active ? null : { type: 'build', kind, item: kind === 'bin' ? binItem : undefined })
                }
              >
                {active ? 'Отмена' : 'Поставить'}
              </button>
            </div>
          </div>
        );
      })}

      <h3>Оборудование</h3>
      <div className="station-list">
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
      </div>
    </>
  );
}

function Grow({ s }: { s: GameState }) {
  const locked = RECIPES.filter((r) => !s.unlocked.includes(r.id));
  return (
    <>
      <h3>Кузнецы</h3>
      {s.workers.map((w) => (
        <div key={w.id} className="queue-row clickable" onClick={() => select(w.id)}>
          <span>
            {w.name} <span className="muted">· ковка {w.level}</span>
          </span>
          <span className="muted">
            опыт {w.xp}/{xpForNext(w.level)}
          </span>
        </div>
      ))}

      <h3>Улучшения</h3>
      {UPGRADES.map((u) => {
        const owned = u.id !== 'apprentice' && s.upgrades.includes(u.id);
        const full = u.id === 'apprentice' && s.workers.length >= 3;
        return (
          <div key={u.id} className="card">
            <div className="card-head">
              <strong>{u.name}</strong>
              <span className="tag">{owned ? 'есть' : `${u.cost} мон.`}</span>
            </div>
            <div className="muted">{u.desc}</div>
            {!owned && (
              <button
                disabled={s.coins < u.cost || full}
                onClick={() => act((g) => buyUpgrade(g, u.id))}
              >
                {full ? 'Мест нет' : 'Купить'}
              </button>
            )}
          </div>
        );
      })}

      <h3>Древо развития</h3>
      {locked.length === 0 && <p className="muted">Все чертежи прототипа открыты.</p>}
      {locked.map((r) => {
        const why = r.requires && !s.upgrades.includes(r.requires)
          ? `нужны ${UPGRADES.find((u) => u.id === r.requires)!.name.toLowerCase()}`
          : r.after && !s.unlocked.includes(r.after)
            ? `сначала «${RECIPE_BY_ID[r.after].name}»`
            : null;
        return (
          <div key={r.id} className="card">
            <div className="card-head">
              <strong>{r.name}</strong>
              <span className="tag">{r.unlockCost} знаний</span>
            </div>
            <div className="muted">{why ?? inputsText(r.inputs)}</div>
            <button disabled={!canUnlock(s, r)} onClick={() => act((g) => unlock(g, r.id))}>
              Изучить
            </button>
          </div>
        );
      })}
      <p className="muted">
        Медь на складе: {count(s, 'copper_ingot')} слитк. Знания дают первые изделия и выполненные заказы.
      </p>
    </>
  );
}
