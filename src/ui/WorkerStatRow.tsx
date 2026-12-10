// Stat rows of «Информация о работнике»: «−»/«+» for free points, icon and pips, then his walking
// speed or his average seconds per material; planned points show their change in green (Ser's sample).

import { ITEMS, STAT_MAX } from '../game/data';
import { WALK_SPEED } from '../game/movement';
import { bagSize, materialTimes, statOf, walkFactor, type GameState, type StatId, type Worker } from '../game/state';
import { ITEM_ICONS } from './orderArt';
import { PixelIcon } from './PixelIcon';
import { STAT_ICONS, STAT_NAMES } from './workerIcons';

const sec = (x: number) => x.toFixed(1).replace('.', ',');

/** The tooltip line over a material's time, as in Ser's sample: «Кузнец придаёт форму слитку за 22 с.» */
const VERB: Record<Exclude<StatId, 'speed' | 'bag'>, string> = {
  smithing: 'Кузнец придаёт форму слитку за',
  carpentry: 'Столяр обрабатывает дерево за',
};

function Pips({ n, add = 0 }: { n: number; add?: number }) {
  return (
    <span className="pips">
      {Array.from({ length: STAT_MAX }, (_, i) => (
        <i key={i} className={i < n ? 'on' : i < n + add ? 'add' : ''} />
      ))}
    </span>
  );
}

export type Draft = Record<StatId, number>;
export const NO_DRAFT: Draft = { speed: 0, smithing: 0, carpentry: 0, bag: 0 };

/** «−2,0 с.» in green beside a value the planned points change. */
function Delta({ d, unit }: { d: number; unit: string }) {
  if (Math.abs(d) < 0.05) return null;
  return <em className="wi-delta">{`${d > 0 ? '+' : '−'}${sec(Math.abs(d))} ${unit}`}</em>;
}

/** One stat: «−»/«+» for free points (Ser's sample), icon and pips, then his times; `plan` is him with the points put in. */
export function StatRow({ s, w, plan, st, left, onAdd }: { s: GameState; w: Worker; plan: Worker; st: StatId; left: number; onAdd: (d: number) => void }) {
  const n = statOf(w, st);
  const add = statOf(plan, st) - n;
  const head = (
    <>
      <span className="wi-pm">
        <button className="wi-plus" disabled={add <= 0} onClick={() => onAdd(-1)} aria-label="Убрать очко">
          −
        </button>
        <button className="wi-plus" disabled={left <= 0 || n + add >= STAT_MAX} onClick={() => onAdd(1)} aria-label="Добавить очко">
          +
        </button>
      </span>
      <span className="wi-stat-head has-tip" data-tip={`${STAT_NAMES[st]}: ${n} из ${STAT_MAX}`}>
        <PixelIcon icon={STAT_ICONS[st]} className="wi-stat-icon" />
        <Pips n={n} add={add} />
      </span>
    </>
  );
  if (st === 'speed') {
    const v = WALK_SPEED * walkFactor(plan);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          {sec(v)} кл./с
          <Delta d={v - WALK_SPEED * walkFactor(w)} unit="кл./с" />
          <span className="wi-tip">
            <strong>Скорость ходьбы</strong>
            Проходит {sec(v)} клетки в секунду: быстрее носит материалы и изделия.
          </span>
        </span>
      </div>
    );
  }
  if (st === 'bag') {
    const v = bagSize(plan);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          {v} шт. за ходку
          {v !== bagSize(w) && <em className="wi-delta">{`+${v - bagSize(w)} шт.`}</em>}
          <span className="wi-tip">
            <strong>Размер сумки</strong>
            Уносит за одну ходку {v} шт.: материалов кузнецу или изделий в сундук.
          </span>
        </span>
      </div>
    );
  }
  // one entry per material (copper, bronze, wood): his average seconds per piece made of it
  const list = materialTimes(s, plan, st);
  const now = materialTimes(s, w, st);
  return (
    <div className="wi-stat">
      {head}
      {list.length === 0 && <span className="muted">пока нечего делать</span>}
      {list.map(({ item, avg }) => {
        const icon = ITEM_ICONS[item];
        const was = now.find((x) => x.item === item)?.avg ?? avg;
        return (
          <span key={item} className="wi-val">
            {icon && <PixelIcon icon={icon} className="wi-item" />}
            {sec(avg)} с
            <Delta d={avg - was} unit="с." />
            <span className="wi-tip">
              <strong>{ITEMS[item].name}</strong>
              {VERB[st]} <b>{`${sec(avg)} с.`}</b>
            </span>
          </span>
        );
      })}
    </div>
  );
}

