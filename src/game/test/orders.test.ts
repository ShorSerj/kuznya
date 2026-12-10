import { describe, expect, it } from 'vitest';
import { RECIPES } from '../data';
import { ITEM_ICONS, customerOf } from '../../ui/orderArt';
import { acceptOrder, stock, orderComing, type GameState } from '../state';
import { newGame, runUntil } from './setup';

describe('orders window art', () => {
  it('every item an order can ask for has a picture and customer words', () => {
    for (const r of RECIPES) {
      if (r.output === null) continue;
      expect(ITEM_ICONS[r.output], r.output).toBeDefined();
      for (const it of Object.keys(r.inputs)) expect(ITEM_ICONS[it as keyof typeof ITEM_ICONS], it).toBeDefined();
      // the same order always shows the same customer
      expect(customerOf(7, r.output)).toEqual(customerOf(7, r.output));
    }
  });
});

describe('orders complete by themselves', () => {
  const take = (s: GameState, id: number, qty: number, minQuality: 1 | 2 = 1) => {
    s.orders.push({ id, item: 'horseshoe', qty, minQuality, reward: 50, urgent: false, accepted: false, expiresAt: 99, delivered: 0 });
    acceptOrder(s, id);
    return s.orders.find((o) => o.id === id)!;
  };

  it('each piece goes to the order it was made for, not to another that wants the same', () => {
    const s = newGame();
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 5;
    const a = take(s, 70, 3);
    const b = take(s, 71, 2);
    expect(orderComing(s, a)).toBe(3);
    expect(orderComing(s, b)).toBe(2);
    // B's crafts first in the queue: its pieces must not complete A, though A came first
    s.jobs = [...s.jobs.filter((j) => j.orderId === b.id), ...s.jobs.filter((j) => j.orderId === a.id)];
    const coins = s.coins;
    expect(runUntil(s, () => !s.orders.includes(b), 120)).toBe(true);
    expect(s.orders).toContain(a);
    expect(a.delivered).toBe(0);
    expect(s.coins).toBe(coins + 50);
    expect(runUntil(s, () => !s.orders.includes(a), 180)).toBe(true);
    expect(s.coins).toBe(coins + 100);
    // nothing went into the chests on the way
    expect(Object.keys(stock(s)).some((k) => k.startsWith('horseshoe@'))).toBe(false);
  });

  it('pieces already in the chests are handed over when the order is taken', () => {
    const s = newGame();
    s.inv['horseshoe@1'] = 1;
    s.inv.copper_ingot = 0;
    const o = take(s, 72, 1);
    expect(s.orders).not.toContain(o);
    expect(stock(s)['horseshoe@1'] ?? 0).toBe(0);
  });

  it('a piece too poor for its order goes to the chest and the order waits', () => {
    const s = newGame();
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 1;
    const o = take(s, 73, 1, 2);
    expect(orderComing(s, o)).toBe(1);
    s.jobs[0].quality = 1; // decided already: plain
    s.jobs[0].stepIndex = 1;
    s.jobs[0].phase = 'work';
    expect(runUntil(s, () => s.jobs.length === 0, 60)).toBe(true);
    expect(s.orders).toContain(o);
    expect(o.delivered).toBe(0);
    expect(stock(s)['horseshoe@1']).toBe(1);
  });
});
