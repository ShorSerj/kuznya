// «Заказы торговцев»: a fixed number of order slots. A taken order is a row: the customer,
// what he says, the item with how many are handed over, and the reward (paid by itself when done). An empty slot offers
// «Выбрать», which shows the customers waiting for an answer.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ITEMS, MAX_TAKEN_ORDERS, QUALITY_NAMES, URGENT_TTL, type ItemId } from '../../game/data';
import {
  acceptOrder, canMeetQuality, declineOrder, orderComing, orderOnWay, startOrder, type GameState, type Order,
} from '../../game/state';
import { act } from '../../game/store';
import { useEsc } from '../escape';
import { ItemTile } from '../ItemInfo';
import { ARROW, customerOf } from '../orderArt';
import { PixelIcon } from '../PixelIcon';
import { ICONS } from '../ResourceBar';
import { TOP_ICONS } from '../topIcons';

export function OrdersTab({ s }: { s: GameState }) {
  const [picking, setPicking] = useState(false);
  const offers = s.orders.filter((o) => !o.accepted);
  const taken = s.orders.filter((o) => o.accepted);
  const empty = Math.max(0, MAX_TAKEN_ORDERS - taken.length);
  return (
    <>
      <p className="orders-intro">
        Выполняйте заказы, чтобы получить <b>награды</b>: заказчик платит <b>монетами</b>, а каждый выполненный заказ
        приносит ещё и <b>идею</b> для развития кузни.
      </p>
      {taken.map((o) => (
        <TakenRow key={o.id} s={s} o={o} />
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <div key={`empty-${i}`} className="order-slot order-empty">
          <div>Эта ячейка заказа пуста</div>
          <button
            className="pick-btn"
            disabled={offers.length === 0}
            title={offers.length === 0 ? 'Заказчиков пока нет. Скоро кто-нибудь зайдёт.' : 'Посмотреть, кто ждёт ответа'}
            onClick={() => setPicking(true)}
          >
            Выбрать{offers.length > 0 ? ` (${offers.length})` : ''}
          </button>
        </div>
      ))}
      {picking && createPortal(<Picker s={s} offers={offers} onClose={() => setPicking(false)} />, document.body)}
    </>
  );
}

function secondsLeft(s: GameState, o: Order) {
  return o.expiresAt === null ? 0 : Math.max(0, Math.ceil(o.expiresAt - s.time));
}

function qualityNote(o: Order) {
  return `Качество не ниже «${QUALITY_NAMES[o.minQuality]}»`;
}

/** Portrait and speech bubble, the same for an order wherever it is drawn. */
function Customer({ o }: { o: Order }) {
  const c = customerOf(o.id, o.item);
  return (
    <>
      <PixelIcon icon={c.face} className="order-face" />
      <div className="order-bubble">{c.line}</div>
    </>
  );
}

function Reward({ o }: { o: Order }) {
  return (
    <div className="order-reward" title={o.ideas ? `${o.reward} монет и ${o.ideas} идей` : `${o.reward} монет`}>
      <PixelIcon icon={ICONS.coins} className="order-coin" />
      <b>x{o.reward}</b>
      {!!o.ideas && (
        <small>
          +{o.ideas} <PixelIcon icon={TOP_ICONS.idea} className="order-idea" />
        </small>
      )}
    </div>
  );
}

function Urgent({ o, left, soon }: { o: Order; left: number; soon: number }) {
  if (!o.urgent) return <div className="order-mark" />;
  return (
    <div className="order-mark" title="Срочный: платят больше, но есть срок">
      <span className="urgent-mark">!</span>
      {o.accepted && <span className={`timer ${left <= soon ? 'timer-soon' : ''}`}>{left} с</span>}
    </div>
  );
}

