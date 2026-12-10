// The game clock: one tick moves time, pays wages, brings and expires
// orders, and runs every smith (see jobs.ts).

import { dailyMood } from './mood';
import {
  DAY_SECONDS, ITEMS, MAX_OFFERS, OFFER_TTL, orderQtyRange, ORDER_EVERY, ORDER_IDEAS_CHANCE, ORDER_IDEAS_PER_QTY, RECIPES, URGENT_BONUS, URGENT_CHANCE, type Quality,
} from '../data';
import { emit } from '../events';
import { log } from './inventory';
import { blueprintPrice } from './blueprints';
import { stepWorker } from './jobs';
import { startForestDay } from './forest';
import { startMineDay } from './mine';
import type { GameState, Rng } from './types';
import { fillCandidates } from './hiring';
import { totalWage } from './workers';
import { logDayEnd, nextDayBlocker } from './workday';

export function tick(s: GameState, dt: number, rng: Rng = Math.random) {
  // after 19:00 the clock stands (orders and their deadlines wait too); the smiths still
  // finish what is in the fire and go to sit down
  if (!s.dayOver) {
    const end = (Math.floor(s.time / DAY_SECONDS) + 1) * DAY_SECONDS;
    if (s.time + dt >= end) endDay(s, end);
    else s.time += dt;
    payWages(s, rng);
    updateOrders(s, rng);
  }
  for (const w of s.workers) stepWorker(s, w, dt, rng);
}

/** 19:00: the clock stops a hair before the next day, so the day number stays. */
function endDay(s: GameState, end: number) {
  s.time = end - 1e-6;
  s.dayOver = true;
  logDayEnd(s);
  emit({ type: 'dayEnd' });
}

/** «Начать следующий день»: once everyone sits, the clock jumps to 09:00 and the new day's wages are paid. */
export function startNextDay(s: GameState, rng: Rng = Math.random) {
  if (nextDayBlocker(s) !== null) return false;
  s.time = (Math.floor(s.time / DAY_SECONDS) + 1) * DAY_SECONDS;
  s.dayOver = false;
  startForestDay(s);
  startMineDay(s);
  log(s, `Начался день ${Math.floor(s.time / DAY_SECONDS) + 1}.`);
  payWages(s, rng);
  return true;
}

function payWages(s: GameState, rng: Rng) {
  const day = Math.floor(s.time / DAY_SECONDS);
  if (day <= s.paidDays) return;
  s.paidDays = day;
  // a new day: new people come asking for work where a slot stands empty
  fillCandidates(s, rng);
  const wage = totalWage(s.workers);
  if (wage === 0) return;
  s.coins -= wage;
  log(s, `День ${day}: жалованье работникам −${wage} монет.`);
  dailyMood(s);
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
  const [lo, hi] = orderQtyRange(Math.floor(s.time / DAY_SECONDS));
  const qty = lo + Math.floor(rng() * (hi - lo + 1));
  const minQuality: Quality = rng() < 0.3 ? 2 : 1;
  const urgent = rng() < URGENT_CHANCE;
  const reward = Math.round(blueprintPrice(s, item) * qty * (minQuality === 2 ? 2 : 1.5) * (urgent ? URGENT_BONUS : 1));
  const ideas = rng() < ORDER_IDEAS_CHANCE ? Math.max(1, Math.round(qty / ORDER_IDEAS_PER_QTY)) : 0;
  s.orders.push({ id: s.nextId++, item, qty, minQuality, reward, ideas, urgent, accepted: false, expiresAt: s.time + OFFER_TTL, delivered: 0 });
  log(s, `${urgent ? 'Срочный заказ' : 'Новый заказ'}: ${ITEMS[item].name} × ${qty}. Ждёт ответа.`);
  emit({ type: 'order' });
}
