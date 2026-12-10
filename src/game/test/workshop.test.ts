import { describe, expect, it } from 'vitest';
import {
  binStock, build, buy, tilesOf, buyUpgrade, canPlace, standSpot, stationAt, enqueue, moveStation, removeStation, storageCap, fulfill, moveJob, queueOf, newGame as freshGame, load, reassignJob, sell, stock, sellFromChest, removeBlocker, retypeBin, retypeBlocker, restockBin, restockBlocker, refillPlan, refillBin, binRoom, type GameState,
} from '../state';
import { newGame, run, runUntil } from './setup';

describe('personal queues', () => {
  function withApprentice() {
    const s = newGame();
    s.coins = 500;
    buyUpgrade(s, 'apprentice');
    s.inv.copper_ore = 20;
    s.inv.coal = 20;
    return s;
  }

  it('a smith works only his own queue and the shared one', () => {
    const s = withApprentice();
    const [player, appr] = s.workers;
    enqueue(s, 'copper_ingot', false, appr.id);
    enqueue(s, 'copper_ingot', false, appr.id);
    run(s, 1);
    expect(s.jobs[0].workerId).toBe(appr.id);
    expect(s.jobs[1].workerId).toBeNull(); // the player does not steal it
    expect(player.state).toBe('idle');
    enqueue(s, 'copper_ingot'); // shared
    run(s, 1);
    expect(player.jobId).toBe(s.jobs[2].id);
  });

  it('own queue goes before the shared one, in order', () => {
    const s = withApprentice();
    const appr = s.workers[1];
    s.workers[0].state = 'minigame'; // keep the player out
    enqueue(s, 'copper_ingot');
    enqueue(s, 'copper_ingot', false, appr.id);
    enqueue(s, 'copper_ingot', false, appr.id);
    const [, a, b] = s.jobs.map((j) => j.id);
    expect(moveJob(s, b, -1)).toBe(true);
    run(s, 1);
    expect(appr.jobId).toBe(b);
    expect(queueOf(s, appr.id).map((j) => j.id)).toEqual([a]);
  });

  it('manual jobs stay with the player; jobs can be handed over', () => {
    const s = withApprentice();
    const appr = s.workers[1];
    s.mastery.nails = 5;
    s.inv.copper_ingot = 2;
    enqueue(s, 'nails', true, appr.id);
    expect(s.jobs[0].assignee).toBe(s.workers[0].id);
    expect(reassignJob(s, s.jobs[0].id, appr.id)).toBe(false);
    enqueue(s, 'nails', false, s.workers[0].id);
    expect(reassignJob(s, s.jobs[1].id, appr.id)).toBe(true);
    expect(queueOf(s, appr.id)).toHaveLength(1);
  });
});

