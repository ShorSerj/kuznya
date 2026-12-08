// «Заказы»: customer offers to take or turn down, and the orders already taken.

import { ITEMS, MAX_TAKEN_ORDERS, QUALITY_NAMES, URGENT_TTL } from '../../game/data';
import { acceptOrder, declineOrder, fulfill, parseKey, type GameState, type Order } from '../../game/state';
import { act } from '../../game/store';

export function OrdersTab({ s }: { s: GameState }) {
  const offers = s.orders.filter((o) => !o.accepted);
  const taken = s.orders.filter((o) => o.accepted);
  const full = taken.length >= MAX_TAKEN_ORDERS;
  return (
    <>
      <h3>
        Взятые заказы <span className="muted">{taken.length}/{MAX_TAKEN_ORDERS}</span>
      </h3>
      {taken.length === 0 && <p className="muted">Ничего не взято. Примите заказ ниже.</p>}
      {taken.map((o) => (
        <TakenCard key={o.id} s={s} o={o} />
      ))}
      <h3>Предложения</h3>
      {offers.length === 0 && <p className="muted">Заказчиков пока нет. Скоро кто-нибудь зайдёт.</p>}
      {offers.map((o) => (
        <OfferCard key={o.id} s={s} o={o} full={full} />
      ))}
    </>
  );
}

function Head({ o }: { o: Order }) {
  return (
    <>
      <div className="card-head">
        <strong>
          {ITEMS[o.item].name} ×{o.qty}
        </strong>
        <span className="tag">{o.reward} мон.</span>
      </div>
      <div className="muted">
        Качество не ниже «{QUALITY_NAMES[o.minQuality]}»
        {o.urgent && <span className="tag tag-urgent" title="Платят больше, но есть срок">срочный</span>}
      </div>
    </>
  );
}

function secondsLeft(s: GameState, o: Order) {
  return o.expiresAt === null ? 0 : Math.max(0, Math.ceil(o.expiresAt - s.time));
}

function OfferCard({ s, o, full }: { s: GameState; o: Order; full: boolean }) {
  const left = secondsLeft(s, o);
  return (
    <div className="card">
      <Head o={o} />
      {o.urgent && <div className="muted">Срок после принятия: {URGENT_TTL} с</div>}
      <div className="card-foot">
        <span>
          <button
            className="primary"
            disabled={full}
            title={full ? `Взято уже ${MAX_TAKEN_ORDERS} заказов` : undefined}
            onClick={() => act((g) => acceptOrder(g, o.id))}
          >
            Принять
          </button>{' '}
          <button className="ghost" onClick={() => act((g) => declineOrder(g, o.id))}>
            Отклонить
          </button>
        </span>
        <span className={`timer ${left <= 15 ? 'timer-soon' : ''}`} title="Заказчик ждёт ответа">
          ждёт {left} с
        </span>
      </div>
    </div>
  );
}

function TakenCard({ s, o }: { s: GameState; o: Order }) {
  const have = Object.keys(s.inv)
    .filter((k) => {
      const p = parseKey(k);
      return p.item === o.item && (p.quality ?? 1) >= o.minQuality;
    })
    .reduce((a, k) => a + s.inv[k], 0);
  const left = secondsLeft(s, o);
  return (
    <div className="card">
      <Head o={o} />
      <div className="card-foot">
        <span>
          {have >= o.qty ? (
            <button onClick={() => act((g) => fulfill(g, o.id))}>Отдать</button>
          ) : (
            <span className="progress-count" title="Сколько подходящих вещей есть на складе">
              {have}/{o.qty}
            </span>
          )}{' '}
          <button className="ghost small" title="Заказчик уйдёт без оплаты" onClick={() => act((g) => declineOrder(g, o.id))}>
            Отказаться
          </button>
        </span>
        {o.urgent ? (
          <span className={`timer ${left <= 20 ? 'timer-soon' : ''}`} title="Сколько осталось до срока">
            осталось {left} с
          </span>
        ) : (
          <span className="timer" title="Обычный заказ ждёт, сколько нужно">
            без срока
          </span>
        )}
      </div>
    </div>
  );
}
