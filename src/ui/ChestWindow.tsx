// Window with a chest's contents, opened by clicking a chest on the scene.
// It stands top right, so it never covers or moves the section window on the left.

import { CHEST_CAP, ITEMS, QUALITY_NAMES } from '../game/data';
import { chestCount, parseKey, sellFromChest, sellPrice, type GameState } from '../game/state';
import { act, openStore } from '../game/store';

export function ChestWindow({ s, uid }: { s: GameState; uid: number }) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return null;
  const goods = st.goods ?? {};
  const keys = Object.keys(goods).sort();
  const n = chestCount(st);
  // taken orders this piece would do for, so the player does not sell what a customer waits for
  const wanted = (key: string) => {
    const p = parseKey(key);
    return s.orders.some((o) => o.accepted && o.item === p.item && (p.quality ?? 1) >= o.minQuality);
  };
  const others = s.stations.filter((x) => x.kind === 'chest').length - 1;
  return (
    <div className="window window-chest" role="dialog" aria-label="Сундук">
      <div className="window-head">
        <h2>Сундук</h2>
        <button className="small ghost" onClick={() => openStore(null)} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="window-body">
        <p className={`muted ${n >= CHEST_CAP ? 'warn' : ''}`}>
          Занято {n} из {CHEST_CAP}.{others > 0 ? ` Сундуков в кузне: ${others + 1}.` : ''}
        </p>
        {keys.length === 0 && <p className="muted">Пусто. Кузнецы кладут сюда готовые изделия.</p>}
        {keys.map((k) => {
          const { item, quality } = parseKey(k);
          return (
            <div key={k} className="queue-row">
              <span>
                {ITEMS[item].name}
                {quality !== undefined && <span className={`q q${quality}`}> {QUALITY_NAMES[quality]}</span>} ×{goods[k]}
                {wanted(k) && <span className="muted"> · ждёт заказчик</span>}
              </span>
              <button className="small" onClick={() => act((g) => sellFromChest(g, uid, k))}>
                Продать за {sellPrice(k)}
              </button>
            </div>
          );
        })}
        <p className="muted">Заказ отдаётся во вкладке «Заказы»: изделия для него возьмут из сундуков.</p>
      </div>
    </div>
  );
}
