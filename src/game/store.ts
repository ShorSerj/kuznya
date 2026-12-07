// One shared game state. The scene mutates it every frame through tick();
// React re-renders at most a few times a second via useGame().

import { useSyncExternalStore } from 'react';
import { load, save, type GameState } from './state';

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
