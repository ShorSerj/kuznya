// «Заказы»: customer offers to take or turn down, and the orders already taken.

import { ITEMS, MAX_TAKEN_ORDERS, QUALITY_NAMES, URGENT_TTL, type ItemId } from '../../game/data';
import {
  acceptOrder, declineOrder, fulfill, orderStock, pendingOutput, planOrder, startOrder, type GameState, type Order,
} from '../../game/state';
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
  const have = orderStock(s, o);
  const coming = pendingOutput(s, o.item);
  // what queuing would need now: tried on a copy so the game is untouched
  const short =
    have + coming < o.qty
      ? (Object.entries(planOrder(structuredClone(s), o).missing) as [ItemId, number][])
      : [];
  const left = secondsLeft(s, o);
  return (
    <div className="card">
      <Head o={o} />
      {short.length > 0 && (
        <div className="muted short">Не хватает: {short.map(([it, n]) => `${ITEMS[it].name} ×${n}`).join(', ')}</div>
      )}
      <div className="card-foot">
        <span>
          {have >= o.qty ? (
            <button className="primary" onClick={() => act((g) => fulfill(g, o.id))}>Отдать</button>
          ) : (
            <>
              <span className="progress-count" title="Сколько подходящих вещей есть в сундуках">
                {have}/{o.qty}
              </span>{' '}
              {have + coming < o.qty ? (
                <button
                  className="small"
                  title="Поставить нужные изделия и слитки в общую очередь"
                  onClick={() => act((g) => startOrder(g, o.id))}
                >
                  В работу
                </button>
              ) : (
                <span className="muted" title="Кузнецы уже делают нужное">в работе</span>
              )}
            </>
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
