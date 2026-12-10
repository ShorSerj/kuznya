import { describe, expect, it } from 'vitest';
import { AIR_COOL, OFFER_TTL, ORDER_EVERY, URGENT_TTL, RECIPES, RECIPE_BY_ID } from '../data';
import { PROCESS } from '../process';
import { NODE_BY_ID, TREE, goalAt } from '../tree';
import { goalOrder, goalPiece } from '../state/tree';
import { createMinigame, isDone, score, strike, update } from '../minigame';
import {
  build, minigameSwitch, needsMinigame, buy, buyUpgrade, canPlace, enqueue, removeStation, finishMinigame, fulfill, acceptOrder, declineOrder, startOrder, isMastered, newGame as freshGame, ideasWord, load, sell, stepTime, tick, unlock, canBuy, knownMaterial, stock, nodeState, nodeBlocker, learnNode, learnableCount, goalText, type GameState,
} from '../state';
import { rng, noWindow, newGame, passDay, run, runUntil } from './setup';

describe('mini-games switch', () => {
  it('off: an unmastered recipe forges automatically', () => {
    minigameSwitch.on = false;
    try {
      const s = newGame();
      const player = s.workers.find((w) => w.isPlayer)!;
      const job = { recipeId: RECIPES.find((r) => r.level > 0)!.id, manual: true } as never;
      expect(needsMinigame(s, player, job)).toBe(false);
    } finally {
      minigameSwitch.on = true;
    }
  });
});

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
    expect(build(s, 'bin', 2, 4, 'copper_ore')).toBe(true);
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
    tick(s, ORDER_EVERY, () => 0.1);
    const [plain, urgent] = s.orders;
    expect(plain.accepted).toBe(false);
    expect(plain.urgent).toBe(false);
    expect(urgent.urgent).toBe(true);
    expect(urgent.reward).toBeGreaterThan(plain.reward * (urgent.qty / plain.qty));
    expect(fulfill(s, plain.id)).toBe(false); // not taken yet
    plain.minQuality = urgent.minQuality = 1; // the blueprints give plain quality only
    expect(acceptOrder(s, plain.id)).toBe(true);
    expect(plain.expiresAt).toBeNull();
    expect(acceptOrder(s, urgent.id)).toBe(true);
    expect(urgent.expiresAt).toBe(s.time + URGENT_TTL);
    tick(s, URGENT_TTL + 1, () => 0.99); // the urgent one misses its deadline, the regular one waits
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
    tick(s, OFFER_TTL + 1, rng);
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

describe('cooling and the cold-hammered edge', () => {
  /** A knife forged by hand to «Хорошее» (score 0.6), then left to the smith; rng picks the edge roll. */
  function forgeKnife(withBarrel: boolean, roll = 0.5, seconds = 60, withStone = false) {
    const s = newGame();
    s.unlocked.push('knife');
    s.inv.copper_ingot = 1;
    if (withBarrel) {
      s.coins = 500;
      const spot = [...Array(14 * 9).keys()].map((i) => ({ x: i % 14, y: Math.floor(i / 14) })).find((p) => canPlace(s, 'barrel', p.x, p.y));
      expect(build(s, 'barrel', spot!.x, spot!.y)).toBe(true);
    }
    if (withStone) {
      s.coins = 500;
      s.upgrades.push('whetstone');
      const spot = [...Array(14 * 9).keys()].map((i) => ({ x: i % 14, y: Math.floor(i / 14) })).find((p) => canPlace(s, 'grindstone', p.x, p.y));
      expect(build(s, 'grindstone', spot!.x, spot!.y)).toBe(true);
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

  it('the grindstone waits for its upgrade, then sharpens the edge a grade', () => {
    const s = newGame();
    s.coins = 1000;
    const spot = [...Array(14 * 9).keys()].map((i) => ({ x: i % 14, y: Math.floor(i / 14) })).find((p) => canPlace(s, 'grindstone', p.x, p.y))!;
    expect(build(s, 'grindstone', spot.x, spot.y)).toBe(false);
    s.unlocked.push('axe');
    expect(buyUpgrade(s, 'whetstone')).toBe(true);
    expect(build(s, 'grindstone', spot.x, spot.y)).toBe(true);
    expect(RECIPE_BY_ID.knife.steps.some((st) => st.sharpen && st.optional)).toBe(true);
    // without a stone the blade goes on dull: knife@3, with one: knife@4
    expect(stock(forgeKnife(true))['knife@3']).toBe(1);
    expect(stock(forgeKnife(true, 0.5, 60, true))['knife@4']).toBe(1);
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
