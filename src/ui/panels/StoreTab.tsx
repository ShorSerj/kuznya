// «Склад»: buying from the merchant and selling goods.

import { ITEMS, QUALITY_NAMES, QUALITY_PRICE, SHOP, type ItemId } from '../../game/data';
import { buy, count, parseKey, sell, storageCap, type GameState } from '../../game/state';
import { act } from '../../game/store';

export function StoreTab({ s }: { s: GameState }) {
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
