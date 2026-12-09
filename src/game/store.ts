// One shared game state. The scene mutates it every frame through tick();
// React re-renders at most a few times a second via useGame().

import { useSyncExternalStore } from 'react';
import type { ItemId, StationKind } from './data';
import { load, save, tick, type GameState, type Rot } from './state';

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

// ---------- 2D / 3D view (UI state, remembered between visits) ----------

export type ViewMode = '2d' | '3d';
const VIEW_KEY = 'kuznya-view';

/** ?3d or #3d in the address opens the 3D view; a preview build can make it the default. */
function initialView(): ViewMode {
  if (/[?&#]3d\b/.test(location.search + location.hash)) return '3d';
  try {
    const v = localStorage.getItem(VIEW_KEY);
    if (v === '2d' || v === '3d') return v;
  } catch {
    /* no storage: use the default */
  }
  return import.meta.env.VITE_VIEW === '3d' ? '3d' : '2d';
}

let view: ViewMode = initialView();

export function getView() {
  return view;
}

export function setView(v: ViewMode) {
  view = v;
  try {
    localStorage.setItem(VIEW_KEY, v);
  } catch {
    /* remembered for this visit only */
  }
  notify();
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
export const opensWindow = (kind: string) => kind === 'chest' || kind === 'bin';

export function getOpenStore() {
  if (chest !== null && !state.stations.some((st) => st.uid === chest && opensWindow(st.kind))) chest = null;
  return chest;
}

export function openStore(uid: number | null) {
  chest = uid;
  notify();
}
