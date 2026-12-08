// One shared game state. The scene mutates it every frame through tick();
// React re-renders at most a few times a second via useGame().

import { useSyncExternalStore } from 'react';
import type { ItemId, StationKind } from './data';
import { load, save, type GameState, type Rot } from './state';

let state: GameState = load();
let version = 0;
const listeners = new Set<() => void>();

export function getState() {
  return state;
}

export function replaceState(s: GameState) {
  state = s;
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
setInterval(() => save(state), 5000);
window.addEventListener('beforeunload', () => save(state));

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
  | { type: 'build'; kind: StationKind; item?: ItemId; rot?: Rot }
  | { type: 'move'; uid: number | null; rot?: Rot }
  | null;

let mode: EditMode = null;

export function getMode() {
  return mode;
}

/** Q/E: turn the station being built or carried by 90°. */
export function rotateMode(dir: 1 | -1) {
  if (!mode || (mode.type === 'move' && mode.uid === null)) return;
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
