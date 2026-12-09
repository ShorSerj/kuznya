// «Информация о работнике»: opened by clicking a worker card. Large portrait with the name
// (the pencil renames), level and experience, wage, each stat with his average seconds per piece of
// each material (hover: «Кузнец придаёт форму слитку за N с.»), traits, what work he takes, and «Уволить».
// Laid out with fixed sizes, so nothing moves while it is open.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ITEMS, STAT_MAX } from '../game/data';
import { WALK_SPEED } from '../game/movement';
import {
  LEVEL_UPS, LEVEL_UP_TEXT, PICK_ORDERS, PICK_TEXT, TRAITS, WORK_TEXT, activity, fireWorker, setLevelUp, setPickOrder, spendStatPoint, materialTimes, renameWorker, statOf, walkFactor, xpForNext, type GameState, type StatId, type Worker,
} from '../game/state';
import { act, select } from '../game/store';
import { shirtOf } from '../scene3d/palette';
import { useEsc } from './escape';
import { TraitTile } from './HireWindow';
import { ITEM_ICONS } from './orderArt';
import { PixelIcon } from './PixelIcon';
import { smithFull } from './stationThumbs';
import { Dropdown } from './Dropdown';
import { TaskTypeWindow } from './TaskTypeWindow';
import { PICK_ICONS, SPECIALTIES, STAT_ICONS, STAT_NAMES, WORK_ICONS } from './workerIcons';

const sec = (x: number) => x.toFixed(1).replace('.', ',');

