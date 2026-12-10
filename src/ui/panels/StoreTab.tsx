// «Склад»: buying from the merchant, selling materials and the goods in the chests.

import { ITEMS, QUALITY_NAMES, SHOP, type ItemId } from '../../game/data';
import { buy, canBuy, count, isGood, parseKey, sell, sellPrice, stock, storageCap, type GameState } from '../../game/state';
import { act } from '../../game/store';

export function StoreTab({ s }: { s: GameState }) {
  const all = stock(s);
  const keys = Object.keys(all).sort();
  const materials = keys.filter((k) => !isGood(parseKey(k).item));
  const goods = keys.filter((k) => isGood(parseKey(k).item));
  const row = (k: string) => {
    const { item, quality } = parseKey(k);
    return (
      <div key={k} className="queue-row">
        <span>
          {ITEMS[item].name}
          {quality !== undefined && <span className={`q q${quality}`}> {QUALITY_NAMES[quality]}</span>} ×{all[k]}
        </span>
        <button className="small" onClick={() => act((g) => sell(g, k))}>
          Продать за {sellPrice(s, k)}
        </button>
      </div>
    );
  };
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
      {materials.length === 0 && <p className="muted">Пусто.</p>}
      {materials.map(row)}
      <h3>В сундуках</h3>
      {goods.length === 0 && <p className="muted">Пусто. Готовые изделия кузнецы кладут в сундуки.</p>}
      {goods.map(row)}
    </>
  );
}
