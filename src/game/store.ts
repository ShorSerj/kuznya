// One shared game state. The scene mutates it every frame through tick();
// React re-renders at most a few times a second via useGame().

import { useSyncExternalStore } from 'react';
import type { ForestKind } from './forestMap';
import type { MineKind } from './mineMap';
import { TEST_MODE_TOPUP, type ItemId, type StationKind, type WallKind, type FloorKind } from './data';
import { load, openTree, save, tick, type GameState, type Rot } from './state';

// «Тестовый режим» (s.mode): tree and helpers open, coins/ideas/blueprint points topped up
function playtest(s: GameState) {
  if (s.mode !== 'test') return s;
  s.coins = Math.max(s.coins, TEST_MODE_TOPUP.coins);
  s.knowledge = Math.max(s.knowledge, TEST_MODE_TOPUP.knowledge);
  openTree(s);
  s.bpPoints = Math.max(s.bpPoints, TEST_MODE_TOPUP.bpPoints);
  return s;
}
let state: GameState = playtest(load());
let version = 0;
const listeners = new Set<() => void>();

export function getState() {
  return state;
}

export function replaceState(s: GameState) {
  state = playtest(s);
  notify();
}

export function notify() {
  version++;
  listeners.forEach((l) => l());
}

/** Run a player action, then refresh the UI. */
export function act<T>(fn: (s: GameState) => T): T {
  const r = fn(state);
  notify();
  return r;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Re-render on every store change; read fields from the returned state. */
export function useGame(): GameState {
  useSyncExternalStore(subscribe, () => version);
  return state;
}

// UI refresh while the simulation runs, and autosave.
setInterval(notify, 200);
// saving can be refused (a sandboxed preview frame has no localStorage): play on unsaved
const trySave = () => {
  try {
    save(state);
  } catch {
    /* nothing to do */
  }
};
setInterval(trySave, 5000);
window.addEventListener('beforeunload', trySave);

// ---------- selected smith (UI state, shared by the scene and the panels) ----------

/** Smith whose queue the player is building; null = the shared queue. */
let selected: number | null = state.workers.find((w) => w.isPlayer)?.id ?? null;

export function getSelected() {
  const s = state;
  if (selected !== null && !s.workers.some((w) => w.id === selected)) {
    selected = s.workers.find((w) => w.isPlayer)?.id ?? null;
  }
  return selected;
}

export function select(id: number | null) {
  selected = id;
  notify();
}

// ---------- workshop edit mode (UI state) ----------

/** Placing a new station, or moving one (uid null = nothing picked up yet). */
export type EditMode =
  | { type: 'build'; kind: StationKind; item?: ItemId; rot?: Rot; lvl?: 2 }
  | { type: 'move'; uid: number | null; rot?: Rot }
  /** «Строительство»: putting a wall piece on block edges, or taking walls down ('remove'). */
  | { type: 'wall'; kind: WallKind | 'remove'; rot?: Rot }
  /** «Пол»: laying a covering on a block, or taking one up ('remove'). */
  | { type: 'floor'; kind: FloorKind | 'remove'; rot?: Rot }
  /** The forest's «Мастерская»: placing a piece on the clearing, moving one (uid null = nothing picked up yet) or taking one down. */
  | { type: 'forest'; kind: ForestKind | 'move' | 'remove'; uid?: number | null; rot?: Rot }
  /** The mine's «Мастерская»: the same for the cave floor. */
  | { type: 'mine'; kind: MineKind | 'move' | 'remove'; uid?: number | null; rot?: Rot }
  | null;

let mode: EditMode = null;

export function getMode() {
  return mode;
}

/** Q/E: turn the station being built or carried by 90°. */
export function rotateMode(dir: 1 | -1) {
  if (!mode || mode.type === 'wall' || mode.type === 'floor' || (mode.type === 'move' && mode.uid === null)) return;
  if ((mode.type === 'forest' || mode.type === 'mine') && (mode.kind === 'remove' || (mode.kind === 'move' && mode.uid == null))) return;
  setMode({ ...mode, rot: (((mode.rot ?? 0) + dir + 4) % 4) as Rot });
}

export function setMode(m: EditMode) {
  mode = m;
  notify();
}

// ---------- pause (UI state, not saved) ----------

/** Stops game time: the simulation, smiths' animation and the forging mini-game. */
let paused = false;

export function isPaused() {
  return paused;
}

export function setPaused(p: boolean) {
  paused = p;
  notify();
}

export function togglePause() {
  setPaused(!paused);
}

// ---------- game speed (UI state, not saved) ----------

export type Speed = 1 | 2 | 3;
let speed: Speed = 1;

export function getSpeed() {
  return speed;
}

/** Play at a speed; picking a speed also lifts the pause. */
export function setSpeed(x: Speed) {
  speed = x;
  paused = false;
  notify();
}

/**
 * One frame of game time at the chosen speed. Faster speeds run the rules
 * several times with the same small step instead of one big step, so smiths
 * never jump across tiles or through each other.
 */
export function advance(s: GameState, dt: number) {
  for (let i = 0; i < speed; i++) tick(s, dt);
}

// ---------- assigning work to particular smiths (optional, off by default) ----------

const ASSIGN_KEY = 'kuznya-assign';

function initialAssigning() {
  try {
    return localStorage.getItem(ASSIGN_KEY) === '1';
  } catch {
    return false;
  }
}

let assigning = initialAssigning();

/** Off: every task goes to the shared queue and the first free smith takes it. */
export function isAssigning() {
  return assigning;
}

export function setAssigning(on: boolean) {
  assigning = on;
  try {
    localStorage.setItem(ASSIGN_KEY, on ? '1' : '0');
  } catch {
    /* remembered for this visit only */
  }
  notify();
}

// ---------- open chest / storage window (UI state) ----------

/** Chest or resource storage whose window is shown (clicked on the scene); null = none. */
let chest: number | null = null;

/** What a click on the scene opens a window for. */
export const opensWindow = (kind: string) => kind === 'chest' || kind === 'bin' || kind === 'showcase' || kind === 'smelter' || kind === 'bloomery' || kind === 'forge';

export function getOpenStore() {
  if (chest !== null && !state.stations.some((st) => st.uid === chest && opensWindow(st.kind))) chest = null;
  return chest;
}

export function openStore(uid: number | null) {
  chest = uid;
  notify();
}

// ---------- wall under the pointer while building walls (UI state) ----------

/** Under the pointer: in wall mode the wall line's edge key, in floor mode the block as `b{i},{j}`. For the shop's hint. */
let wallHover: string | null = null;

export function getWallHover() {
  return wallHover;
}

export function setWallHover(k: string | null) {
  if (k === wallHover) return;
  wallHover = k;
  notify();
}

// ---------- location: the forge or the forest (UI state, not saved) ----------

export type Location = 'forge' | 'forest' | 'mine';
let location: Location = 'forge';

export function getLocation() {
  // the forest is open once «Лесорубы» is learned; without it the view stays in the forge
  if (location === 'forest' && !state.upgrades.includes('lumber')) location = 'forge';
  if (location === 'mine' && !state.upgrades.includes('mining')) location = 'forge';
  return location;
}

/** Go to the forest or back to the forge: the forge keeps running, only the view changes. */
export function setLocation(l: Location) {
  if (l === 'forest' && !state.upgrades.includes('lumber')) return;
  if (l === 'mine' && !state.upgrades.includes('mining')) return;
  if (l === location) return;
  location = l;
  // building and moving equipment belongs to the forge
  if (mode) mode = null;
  notify();
}