describe('workshop layout and bookings', () => {
  it('only one smith works at a station; the other waits for it', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    const [player, appr] = s.workers;
    s.mastery.nails = 5;
    s.inv.copper_ingot = 2;
    enqueue(s, 'nails', false, player.id);
    enqueue(s, 'nails', false, appr.id);
    run(s, 4);
    const states = [player.state, appr.state].sort();
    expect(states).toEqual(['waiting', 'working']);
    const anvils = new Set(s.jobs.map((j) => j.stationUid).filter((u) => u !== null));
    expect(anvils.size).toBe(1);
    run(s, 30);
    expect(stock(s)['nails@1'] ?? 0).toBeGreaterThan(0);
    expect(s.jobs.length).toBe(0);
  });

  it('with a second anvil both smiths forge at once', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    expect(build(s, 'anvil', 2, 5)).toBe(true);
    const [player, appr] = s.workers;
    s.mastery.nails = 5;
    s.inv.copper_ingot = 2;
    enqueue(s, 'nails', false, player.id);
    enqueue(s, 'nails', false, appr.id);
    // they take turns at the storage and the forge, then work both anvils together
    const anvil = (j: (typeof s.jobs)[number]) => s.stations.find((x) => x.uid === j.stationUid)?.kind === 'anvil';
    expect(runUntil(s, () => s.jobs.length === 2 && s.jobs.every(anvil) && player.state === 'working' && appr.state === 'working', 30)).toBe(true);
    expect(s.jobs[0].stationUid).not.toBe(s.jobs[1].stationUid);
  });

  it('a smith fetching materials holds no station, so another smith can take the free anvil', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    expect(build(s, 'anvil', 2, 5)).toBe(true);
    const [player, appr] = s.workers;
    s.mastery.nails = 5;
    s.inv.copper_ingot = 4;
    enqueue(s, 'nails', false, player.id);
    enqueue(s, 'nails', false, appr.id);
    run(s, 0.2);
    // the helper who was bringing the materials is gone: both smiths walk to the stores themselves
    for (const j of s.jobs) {
      j.phase = 'fetch';
      j.porter = 999;
      j.stationUid = s.stations.find((x) => x.kind === 'anvil')!.uid;
    }
    run(s, 0.3);
    expect(s.jobs.every((j) => j.stationUid === null || j.phase !== 'fetch')).toBe(true);
    expect(runUntil(s, () => player.state === 'working' && appr.state === 'working', 30)).toBe(true);
    expect(s.jobs[0].stationUid).not.toBe(s.jobs[1].stationUid);
  });

  it('an anvil sharing its work tile with a busy one is not free', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    // facing the default anvil: its work tile (6,4) is also the front of the new one
    expect(build(s, 'anvil', 6, 5, undefined, 2)).toBe(true);
    const [player, appr] = s.workers;
    s.mastery.nails = 0; // the player is stuck in the mini-game at his anvil
    s.inv.copper_ingot = 4;
    enqueue(s, 'nails', false, player.id);
    enqueue(s, 'nails', false, appr.id);
    const jobOf = (id: number) => s.jobs.find((j) => j.workerId === id);
    const at = (id: number) => s.stations.find((x) => x.uid === jobOf(id)?.stationUid);
    expect(runUntil(s, () => player.state === 'minigame', 40)).toBe(true);
    run(s, 30);
    // the second anvil looks free but its work tile is the player's: the apprentice waits instead of queueing there
    expect(at(appr.id)?.kind).not.toBe('anvil');
    expect(appr.state).toBe('waiting');
  });

  it('checks placement: no overlap, room in front, inside the walls', () => {
    const s = newGame();
    s.coins = 1000;
    expect(canPlace(s, 'anvil', 6, 3)).toBe(false); // on the anvil
    expect(canPlace(s, 'anvil', 6, 2)).toBe(false); // its front row is the anvil
    expect(canPlace(s, 'anvil', 6, 4)).toBe(false); // on the anvil's standing spot
    expect(canPlace(s, 'anvil', 0, 0)).toBe(false); // back wall
    expect(canPlace(s, 'anvil', 0, 8)).toBe(false); // no room in front
    expect(canPlace(s, 'anvil', 5, 4)).toBe(true); // beside its standing spot
    expect(build(s, 'forge', 15, 4)).toBe(false); // 2 wide, sticks out
  });

  it('turns equipment: footprint and work tile turn together', () => {
    const s = newGame();
    s.coins = 1000;
    // a forge turned to the right stands 1 wide, 2 tall; the smith stands on its right
    expect(build(s, 'forge', 1, 5, undefined, 3)).toBe(true);
    const forge = s.stations[s.stations.length - 1];
    expect(standSpot(forge)).toEqual({ x: 2, y: 5.5 });
    expect(stationAt(s, 1, 6)).toBe(forge);
    expect(canPlace(s, 'anvil', 2, 5)).toBe(false); // on its work tiles
    expect(canPlace(s, 'anvil', 0, 5)).toBe(true); // behind it is free (the bench stands below)
    // work tile above: must not reach the back wall
    expect(canPlace(s, 'anvil', 1, 1, undefined, 2)).toBe(false);
    expect(canPlace(s, 'anvil', 1, 2, undefined, 2)).toBe(true);
    // turning while moving; omitted rot keeps the current one
    expect(moveStation(s, forge.uid, 4, 6, 1)).toBe(true);
    expect(standSpot(forge)).toEqual({ x: 3, y: 6.5 });
    expect(moveStation(s, forge.uid, 4, 6, 0)).toBe(true);
    expect(forge.rot).toBeUndefined();
  });

  it('moves and takes down equipment, but not while in use or the last one', () => {
    const s = newGame();
    s.coins = 1000;
    const anvil = s.stations.find((x) => x.kind === 'anvil')!;
    expect(moveStation(s, anvil.uid, 1, 6)).toBe(true);
    expect(anvil).toMatchObject({ x: 1, y: 6 });
    expect(removeStation(s, anvil.uid)).toBe(false); // last anvil
    build(s, 'anvil', 4, 6);
    s.mastery.nails = 5;
    s.inv.copper_ingot = 1;
    enqueue(s, 'nails');
    run(s, 1);
    const booked = s.jobs[0].stationUid!;
    expect(moveStation(s, booked, 8, 6)).toBe(false);
    expect(removeStation(s, booked)).toBe(false);
    const free = s.stations.find((x) => x.kind === 'anvil' && x.uid !== booked)!;
    const coins = s.coins;
    expect(removeStation(s, free.uid)).toBe(true);
    expect(s.coins).toBe(coins + 40);
  });

  it('storage limits buying; a resource storage adds room for its material', () => {
    const s = newGame();
    s.coins = 1000;
    expect(storageCap(s, 'coal')).toBe(30);
    expect(buy(s, 'coal', 26)).toBe(true);
    expect(buy(s, 'coal', 1)).toBe(false);
    expect(build(s, 'bin', 1, 4, 'coal')).toBe(true);
    expect(storageCap(s, 'coal')).toBe(60);
    expect(storageCap(s, 'wood')).toBe(30);
    expect(storageCap(s, 'tin')).toBe(0); // no storage for it
    expect(buy(s, 'coal', 5)).toBe(true);
  });
});

