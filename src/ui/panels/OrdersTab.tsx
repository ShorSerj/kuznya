// «Заказы»: customer orders.

import { ITEMS, QUALITY_NAMES } from '../../game/data';
import { fulfill, parseKey, type GameState } from '../../game/state';
import { act } from '../../game/store';

export function OrdersTab({ s }: { s: GameState }) {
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
