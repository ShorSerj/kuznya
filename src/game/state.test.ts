import { describe, expect, it } from 'vitest';
import { AIR_COOL, DAY_SECONDS, ITEMS, RECIPES, RECIPE_BY_ID, STAT_MAX, WAGE_PER_LEVEL } from './data';
import { PROCESS } from './process';
import { NODE_BY_ID, TREE, goalAt } from './tree';
import { goalOrder, goalPiece } from './state/tree';
import { makeWorker } from './state/newgame';
import { createMinigame, isDone, score, strike, update } from './minigame';
import { ITEM_ICONS, customerOf } from '../ui/orderArt';
import { idleSpot, walkTo } from './movement';
import {
  activity, binStock, build, buy, carrying, cancelJob, buyUpgrade, canPlace, standSpot, stationAt, enqueue, moveStation, removeStation, storageCap, finishMinigame, fulfill, acceptOrder, declineOrder, startOrder, isMastered, moveJob, queueOf,
  newGame as freshGame, ideasWord, load, reassignJob, sell, stepTime, tick, unlock, canBuy, knownMaterial, stock, sellFromChest, removeBlocker,
  retypeBin, retypeBlocker, restockBin, restockBlocker, binRoom, totalWage, walkFactor, fireWorker, renameWorker, statTime, materialTimes,
  hireCandidate, hireBlocker, refreshCandidates, TRAITS, orderComing, byPreference, takesJob, setWorkMode, setPickOrder, planOrder,
  checkLevel, setLevelUp, spendStatPoint, xpForNext, fairWage, moodTarget, moodFactor, setWage, teamMood,
  nodeState, nodeBlocker, learnNode, learnableCount, goalText,
  startNextDay, nextDayBlocker, jobStarted, offDuty, seatCount, restComfort, restMood, noSeatForHire,
  candidatesOf, setChore, setChores, bagSize, autoStat, count,
  type GameState,
} from './state';

const rng = () => 0.5;
/** Most tests start from a smithy that already smelts: 6 ore, 4 coal, 2 wood, storages for them. */
function newGame() {
  const s = freshGame();
  s.unlocked.push('copper_ingot');
  s.inv = { copper_ore: 6, coal: 4, wood: 2 };
  // a smithy that smelts has built storages for ore and coal
  s.stations.push({ uid: -10, kind: 'bin', x: 12, y: 4, item: 'copper_ore' }, { uid: -11, kind: 'bin', x: 13, y: 4, item: 'coal' });
  return s;
}

describe('progression', () => {
  it('a new smithy buys ingots; ore and coal come with smelting', () => {
    const s = freshGame();
    expect(s.inv).toEqual({ copper_ingot: 4, wood: 2 });
    expect(enqueue(s, 'copper_ingot')).toBe(false);
    expect(canBuy(s, 'copper_ore')).toBe(false);
    expect(buy(s, 'coal', 1)).toBe(false);
    expect(knownMaterial(s, 'copper_ore')).toBe(false);
    expect(buy(s, 'copper_ingot', 2)).toBe(true);
    expect(s.coins).toBe(48);
    expect(enqueue(s, 'nails')).toBe(true);
    expect(unlock(s, 'copper_ingot')).toBe(false); // no knowledge yet
    s.knowledge = 4;
    expect(unlock(s, 'copper_ingot')).toBe(true);
    s.coins = 100;
    expect(buy(s, 'copper_ore', 2)).toBe(false); // no storage for ore yet
    expect(build(s, 'bin', 12, 4, 'copper_ore')).toBe(true);
    expect(buy(s, 'copper_ore', 2)).toBe(true);
    expect(canBuy(s, 'tin')).toBe(false); // tin waits for bronze
  });

  it('the bellows and bronze come after smelting', () => {
    const s = freshGame();
    s.coins = 500;
    s.knowledge = 20;
    expect(buyUpgrade(s, 'bellows')).toBe(false);
    unlock(s, 'copper_ingot');
    expect(buyUpgrade(s, 'bellows')).toBe(true);
    expect(unlock(s, 'bronze_ingot')).toBe(true);
    expect(canBuy(s, 'tin')).toBe(true);
  });

  it('without smelting a taken order asks for ingots, not ore', () => {
    const s = freshGame(); // 4 ingots
    s.orders.push({ id: 52, item: 'nails', qty: 6, minQuality: 1, reward: 60, urgent: false, accepted: false, expiresAt: 99 });
    acceptOrder(s, 52);
    expect(s.jobs).toHaveLength(0);
    expect(startOrder(s, 52)!.missing).toEqual({ copper_ingot: 2 });
  });

  it('old saves keep smelting: the recipe was known from the start', () => {
    const s = newGame();
    expect(canBuy(s, 'copper_ore')).toBe(true);
    expect(enqueue(s, 'copper_ingot')).toBe(true);
  });
});
/** To 19:00, everyone to the benches, then «Начать следующий день». */
function passDay(s: GameState, roll = rng) {
  if (!s.dayOver) tick(s, DAY_SECONDS * (Math.floor(s.time / DAY_SECONDS) + 1) - s.time, roll);
  for (let i = 0; i < 3000 && nextDayBlocker(s) !== null; i++) tick(s, 0.1, roll);
  expect(startNextDay(s, roll)).toBe(true);
}
/** The same smithy without its pickup window: orders handed over straight from the smith and the chests. */
function noWindow(s: GameState) {
  s.stations = s.stations.filter((x) => x.kind !== 'showcase');
  return s;
}
function run(s: GameState, seconds: number) {
  for (let t = 0; t < seconds; t += 0.1) tick(s, 0.1, rng);
}
/** Run until `done` holds (at most `seconds`); true if it did. */
function runUntil(s: GameState, done: () => boolean, seconds = 60) {
  for (let t = 0; t < seconds; t += 0.1) {
    if (done()) return true;
    tick(s, 0.1, rng);
  }
  return done();
}

