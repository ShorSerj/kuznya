/** Shared helpers of the rule tests. */
import { expect } from 'vitest';
import { DAY_SECONDS } from '../data';
import { newGame as freshGame, tick, startNextDay, nextDayBlocker, type GameState } from '../state';

export const rng = () => 0.5;
/** Most tests start from a smithy that already smelts: 6 ore, 4 coal, 2 wood, storages for them, a smelter. */
export function newGame() {
  const s = freshGame();
  s.unlocked.push('copper_ingot');
  s.inv = { copper_ore: 6, coal: 4, wood: 2 };
  // a smithy that smelts has built storages for ore and coal
  s.stations.push({ uid: -10, kind: 'bin', x: 12, y: 4, item: 'copper_ore' }, { uid: -11, kind: 'bin', x: 13, y: 4, item: 'coal' });
  // and the smelter that smelting opens, beside the forge
  s.stations.push({ uid: -12, kind: 'smelter', x: 4, y: 2 });
  return s;
}

/** To 19:00, everyone to the benches, then «Начать следующий день». */
export function passDay(s: GameState, roll = rng) {
  if (!s.dayOver) tick(s, DAY_SECONDS * (Math.floor(s.time / DAY_SECONDS) + 1) - s.time, roll);
  for (let i = 0; i < 3000 && nextDayBlocker(s) !== null; i++) tick(s, 0.1, roll);
  expect(startNextDay(s, roll)).toBe(true);
}
/** The same smithy without its pickup window: orders handed over straight from the smith and the chests. */
export function noWindow(s: GameState) {
  s.stations = s.stations.filter((x) => x.kind !== 'showcase');
  return s;
}
export function run(s: GameState, seconds: number) {
  for (let t = 0; t < seconds; t += 0.1) tick(s, 0.1, rng);
}
/** Run until `done` holds (at most `seconds`); true if it did. */
export function runUntil(s: GameState, done: () => boolean, seconds = 60) {
  for (let t = 0; t < seconds; t += 0.1) {
    if (done()) return true;
    tick(s, 0.1, rng);
  }
  return done();
}