function TakenRow({ s, o }: { s: GameState; o: Order }) {
  // pieces go to the customer as smiths finish them; the order completes by itself
  const have = o.delivered ?? 0;
  const coming = orderComing(s, o);
  // with a showcase, pieces already in the chests are on their way to the customer
  const onWay = orderOnWay(s, o);
  const covered = have + coming + onWay >= o.qty;
  // what «В работу» would do now: tried on a copy so the game is untouched
  let short: [ItemId, number][] = [];
  let helps = false;
  let noRoom = false;
  if (!covered) {
    const trial = structuredClone(s);
    const plan = startOrder(trial, o.id);
    const after = trial.orders.find((x) => x.id === o.id);
    helps = !!plan && (plan.queued > 0 || !after || (after.delivered ?? 0) > have);
    short = plan ? (Object.entries(plan.missing) as [ItemId, number][]) : [];
    noRoom = !!plan?.noRoom;
  }
  return (
    <div className="order-slot order-row">
      <Urgent o={o} left={secondsLeft(s, o)} soon={20} />
      <Customer o={o} />
      <div className="order-item">
        <ItemTile s={s} item={o.item} note={qualityNote(o)}>
          <span className="item-tile-n" title="Сколько уже отдано заказчику">
            {have}/{o.qty}
          </span>
        </ItemTile>
        {/* one line of fixed height under the tile, so the row never changes size */}
        <div className="order-status">
          {covered ? (
            <span className="muted has-tip" data-tip={onWay > 0 ? 'Готовое лежит в сундуках: его несут к окну выдачи' : 'Кузнецы делают изделия для этого заказа и отдают их заказчику'}>
              {onWay > 0 && coming === 0 ? 'несут к окну выдачи' : 'в работе'}
            </span>
          ) : helps ? (
            <button className="small" title="Отдать готовое из сундуков и поставить остальное в общую очередь" onClick={() => act((g) => startOrder(g, o.id))}>
              В работу
            </button>
          ) : short.length > 0 ? (
            <span className="short" title={`Не хватает: ${short.map(([it, n]) => `${ITEMS[it].name} ×${n}`).join(', ')}`}>
              нет сырья
            </span>
          ) : noRoom ? (
            <span className="short" title="Некуда класть готовое: постройте ещё сундук или склад">нет места</span>
          ) : (
            <span className="short" title="Рецепт не изучен или в кузне нет нужного оборудования">не умеем</span>
          )}
        </div>
      </div>
      <PixelIcon icon={ARROW} className="order-arrow" />
      <Reward o={o} />
      <button className="decline-btn" title="Отказаться: заказчик уйдёт без оплаты" aria-label="Отказаться" onClick={() => act((g) => declineOrder(g, o.id))}>
        ×
      </button>
    </div>
  );
}

/** Customers waiting for an answer: take one into a free slot or send him away. */
function Picker({ s, offers, onClose }: { s: GameState; offers: Order[]; onClose: () => void }) {
  useEsc(onClose);
  const full = s.orders.filter((o) => o.accepted).length >= MAX_TAKEN_ORDERS;
  return (
    <div
      className="process-overlay"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="process-card order-picker" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Выбор заказа">
        <div className="window-head">
          <h2>Выбор заказа</h2>
          <button onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
            ×
          </button>
        </div>
        <div className="process-body">
          {offers.length === 0 && <p className="muted">Заказчиков пока нет. Скоро кто-нибудь зайдёт.</p>}
          {offers.map((o) => {
            const left = secondsLeft(s, o);
            return (
              <div key={o.id} className="order-slot order-row">
                <Urgent o={o} left={left} soon={15} />
                <Customer o={o} />
                <div className="order-item">
                  <ItemTile s={s} item={o.item} note={qualityNote(o)}>
                    <span className="item-tile-n">×{o.qty}</span>
                  </ItemTile>
                  <div className="order-status">
                    <span className={`timer ${left <= 15 ? 'timer-soon' : ''}`} title="Заказчик ждёт ответа">
                      ждёт {left} с
                    </span>
                  </div>
                </div>
                <button
                  className="primary give-btn"
                  disabled={full || !canMeetQuality(s, o)}
                  title={full ? `Взято уже ${MAX_TAKEN_ORDERS} заказов` : !canMeetQuality(s, o) ? `Нужен чертёж с качеством «${QUALITY_NAMES[o.minQuality]}»: улучшите его в «Чертежах»` : o.urgent ? `Срок после принятия: ${URGENT_TTL} с` : 'Обычный заказ ждёт, сколько нужно'}
                  onClick={() => {
                    act((g) => acceptOrder(g, o.id));
                    onClose();
                  }}
                >
                  Взять
                </button>
                <Reward o={o} />
                <button className="decline-btn" title="Отклонить" aria-label="Отклонить" onClick={() => act((g) => declineOrder(g, o.id))}>
                  ×
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