describe('engineering blueprints', () => {
  it('a smith at the drafting table turns his time into ideas', () => {
    const s = newGame();
    expect(s.stations.some((x) => x.kind === 'drafting')).toBe(true);
    expect(enqueue(s, 'blueprint')).toBe(true);
    run(s, 60);
    expect(s.knowledge).toBe(1);
    expect(s.jobs).toHaveLength(0);
    // no item comes of it
    expect(s.inv).toEqual({ copper_ore: 6, coal: 4, wood: 2 });
    expect(s.log.some((l) => l.includes('+1 идея'))).toBe(true);
  });

  it('cannot queue blueprints without a drafting table', () => {
    const s = newGame();
    s.stations = s.stations.filter((x) => x.kind !== 'drafting');
    expect(enqueue(s, 'blueprint')).toBe(false);
  });

  it('old saves learn blueprints', () => {
    const old = freshGame();
    old.unlocked = old.unlocked.filter((id) => id !== 'blueprint');
    // tests run without a browser: a stand-in storage holding the old save
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    expect(load().unlocked).toContain('blueprint');
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('ideas take the right word form', () => {
    expect([1, 2, 5, 11, 21, 24].map(ideasWord)).toEqual(['идея', 'идеи', 'идей', 'идей', 'идея', 'идеи']);
  });
});

describe('crafting', () => {
  it('smelts copper automatically and gives knowledge for the first ingot', () => {
    const s = newGame();
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    expect(s.inv.copper_ore).toBe(6); // nothing leaves the store when queued
    run(s, 25);
    expect(s.inv.copper_ore).toBe(4);
    expect(s.inv.copper_ingot).toBe(1);
    expect(s.knowledge).toBe(2);
  });

  it('stops for the mini-game on a recipe the smith has not mastered', () => {
    const s = newGame();
    s.inv.copper_ingot = 1;
    enqueue(s, 'horseshoe');
    const smith = s.workers[0];
    expect(runUntil(s, () => smith.state === 'minigame', 20)).toBe(true);
    finishMinigame(s, smith.id, 0.8);
    expect(stock(s)['horseshoe@3']).toBeUndefined(); // still in his hands
    run(s, 10);
    expect(stock(s)['horseshoe@3']).toBe(1);
  });

  it('heats the blank in the forge before the anvil', () => {
    const s = newGame();
    s.inv.copper_ingot = 1;
    enqueue(s, 'horseshoe');
    const smith = s.workers[0];
    const job = s.jobs[0];
    const at = () => s.stations.find((x) => x.uid === job.stationUid)?.kind;
    expect(runUntil(s, () => smith.state === 'working', 20)).toBe(true);
    expect(at()).toBe('forge');
    expect(runUntil(s, () => smith.state === 'minigame', 20)).toBe(true);
    expect(at()).toBe('anvil');
  });

  it('forges a mastered recipe without the mini-game', () => {
    const s = newGame();
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 1;
    enqueue(s, 'horseshoe');
    run(s, 35);
    expect(s.workers[0].state).not.toBe('minigame');
    expect(Object.keys(stock(s)).some((k) => k.startsWith('horseshoe@'))).toBe(true);
  });

  it('masters a recipe once skill is 2 above its level', () => {
    const s = newGame();
    const smith = s.workers[0];
    smith.level = 3;
    expect(isMastered(s, smith, RECIPE_BY_ID.horseshoe)).toBe(true);
    expect(isMastered(s, smith, RECIPE_BY_ID.knife)).toBe(false);
  });

  it('apprentices never take manual jobs', () => {
    const s = newGame();
    s.coins = 500;
    buyUpgrade(s, 'apprentice');
    s.workers[0].state = 'minigame'; // player busy
    s.mastery.nails = 5;
    s.inv.copper_ingot = 1;
    enqueue(s, 'nails', true);
    run(s, 20);
    expect(s.jobs[0].workerId).toBeNull();
  });
});

describe('economy', () => {
  it('buys, sells by quality, fulfills orders', () => {
    const s = newGame();
    s.coins = 5;
    expect(buy(s, 'copper_ore', 5)).toBe(true);
    expect(s.coins).toBe(0);
    s.inv['knife@4'] = 1;
    sell(s, 'knife@4');
    expect(s.coins).toBe(63);
    s.orders.push({ id: 99, item: 'nails', qty: 2, minQuality: 2, reward: 30, urgent: false, accepted: true, expiresAt: null });
    s.inv['nails@1'] = 5;
    expect(fulfill(s, 99)).toBe(false);
    s.inv['nails@3'] = 2;
    expect(fulfill(s, 99)).toBe(true);
    expect(s.inv['nails@1']).toBe(5);
  });

  it('orders come as offers: taken before handing over, urgent ones pay more and have a deadline', () => {
    const s = noWindow(newGame());
    s.inv['nails@3'] = 10;
    // rng 0.5: regular order; 0.1: urgent
    tick(s, 8, () => 0.5);
    tick(s, 25, () => 0.1);
    const [plain, urgent] = s.orders;
    expect(plain.accepted).toBe(false);
    expect(plain.urgent).toBe(false);
    expect(urgent.urgent).toBe(true);
    expect(urgent.reward).toBeGreaterThan(plain.reward * (urgent.qty / plain.qty));
    expect(fulfill(s, plain.id)).toBe(false); // not taken yet
    expect(acceptOrder(s, plain.id)).toBe(true);
    expect(plain.expiresAt).toBeNull();
    expect(acceptOrder(s, urgent.id)).toBe(true);
    expect(urgent.expiresAt).toBe(s.time + 150);
    tick(s, 151, () => 0.99); // the urgent one misses its deadline, the regular one waits
    expect(s.orders.some((o) => o.id === urgent.id)).toBe(false);
    expect(s.orders.some((o) => o.id === plain.id)).toBe(true);
  });

  it('unanswered offers leave, declined ones go at once', () => {
    const s = newGame();
    tick(s, 8, rng);
    const o = s.orders[0];
    expect(declineOrder(s, o.id)).toBe(true);
    expect(s.orders).toHaveLength(0);
    s.nextOrderAt = s.time;
    tick(s, 0.1, rng);
    expect(s.orders).toHaveLength(1);
    const waiting = s.orders[0].id;
    tick(s, 61, rng);
    expect(s.orders.some((x) => x.id === waiting)).toBe(false);
  });

  it('a taken order goes to work: the item and the ingots for it, in the shared queue', () => {
    const s = newGame(); // 6 ore, 4 coal
    s.inv.copper_ingot = 1;
    s.orders.push({ id: 50, item: 'nails', qty: 2, minQuality: 1, reward: 20, urgent: false, accepted: false, expiresAt: 99 });
    expect(acceptOrder(s, 50)).toBe(true);
    expect(s.jobs.map((j) => j.recipeId)).toEqual(['nails', 'copper_ingot', 'nails']);
    expect(s.jobs.every((j) => j.assignee === null)).toBe(true);
    // asking again queues nothing more: the queue already covers it
    expect(startOrder(s, 50)!.queued).toBe(0);
    expect(s.jobs).toHaveLength(3);
  });

  it('a taken order short of raw materials queues nothing and says what is missing', () => {
    const s = newGame(); // 6 ore, 4 coal: three ingots at most
    s.orders.push({ id: 51, item: 'nails', qty: 4, minQuality: 1, reward: 40, urgent: false, accepted: false, expiresAt: 99 });
    acceptOrder(s, 51);
    expect(s.jobs).toHaveLength(0);
    expect(startOrder(s, 51)!.missing).toEqual({ copper_ore: 2 });
    expect(s.log[0]).toContain('не хватает');
    s.inv.copper_ore = 8;
    expect(startOrder(s, 51)!.queued).toBe(8);
  });

  it('bronze needs the bellows before it can be studied', () => {
    const s = newGame();
    s.knowledge = 20;
    expect(unlock(s, 'bronze_ingot')).toBe(false);
    s.coins = 200;
    buyUpgrade(s, 'bellows');
    expect(unlock(s, 'bronze_ingot')).toBe(true);
  });

  it('pays apprentice wages each day', () => {
    const s = newGame();
    s.coins = 100;
    buyUpgrade(s, 'apprentice');
    passDay(s);
    expect(s.coins).toBe(-5); // 100 - 100 to hire - 5 wage
  });
});

describe('mini-game', () => {
  it('perfect strikes in heat give a full score; cold strikes crack', () => {
    const m = createMinigame(1, 1);
    while (!isDone(m)) {
      m.pos = 0.5;
      m.heat = 100;
      strike(m);
    }
    expect(score(m)).toBe(1);

    const c = createMinigame(1, 1);
    c.heat = 10;
    strike(c);
    expect(c.last).toBe('crack');
  });

  it('metal cools over time', () => {
    const m = createMinigame(2, 1);
    update(m, 2);
    expect(m.heat).toBeLessThan(100);
  });
});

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

  it('checks placement: no overlap, room in front, inside the walls', () => {
    const s = newGame();
    s.coins = 1000;
    expect(canPlace(s, 'anvil', 6, 3)).toBe(false); // on the anvil
    expect(canPlace(s, 'anvil', 6, 2)).toBe(false); // its front row is the anvil
    expect(canPlace(s, 'anvil', 6, 4)).toBe(false); // on the anvil's standing spot
    expect(canPlace(s, 'anvil', 0, 0)).toBe(false); // back wall
    expect(canPlace(s, 'anvil', 0, 8)).toBe(false); // no room in front
    expect(canPlace(s, 'anvil', 7, 3)).toBe(true); // next to it
    expect(build(s, 'forge', 13, 4)).toBe(false); // 2 wide, sticks out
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
    expect(canPlace(s, 'anvil', 8, 1, undefined, 2)).toBe(false);
    expect(canPlace(s, 'anvil', 8, 2, undefined, 2)).toBe(true);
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
    expect(build(s, 'bin', 1, 6, 'coal')).toBe(true);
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
    expect(bins.slice(0, 3).map((b) => [b.item, b.x, b.y])).toEqual([
      ['copper_ore', 10, 6],
      ['coal', 11, 6],
      ['copper_ingot', 12, 6],
    ]);
    expect(bins.map((b) => b.item).sort()).toEqual(['coal', 'copper_ingot', 'copper_ore', 'tin']);
    expect(stock(s)).toEqual(old.inv);
    for (const m of ['copper_ore', 'coal', 'tin', 'copper_ingot'] as const) expect(storageCap(s, m)).toBe(30);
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

describe('carrying materials', () => {
  it('a smith carrying the finished piece is not shown as working, and its progress does not crash', () => {
    const s = newGame();
    enqueue(s, 'copper_ingot');
    const smith = s.workers[0];
    const r = RECIPE_BY_ID.copper_ingot;
    let seen = false;
    for (let t = 0; t < 40 && s.jobs.length; t += 0.1) {
      tick(s, 0.1, rng);
      const job = s.jobs[0];
      if (job?.phase === 'deliver') {
        seen = true;
        expect(smith.state).not.toBe('working');
        expect(() => stepTime(s, r, job.stepIndex)).not.toThrow();
      }
    }
    expect(seen).toBe(true);
  });

  it('takes ore and coal only when the smith reaches the store, then carries them to the forge', () => {
    const s = newGame();
    const w = s.workers[0];
    // ore first, then coal from the storage next to it
    const st = s.stations.find((x) => x.kind === 'bin' && x.item === 'coal')!;
    w.x = 2; // start away from the store
    w.y = 3;
    for (let i = 0; i < 10; i++) enqueue(s, 'copper_ingot');
    expect(s.inv.copper_ore).toBe(6);
    expect(s.inv.coal).toBe(4);
    tick(s, 0.1, rng);
    expect(activity(s, w)).toBe('идёт на склад за материалами');
    expect(s.inv.copper_ore).toBe(6);
    // walk to the store
    for (let i = 0; i < 100 && w.jobId !== null && s.jobs[0].phase === 'fetch'; i++) tick(s, 0.1, rng);
    expect(Math.abs(w.x - (st.x + 0.5))).toBeLessThan(1);
    expect(s.inv.copper_ore).toBe(4);
    expect(s.inv.coal).toBe(3);
    expect(carrying(s, w)).toEqual([
      { item: 'copper_ore', n: 2 },
      { item: 'coal', n: 1 },
    ]);
    expect(activity(s, w)).toMatch(/несёт медная руда ×2/);
  });

  it('carries the ingot back to the store before it counts', () => {
    const s = newGame();
    const w = s.workers[0];
    enqueue(s, 'copper_ingot');
    let delivering = false;
    for (let i = 0; i < 400 && s.jobs.length; i++) {
      tick(s, 0.1, rng);
      if (s.jobs[0]?.phase === 'deliver') {
        delivering = true;
        expect(s.inv.copper_ingot).toBeUndefined();
        expect(carrying(s, w)).toEqual([{ item: 'copper_ingot', n: 1 }]);
      }
    }
    expect(delivering).toBe(true);
    expect(s.inv.copper_ingot).toBe(1);
  });

  it('queues only as much work as the materials cover, counting the queue', () => {
    const s = newGame();
    s.inv = {};
    expect(enqueue(s, 'copper_ingot')).toBe(false);
    s.inv = { copper_ore: 5, coal: 3 };
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    expect(enqueue(s, 'copper_ingot')).toBe(false); // 2 x 2 ore reserved, 1 left
    expect(enqueue(s, 'nails')).toBe(true); // ingots the queue will make count
  });

  it('a job whose materials were sold waits in the queue until they are bought', () => {
    const s = newGame();
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    s.inv = {};
    run(s, 3);
    expect(s.workers[0].jobId).toBeNull();
    expect(s.jobs[0].workerId).toBeNull();
    s.inv = { copper_ore: 2, coal: 1 };
    run(s, 30);
    expect(s.inv.copper_ingot).toBe(1);
  });

  it('cancelling a queued job does not touch the store', () => {
    const s = newGame();
    s.workers[0].state = 'minigame'; // keep the smith busy
    enqueue(s, 'copper_ingot');
    expect(cancelJob(s, s.jobs[0].id)).toBe(true);
    expect(s.inv.copper_ore).toBe(6);
  });

  it('two smiths after the same last ore: the late one puts his share back and waits', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    s.inv = { copper_ore: 4, coal: 2 };
    const [a, b] = s.workers;
    enqueue(s, 'copper_ingot', false, a.id);
    enqueue(s, 'copper_ingot', false, b.id);
    s.inv.copper_ore = 2; // ore sold after queuing
    run(s, 40);
    expect(s.inv.copper_ingot).toBe(1);
    expect(s.inv.coal).toBe(1);
    expect(s.jobs.length).toBe(1);
    expect(s.jobs[0].workerId).toBeNull();
  });
});

describe('smiths do not walk through each other', () => {
  /** Small cells (2×2 per tile) a smith overlaps: cell c is centred at tile x = (c - 0.5) / 2. */
  const cells = (w: { x: number; y: number }) => {
    const cx = 2 * w.x + 0.5;
    const cy = 2 * w.y + 0.5;
    const xs = [Math.floor(cx + 1e-6), Math.ceil(cx - 1e-6)];
    const ys = [Math.floor(cy + 1e-6), Math.ceil(cy - 1e-6)];
    return new Set(xs.flatMap((x) => ys.map((y) => `${x},${y}`)));
  };

  it('three smiths share the workshop without overlapping and finish every job', () => {
    const s = newGame();
    s.coins = 10000;
    buyUpgrade(s, 'apprentice');
    buyUpgrade(s, 'apprentice');
    s.mastery.nails = 5;
    s.mastery.horseshoe = 5;
    s.inv.copper_ingot = 30;
    s.inv.copper_ore = 30;
    s.inv.coal = 30;
    // a second anvil in the middle makes the paths cross
    expect(build(s, 'anvil', 7, 5)).toBe(true);
    for (let i = 0; i < 4; i++) {
      for (const w of s.workers) {
        enqueue(s, i % 2 ? 'nails' : 'horseshoe', false, w.id);
        enqueue(s, 'copper_ingot', false, w.id);
      }
    }
    expect(s.jobs.length).toBeGreaterThan(10);
    for (let t = 0; t < 400 && s.jobs.length; t += 0.05) {
      tick(s, 0.05, rng);
      for (let i = 0; i < s.workers.length; i++)
        for (let j = i + 1; j < s.workers.length; j++) {
          const a = cells(s.workers[i]);
          const shared = [...cells(s.workers[j])].filter((k) => a.has(k));
          expect(shared, `t=${t.toFixed(2)}`).toEqual([]);
        }
    }
    expect(s.jobs.length).toBe(0);
  });

  it('a smith takes one small cell: two pass each other in a one-tile corridor', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    const [a, b] = s.workers;
    // a corridor one tile wide (row 4): storages line rows 3 and 5 from x 0 to 12
    s.stations = [];
    for (let x = 0; x <= 12; x++) {
      s.stations.push({ uid: 100 + x, kind: 'bin', item: 'coal', x, y: 3, rot: 2 });
      s.stations.push({ uid: 200 + x, kind: 'bin', item: 'coal', x, y: 5, rot: 0 });
    }
    a.x = 2.25; a.y = 3.75;
    b.x = 9.25; b.y = 3.75;
    for (const w of [a, b]) Object.assign(w, { state: 'idle', seg: null, path: undefined, detour: undefined, idleAt: null, jobId: null });
    const ta = { x: 9.25, y: 3.75 };
    const tb = { x: 2.25, y: 3.75 };
    let done = false;
    for (let t = 0; t < 10 && !done; t += 0.05) {
      const da = walkTo(s, a, ta, 0.05);
      const db = walkTo(s, b, tb, 0.05);
      done = da && db;
      for (const w of [a, b]) expect(Math.floor(w.y + 0.5 + 1e-6), 'stays in row 4').toBe(4);
      const shared = [...cells(a)].filter((k) => cells(b).has(k));
      expect(shared, `t=${t.toFixed(2)}`).toEqual([]);
    }
    expect(done).toBe(true);
  });

  it('idle smiths can share one tile, each in his own small cell', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    const [a, b] = s.workers;
    const home = s.stations.find((x) => x.kind === 'bin')!;
    const pa = idleSpot(s, a, home)!;
    Object.assign(a, pa);
    const pb = idleSpot(s, b, home)!;
    expect(pb).not.toEqual(pa);
    expect(Math.hypot(pb.x - pa.x, pb.y - pa.y)).toBeLessThanOrEqual(0.5 + 1e-9);
  });

  it('a newly hired smith appears on a free tile', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    const [a, b] = s.workers;
    expect(`${a.x},${a.y}`).not.toBe(`${b.x},${b.y}`);
  });
});

