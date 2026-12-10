import { describe, expect, it } from 'vitest';
import { DAY_SECONDS } from '../data';
import { candidatesOf, fireWorker, learnNode, hireBlocker, hireCandidate, ideasPerDay, newGame as freshGame, fairWage, type GameState } from '../state';
import { newGame, run } from './setup';

describe('engineers', () => {
  function withEngineers(n = 1, coop = 2) {
    const s = newGame();
    s.coins = 1000;
    expect(learnNode(s, 'engineers')).toBe(true);
    s.stations.push({ uid: 901, kind: 'bench', x: 0, y: 4, rot: 3 }, { uid: 902, kind: 'bench', x: 0, y: 6, rot: 3 });
    for (let i = 0; i < n; i++) {
      s.engineerCandidates[i] = { name: `Инж${i}`, role: 'engineer', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, research: 2, coop }, traits: [], wage: 4, price: 60 };
      expect(hireCandidate(s, i, 'engineer')).toBe(true);
    }
    return s;
  }
  const eng = (s: GameState) => s.workers.filter((w) => w.role === 'engineer');

  it('are hired only after «Инженеры» in the tree: own stats and traits, wage by the same formula', () => {
    const s = freshGame();
    s.coins = 1000;
    expect(hireBlocker(s, 0, 'engineer')).toMatch(/Инженеры/);
    expect(learnNode(s, 'engineers')).toBe(true);
    const list = candidatesOf(s, 'engineer');
    expect(list.length).toBe(3);
    for (const c of list) {
      expect(c!.role).toBe('engineer');
      expect(c!.stats.research).toBeGreaterThanOrEqual(1);
      expect(c!.traits.every((t) => !['careless', 'steady'].includes(t))).toBe(true);
      expect(c!.wage).toBe(fairWage(c!));
    }
  });

  it('draw at the table by themselves and bring ideas, never touching the smiths\' queue or the forge', () => {
    const s = withEngineers();
    const before = s.knowledge;
    run(s, 120);
    expect(s.knowledge).toBeGreaterThan(before);
    expect(s.jobs.every((j) => j.recipeId === 'blueprint')).toBe(true);
  });

  it('more research means more ideas a day; cooperation pays only beside other engineers', () => {
    const s = withEngineers(2, 3);
    const [a, b] = eng(s);
    const base = ideasPerDay(s.workers, a, DAY_SECONDS);
    b.stats.research = 5;
    expect(ideasPerDay(s.workers, b, DAY_SECONDS)).toBeGreaterThan(base);
    fireWorker(s, b.id);
    const alone = ideasPerDay(s.workers, a, DAY_SECONDS);
    expect(alone).toBeLessThan(base);
  });

  it('are counted apart from smiths and helpers; at most three', () => {
    const s = withEngineers(3);
    s.engineerCandidates[0] = { name: 'Лишний', role: 'engineer', level: 1, stats: { speed: 2, smithing: 0, carpentry: 0, research: 2, coop: 2 }, traits: [], wage: 4, price: 60 };
    expect(hireBlocker(s, 0, 'engineer')).toMatch(/3 инженера/);
  });

  it('a fired engineer takes his blueprint along', () => {
    const s = withEngineers();
    run(s, 1);
    fireWorker(s, eng(s)[0].id);
    expect(s.jobs.some((j) => j.recipeId === 'blueprint')).toBe(false);
  });
});
