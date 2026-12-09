// Tiny bus so the React mini-game can ask the scene for a burst of sparks on each strike.

export type Strike = 'perfect' | 'good' | 'miss' | 'crack';

const listeners = new Set<(q: Strike) => void>();

export function onStrike(fn: (q: Strike) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emitStrike(q: Strike) {
  listeners.forEach((l) => l(q));
}
