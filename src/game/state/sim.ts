// The game clock: one tick moves time, pays wages, brings and expires
// orders, and runs every smith (see jobs.ts).

import {
  APPRENTICE_WAGE, DAY_SECONDS, ITEMS, MAX_OFFERS, OFFER_TTL, ORDER_EVERY, RECIPES, URGENT_BONUS, URGENT_CHANCE, type Quality,
} from '../data';
import { emit } from '../events';
import { log } from './inventory';
import { keepOrdersGoing } from './orders';
import { stepWorker } from './jobs';
import type { GameState, Rng } from './types';

export function tick(s: GameState, dt: number, rng: Rng = Math.random) {
  s.time += dt;
  payWages(s);
  updateOrders(s, rng);
  keepOrdersGoing(s, dt);
  for (const w of s.workers) stepWorker(s, w, dt, rng);
}

function payWages(s: GameState) {
  const day = Math.floor(s.time / DAY_SECONDS);
  if (day <= s.paidDays) return;
  s.paidDays = day;
  const n = s.workers.filter((w) => !w.isPlayer).length;
  if (n === 0) return;
  const wage = n * APPRENTICE_WAGE;
  s.coins -= wage;
  log(s, `День ${day}: жалованье подмастерьям −${wage} монет.`);
}

function updateOrders(s: GameState, rng: Rng) {
  const gone = s.orders.filter((o) => o.expiresAt !== null && o.expiresAt <= s.time);
  if (gone.length > 0) {
    s.orders = s.orders.filter((o) => !gone.includes(o));
    // an unanswered offer just walks away; a missed deadline is a failure
    if (gone.some((o) => o.accepted)) {
      log(s, 'Срочный заказ не успели сделать: заказчик ушёл.');
      emit({ type: 'orderLost' });
    } else log(s, 'Заказчик не дождался ответа и ушёл.');
  }
  if (s.time < s.nextOrderAt) return;
  s.nextOrderAt = s.time + ORDER_EVERY;
  if (s.orders.filter((o) => !o.accepted).length >= MAX_OFFERS) return;
  const pool = RECIPES.filter((r) => s.unlocked.includes(r.id) && r.output !== null && ITEMS[r.output].hasQuality);
  if (pool.length === 0) return;
  const r = pool[Math.floor(rng() * pool.length)];
  const item = r.output!;
  const qty = 1 + Math.floor(rng() * 3);
  const minQuality: Quality = rng() < 0.3 ? 2 : 1;
  const urgent = rng() < URGENT_CHANCE;
  const reward = Math.round(ITEMS[item].price * qty * (minQuality === 2 ? 2 : 1.5) * (urgent ? URGENT_BONUS : 1));
  s.orders.push({ id: s.nextId++, item, qty, minQuality, reward, urgent, accepted: false, expiresAt: s.time + OFFER_TTL });
  log(s, `${urgent ? 'Срочный заказ' : 'Новый заказ'}: ${ITEMS[item].name} × ${qty}. Ждёт ответа.`);
  emit({ type: 'order' });
}