describe('storages for single materials', () => {
  it('a new smithy has storages for ingots and wood, no general storage', () => {
    const s = freshGame();
    expect(s.stations.some((x) => x.kind === 'storage')).toBe(false);
    const items = s.stations.filter((x) => x.kind === 'bin').map((x) => x.item);
    expect(items).toEqual(['copper_ingot', 'bronze_ingot', 'wood']);
    expect(storageCap(s, 'copper_ingot')).toBe(30);
  });

  it('storages of one material fill one after another, the count shows on each', () => {
    const s = freshGame();
    s.coins = 1000;
    build(s, 'bin', 1, 6, 'copper_ingot');
    const [a, b] = s.stations.filter((x) => x.kind === 'bin' && x.item === 'copper_ingot');
    s.inv = { copper_ingot: 42 };
    expect([binStock(s, a), binStock(s, b)]).toEqual([30, 12]);
    s.inv = { copper_ingot: 7 };
    expect([binStock(s, a), binStock(s, b)]).toEqual([7, 0]);
  });

  it('an old save turns its general storage into storages for each material, keeping the stock', () => {
    const old = freshGame();
    old.stations = old.stations.filter((x) => x.kind !== 'bin');
    old.stations.push({ uid: -4, kind: 'storage', x: 10, y: 6 });
    old.inv = { copper_ore: 12, coal: 9, tin: 3, copper_ingot: 5, 'nails@2': 4 };
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(s.stations.some((x) => x.kind === 'storage')).toBe(false);
    const bins = s.stations.filter((x) => x.kind === 'bin');
    // the most held three go on the old storage's tiles, the rest nearby
    // ingots and wood go on the old storage's tiles; ore and coal get big crates where they fit,
    // what finds no room inside the walls goes outside them: the whole plot is open
    expect(bins.map((b) => [b.item, b.x, b.y])).toEqual([
      ['copper_ingot', 10, 6],
      ['bronze_ingot', 11, 6],
      ['wood', 12, 6],
      ['copper_ore', 10, 9],
      ['coal', 7, 3],
      ['tin', 7, 9],
    ]);
    for (const b of bins) expect(canPlace(s, 'bin', b.x, b.y, b.uid, 0, b.item)).toBe(true);
    expect(stock(s)).toEqual(old.inv);
    for (const m of ['copper_ore', 'coal', 'copper_ingot'] as const) expect(storageCap(s, m)).toBe(30);
  });
});

describe('storage room for queued work', () => {
  it('does not queue more ingots than the store can hold, counting the queue', () => {
    const s = newGame();
    s.inv = { copper_ore: 60, coal: 30 };
    s.inv.copper_ingot = 28;
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    expect(enqueue(s, 'copper_ingot')).toBe(false); // 28 + 2 queued = 30 = cap
    expect(s.jobs.length).toBe(2);
    s.coins = 1000;
    build(s, 'bin', 1, 6, 'copper_ingot');
    expect(enqueue(s, 'copper_ingot')).toBe(true);
  });

  it('finished goods are limited by room in the chests, counting the queue', () => {
    const s = newGame();
    s.inv = { copper_ingot: 5 };
    s.stations.find((x) => x.kind === 'chest')!.goods = { 'nails@1': 18, 'knife@2': 1 };
    expect(enqueue(s, 'nails')).toBe(true);
    expect(enqueue(s, 'nails')).toBe(false); // 19 held + 1 queued: the chest is full
    s.coins = 1000;
    expect(build(s, 'chest', 1, 6)).toBe(true);
    expect(enqueue(s, 'nails')).toBe(true);
  });
});