describe('cooling and the cold-hammered edge', () => {
  /** A knife forged by hand to «Хорошее» (score 0.6), then left to the smith; rng picks the edge roll. */
  function forgeKnife(withBarrel: boolean, roll = 0.5, seconds = 60) {
    const s = newGame();
    s.unlocked.push('knife');
    s.inv.copper_ingot = 1;
    if (withBarrel) {
      s.coins = 500;
      const spot = [...Array(14 * 9).keys()].map((i) => ({ x: i % 14, y: Math.floor(i / 14) })).find((p) => canPlace(s, 'barrel', p.x, p.y));
      expect(build(s, 'barrel', spot!.x, spot!.y)).toBe(true);
    }
    expect(enqueue(s, 'knife')).toBe(true);
    const smith = s.workers[0];
    expect(runUntil(s, () => smith.state === 'minigame', 20)).toBe(true);
    finishMinigame(s, smith.id, 0.6);
    for (let t = 0; t < seconds; t += 0.1) tick(s, 0.1, () => roll);
    return s;
  }

  it('cold hammering hardens the edge a grade, with or without a barrel', () => {
    expect(stock(forgeKnife(false))['knife@3']).toBe(1);
    expect(stock(forgeKnife(true))['knife@3']).toBe(1);
  });

  it('the water barrel saves the wait for the blank to cool on air', () => {
    const s = newGame();
    const r = RECIPE_BY_ID.knife;
    const edge = r.steps.findIndex((st) => st.harden);
    const onAir = stepTime(s, r, edge);
    s.stations.push({ uid: 99, kind: 'barrel', x: 0, y: 0 });
    expect(onAir - stepTime(s, r, edge)).toBe(AIR_COOL);
  });

  it('an overworked edge sometimes cracks', () => {
    const s = forgeKnife(true, 0.05);
    expect(stock(s)['knife@1']).toBe(1);
    expect(s.log.some((l) => l.includes('трещину'))).toBe(true);
  });

  it('the barrel is optional: the last one can be taken down', () => {
    const s = forgeKnife(true);
    const barrel = s.stations.find((x) => x.kind === 'barrel')!;
    expect(removeStation(s, barrel.uid)).toBe(true);
  });

  it('old saves with the oil upgrade get its price back', () => {
    const old = freshGame();
    (old.upgrades as string[]).push('oil');
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    expect(s.upgrades).not.toContain('oil');
    expect(s.coins).toBe(old.coins + 60);
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('every step says what it is, and every product has a real-life process card', () => {
    for (const r of RECIPES) for (const st of r.steps) expect(st.label.length).toBeGreaterThan(0);
    for (const r of RECIPES.filter((x) => x.output !== null)) expect(PROCESS[r.id]?.steps.length).toBeGreaterThan(2);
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

describe('storage window: type and restocking', () => {
  const bin = (s: GameState, item: string) => s.stations.find((x) => x.kind === 'bin' && x.item === item)!;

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
    build(s, 'bin', 1, 6, 'copper_ore');
    const crate = bin(s, 'copper_ore');
    expect(retypeBlocker(s, crate.uid, 'tin')).not.toBeNull();
    s.unlocked.push('copper_ingot', 'bronze_ingot');
    expect(retypeBin(s, crate.uid, 'tin')).toBe(true);
  });
});

describe('worker stats and wages', () => {
  it('new smiths come with stats and their own wage', () => {
    const s = newGame();
    s.coins = 300;
    buyUpgrade(s, 'apprentice');
    buyUpgrade(s, 'apprentice');
    const [me, a, b] = s.workers;
    expect(me.stats).toEqual({ speed: 2, smithing: 2, carpentry: 2 });
    expect(me.wage).toBe(0);
    expect(a.name).not.toBe(b.name);
    expect(totalWage(s.workers)).toBe(a.wage + b.wage);
    expect(buyUpgrade(s, 'apprentice')).toBe(false); // three smiths at most
  });

  it('pays each smith his own wage', () => {
    const s = newGame();
    s.coins = 100;
    buyUpgrade(s, 'apprentice');
    s.workers[1].wage = 9;
    passDay(s);
    expect(s.coins).toBe(-9);
  });

  it('smithing makes anvil work faster, carpentry the workbench', () => {
    const s = newGame();
    const w = s.workers[0];
    const r = RECIPE_BY_ID.knife;
    const anvil = r.steps.findIndex((x) => x.forging);
    const bench = r.steps.findIndex((x) => x.station === 'workbench');
    const base = [stepTime(s, r, anvil, w), stepTime(s, r, bench, w)];
    expect(base[0]).toBe(stepTime(s, r, anvil));
    w.stats.smithing = 4;
    expect(stepTime(s, r, anvil, w)).toBeLessThan(base[0]);
    expect(stepTime(s, r, bench, w)).toBe(base[1]);
    w.stats.carpentry = 1;
    expect(stepTime(s, r, bench, w)).toBeGreaterThan(base[1]);
  });

  it('a faster walker covers more ground', () => {
    const s = newGame();
    const w = s.workers[0];
    expect(walkFactor(w)).toBe(1);
    w.stats.speed = 4;
    expect(walkFactor(w)).toBeGreaterThan(1);
  });

  it('old saves get stats and the old wage', () => {
    const old = newGame();
    old.coins = 200;
    buyUpgrade(old, 'apprentice');
    for (const w of old.workers) {
      delete (w as Partial<typeof w>).stats;
      delete (w as Partial<typeof w>).wage;
    }
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(s.workers[0].stats.speed).toBe(2);
    expect(s.workers[0].wage).toBe(0);
    expect(s.workers[1].wage).toBe(5);
    expect(s.workers[1].stats).toBeDefined();
  });
});

describe('worker info card', () => {
  it('times per piece follow the stat', () => {
    const s = newGame();
    const w = s.workers[0];
    const r = RECIPE_BY_ID.knife;
    const smith = statTime(s, w, r, 'smithing');
    expect(smith).toBeGreaterThan(0);
    expect(statTime(s, w, RECIPE_BY_ID.nails, 'carpentry')).toBe(0);
    w.stats.smithing = 5;
    expect(statTime(s, w, r, 'smithing')).toBeLessThan(smith);
  });

  it('firing returns the materials and the job to the shared queue', () => {
    const s = newGame();
    s.coins = 200;
    buyUpgrade(s, 'apprentice');
    const a = s.workers[1];
    s.inv.copper_ingot = 1;
    enqueue(s, 'nails', false, a.id);
    expect(runUntil(s, () => s.jobs[0]?.phase === 'work' && s.jobs[0].workerId === a.id)).toBe(true);
    expect(stock(s).copper_ingot ?? 0).toBe(0);
    expect(fireWorker(s, a.id)).toBe(true);
    expect(s.workers.map((w) => w.id)).not.toContain(a.id);
    expect(stock(s).copper_ingot).toBe(1);
    expect(s.jobs[0]).toMatchObject({ workerId: null, assignee: null, phase: 'fetch', stepIndex: 0 });
    expect(fireWorker(s, s.workers[0].id)).toBe(false); // not the player
  });

  it('groups work times by material', () => {
    const s = newGame();
    s.unlocked.push('knife', 'axe');
    const w = s.workers[0];
    const smith = materialTimes(s, w, 'smithing');
    expect(smith.map((x) => x.item)).toEqual(['copper_ingot', 'bronze_ingot']);
    expect(smith[0].list.map((x) => x.r.id)).toEqual(['nails', 'horseshoe', 'knife']);
    expect(smith[0].avg).toBeCloseTo(smith[0].list.reduce((a, x) => a + x.t, 0) / 3);
    expect(materialTimes(s, w, 'carpentry').map((x) => x.item)).toEqual(['wood']);
  });

  it('renames a smith', () => {
    const s = newGame();
    expect(renameWorker(s, s.workers[0].id, '  Ser  ')).toBe(true);
    expect(s.workers[0].name).toBe('Ser');
    expect(renameWorker(s, s.workers[0].id, '   ')).toBe(false);
  });
});

describe('traits and hiring', () => {

  it('a new game has three people asking for work, with traits that are never opposites', () => {
    for (let k = 0; k < 20; k++) {
      const s = freshGame();
      expect(s.candidates).toHaveLength(3);
      for (const c of s.candidates) {
        expect(c!.traits.length).toBeGreaterThanOrEqual(1);
        expect(c!.traits.some((t) => c!.traits.includes(TRAITS[t].not!))).toBe(false);
        expect(c!.price).toBeGreaterThan(0);
      }
      expect(new Set(s.candidates.map((c) => c!.name)).size).toBe(3);
    }
  });

  it('hires a candidate: pays his price, he keeps his stats, traits and wage, the slot empties', () => {
    const s = newGame();
    s.candidates[0] = { name: 'Фрол', level: 2, stats: { speed: 3, smithing: 1, carpentry: 2 }, traits: ['thrifty'], wage: 6, price: 120 };
    s.coins = 100;
    expect(hireBlocker(s, 0)).toMatch(/Не хватает 20/);
    s.coins = 150;
    expect(hireCandidate(s, 0)).toBe(true);
    const w = s.workers[1];
    expect([w.name, w.level, w.wage, w.traits]).toEqual(['Фрол', 2, 6, ['thrifty']]);
    expect(w.stats.speed).toBe(3);
    expect(s.coins).toBe(30);
    expect(s.candidates[0]).toBeNull();
    expect(hireCandidate(s, 0)).toBe(false);
  });

  it('«Обновить» costs coins and brings three new people; a new day fills empty slots', () => {
    const s = newGame();
    s.coins = 10;
    expect(refreshCandidates(s, rng)).toBe(false);
    s.coins = 100;
    s.candidates[1] = null;
    expect(refreshCandidates(s, rng)).toBe(true);
    expect(s.coins).toBe(85);
    expect(s.candidates.every((c) => c !== null)).toBe(true);
    s.candidates[2] = null;
    passDay(s);
    expect(s.candidates[2]).not.toBeNull();
  });

  it('traits change the rules: walking, experience, drafting', () => {
    const s = newGame();
    const w = s.workers[0];
    const base = walkFactor(w);
    w.traits = ['slow'];
    expect(walkFactor(w)).toBeCloseTo(base * 0.8);
    const draft = stepTime(s, RECIPE_BY_ID.blueprint, 0, w);
    w.traits = ['draftsman'];
    expect(stepTime(s, RECIPE_BY_ID.blueprint, 0, w)).toBeCloseTo(draft * 0.75);
    // a quick learner gets more experience from the same blueprint
    w.traits = ['quickLearner'];
    enqueue(s, 'blueprint');
    expect(runUntil(s, () => s.jobs.length === 0, 120)).toBe(true);
    expect(w.xp).toBe(6); // 5 × 1.25, rounded
  });

  it('old saves get no traits and three candidates', () => {
    const old = newGame();
    delete (old as Partial<GameState>).candidates;
    delete (old.workers[0] as Partial<typeof old.workers[0]>).traits;
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect(s.workers[0].traits).toEqual([]);
    expect(s.candidates).toHaveLength(3);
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

  it('pieces already in the chests are handed over when the order is taken (no pickup window)', () => {
    const s = noWindow(newGame());
    s.inv['horseshoe@1'] = 1;
    s.inv.copper_ingot = 0;
    const o = take(s, 72, 1);
    expect(s.orders).not.toContain(o);
    expect(stock(s)['horseshoe@1'] ?? 0).toBe(0);
  });

  it('with the pickup window, a free smith carries pieces from the chests to it', () => {
    const s = newGame();
    const chest = s.stations.find((x) => x.kind === 'chest')!;
    chest.goods = { 'horseshoe@1': 1 };
    s.inv.copper_ingot = 0;
    const o = take(s, 74, 1);
    // not handed over from the chest at once, and nothing new is queued: it is on its way
    expect(s.orders).toContain(o);
    expect(s.jobs.length).toBe(0);
    expect(runUntil(s, () => !s.orders.includes(o))).toBe(true);
    expect(chest.goods).toEqual({});
    expect(s.workers[0].task ?? null).toBe(null);
  });

  it('without helpers the smith carries an order piece to the pickup window himself', () => {
    const s = newGame();
    s.mastery.nails = 5;
    s.inv.copper_ingot = 3;
    const win = s.stations.find((x) => x.kind === 'showcase')!;
    const chest = s.stations.find((x) => x.kind === 'chest')!;
    s.orders.push({ id: 75, item: 'nails', qty: 1, minQuality: 0, reward: 10, urgent: false, accepted: true, expiresAt: null, delivered: 0 });
    startOrder(s, 75);
    const smith = s.workers[0];
    let atWindow = false;
    const done = runUntil(s, () => {
      const p = standSpot(win);
      if (Math.hypot(smith.x - p.x, smith.y - p.y) < 0.6) atWindow = true;
      return !s.orders.some((o) => o.id === 75);
    });
    expect(done).toBe(true);
    expect(atWindow).toBe(true);
    expect(chest.goods ?? {}).toEqual({});
  });

  it('the pickup window is in the right wall from the start and cannot be moved or taken down', () => {
    const s = newGame();
    const win = s.stations.filter((x) => x.kind === 'showcase');
    expect(win).toHaveLength(1);
    expect(win[0].x).toBe(13);
    expect(win[0].rot).toBe(1);
    expect(removeStation(s, win[0].uid)).toBe(false);
    expect(moveStation(s, win[0].uid, 13, 4)).toBe(false);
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

describe('work assignment', () => {
  it('a smith for orders only takes order work; for sale only, the rest', () => {
    const s = newGame();
    s.inv.copper_ingot = 2;
    enqueue(s, 'nails');
    enqueue(s, 'horseshoe');
    const [sale, forOrder] = s.jobs;
    forOrder.forOrder = 99;
    const w = s.workers[0];
    expect(setWorkMode(s, w.id, 'orders')).toBe(true);
    expect([takesJob(w, sale), takesJob(w, forOrder)]).toEqual([false, true]);
    run(s, 0.2);
    expect(w.jobId).toBe(forOrder.id);
    w.work = 'stock';
    expect([takesJob(w, sale), takesJob(w, forOrder)]).toEqual([true, false]);
    w.work = 'all';
    expect([takesJob(w, sale), takesJob(w, forOrder)]).toEqual([true, true]);
  });

  it('«Разработка»: only blueprints; making for sale leaves them out', () => {
    const s = newGame();
    s.inv.copper_ingot = 1;
    enqueue(s, 'nails');
    enqueue(s, 'blueprint');
    const [sale, plan] = s.jobs;
    const w = s.workers[0];
    expect(setWorkMode(s, w.id, 'research')).toBe(true);
    expect([takesJob(w, sale), takesJob(w, plan)]).toEqual([false, true]);
    w.work = 'stock';
    expect([takesJob(w, sale), takesJob(w, plan)]).toEqual([true, false]);
  });

  it('an order queues its ingots as order work too', () => {
    const s = newGame();
    s.orders.push({ id: 50, item: 'nails', qty: 1, minQuality: 1, reward: 10, urgent: false, accepted: true, expiresAt: null, delivered: 0 });
    planOrder(s, s.orders[0]);
    expect(s.jobs.map((j) => j.recipeId)).toEqual(['copper_ingot', 'nails']);
    expect(s.jobs.every((j) => j.forOrder === 50)).toBe(true);
  });

  it('«Порядок создания»: dearest, cheapest, hardest, easiest, metal or wood first', () => {
    const s = newGame();
    s.inv.copper_ingot = 3;
    s.inv.wood = 1;
    s.unlocked.push('knife');
    enqueue(s, 'nails');
    enqueue(s, 'knife');
    enqueue(s, 'horseshoe');
    enqueue(s, 'blueprint');
    const [nails, knife, shoe, plan] = s.jobs;
    const w = s.workers[0];
    const first = (p: Parameters<typeof setPickOrder>[2]) => {
      expect(setPickOrder(s, w.id, p)).toBe(true);
      return byPreference(s, w, s.jobs);
    };
    expect(byPreference(s, w, s.jobs)).toEqual([nails, knife, shoe, plan]);
    expect(first('pricey')[0]).toBe(knife);
    const cheap = first('cheap');
    expect(cheap[cheap.length - 1]).toBe(plan); // a blueprint makes nothing: never «cheap»
    expect(ITEMS.nails.price * RECIPE_BY_ID.nails.qty).toBeGreaterThanOrEqual(ITEMS[cheap[0].recipeId as 'nails'].price * RECIPE_BY_ID[cheap[0].recipeId].qty);
    expect(first('hard')[0]).toBe(knife);
    expect(first('easy')[3]).toBe(plan);
    expect(first('easy')[2]).toBe(knife);
    expect(first('wood')[0]).toBe(knife);
    expect(first('metal')).toEqual([nails, knife, shoe, plan]);
  });

  it('old saves: everyone takes any work', () => {
    const old = newGame();
    delete (old.workers[0] as Partial<typeof old.workers[0]>).work;
    delete (old.workers[0] as Partial<typeof old.workers[0]>).pick;
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect([s.workers[0].work, s.workers[0].pick]).toEqual(['all', 'none']);
  });
});

describe('level-up strategy', () => {
  const hired = () => {
    const s = newGame();
    const w = makeWorker(9, 'Фрол', false, s.stations, { speed: 1, smithing: 3, carpentry: 2 }, 6, []);
    s.workers.push(w);
    return { s, w };
  };

  it('«Вручную»: a new level leaves a point to spend, and the wage goes up', () => {
    const { s, w } = hired();
    w.xp = xpForNext(1) + 5;
    checkLevel(s, w);
    expect([w.level, w.xp, w.points, w.wage]).toEqual([2, 5, 1, 6 + WAGE_PER_LEVEL]);
    expect(spendStatPoint(s, w.id, 'speed')).toBe(true);
    expect([w.stats.speed, w.points]).toEqual([2, 0]);
    expect(spendStatPoint(s, w.id, 'speed')).toBe(false); // no points left
    w.points = 1;
    w.stats.smithing = STAT_MAX;
    expect(spendStatPoint(s, w.id, 'smithing')).toBe(false); // already at the top
  });

  it('automatic plans: the best stat first, or the weakest', () => {
    const { s, w } = hired();
    setLevelUp(s, w.id, 'highest');
    w.xp = xpForNext(1);
    checkLevel(s, w);
    expect(w.stats).toEqual({ speed: 1, smithing: 4, carpentry: 2 });
    w.points = 2;
    setLevelUp(s, w.id, 'even'); // switching spends what was waiting
    expect(w.stats).toEqual({ speed: 2, smithing: 4, carpentry: 3 });
    expect(w.points).toBe(0);
  });

  it('«Не повышать уровень»: the bar stays full until the plan changes', () => {
    const { s, w } = hired();
    setLevelUp(s, w.id, 'none');
    w.xp = xpForNext(1) * 3;
    checkLevel(s, w);
    expect([w.level, w.xp, w.wage]).toEqual([1, xpForNext(1), 6]);
    setLevelUp(s, w.id, 'manual');
    expect([w.level, w.points]).toEqual([2, 1]);
  });

  it('old saves: manual, no points; the urgent preference becomes none', () => {
    const old = newGame();
    const w0 = old.workers[0] as Partial<typeof old.workers[0]>;
    delete w0.levelUp;
    delete w0.points;
    (w0 as { pick: string }).pick = 'urgent';
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    delete (globalThis as { localStorage?: unknown }).localStorage;
    expect([s.workers[0].levelUp, s.workers[0].points, s.workers[0].pick]).toEqual(['manual', 0, 'none']);
  });
});

describe('satisfaction', () => {
  const hired = (wage: number, mood = 70) => {
    const s = newGame();
    const w = makeWorker(9, 'Фрол', false, s.stations, { speed: 2, smithing: 2, carpentry: 2 }, wage, []);
    w.mood = mood;
    s.workers.push(w);
    return { s, w };
  };
  const nextDay = (s: GameState) => passDay(s, () => 0.99);

  it('the fair wage is what hiring asks; mood settles by the wage against it', () => {
    const { w } = hired(0);
    expect(fairWage(w)).toBe(5);
    w.wage = 5;
    expect(moodTarget(w)).toBe(65);
    w.wage = 7;
    expect(moodTarget(w)).toBe(81);
    w.wage = 1;
    expect(moodTarget(w)).toBe(33);
  });

  it('each day the mood moves toward its target, at most 15', () => {
    const { s, w } = hired(1);
    s.coins = 1000;
    nextDay(s);
    expect(w.mood).toBe(55);
    setWage(s, w.id, 10);
    nextDay(s);
    expect(w.mood).toBe(70);
  });

  it('a content smith works faster, a sullen one slower; at zero he leaves', () => {
    const { s, w } = hired(5, 80);
    expect(moodFactor(w)).toBe(0.9);
    w.mood = 20;
    expect(moodFactor(w)).toBe(1.15);
    expect(moodFactor(s.workers[0])).toBe(1); // the player
    expect(teamMood(s)).toBe(20);
    w.mood = 5;
    s.coins = 0; // unpaid: +15 toward his target, −20 for the debt
    nextDay(s);
    expect(s.workers.some((x) => x.id === w.id)).toBe(false);
  });

  it('a day in debt sours everyone', () => {
    const { s, w } = hired(5, 65);
    s.coins = 0;
    nextDay(s);
    expect(w.mood).toBe(45);
  });

  it('the wage stays within bounds; the player has none', () => {
    const { s, w } = hired(5);
    expect(setWage(s, w.id, 0)).toBe(true);
    expect(w.wage).toBe(1);
    expect(setWage(s, s.workers[0].id, 9)).toBe(false);
  });
});

describe('working day and rest', () => {
  const freeSpot = (s: GameState, kind: Parameters<typeof canPlace>[1]) =>
    [...Array(14 * 9).keys()].map((i) => ({ x: i % 14, y: Math.floor(i / 14) })).find((p) => canPlace(s, kind, p.x, p.y))!;
  const knives = (s: GameState) => Object.entries(stock(s)).filter(([k]) => k.startsWith('knife@')).reduce((a, [, n]) => a + n, 0);

  it('at 19:00 the clock stops; a piece in the fire is finished and put in the chest, the next job waits', () => {
    const s = newGame();
    s.unlocked.push('knife');
    s.mastery.knife = 99; // no mini-game
    s.inv.copper_ingot = 2;
    expect(enqueue(s, 'knife')).toBe(true);
    expect(enqueue(s, 'knife')).toBe(true);
    const smith = s.workers[0];
    const first = s.jobs[0];
    expect(runUntil(s, () => jobStarted(first), 30)).toBe(true);
    s.time = DAY_SECONDS - 0.05;
    tick(s, 0.1, rng);
    expect(s.dayOver).toBe(true);
    const stopped = s.time;
    expect(nextDayBlocker(s)).toBe('Часть работников ещё занята делом');
    expect(startNextDay(s)).toBe(false);
    expect(runUntil(s, () => offDuty(smith), 200)).toBe(true);
    expect(s.time).toBe(stopped); // the clock stood all along
    expect(knives(s)).toBe(1);
    expect(s.jobs).toHaveLength(1);
    expect(s.jobs[0].workerId).toBeNull();
    expect(smith.seat).not.toBeNull();
    expect(activity(s, smith)).toBe('отдыхает на скамье');
    s.coins = 50;
    expect(startNextDay(s, rng)).toBe(true);
    expect(s.dayOver).toBe(false);
    expect(s.time).toBe(DAY_SECONDS);
    expect(s.paidDays).toBe(1);
    // next morning he takes the waiting knife
    expect(runUntil(s, () => knives(s) === 2, 120)).toBe(true);
  });

  it('a job not begun at 19:00 goes back to the queue with its materials', () => {
    const s = newGame();
    s.unlocked.push('knife');
    s.mastery.knife = 99;
    s.inv.copper_ingot = 1;
    enqueue(s, 'knife');
    const job = s.jobs[0];
    expect(runUntil(s, () => Object.keys(job.carried).length > 0, 30)).toBe(true);
    expect(jobStarted(job)).toBe(false);
    s.time = DAY_SECONDS - 0.05;
    tick(s, 0.1, rng);
    expect(job.workerId).toBeNull();
    expect(job.carried).toEqual({});
    expect(stock(s).copper_ingot).toBe(1);
  });

  it('a smith with nothing to do sits down on the bench', () => {
    const s = newGame();
    const smith = s.workers[0];
    expect(runUntil(s, () => offDuty(smith), 30)).toBe(true);
    const bench = s.stations.find((x) => x.kind === 'bench')!;
    expect(smith.seat?.uid).toBe(bench.uid);
  });

  it('nobody is hired without a free seat', () => {
    const s = newGame();
    s.coins = 2000;
    s.workers.push(makeWorker(9, 'Фрол', false, s.stations, { speed: 2, smithing: 2, carpentry: 2 }, 5, []));
    expect(seatCount(s)).toBe(2);
    expect(noSeatForHire(s)).toBe(true);
    expect(hireBlocker(s, 0)).toContain('Купите скамьи');
    expect(hireCandidate(s, 0)).toBe(false);
    const p = freeSpot(s, 'stool');
    expect(build(s, 'stool', p.x, p.y)).toBe(true);
    expect(hireCandidate(s, 0)).toBe(true);
    // now every seat is needed: the stool cannot go
    const stool = s.stations.find((x) => x.kind === 'stool')!;
    expect(removeBlocker(s, stool.uid)).toContain('мест');
  });

  it('seats and food raise comfort and the mood; too few seats lower it', () => {
    const s = newGame();
    s.coins = 5000;
    expect(restComfort(s)).toBe(0);
    for (const k of ['armchair', 'bread'] as const) {
      const p = freeSpot(s, k);
      expect(build(s, k, p.x, p.y)).toBe(true);
    }
    expect(restComfort(s)).toBe(5); // best seat 3 + bread 2
    expect(restMood(s)).toBe(10);
    const w = makeWorker(9, 'Фрол', false, s.stations, { speed: 2, smithing: 2, carpentry: 2 }, 5, []);
    expect(moodTarget(w, restMood(s))).toBe(75);
    s.workers.push(w, { ...w, id: 10 }, { ...w, id: 11 });
    expect(restMood(s)).toBe(0); // 3 seats for 4
  });

  it('a bench is one tile deep: no work line in front, its tiles can be walked to sit', () => {
    const s = newGame();
    const bench = s.stations.find((x) => x.kind === 'bench')!;
    expect(bench.rot).toBe(3);
    // the tile beside it, where other equipment has its work line, is free
    expect(canPlace(s, 'anvil', 2, 7, undefined, 1)).toBe(true);
    // equipment cannot stand with its work line on the bench
    expect(canPlace(s, 'anvil', 1, 7, undefined, 1)).toBe(false);
  });

  it('an old save gets benches with a seat for every worker', () => {
    const old = freshGame();
    old.stations = old.stations.filter((x) => x.kind !== 'bench');
    old.workers.push(makeWorker(9, 'Фрол', false, old.stations), makeWorker(10, 'Ждан', false, old.stations));
    delete (old as Partial<GameState>).dayOver;
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    const s = load();
    expect(s.dayOver).toBe(false);
    expect(seatCount(s)).toBeGreaterThanOrEqual(3);
  });
});

describe('«Дерево мастерства»', () => {
  it('every node grows from known nodes, and recipe/upgrade nodes follow the old rules', () => {
    for (const n of TREE) {
      for (const p of n.after) expect(NODE_BY_ID[p], `${n.id} <- ${p}`).toBeDefined();
      if (n.kind === 'recipe') expect(RECIPE_BY_ID[n.recipe!]).toBeDefined();
      // a recipe's own `after` and `requires` sit on the path to its node
      const r = n.recipe ? RECIPE_BY_ID[n.recipe] : undefined;
      const path = new Set<string>();
      const walk = (id: string) => NODE_BY_ID[id].after.forEach((p) => (path.add(p), walk(p)));
      walk(n.id);
      if (r?.after) expect([...path].some((id) => NODE_BY_ID[id].recipe === r.after)).toBe(true);
      if (r?.requires) expect([...path].some((id) => NODE_BY_ID[id].upgrade === r.requires)).toBe(true);
    }
    // every recipe to learn and every upgrade on sale has a node
    for (const r of RECIPES.filter((x) => x.unlockCost > 0)) expect(TREE.some((n) => n.recipe === r.id)).toBe(true);
    expect(TREE.some((n) => n.upgrade === 'bellows')).toBe(true);
    // radial layout: «Кузня» in the centre, no two nodes on one spot
    expect(NODE_BY_ID.smithy).toMatchObject({ x: 0, y: 0 });
    expect(new Set(TREE.map((n) => `${n.x},${n.y}`)).size).toBe(TREE.length);
  });

  it('nodes are learned for ideas (recipes) or coins (upgrades), in order', () => {
    const s = freshGame();
    expect(nodeState(s, NODE_BY_ID.smithy)).toBe('learned');
    expect(nodeState(s, NODE_BY_ID.copper)).toBe('open');
    expect(nodeState(s, NODE_BY_ID.bellows)).toBe('locked');
    expect(nodeState(s, NODE_BY_ID.helpers)).toBe('open');
    expect(learnableCount(s)).toBe(0); // no ideas yet
    s.knowledge = 4;
    expect(learnableCount(s)).toBe(2); // copper and knife cost 4 and 3
    expect(learnNode(s, 'helpers')).toBe(false);
    expect(learnNode(s, 'bellows')).toBe(false);
    expect(learnNode(s, 'copper')).toBe(true);
    expect(s.unlocked).toContain('copper_ingot');
    expect(s.knowledge).toBe(0);
    s.coins = 150;
    expect(nodeBlocker(s, NODE_BY_ID.bellows)).toBe(null);
    expect(learnNode(s, 'bellows')).toBe(true);
    expect(s.upgrades).toContain('bellows');
    expect(nodeBlocker(s, NODE_BY_ID.bronze)).toBe('Не хватает идей');
  });

  it('the milestone counts pieces of the asked quality, pays ideas and moves on', () => {
    const s = freshGame();
    expect(goalText(0).join('')).toBe('Изготовление предметов обычного или более высокого качества');
    goalPiece(s, 'knife', 0); // poor
    goalPiece(s, 'copper_ingot', 1); // no quality
    expect(s.goal.n).toBe(0);
    for (let i = 0; i < 9; i++) goalPiece(s, 'nails', 1);
    expect(s.goal).toEqual({ i: 0, n: 9 });
    goalPiece(s, 'axe', 3);
    expect(s.goal).toEqual({ i: 1, n: 0 });
    expect(s.knowledge).toBe(3);
    // the next one asks for orders
    goalPiece(s, 'nails', 1);
    expect(s.goal.n).toBe(0);
    goalOrder(s);
    expect(s.goal.n).toBe(1);
    expect(goalAt(50).n).toBeGreaterThan(goalAt(10).n);
  });

  it('old saves start at the first milestone', () => {
    const old = freshGame() as Partial<GameState>;
    delete old.goal;
    const saved = JSON.stringify(old);
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => saved };
    expect(load()?.goal).toEqual({ i: 0, n: 0 });
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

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
    expect(win[0].x).toBe(13);
    expect(win[0].rot).toBe(1);
    expect(s.coins).toBe(coins + 100);
    expect(count(s, 'nails')).toBe(1);
  });
});

describe('helpers playtest switch', () => {
  it('openHelpers learns «Помощники» for free and brings helpers asking for work', async () => {
    const { openHelpers } = await import('./state');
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
