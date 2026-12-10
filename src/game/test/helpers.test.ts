import { describe, expect, it } from 'vitest';
import {
  activity, standSpot, enqueue, startOrder, newGame as freshGame, load, tick, fireWorker, hireCandidate, hireBlocker, refreshCandidates, spendStatPoint, fairWage, learnNode, candidatesOf, setChore, setChores, bagSize, autoStat, count, type GameState,
} from '../state';
import { rng, noWindow, newGame, run, runUntil } from './setup';

describe('helpers', () => {
  /** A smithy that has learned «Помощники» and hired one helper (stats 2, every chore). */
  function withHelper() {
    const s = newGame();
    s.coins = 1000;
    expect(learnNode(s, 'helpers')).toBe(true);
    s.helperCandidates = [{ name: 'Фрол', role: 'helper', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, bag: 2 }, traits: [], wage: 3, price: 50 }];
    expect(hireCandidate(s, 0, 'helper')).toBe(true);
    const h = s.workers.find((w) => w.role === 'helper')!;
    // away from the storages, so his walks show
    h.x = 1;
    h.y = 3;
    s.mastery.nails = 5;
    return { s, h, smith: s.workers[0] };
  }

  it('a helper on «Плавка слитков» smelts by himself until the ore or the room runs out', () => {
    const { s, h } = withHelper();
    s.inv.copper_ore = 8;
    s.inv.coal = 10;
    expect(s.jobs).toHaveLength(0);
    run(s, 200);
    expect(s.inv.copper_ingot).toBe(4); // 8 ore, 2 per ingot
    expect(count(s, 'copper_ore')).toBe(0);
    expect(h.jobId).toBeNull();
    // with that chore off he queues nothing
    s.inv.copper_ore = 4;
    setChore(s, h.id, 'smelt', false);
    run(s, 60);
    expect(s.inv.copper_ore).toBe(4);
  });

  it('are hired only after «Помощники»: own stats, own traits, counted apart from the smiths', () => {
    const s = newGame();
    s.coins = 1000;
    expect(hireBlocker(s, 0, 'helper')).toMatch(/Помощники/);
    expect(learnNode(s, 'helpers')).toBe(true);
    const list = candidatesOf(s, 'helper');
    expect(list.length).toBe(3);
    for (const c of list) {
      expect(c!.role).toBe('helper');
      expect(c!.stats.bag).toBeGreaterThanOrEqual(1);
      expect(c!.traits.every((t) => !['careless', 'draftsman', 'steady'].includes(t))).toBe(true);
      expect(c!.wage).toBe(fairWage(c!));
    }
    expect(refreshCandidates(s, rng, 'helper')).toBe(true);
    s.stations.push({ uid: 900, kind: 'bench', x: 0, y: 4, rot: 3 });
    expect(hireCandidate(s, 0, 'helper')).toBe(true);
    const h = s.workers[1];
    expect(h.role).toBe('helper');
    expect(h.chores).toEqual(['items', 'restock', 'smelt']);
    // the smiths' slots are still free for smiths
    expect(hireBlocker(s, 0)).toBe(null);
  });

  it('a helper levels up his bag and speed only', () => {
    const { s, h } = withHelper();
    h.levelUp = 'highest';
    expect(autoStat(h)).toBe('bag');
    h.points = 1;
    expect(spendStatPoint(s, h.id, 'smithing')).toBe(false);
    expect(spendStatPoint(s, h.id, 'bag')).toBe(true);
    expect(bagSize(h)).toBe(3);
    // the baseline helper costs less than a baseline smith
    expect(fairWage({ stats: { speed: 2, smithing: 0, carpentry: 0, bag: 2 }, level: 1, traits: [], role: 'helper' })).toBeLessThan(
      fairWage({ stats: { speed: 2, smithing: 2, carpentry: 2 }, level: 1, traits: [] }),
    );
  });

  it('brings the materials to the smith, who goes straight to his station', () => {
    const { s, h, smith } = withHelper();
    setChores(s, h.id, ['restock']);
    s.inv.copper_ingot = 3;
    const bin = s.stations.find((x) => x.kind === 'bin' && x.item === 'copper_ingot')!;
    smith.x = 8;
    smith.y = 5;
    expect(enqueue(s, 'nails')).toBe(true);
    tick(s, 0.1, rng);
    const job = s.jobs[0];
    expect(job.porter).toBe(h.id);
    expect(activity(s, h)).toMatch(/идёт на склад за материалами для вас/);
    let smithAtBin = false;
    const done = runUntil(s, () => {
      const p = standSpot(bin);
      if (Math.hypot(smith.x - p.x, smith.y - p.y) < 0.5) smithAtBin = true;
      return job.phase === 'work';
    });
    expect(done).toBe(true);
    expect(smithAtBin).toBe(false);
    expect(job.carried).toEqual({ copper_ingot: 1 });
    expect(job.porter).toBe(null);
    expect(h.task).toBe(null);
    expect(h.xp).toBe(1);
    expect(runUntil(s, () => s.jobs.length === 0)).toBe(true);
  });

  it('with helpers, the order piece goes to the chest and a helper carries it to the pickup window', () => {
    const { s, h } = withHelper();
    setChores(s, h.id, ['items']);
    s.inv.copper_ingot = 3;
    const chest = s.stations.find((x) => x.kind === 'chest')!;
    s.orders.push({ id: 70, item: 'nails', qty: 1, minQuality: 0, reward: 10, urgent: false, accepted: true, expiresAt: null, delivered: 0 });
    startOrder(s, 70);
    expect(s.jobs.length).toBe(1);
    const coins = s.coins;
    // the smith puts it in the chest, not in the customer's hands
    expect(runUntil(s, () => Object.keys(chest.goods ?? {}).length > 0 || !s.orders.some((o) => o.id === 70))).toBe(true);
    expect(s.orders.some((o) => o.id === 70)).toBe(true);
    // it is on its way: «В работу» queues nothing more
    expect(startOrder(s, 70)!.queued).toBe(0);
    expect(s.jobs.length).toBe(0);
    expect(runUntil(s, () => !s.orders.some((o) => o.id === 70))).toBe(true);
    expect(s.coins).toBe(coins + 10);
    expect(Object.keys(chest.goods ?? {}).length).toBe(0);
    expect(h.xp).toBe(1);
    // pieces nobody ordered stay in the chests
    enqueue(s, 'nails');
    expect(runUntil(s, () => s.jobs.length === 0)).toBe(true);
    run(s, 10);
    expect(count(s, 'nails')).toBe(1);
    expect(Object.values(chest.goods ?? {}).reduce((a, n) => a + n, 0)).toBe(1);
  });

  it('without a pickup window the order piece goes straight to the customer, as before', () => {
    const { s, h } = withHelper();
    noWindow(s);
    setChores(s, h.id, ['items']);
    s.inv.copper_ingot = 3;
    s.orders.push({ id: 71, item: 'nails', qty: 1, minQuality: 0, reward: 10, urgent: false, accepted: true, expiresAt: null, delivered: 0 });
    startOrder(s, 71);
    expect(runUntil(s, () => !s.orders.some((o) => o.id === 71))).toBe(true);
    expect(h.xp).toBe(0);
  });

  it('a piece already on the showcase goes to a new order at once', () => {
    const { s } = withHelper();
    const win = s.stations.find((x) => x.kind === 'showcase')!;
    win.uid = 951;
    win.goods = { 'nails@2': 1 };
    s.orders.push({ id: 72, item: 'nails', qty: 1, minQuality: 1, reward: 10, urgent: false, accepted: true, expiresAt: null, delivered: 0 });
    startOrder(s, 72);
    expect(s.orders.some((o) => o.id === 72)).toBe(false);
    expect(s.stations.find((x) => x.uid === 951)!.goods).toEqual({});
  });

  it('a helper smelts, and the smiths leave smelting to him', () => {
    const { s, h, smith } = withHelper();
    setChores(s, h.id, ['smelt']);
    enqueue(s, 'copper_ingot');
    tick(s, 0.1, rng);
    expect(s.jobs[0].workerId).toBe(h.id);
    expect(smith.jobId).toBe(null);
    // without the chore he does not smelt, and the smith does
    const { s: s2, h: h2, smith: smith2 } = withHelper();
    setChore(s2, h2.id, 'smelt', false);
    enqueue(s2, 'copper_ingot');
    tick(s2, 0.1, rng);
    expect(s2.jobs[0].workerId).toBe(smith2.id);
    // a helper never forges
    s2.inv.copper_ingot = 3;
    s2.jobs = [];
    smith2.jobId = null;
    s2.workers = s2.workers.filter((w) => w !== smith2);
    enqueue(s2, 'nails');
    run(s2, 2);
    expect(s2.jobs[0].workerId).toBe(null);
  });

  it('firing a helper on a trip puts his bag back, and the smith fetches himself', () => {
    const { s, h, smith } = withHelper();
    setChores(s, h.id, ['restock']);
    s.inv.copper_ingot = 3;
    enqueue(s, 'nails');
    expect(runUntil(s, () => Object.keys(h.load ?? {}).length > 0)).toBe(true);
    expect(s.inv.copper_ingot).toBe(2);
    expect(fireWorker(s, h.id)).toBe(true);
    expect(s.inv.copper_ingot).toBe(3);
    expect(s.jobs[0].porter).toBe(null);
    expect(runUntil(s, () => s.jobs.length === 0)).toBe(true);
    expect(smith.xp).toBeGreaterThan(0);
  });

  it('old saves: everyone is a smith, and no helpers ask for work', () => {
    const old = freshGame() as Partial<GameState>;
    delete old.helperCandidates;
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(s.workers[0].role).toBe('smith');
    expect(s.helperCandidates).toEqual([]);
    // a piece left on a station by the first helpers goes to a chest
    const old2 = freshGame();
    old2.stations.find((x) => x.kind === 'anvil')!.goods = { 'nails@1': 2 };
    const saved2 = JSON.stringify(old2);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved2 };
    const s2 = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(s2.stations.find((x) => x.kind === 'anvil')!.goods).toBeUndefined();
    expect(s2.stations.find((x) => x.kind === 'chest')!.goods).toEqual({ 'nails@1': 2 });
  });

  it('old saves get the pickup window in the right wall; a counter bought in its place is paid back', () => {
    const old = noWindow(freshGame());
    old.stations.push({ uid: 990, kind: 'showcase', x: 2, y: 5, goods: { 'nails@1': 1 } });
    const coins = old.coins;
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    const win = s.stations.filter((x) => x.kind === 'showcase');
    expect(win).toHaveLength(1);
    expect(win[0].x).toBe(15);
    expect(win[0].rot).toBe(1);
    expect(s.coins).toBe(coins + 100);
    expect(count(s, 'nails')).toBe(1);
  });
});

describe('helpers playtest switch', () => {
  it('openHelpers learns «Помощники» for free and brings helpers asking for work', async () => {
    const { openHelpers } = await import('../state');
    const s = freshGame();
    const coins = s.coins;
    openHelpers(s, rng);
    expect(s.upgrades).toContain('helpers');
    expect(s.coins).toBe(coins);
    expect(candidatesOf(s, 'helper').filter(Boolean).length).toBe(3);
    openHelpers(s, rng);
    expect(s.upgrades.filter((u) => u === 'helpers').length).toBe(1);
  });

});
