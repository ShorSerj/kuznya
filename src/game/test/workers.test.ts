import { describe, expect, it } from 'vitest';
import { ITEMS, RECIPE_BY_ID, STAT_MAX, WAGE_PER_LEVEL } from '../data';
import { makeWorker } from '../state/newgame';
import {
  buyUpgrade, enqueue, newGame as freshGame, load, stepTime, stock, totalWage, walkFactor, fireWorker, renameWorker, statTime, materialTimes, hireCandidate, hireBlocker, refreshCandidates, TRAITS, byPreference, takesJob, setWorkMode, setPickOrder, planOrder, checkLevel, setLevelUp, spendStatPoint, xpForNext, fairWage, rollTraits, moodTarget, moodFactor, setWage, teamMood, type GameState,
} from '../state';
import { rng, newGame, passDay, run, runUntil } from './setup';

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
  it('«Найм II» (130 coins) brings a fourth candidate to every open role', () => {
    const s = freshGame();
    s.coins = 500;
    expect(s.candidates).toHaveLength(3);
    expect(buyUpgrade(s, 'hiring2')).toBe(true);
    expect(s.coins).toBe(370);
    expect(s.candidates.filter(Boolean)).toHaveLength(4);
    expect(refreshCandidates(s, rng)).toBe(true);
    expect(s.candidates.filter(Boolean)).toHaveLength(4);
    expect(new Set(s.candidates.map((c) => c!.name)).size).toBe(4);
  });

  it('a new game has three people asking for work, with traits that are never opposites', () => {
    for (let k = 0; k < 20; k++) {
      const s = freshGame();
      expect(s.candidates).toHaveLength(3);
      for (const c of s.candidates) {
        expect(c!.traits).toHaveLength(2);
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

  it('everyone rolls exactly two traits: a strength and a weakness, rarely two strengths', () => {
    let doubles = 0;
    const N = 2000;
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const role of ['smith', 'helper', 'engineer'] as const) {
      for (let k = 0; k < N; k++) {
        const tr = rollTraits(role, rng);
        expect(tr).toHaveLength(2);
        expect(TRAITS[tr[0]].not === tr[1]).toBe(false);
        const good = tr.filter((t) => TRAITS[t].good).length;
        expect(good).toBeGreaterThanOrEqual(1);
        if (good === 2) doubles++;
      }
    }
    expect(doubles / (3 * N)).toBeGreaterThan(0.05);
    expect(doubles / (3 * N)).toBeLessThan(0.15);
    // an old save's single trait is kept and completed
    expect(rollTraits('smith', rng, ['swift'])).toContain('swift');
    expect(rollTraits('smith', rng, ['swift'])).toHaveLength(2);
  });

  it('old saves: workers are topped up to two traits, the player has none, three candidates', () => {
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