describe('chests for finished goods', () => {
  const chestsOf = (s: GameState) => s.stations.filter((x) => x.kind === 'chest');

  it('a new smithy has one chest; the smith carries a finished piece into it', () => {
    const s = newGame();
    expect(chestsOf(s).length).toBe(1);
    const chest = chestsOf(s)[0];
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 1;
    enqueue(s, 'horseshoe');
    const smith = s.workers[0];
    expect(runUntil(s, () => s.jobs.length === 0, 60)).toBe(true);
    expect(Object.keys(chest.goods!).some((k) => k.startsWith('horseshoe@'))).toBe(true);
    expect(Object.keys(s.inv).some((k) => k.startsWith('horseshoe@'))).toBe(false);
    expect([smith.x, smith.y]).toEqual([standSpot(chest).x, standSpot(chest).y]);
    expect(s.log.some((l) => l.includes('положил в сундук'))).toBe(true);
  });

  it('a full chest is passed by: the piece goes to one with room', () => {
    const s = newGame();
    s.coins = 1000;
    const [full] = chestsOf(s);
    full.goods = { 'knife@1': 20 };
    expect(build(s, 'chest', 1, 6)).toBe(true);
    const spare = chestsOf(s)[1];
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 1;
    // the full chest stood in the way of queueing: the new one makes room
    expect(enqueue(s, 'horseshoe')).toBe(true);
    expect(runUntil(s, () => s.jobs.length === 0, 60)).toBe(true);
    expect(full.goods).toEqual({ 'knife@1': 20 });
    expect(Object.keys(spare.goods!).some((k) => k.startsWith('horseshoe@'))).toBe(true);
  });

  it('goods are taken out of the chests: from one chest in its window, from any for selling and orders', () => {
    const s = newGame();
    s.coins = 1000;
    build(s, 'chest', 1, 6);
    const [a, b] = chestsOf(s);
    a.goods = { 'nails@1': 2 };
    b.goods = { 'nails@3': 3, 'knife@2': 1 };
    expect(sellFromChest(s, a.uid, 'nails@3')).toBe(false); // not in this chest
    const coins = s.coins;
    expect(sellFromChest(s, b.uid, 'knife@2')).toBe(true);
    expect(s.coins).toBe(coins + 33);
    expect(b.goods).toEqual({ 'nails@3': 3 });
    expect(sell(s, 'nails@1')).toBe(true);
    expect(a.goods).toEqual({ 'nails@1': 1 });
    s.orders.push({ id: 99, item: 'nails', qty: 3, minQuality: 2, reward: 30, urgent: false, accepted: true, expiresAt: null });
    expect(fulfill(s, 99)).toBe(true);
    expect(b.goods).toEqual({});
    expect(stock(s)['nails@1']).toBe(1);
  });

  it('a chest moves with its goods; the last chest or one with goods cannot be taken down', () => {
    const s = newGame();
    s.coins = 1000;
    const [a] = chestsOf(s);
    expect(removeBlocker(s, a.uid)).toBe('последний такой');
    a.goods = { 'axe@2': 1 };
    build(s, 'chest', 1, 6);
    expect(removeBlocker(s, a.uid)).toContain('есть изделия');
    const b = chestsOf(s)[1];
    expect(removeStation(s, b.uid)).toBe(true);
    build(s, 'chest', 1, 6);
    const spot = [...Array(14 * 9).keys()].map((i) => ({ x: i % 14, y: Math.floor(i / 14) })).find((p) => canPlace(s, 'chest', p.x, p.y, a.uid, 1))!;
    expect(moveStation(s, a.uid, spot.x, spot.y, 1)).toBe(true);
    expect(a.goods).toEqual({ 'axe@2': 1 });
    a.goods = {};
    expect(removeStation(s, a.uid)).toBe(true);
  });

  it('an old save gets a chest by the storages, and its finished goods go into it', () => {
    const old = freshGame();
    old.stations = old.stations.filter((x) => x.kind !== 'chest');
    old.inv = { copper_ingot: 3, 'nails@2': 4, 'knife@3': 1 };
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    const box = chestsOf(s);
    expect(box.length).toBe(1);
    expect(box[0].goods).toEqual({ 'nails@2': 4, 'knife@3': 1 });
    expect(s.inv).toEqual({ copper_ingot: 3 });
    expect(stock(s)).toEqual(old.inv);
    // near the storages, on free floor
    const bin = s.stations.find((x) => x.kind === 'bin')!;
    expect(Math.hypot(box[0].x - bin.x, box[0].y - bin.y)).toBeLessThan(4);
  });
});

