// A fresh game and new smiths.

import { BP_POINTS_START, DEFAULT_LAYOUT, GRID_H, RECIPES } from '../data';
import { isStore, standSpot } from './layout';
import { fillCandidates } from './hiring';
import { CHORES } from './helpers';
import { defaultWalls } from './walls';
import type { TraitId } from './traits';
import type { GameState, Rng, Role, Station, Worker, WorkerStats } from './types';
import { defaultForestItems, standOf } from '../forestMap';
import { defaultMineItems, standOf as mineStandOf } from '../mineMap';
import { ENGINEER_STATS, HELPER_STATS, LUMBER_STATS, MINER_STATS, PLAYER_STATS } from './workers';

export function defaultStations(): Station[] {
  return DEFAULT_LAYOUT.map((p, i) => ({ uid: -(i + 1), ...p }));
}

export function newGame(rng: Rng = Math.random, mode: 'test' | 'normal' = 'normal'): GameState {
  const stations = defaultStations();
  const s: GameState = {
    version: 1,
    time: 0,
    coins: 60,
    mode,
    knowledge: 0,
    inv: { copper_ingot: 4, wood: 2 },
    unlocked: RECIPES.filter((r) => r.unlockCost === 0 && !r.blueprint).map((r) => r.id),
    upgrades: [],
    stations,
    walls: defaultWalls(),
    floors: {},
    workers: [makeWorker(1, 'Вы', true, stations)],
    jobs: [],
    orders: [],
    mastery: {},
    blueprintLevel: {},
    bpPoints: BP_POINTS_START,
    crafted: [],
    log: ['Вы открыли кузню. Покупайте слитки у торговца и куйте из них.'],
    nextId: 2,
    paidDays: 0,
    dayOver: false,
    nextOrderAt: 8,
    candidates: [],
    helperCandidates: [],
    engineerCandidates: [],
    lumberCandidates: [],
    minerCandidates: [],
    mine: { cart: {}, worked: {}, rubble: {}, taken: [], items: defaultMineItems() },
    forest: { cart: 0, felled: {}, taken: [], logs: 0, billets: 0, items: defaultForestItems() },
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
  stats?: WorkerStats,
  wage = 0,
  traits: TraitId[] = [],
  role: Role = 'smith',
): Worker {
  stats ??= role === 'helper' ? HELPER_STATS : role === 'engineer' ? ENGINEER_STATS : role === 'lumberjack' ? LUMBER_STATS : role === 'miner' ? MINER_STATS : PLAYER_STATS;
  const st = stations.find(isStore) ?? stations[0];
  const home = st ? standSpot(st) : { x: 1, y: GRID_H - 2 };
  const w: Worker = { id, name, isPlayer, level: 1, xp: 0, stats: { ...stats }, wage, traits: [...traits], work: 'all', pick: 'none', levelUp: 'manual', points: 0, mood: 70, x: home.x, y: home.y, state: 'idle', jobId: null };
  if (role === 'engineer') w.role = role;
  if (role === 'lumberjack') {
    // far off the forge floor, so he never gets in the smiths' way
    Object.assign(w, { role, x: -1000, y: -1000, lj: { ...standOf(defaultForestItems()[1]), phase: null, t: 0, tree: null, carry: null, slot: 0 } });
  }
  if (role === 'miner') Object.assign(w, { role, x: -1000, y: -1000, mn: { ...mineStandOf(defaultMineItems()[1]), phase: null, t: 0, vein: null, ore: null, carry: null, slot: 0 } });
  if (role === 'helper') Object.assign(w, { role, chores: [...CHORES], task: null, load: {} });
  return w;
}
