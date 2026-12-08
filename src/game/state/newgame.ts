// A fresh game and new smiths.

import { DEFAULT_LAYOUT, GRID_H, RECIPES } from '../data';
import { standSpot } from './layout';
import type { GameState, Station, Worker } from './types';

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
    inv: { copper_ore: 6, coal: 4, wood: 2 },
    unlocked: RECIPES.filter((r) => r.unlockCost === 0).map((r) => r.id),
    upgrades: [],
    stations,
    workers: [makeWorker(1, 'Вы', true, stations)],
    jobs: [],
    orders: [],
    mastery: {},
    crafted: [],
    log: ['Вы открыли кузню. Купите руду и уголь, переплавьте их в слитки.'],
    nextId: 2,
    paidDays: 0,
    nextOrderAt: 8,
  };
}

export function makeWorker(id: number, name: string, isPlayer: boolean, stations: Station[]): Worker {
  const st = stations.find((x) => x.kind === 'storage') ?? stations[0];
  const home = st ? standSpot(st) : { x: 1, y: GRID_H - 2 };
  return { id, name, isPlayer, level: 1, xp: 0, x: home.x, y: home.y, state: 'idle', jobId: null };
}
