import { describe, expect, it } from 'vitest';
import { RECIPE_BY_ID } from '../data';
import { idleSpot, walkTo } from '../movement';
import { activity, build, carrying, cancelJob, buyUpgrade, enqueue, stepTime, tick } from '../state';
import { rng, newGame, run } from './setup';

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

describe('routes past a smith at work', () => {
  it('a smith does not retry a diagonal step cutting the corner of one who stands at the anvil', () => {
    const s = newGame();
    s.coins = 1000;
    buyUpgrade(s, 'apprentice');
    // a second anvil facing the first, one tile of aisle between their work tiles
    expect(build(s, 'anvil', 6, 6, undefined, 2)).toBe(true);
    const [player, appr] = s.workers;
    s.mastery.nails = 0; // the player stays in the mini-game at the first anvil
    s.inv.copper_ingot = 6;
    enqueue(s, 'nails', false, player.id);
    enqueue(s, 'nails', false, appr.id);
    run(s, 25);
    const anvilJob = s.jobs.find((j) => j.workerId === appr.id);
    // he reached the second anvil and forged, instead of walking against the player for ever
    expect(player.state).toBe('minigame');
    expect(anvilJob === undefined || anvilJob.stepIndex >= 2 || appr.state === 'working').toBe(true);
  });
});
