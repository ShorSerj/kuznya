import { useState } from 'react';
import {
  ITEMS,
  QUALITY_NAMES,
  QUALITY_PRICE,
  RECIPES,
  RECIPE_BY_ID,
  SHOP,
  UPGRADES,
  MASTERY_CRAFTS,
  type ItemId,
} from '../game/data';
import {
  buy,
  buyUpgrade,
  canUnlock,
  cancelJob,
  count,
  enqueue,
  fulfill,
  hasInputs,
  isMastered,
  parseKey,
  sell,
  unlock,
  xpForNext,
  type GameState,
} from '../game/state';
import { act } from '../game/store';

type Tab = 'work' | 'store' | 'orders' | 'grow';

export function SidePanel({ s }: { s: GameState }) {
  const [tab, setTab] = useState<Tab>('work');
  const tabs: [Tab, string][] = [
    ['work', 'Работа'],
    ['store', 'Склад'],
    ['orders', `Заказы (${s.orders.length})`],
    ['grow', 'Развитие'],
  ];
  return (
    <aside className="panel">
      <nav className="tabs">
        {tabs.map(([id, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="tab-body">
        {tab === 'work' && <Work s={s} />}
        {tab === 'store' && <Store s={s} />}
        {tab === 'orders' && <Orders s={s} />}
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
  const player = s.workers.find((w) => w.isPlayer)!;
  const known = RECIPES.filter((r) => s.unlocked.includes(r.id));
  return (
    <>
      <h3>Чертежи</h3>
      {known.map((r) => {
        const mastered = isMastered(s, player, r);
        const mode =
          r.level === 0 ? 'плавка' : mastered ? 'освоено: кует сам' : 'мини-игра';
        return (
          <div key={r.id} className="card">
            <div className="card-head">
              <strong>{r.name}</strong>
              <span className={`tag ${mastered ? 'tag-ok' : ''}`}>{mode}</span>
            </div>
            <div className="muted">
              {inputsText(r.inputs)}
              {r.level > 0 && ` · сложность ${r.level} · освоение ${Math.min(s.mastery[r.id] ?? 0, MASTERY_CRAFTS)}/${MASTERY_CRAFTS}`}
            </div>
            <div className="row">
              <button disabled={!hasInputs(s, r)} onClick={() => act((g) => enqueue(g, r.id))}>
                В очередь
              </button>
              {r.level > 0 && mastered && (
                <button
                  disabled={!hasInputs(s, r)}
                  title="Ковать вручную ради шанса на шедевр"
                  onClick={() => act((g) => enqueue(g, r.id, true))}
                >
                  Вручную
                </button>
              )}
            </div>
          </div>
        );
      })}

      <h3>Очередь ({s.jobs.length})</h3>
      {s.jobs.length === 0 && <p className="muted">Пусто. Кузнецы ждут работы.</p>}
      {s.jobs.map((j) => {
        const w = s.workers.find((x) => x.id === j.workerId);
        return (
          <div key={j.id} className="queue-row">
            <span>
              {RECIPE_BY_ID[j.recipeId].name}
              {j.manual && ' (вручную)'}
            </span>
            {w ? (
              <span className="muted">{w.name}</span>
            ) : (
              <button className="small" onClick={() => act((g) => cancelJob(g, j.id))}>
                Отменить
              </button>
            )}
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
            {ITEMS[id].name} <span className="muted">({SHOP[id]} мон.)</span>
          </span>
          <span className="row">
            <button className="small" onClick={() => act((g) => buy(g, id, 1))}>
              +1
            </button>
            <button className="small" onClick={() => act((g) => buy(g, id, 5))}>
              +5
            </button>
          </span>
        </div>
      ))}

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
              Качество не ниже «{QUALITY_NAMES[o.minQuality]}» · есть {have} · уйдёт через {left} с
            </div>
            <button disabled={have < o.qty} onClick={() => act((g) => fulfill(g, o.id))}>
              Отдать
            </button>
          </div>
        );
      })}
    </>
  );
}

function Grow({ s }: { s: GameState }) {
  const locked = RECIPES.filter((r) => !s.unlocked.includes(r.id));
  return (
    <>
      <h3>Кузнецы</h3>
      {s.workers.map((w) => (
        <div key={w.id} className="queue-row">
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
