// Tiny event bus for things worth hearing (or showing) outside the game rules.
// The rules stay pure: with no listeners, emit() does nothing.

export type GameEvent =
  | { type: 'jobDone'; station: string; spoiled: boolean }
  | { type: 'coins'; amount: number }
  | { type: 'quench' }
  | { type: 'crack' }
  | { type: 'levelUp' }
  | { type: 'unlock' }
  | { type: 'order' }
  | { type: 'orderLost' }
  | { type: 'dayEnd' };

const listeners = new Set<(e: GameEvent) => void>();

export function onGameEvent(fn: (e: GameEvent) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emit(e: GameEvent) {
  listeners.forEach((l) => l(e));
}