describe('storage window: type and restocking', () => {
  const bin = (s: GameState, item: string) => s.stations.find((x) => x.kind === 'bin' && x.item === item)!;

  it('right-click refill buys up to the brim, no debt', () => {
    const s = freshGame();
    s.coins = 100;
    s.inv = { copper_ingot: 25 };
    const b = bin(s, 'copper_ingot');
    const p = refillPlan(s, b.uid);
    expect(p.n).toBe(5);
    expect(p.cost).toBe(30);
    expect(refillBin(s, b.uid)).toBe(true);
    expect(s.coins).toBe(70);
    expect(refillPlan(s, b.uid).why).toBe('склад полон');
    s.inv = {};
    s.coins = 10;
    expect(refillPlan(s, b.uid).why).toBe('не хватает монет');
    expect(refillBin(s, b.uid)).toBe(false);
    expect(s.coins).toBe(10);
  });

  it('restocks at shop price into the storage, limited by its room and the purse', () => {
    const s = freshGame();
    s.coins = 100;
    s.inv = { copper_ingot: 25 };
    const b = bin(s, 'copper_ingot');
    expect(binRoom(s, b.uid)).toBe(5);
    expect(restockBlocker(s, b.uid, 10)).toBe('не хватит места');
    expect(restockBin(s, b.uid, 5)).toBe(true);
    expect([count(s), s.coins]).toEqual([30, 70]);
    s.coins = 10;
    s.inv = {};
    expect(restockBlocker(s, b.uid, 5)).toBe('не хватает монет'); // no debt
    expect(restockBin(s, b.uid, 1)).toBe(true);
    expect(s.coins).toBe(4);
    function count(g: GameState) {
      return stock(g).copper_ingot ?? 0;
    }
  });

  it('a storage switches only within its kind, and only when its old material still fits elsewhere', () => {
    const s = freshGame();
    const b = bin(s, 'copper_ingot');
    expect(retypeBlocker(s, b.uid, 'wood')).toBe('сюда это не положить');
    s.inv = { copper_ingot: 3 };
    expect(retypeBin(s, b.uid, 'bronze_ingot')).toBe(false); // the 3 ingots would have nowhere to lie
    s.inv = {};
    expect(retypeBin(s, b.uid, 'bronze_ingot')).toBe(true);
    expect(storageCap(s, 'bronze_ingot')).toBe(60);
    // ore is not on sale before smelting is known
    s.coins = 1000;
    build(s, 'bin', 1, 4, 'copper_ore');
    const crate = bin(s, 'copper_ore');
    expect(retypeBlocker(s, crate.uid, 'tin')).not.toBeNull();
    s.unlocked.push('copper_ingot', 'bronze_ingot');
    expect(retypeBin(s, crate.uid, 'tin')).toBe(true);
  });
});

describe('light fixtures («Освещение»)', () => {
  it('a lamp is bought like furniture: one tile, no work line, any number, taken down freely', () => {
    const s = newGame();
    s.coins = 1000;
    const before = s.coins;
    expect(build(s, 'candelabra', 4, 6)).toBe(true);
    expect(s.coins).toBe(before - 200);
    const lamp = s.stations.find((x) => x.kind === 'candelabra')!;
    // nobody stands in front of it: the tile below stays free to build on
    expect(canPlace(s, 'anvil', 4, 7)).toBe(true);
    expect(tilesOf('candelabra', 4, 6).front).toEqual([]);
    expect(build(s, 'torch', 5, 6)).toBe(true);
    expect(removeBlocker(s, lamp.uid)).toBeNull();
    expect(removeStation(s, lamp.uid)).toBe(true);
    expect(s.stations.some((x) => x.kind === 'candelabra')).toBe(false);
  });
});