/** The tooltip line over a material's time, as in Ser's sample: «Кузнец придаёт форму слитку за 22 с.» */
const VERB: Record<Exclude<StatId, 'speed'>, string> = {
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

type Draft = Record<StatId, number>;
const NO_DRAFT: Draft = { speed: 0, smithing: 0, carpentry: 0 };
const STAT_ROWS: StatId[] = ['speed', 'smithing', 'carpentry'];

/** «−2,0 с.» in green beside a value the planned points change. */
function Delta({ d, unit }: { d: number; unit: string }) {
  if (Math.abs(d) < 0.05) return null;
  return <em className="wi-delta">{`${d > 0 ? '+' : '−'}${sec(Math.abs(d))} ${unit}`}</em>;
}

/** One stat: «−»/«+» for free points (Ser's sample), icon and pips, then his times; `plan` is him with the points put in. */
function StatRow({ s, w, plan, st, left, onAdd }: { s: GameState; w: Worker; plan: Worker; st: StatId; left: number; onAdd: (d: number) => void }) {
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

export function WorkerInfo({ s, w, onClose }: { s: GameState; w: Worker; onClose: () => void }) {
  useEsc(onClose);
  const [naming, setNaming] = useState(false);
  const [sure, setSure] = useState(false);
  const [picking, setPicking] = useState(false);
  // points put in but not confirmed yet: the rows show what they would change
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const planned = STAT_ROWS.reduce((a, st) => a + draft[st], 0);
  const left = (w.points ?? 0) - planned;
  const plan: Worker = { ...w, stats: { speed: w.stats.speed + draft.speed, smithing: w.stats.smithing + draft.smithing, carpentry: w.stats.carpentry + draft.carpentry } };
  const confirm = () => {
    act((g) => STAT_ROWS.forEach((st) => Array.from({ length: draft[st] }).forEach(() => spendStatPoint(g, w.id, st))));
    setDraft(NO_DRAFT);
  };
  const spec = SPECIALTIES.smith;
  const host = document.querySelector('.stage');
  const card = (
    <div className="window window-worker" role="dialog" aria-label="Информация о работнике">
      <div className="window-head">
        <h2>Информация о работнике</h2>
        <button className="small ghost" onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="wi">
        <div className="wi-left">
          <div className="wi-portrait">
            <img src={smithFull(shirtOf(w.isPlayer))} alt="" draggable={false} />
            <span className="wi-spec has-tip" data-tip={spec.name}>
              <PixelIcon icon={spec.icon} className="wi-spec-icon" />
            </span>
            <button className="wi-pen" title="Переименовать" onClick={() => setNaming(true)}>
              ✎
            </button>
          </div>
          {naming ? (
            <input
              className="wi-name"
              autoFocus
              defaultValue={w.name}
              maxLength={16}
              onBlur={(e) => {
                act((g) => renameWorker(g, w.id, e.target.value));
                setNaming(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') setNaming(false);
              }}
            />
          ) : (
            <div className="wi-name">{w.name}</div>
          )}
          <div className="wi-left-foot">
            <button disabled className="wi-soon-btn has-tip" data-tip="Скоро: управлять этим работником самому">
              Взять управление на себя
            </button>
            {w.isPlayer ? (
              <span className="muted">Это вы: хозяин кузни, без платы.</span>
            ) : (
              <button
                className={`wi-fire${sure ? ' sure' : ''}`}
                onMouseLeave={() => setSure(false)}
                onClick={() => {
                  if (!sure) return setSure(true);
                  if (act((g) => fireWorker(g, w.id))) {
                    select(null);
                    onClose();
                  }
                }}
                title="Что он делал, вернётся в общую очередь, материалы — на склад"
              >
                {sure ? 'Точно уволить?' : 'Уволить'}
              </button>
            )}
          </div>
        </div>

        <div className="wi-right">
          <div className="wi-top">
            <div>
              <div className="wi-level">
                Уровень {w.level}
                {w.points > 0 && <span className="wi-points"> — доступно очков навыков: {left}</span>}
              </div>
              <div className="wi-xp" title="Опыт растёт с каждым изделием и чертежом">
                <span style={{ width: `${(w.xp / xpForNext(w.level)) * 100}%` }} />
                <em>
                  опыт {w.xp} / {xpForNext(w.level)}
                </em>
              </div>
              <div className="wi-mood has-tip" data-tip="Скоро: довольный работник трудится лучше и не просит расчёта">
                Удовлетворённость: <span className="muted">скоро</span>
              </div>
            </div>
            <div className="wi-wage">
              Плата: {w.isPlayer ? <span className="muted">нет</span> : <span className="coin-num">{w.wage}</span>}
              <small>в день</small>
            </div>
          </div>

          <div className="wi-stats">
            {STAT_ROWS.map((st) => (
              <StatRow key={st} s={s} w={w} plan={plan} st={st} left={left} onAdd={(d) => setDraft({ ...draft, [st]: draft[st] + d })} />
            ))}
          </div>

          <div className="wi-grow">
            {planned > 0 ? (
              <>
                <button className="wi-confirm" onClick={confirm}>
                  Подтвердить
                </button>
                <button className="ghost" onClick={() => setDraft(NO_DRAFT)}>
                  Сбросить
                </button>
              </>
            ) : (
              <>
                <span>Стратегия повышения уровня:</span>
                <Dropdown
                  value={w.levelUp ?? 'manual'}
                  options={LEVEL_UPS.map((id) => ({ id, label: LEVEL_UP_TEXT[id] }))}
                  onChange={(id) => act((g) => setLevelUp(g, w.id, id))}
                />
              </>
            )}
          </div>

          <div className="wi-now">Сейчас: {activity(s, w)}</div>

          <div className="wi-traits">
            {w.traits.length === 0 && <p className="muted">Особых черт нет.</p>}
            {w.traits.map((tr) => (
              <div key={tr} className="wi-trait">
                <TraitTile t={tr} tip={false} />
                <span>{TRAITS[tr].text}</span>
              </div>
            ))}
          </div>

          <div className="wi-job">
            <div className="wi-job-what">
              <PixelIcon icon={WORK_ICONS[w.work ?? 'all']} className="wi-job-icon" />
              <div className="wi-job-text">
                <div>{WORK_TEXT[w.work ?? 'all']}</div>
                <button onClick={() => setPicking(true)}>Изменить</button>
              </div>
            </div>
            {/* our own drop-down in the window's style, not the browser's select */}
            <div className="wi-order">
              Порядок создания:
              <Dropdown
                value={w.pick ?? 'none'}
                options={PICK_ORDERS.map((id) => ({ id, label: PICK_TEXT[id], icon: id === 'none' ? undefined : PICK_ICONS[id] }))}
                onChange={(id) => act((g) => setPickOrder(g, w.id, id))}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
  return (
    <>
      {host ? createPortal(card, host) : card}
      {picking && <TaskTypeWindow w={w} onClose={() => setPicking(false)} />}
    </>
  );
}
