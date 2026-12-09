// «Склад»: buying from the merchant and selling goods.

import { ITEMS, QUALITY_NAMES, QUALITY_PRICE, SHOP, type ItemId } from '../../game/data';
import { buy, canBuy, count, parseKey, sell, storageCap, type GameState } from '../../game/state';
import { act } from '../../game/store';

export function StoreTab({ s }: { s: GameState }) {
  const keys = Object.keys(s.inv).sort();
  return (
    <>
      <h3>Торговец: купить</h3>
      {(Object.keys(SHOP) as ItemId[]).filter((id) => canBuy(s, id)).map((id) => (
        <div key={id} className="queue-row">
          <span>
            {ITEMS[id].name} <span className="muted">({SHOP[id]} мон.) · {count(s, id)}/{storageCap(s, id)}</span>
          </span>
          <span className="row">
            {/* in the same row, so the list never jumps when it shows up */}
            {storageCap(s, id) === 0 && <span className="muted warn short">нет склада: постройте в «Мастерской»</span>}
            {storageCap(s, id) > 0 && s.coins < SHOP[id]! && <span className="muted warn short">не хватает {SHOP[id]! - Math.max(0, s.coins)} мон.</span>}
            {[1, 5].map((n) => {
              const cost = SHOP[id]! * n;
              const noRoom = count(s, id) + n > storageCap(s, id);
              const noCoins = s.coins < cost;
              return (
                <button
                  key={n}
                  className="small"
                  disabled={noRoom || noCoins}
                  title={
                    noCoins
                      ? `Нужно ${cost} мон., не хватает ${cost - Math.max(0, s.coins)}`
                      : noRoom
                        ? 'Нет места на складе'
                        : `Купить ${n} за ${cost} мон.`
                  }
                  onClick={() => act((g) => buy(g, id, n))}
                >
                  +{n}
                </button>
              );
            })}
          </span>
        </div>
      ))}

      {!canBuy(s, 'copper_ore') && (
        <p className="muted">Руду и уголь торговец продаст, когда кузня освоит плавку («Развитие»).</p>
      )}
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
