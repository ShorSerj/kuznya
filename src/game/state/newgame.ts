// A fresh game and new smiths.

import { DEFAULT_LAYOUT, GRID_H, RECIPES } from '../data';
import { isStore, standSpot } from './layout';
import { fillCandidates } from './hiring';
import type { TraitId } from './traits';
import type { GameState, Rng, Station, Worker, WorkerStats } from './types';
import { PLAYER_STATS } from './workers';

export function defaultStations(): Station[] {
  return DEFAULT_LAYOUT.map((p, i) => ({ uid: -(i + 1), ...p }));
}

export function newGame(rng: Rng = Math.random): GameState {
  const stations = defaultStations();
  const s: GameState = {
    version: 1,
    time: 0,
    coins: 60,
    knowledge: 0,
    inv: { copper_ingot: 4, wood: 2 },
    unlocked: RECIPES.filter((r) => r.unlockCost === 0).map((r) => r.id),
    upgrades: [],
    stations,
    workers: [makeWorker(1, 'Вы', true, stations)],
    jobs: [],
    orders: [],
    mastery: {},
    crafted: [],
    log: ['Вы открыли кузню. Покупайте слитки у торговца и куйте из них.'],
    nextId: 2,
    paidDays: 0,
    dayOver: false,
    nextOrderAt: 8,
    candidates: [],
    goal: { i: 0, n: 0 },
  };
  fillCandidates(s, rng);
  return s;
}

export function makeWorker(
  id: number,
  name: string,
  isPlayer: boolean,
  stations: Station[],
  stats: WorkerStats = PLAYER_STATS,
  wage = 0,
  traits: TraitId[] = [],
): Worker {
  const st = stations.find(isStore) ?? stations[0];
  const home = st ? standSpot(st) : { x: 1, y: GRID_H - 2 };
  return { id, name, isPlayer, level: 1, xp: 0, stats: { ...stats }, wage, traits: [...traits], work: 'all', pick: 'none', levelUp: 'manual', points: 0, mood: 70, x: home.x, y: home.y, state: 'idle', jobId: null };
}
