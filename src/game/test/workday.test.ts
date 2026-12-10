import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../data';
import { makeWorker } from '../state/newgame';
import {
  activity, build, canPlace, enqueue, newGame as freshGame, load, tick, stock, removeBlocker, hireCandidate, hireBlocker, moodTarget, startNextDay, nextDayBlocker, jobStarted, offDuty, seatCount, restComfort, restMood, noSeatForHire, type GameState,
} from '../state';
import { rng, newGame, run, runUntil } from './setup';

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
    expect(activity(s, smith)).toBe('отдыхает на скамье (рабочий день окончен)');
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

describe('why a worker sits', () => {
  it('the activity line says: no coal, empty queue, day over', () => {
    const s = newGame();
    const w = s.workers[0];
    runUntil(s, () => w.state === 'resting', 20);
    expect(activity(s, w)).toMatch(/нет задач в очереди/);
    expect(enqueue(s, 'copper_ingot')).toBe(true);
    s.inv.coal = 0; // the coal went elsewhere after queueing
    run(s, 2);
    expect(activity(s, w)).toMatch(/не хватает: уголь/);
    s.dayOver = true;
    expect(activity(s, w)).toMatch(/день окончен/);
  });
});
