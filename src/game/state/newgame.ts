// A fresh game and new smiths.

import { DEFAULT_LAYOUT, GRID_H, RECIPES } from '../data';
import { isStore, standSpot } from './layout';
import type { GameState, Station, Worker, WorkerStats } from './types';
import { PLAYER_STATS } from './workers';

export function defaultStations(): Station[] {
  return DEFAULT_LAYOUT.map((p, i) => ({ uid: -(i + 1), ...p }));
}

export function newGame(): GameState {
  const stations = defaultStations();
  return {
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
    nextOrderAt: 8,
  };
}

export function makeWorker(
  id: number,
  name: string,
  isPlayer: boolean,
  stations: Station[],
  stats: WorkerStats = PLAYER_STATS,
  wage = 0,
): Worker {
  const st = stations.find(isStore) ?? stations[0];
  const home = st ? standSpot(st) : { x: 1, y: GRID_H - 2 };
  return { id, name, isPlayer, level: 1, xp: 0, stats: { ...stats }, wage, x: home.x, y: home.y, state: 'idle', jobId: null };
}
