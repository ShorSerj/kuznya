// The working day and rest: from 09:00 to 19:00 the smiths work; a smith with nothing to do,
// and everyone once the day is over, goes to sit on a bench. At 19:00 a job not yet begun is put
// back in its queue, but a piece already in the fire is finished and carried to the chest first.
// The clock then stands until every worker has sat down and the player starts the next day
// (sim.ts endDay / startNextDay). Seats and food also lift the mood a little (mood.ts).

import { STATION_DEFS, isSeat } from '../data';
import { idleSpot, walkTo } from '../movement';
import { add, log } from './inventory';
import { isStore, standSpot, tilesOf } from './layout';
import type { GameState, Job, Station, Worker } from './types';
import { forgeCrew } from './workers';

/** «Уровень комфорта» counts up to this. */
export const COMFORT_MAX = 8;
/** Each comfort point moves where a worker's mood settles by this much. */
export const MOOD_PER_COMFORT = 2;
/** Fewer seats than workers: someone has to stand through his breaks. */
export const MOOD_NO_SEAT = 10;

/** Tile a worker sits at for seat i: the seat's own tile (the bench in its back half, the gap to sit in front). */
export function seatSpot(st: Station, i: number) {
  const [x, y] = tilesOf(st.kind, st.x, st.y, st.rot, st.item).body[i];
  return { x, y };
}

export function seatCount(s: GameState) {
  return s.stations.reduce((a, st) => a + (STATION_DEFS[st.kind].seats ?? 0), 0);
}

/** «Уровень комфорта» of the smithy: the best seat, plus what there is to eat. */
export function restComfort(s: GameState) {
  let seat = 0;
  let food = 0;
  for (const st of s.stations) {
    const c = STATION_DEFS[st.kind].comfort ?? 0;
    if (isSeat(st.kind)) seat = Math.max(seat, c);
    else food += c;
  }
  return Math.min(COMFORT_MAX, seat + food);
}

/** How the rest corner moves where a hired worker's mood settles. */
export function restMood(s: GameState) {
  const short = seatCount(s) < forgeCrew(s.workers).length ? MOOD_NO_SEAT : 0;
  return restComfort(s) * MOOD_PER_COMFORT - short;
}

/** The piece is in the works already (metal in the fire, steps done, or carried to the chest): it gets finished. */
export function jobStarted(job: Job) {
  return job.phase === 'deliver' || (job.phase === 'work' && (job.stepIndex > 0 || job.progress > 0));
}

/** Day over before the work began: what he picked up goes back to the stores, the job back to its queue. */
export function putJobBack(s: GameState, w: Worker, job: Job) {
  for (const [k, n] of Object.entries(job.carried)) add(s, k, n);
  job.carried = {};
  job.workerId = null;
  job.phase = 'fetch';
  job.stepIndex = 0;
  job.progress = 0;
  job.stationUid = null;
  w.jobId = null;
  w.state = 'idle';
}

/** Done for now: sitting, or standing by the seats when there is none for him. */
export const offDuty = (w: Worker) => w.jobId === null && w.state === 'resting';

function seatTaken(s: GameState, w: Worker, uid: number, i: number) {
  return s.workers.some((o) => o !== w && o.seat?.uid === uid && o.seat.i === i);
}

/** Keep his seat if it still stands, else the nearest free one. */
function claimSeat(s: GameState, w: Worker) {
  const cur = w.seat;
  if (cur) {
    const st = s.stations.find((x) => x.uid === cur.uid);
    if (st && cur.i < (STATION_DEFS[st.kind].seats ?? 0) && !seatTaken(s, w, cur.uid, cur.i)) return st;
  }
  w.seat = null;
  let best: Station | undefined;
  let bestD = Infinity;
  for (const st of s.stations) {
    for (let i = 0; i < (STATION_DEFS[st.kind].seats ?? 0); i++) {
      if (seatTaken(s, w, st.uid, i)) continue;
      const p = seatSpot(st, i);
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < bestD) {
        bestD = d;
        best = st;
        w.seat = { uid: st.uid, i };
      }
    }
  }
  return best;
}

/** No work for him: walk to a seat and sit; with every seat taken, wait standing beside them. */
export function rest(s: GameState, w: Worker, dt: number) {
  w.jobId = null;
  const st = claimSeat(s, w);
  if (st && w.seat) {
    w.idleAt = null;
    w.state = walkTo(s, w, seatSpot(st, w.seat.i), dt) ? 'resting' : 'idle';
    return;
  }
  const seats = s.stations.filter((x) => isSeat(x.kind));
  const home = nearest(w, seats.length ? seats : s.stations.filter(isStore));
  const spot = idleSpot(s, w, home);
  w.state = !spot || walkTo(s, w, spot, dt) ? 'resting' : 'idle';
}

function nearest(w: Worker, list: Station[]) {
  let best: Station | undefined;
  let bestD = Infinity;
  for (const st of list) {
    const p = standSpot(st);
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    if (d < bestD) {
      bestD = d;
      best = st;
    }
  }
  return best;
}

/** Why «Начать следующий день» is greyed, or null when it can be pressed. */
export function nextDayBlocker(s: GameState): string | null {
  if (!s.dayOver) return 'День ещё не закончился';
  return s.workers.every(offDuty) ? null : 'Часть работников ещё занята делом';
}

/** Workers who stand at day's end because every seat is taken: the banner explains. */
export function standingWorkers(s: GameState) {
  return forgeCrew(s.workers).filter((w) => offDuty(w) && !w.seat).length;
}

/** For the log when the day ends. */
export function logDayEnd(s: GameState) {
  const busy = s.workers.filter((w) => !offDuty(w)).length;
  log(s, busy > 0 ? '19:00, рабочий день окончен. Кто начал изделие, доделывает его.' : '19:00, рабочий день окончен.');
}
