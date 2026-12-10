// Stat rows of «Информация о работнике»: «−»/«+» for free points, icon and pips, then his walking
// speed or his average seconds per material; planned points show their change in green (Ser's sample).

import { FOREST, ITEMS, MINE, STAT_MAX } from '../game/data';
import { WALK_SPEED } from '../game/movement';
import { DAY_SECONDS } from '../game/data';
import { bagSize, coopBonus, ideasPerDay, materialTimes, statOf, walkFactor, logHits, maxEnergy, sawSeconds, digHits, crushSeconds, treeHits, type GameState, type StatId, type Worker } from '../game/state';
import { ITEM_ICONS } from './orderArt';
import { PixelIcon, type Icon } from './PixelIcon';
import { SPECIALTIES, STAT_ICONS, STAT_NAMES } from './workerIcons';

const TREE_ICON: Icon = {
  pal: { o: '#1a1410', g: '#3f7440', d: '#2f5a34', w: '#6b4a2b' },
  rows: ['....oo....', '...ogdo...', '..ogddgo..', '...ogddo..', '..ogdddgo.', '.ogddddgdo', '...oowwo..', '....owwo..', '....owwo..', '...oooooo.'],
};
const BLADE: Icon = {
  pal: { o: '#1a1410', m: '#b9c0c5', h: '#e1e6e9', w: '#8a5a32' },
  rows: ['.......oo.', '......ohmo', '.....ohmo.', '....ohmo..', '...ohmo...', '..ohmo....', '.owmo.....', 'owwo......', 'ow........', '..........'],
};
const HEART: Icon = {
  pal: { o: '#4a0d0d', r: '#d83a3a', h: '#f08080' },
  rows: ['..........', '.oo....oo.', 'orrro.orro', 'orhrrorrro', 'orrrrrrrro', '.orrrrrro.', '..orrrro..', '...orro...', '....oo....', '..........'],
};
/** «8 ударов», «2 удара», «1 удар». */
const hitsWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'удар' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'удара' : 'ударов');
const sec = (x: number) => x.toFixed(1).replace('.', ',');

/** The tooltip line over a material's time, as in Ser's sample: «Кузнец придаёт форму слитку за 22 с.» */
const VERB: Record<Exclude<StatId, 'speed' | 'bag' | 'research' | 'coop' | 'chop' | 'saw' | 'stamina' | 'dig' | 'crush'>, string> = {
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
export const NO_DRAFT: Draft = { speed: 0, smithing: 0, carpentry: 0, bag: 0, research: 0, coop: 0, chop: 0, saw: 0, stamina: 0, dig: 0, crush: 0 };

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
  if (st === 'chop') {
    const tree = treeHits(plan);
    const log = logHits(plan);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          <PixelIcon icon={TREE_ICON} className="wi-item" />
          {tree} {hitsWord(tree)}
          {tree !== treeHits(w) && <em className="wi-delta">{`${tree < treeHits(w) ? '−' : '+'}${Math.abs(tree - treeHits(w))}`}</em>}
          <span className="wi-tip">
            <strong>Рубка дерева</strong>
            Валит дерево за {tree} {hitsWord(tree)} топора.
          </span>
        </span>
        <span className="wi-val">
          <PixelIcon icon={ITEM_ICONS.wood!} className="wi-item" />
          {log} {hitsWord(log)}
          {log !== logHits(w) && <em className="wi-delta">{`${log < logHits(w) ? '−' : '+'}${Math.abs(log - logHits(w))}`}</em>}
          <span className="wi-tip">
            <strong>Рубка древесины</strong>
            Колет бревно на дрова за {log} {hitsWord(log)}.
          </span>
        </span>
      </div>
    );
  }
  if (st === 'dig') {
    const v = digHits(plan);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          <PixelIcon icon={ITEM_ICONS.copper_ore!} className="wi-item" />
          {v} {hitsWord(v)}
          {v !== digHits(w) && <em className="wi-delta">{`${v < digHits(w) ? '−' : '+'}${Math.abs(v - digHits(w))}`}</em>}
          <span className="wi-tip">
            <strong>Добыча</strong>
            Отбивает груз породы из жилы за {v} {hitsWord(v)} кайлы.
          </span>
        </span>
      </div>
    );
  }
  if (st === 'crush') {
    const v = crushSeconds(plan);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          <PixelIcon icon={ITEM_ICONS.coal!} className="wi-item" />
          {sec(v)} с.
          <Delta d={v - crushSeconds(w)} unit="с." />
          <span className="wi-tip">
            <strong>Дробление</strong>
            Дробит груз породы в руду {sec(v)} с.
          </span>
        </span>
      </div>
    );
  }
  if (st === 'saw') {
    const v = sawSeconds(plan);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          <PixelIcon icon={BLADE} className="wi-item" />
          {sec(v)} с.
          <Delta d={v - sawSeconds(w)} unit="с." />
          <span className="wi-tip">
            <strong>Распил</strong>
            Пилит одно бревно {sec(v)} с.
          </span>
        </span>
      </div>
    );
  }
  if (st === 'stamina') {
    const v = maxEnergy(plan);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          <PixelIcon icon={HEART} className="wi-item" />
          {v} оз
          {v !== maxEnergy(w) && <em className="wi-delta">{`+${v - maxEnergy(w)} оз`}</em>}
          <span className="wi-tip">
            <strong>Выносливость</strong>
            Хватает на {Math.round(v * (w.role === 'miner' ? MINE.tire : FOREST.tire))} с. работы, потом ложится спать на лежанку и набирается сил.
          </span>
        </span>
      </div>
    );
  }
  if (st === 'research') {
    const v = ideasPerDay(s.workers, plan, DAY_SECONDS);
    const was = ideasPerDay(s.workers, w, DAY_SECONDS);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          <PixelIcon icon={SPECIALTIES.engineer.icon} className="wi-item" />
          {v}/д
          {v !== was && <em className="wi-delta">{`+${v - was}/д`}</em>}
          <span className="wi-tip">
            <strong>Исследование</strong>
            Создаёт около {v} идей в день за чертёжным столом.
          </span>
        </span>
      </div>
    );
  }
  if (st === 'coop') {
    const pct = (x: Worker) => Math.round(coopBonus(s.workers, x) * 100);
    const alone = s.workers.filter((x) => x.role === 'engineer').length < 2;
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          {pct(plan)}%
          {pct(plan) !== pct(w) && <em className="wi-delta">{`+${pct(plan) - pct(w)}%`}</em>}
          <span className="wi-tip">
            <strong>Сотрудничество</strong>
            Бонус к идеям, пока в кузне работают другие инженеры.{alone ? ' Сейчас он один: бонуса нет.' : ''}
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

