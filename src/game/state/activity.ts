// What a worker holds and is doing, in words: for the scene, the queue panel and the worker cards.

import { AIR_COOL, ITEMS, RECIPE_BY_ID, type ItemId } from '../data';
import { anyHelperDoes, isSmelting, loadOf, tripActivity } from './helpers';
import { count, isGood, parseKey } from './inventory';
import { lumberActivity } from './forest';
import { minerActivity } from './mine';
import { hasInputs, skipsStep } from './rules';
import { takesJob } from './work';
import { isHelper, isSmith } from './workers';
import type { GameState, Worker } from './types';

/** What a smith holds in his hands right now: item and amount, for the scene and the queue panel. */
export function carrying(s: GameState, w: Worker): { item: ItemId; n: number }[] {
  if (w.task) return loadOf(w);
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (!job) return [];
  const r = RECIPE_BY_ID[job.recipeId];
  if (r.output !== null && job.phase === 'deliver') return [{ item: r.output, n: r.qty }];
  if (r.output !== null && job.phase === 'work' && w.state === 'walking' && job.stepIndex > 0) return [{ item: r.output, n: 0 }];
  const out: { item: ItemId; n: number }[] = [];
  for (const [k, n] of Object.entries(job.carried)) {
    const it = parseKey(k).item;
    const e = out.find((x) => x.item === it);
    if (e) e.n += n;
    else out.push({ item: it, n });
  }
  return out;
}

/** One-line description of what a smith is doing, for tooltips and the queue panel. */
export function activity(s: GameState, w: Worker): string {
  if (w.role === 'lumberjack') return lumberActivity(s, w);
  if (w.role === 'miner') return minerActivity(s, w);
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (w.state === 'minigame') return 'ждёт вас';
  if (w.state === 'waiting') return 'ждёт свободное место';
  if (w.task) {
    const list = carrying(s, w).map((x) => `${ITEMS[x.item].name.toLowerCase()} ×${x.n}`).join(', ');
    return tripActivity(s, w, list) ?? 'работает';
  }
  if (!job) {
    if (w.state !== 'resting') return 'идёт отдыхать';
    const where = w.seat ? 'отдыхает на скамье' : 'отдыхает стоя: не хватило места';
    const why = restReason(s, w);
    return why ? `${where} (${why})` : where;
  }
  const r = RECIPE_BY_ID[job.recipeId];
  const held = carrying(s, w);
  const list = held.map((x) => (x.n > 0 ? `${ITEMS[x.item].name.toLowerCase()} ×${x.n}` : 'заготовку')).join(', ');
  if (job.phase === 'fetch' && job.porter != null) return w.state === 'walking' ? 'идёт к станку: материалы принесёт помощник' : 'ждёт материалы от помощника';
  if (job.phase === 'fetch') return held.length ? `несёт ${list}` : 'идёт на склад за материалами';
  if (job.phase === 'deliver') return `несёт ${r.output && isGood(r.output) ? 'в сундук' : 'на склад'}: ${list}`;
  if (w.state === 'walking') return held.length ? `несёт ${list}` : 'идёт к станку';
  if (coolingOnAir(s, w)) return 'ждёт, пока остынет заготовка';
  return 'работает';
}

/** No water barrel: the first part of the cold work is the smith waiting for the piece to cool on air. */
export function coolingOnAir(s: GameState, w: Worker) {
  const job = w.jobId === null ? undefined : s.jobs.find((j) => j.id === w.jobId);
  if (!job || w.state !== 'working') return false;
  const r = RECIPE_BY_ID[job.recipeId];
  const step = r.steps[job.stepIndex];
  const prev = r.steps[job.stepIndex - 1];
  return !!step?.harden && !!prev?.cool && skipsStep(s, prev) && job.progress < AIR_COOL;
}

/** Why a worker who sits has no job: the day is over, the queue is empty, or what waits in it is not for him yet. */
export function restReason(s: GameState, w: Worker): string | null {
  if (s.dayOver) return 'рабочий день окончен';
  const mine = s.jobs.filter((j) => j.workerId === null && (j.assignee === w.id || (j.assignee === null && (w.isPlayer || !j.manual))));
  if (mine.length === 0) return 'нет задач в очереди';
  const lacks = new Set<string>();
  let other = false;
  for (const j of mine) {
    const r = RECIPE_BY_ID[j.recipeId];
    if (!hasInputs(s, r)) {
      for (const [it, n] of Object.entries(r.inputs) as [ItemId, number][]) if (count(s, it) < n) lacks.add(ITEMS[it].name.toLowerCase());
    } else if (isHelper(w) ? !isSmelting(r) : isSmith(w) && isSmelting(r) && anyHelperDoes(s, 'smelt')) {
      other = true;
    } else if (!takesJob(w, j)) other = true;
  }
  if (lacks.size > 0 && !other) return `в очереди ждут материалы, не хватает: ${[...lacks].join(', ')}`;
  if (other) return 'остальное в очереди не по его части (плавит помощник или заданы правила работы)';
  return null;
}
