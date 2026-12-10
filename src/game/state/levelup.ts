// New levels: each gives one stat point. «Стратегия повышения уровня» decides where it goes:
// the player spends it («Вручную»), it goes to his best stat, to his weakest one, or he stays at
// his level («Не повышать уровень»: a hired smith asks more pay with every level).

import { STAT_MAX, WAGE_PER_LEVEL } from '../data';
import { emit } from '../events';
import { log } from './inventory';
import { xpForNext } from './rules';
import type { GameState, LevelUpPlan, Worker } from './types';
import { ROLE_STATS, isEngineer, isHelper, isLumberjack, isMiner, type StatId } from './workers';

export const LEVEL_UPS: LevelUpPlan[] = ['manual', 'highest', 'even', 'none'];

export const LEVEL_UP_TEXT: Record<LevelUpPlan, string> = {
  manual: 'Вручную',
  highest: 'Сначала самый высокий навык',
  even: 'Все навыки в равной мере',
  none: 'Не повышать уровень',
};

/** Order among equal stats: a smith's own trade first. */
const STAT_ORDER: StatId[] = ['smithing', 'carpentry', 'speed'];
/** A helper's: the bag first, then his legs. */
const HELPER_ORDER: StatId[] = ['bag', 'speed'];
/** A woodcutter's: the axe, the saw, stamina, then his legs. */
const LUMBER_ORDER: StatId[] = ['chop', 'saw', 'stamina', 'speed'];
/** A miner's: the pickaxe, the crushing, stamina, then his legs. */
const MINER_ORDER: StatId[] = ['dig', 'crush', 'stamina', 'speed'];
/** An engineer's: research first, then cooperation, then his legs. */
const ENGINEER_ORDER: StatId[] = ['research', 'coop', 'speed'];

/** The stat an automatic plan raises next, or null (manual, or everything at STAT_MAX). */
export function autoStat(w: Worker): StatId | null {
  const plan = w.levelUp ?? 'manual';
  if (plan !== 'highest' && plan !== 'even') return null;
  const v = (st: StatId) => w.stats[st] ?? 0;
  const open = (isEngineer(w) ? ENGINEER_ORDER : isHelper(w) ? HELPER_ORDER : isLumberjack(w) ? LUMBER_ORDER : isMiner(w) ? MINER_ORDER : STAT_ORDER).filter((st) => v(st) < STAT_MAX);
  if (!open.length) return null;
  const sign = plan === 'highest' ? -1 : 1;
  // a stable sort keeps STAT_ORDER among equals
  return [...open].sort((a, b) => sign * (v(a) - v(b)))[0];
}

function autoSpend(w: Worker) {
  for (let st = autoStat(w); w.points > 0 && st; st = autoStat(w)) {
    w.stats[st] = (w.stats[st] ?? 0) + 1;
    w.points -= 1;
  }
}

/** Turn full experience bars into levels (unless he must not level up). */
export function checkLevel(s: GameState, w: Worker) {
  w.points ??= 0;
  while (w.xp >= xpForNext(w.level)) {
    if (w.levelUp === 'none') {
      w.xp = xpForNext(w.level); // the bar stays full until the plan changes
      return;
    }
    w.xp -= xpForNext(w.level);
    w.level += 1;
    w.points += 1;
    if (!w.isPlayer) w.wage += WAGE_PER_LEVEL;
    log(s, `${w.name}: уровень вырос до ${w.level}.`);
    emit({ type: 'levelUp' });
  }
  autoSpend(w);
}

export function setLevelUp(s: GameState, id: number, plan: LevelUpPlan) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || !LEVEL_UPS.includes(plan)) return false;
  w.levelUp = plan;
  checkLevel(s, w);
  return true;
}

/** «+» beside a stat: spend one free point on it. */
export function spendStatPoint(s: GameState, id: number, st: StatId) {
  const w = s.workers.find((x) => x.id === id);
  if (!w || !(w.points > 0) || !ROLE_STATS[w.role ?? 'smith'].includes(st) || (w.stats[st] ?? 0) >= STAT_MAX) return false;
  w.stats[st] = (w.stats[st] ?? 0) + 1;
  w.points -= 1;
  return true;
}
