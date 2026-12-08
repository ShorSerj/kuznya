// The game clock: one tick moves time, pays wages, brings and expires
// orders, and runs every smith (see jobs.ts).

import { APPRENTICE_WAGE, DAY_SECONDS, ITEMS, RECIPES, type Quality } from '../data';
import { emit } from '../events';
import { log } from './inventory';
import { stepWorker } from './jobs';
import type { GameState, Rng } from './types';

const ORDER_EVERY = 25;
const ORDER_TTL = 180;
const MAX_ORDERS = 3;

export function tick(s: GameState, dt: number, rng: Rng = Math.random) {
  s.time += dt;
  payWages(s);
  updateOrders(s, rng);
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
  const before = s.orders.length;
  s.orders = s.orders.filter((o) => o.expiresAt > s.time);
  if (s.orders.length < before) {
    log(s, 'Заказчик не дождался и ушёл.');
    emit({ type: 'orderLost' });
  }
  if (s.time < s.nextOrderAt) return;
  s.nextOrderAt = s.time + ORDER_EVERY;
  if (s.orders.length >= MAX_ORDERS) return;
  const pool = RECIPES.filter((r) => s.unlocked.includes(r.id) && ITEMS[r.output].hasQuality);
  if (pool.length === 0) return;
  const r = pool[Math.floor(rng() * pool.length)];
  const qty = 1 + Math.floor(rng() * 3);
  const minQuality: Quality = rng() < 0.3 ? 2 : 1;
  const reward = Math.round(ITEMS[r.output].price * qty * (minQuality === 2 ? 2 : 1.5));
  s.orders.push({ id: s.nextId++, item: r.output, qty, minQuality, reward, expiresAt: s.time + ORDER_TTL });
  log(s, `Новый заказ: ${ITEMS[r.output].name} × ${qty}.`);
  emit({ type: 'order' });
}
