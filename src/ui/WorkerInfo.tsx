// «Информация о работнике»: opened by clicking a worker card. Large portrait with the name
// (the pencil renames), level and experience, wage, each stat with his average seconds per piece of
// each material (hover: «Кузнец придаёт форму слитку за N с.»), traits, what work he takes, and «Уволить».
// Laid out with fixed sizes, so nothing moves while it is open.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  LEVEL_UPS, LEVEL_UP_TEXT, ROLE_STATS, roleOf, MOOD_MAX, WAGE_MAX, WAGE_MIN, fairWage, restComfort, seatCount, moodLevel, moodOf, setWage, PICK_ORDERS, PICK_TEXT, TRAITS, tasksOf, setLumberTask, type LumberTask, mineTasksOf, setMineTask, openOres, mineTargetOf, setMineTarget, type MineTask, WORK_TEXT, activity, fireWorker, setLevelUp, setPickOrder, spendStatPoint, renameWorker, xpForNext, type GameState, type Worker,
} from '../game/state';
import { act, select } from '../game/store';
import { ITEMS } from '../game/data';
import type { MineOre } from '../game/mineMap';
import { shirtFor } from '../scene3d/palette';
import { HelperChores } from './HelperChores';
import { useEsc } from './escape';
import { TraitTile } from './HireWindow';
import { PixelIcon } from './PixelIcon';
import { smithFull } from './stationThumbs';
import { Dropdown } from './Dropdown';
import { TaskTypeWindow } from './TaskTypeWindow';
import { MOOD_ICONS, MOOD_TEXT, PICK_ICONS, SPECIALTIES, WORK_ICONS } from './workerIcons';
import { NO_DRAFT, StatRow, type Draft } from './WorkerStatRow';

/** The parts of a woodcutter's work, as in Ser's sample; with a mate each can do his own part, the logs and billets wait between them. */
const LUMBER_TASKS: [LumberTask, string, string][] = [
  ['fell', 'Рубить деревья', 'Валит деревья: брёвна лежат у козел, пока их не распилят'],
  ['saw', 'Пилить брёвна', 'Пилит брёвна на козлах: чурки ждут у колоды'],
  ['split', 'Рубить древесину', 'Колет чурки на дрова и грузит их в телегу'],
];

/** The parts of a miner's work: with a mate each can do his own part, the loads of rock wait at the stone between them. */
const MINE_TASKS_UI: [MineTask, string, string][] = [
  ['dig', 'Добывать руду', 'Бьёт кайлой жилу: куски породы ждут у дробильного камня'],
  ['crush', 'Дробить породу', 'Дробит породу на камне и грузит руду в вагонетку'],
];

/** «Удовлетворённость»: face and word; the tip says why and what to do about it. */
function Mood({ s, w }: { s: GameState; w: Worker }) {
  if (w.isPlayer) return <div className="wi-mood muted">Удовлетворённость: вы хозяин кузни</div>;
  const m = moodOf(w);
  const lv = moodLevel(m);
  const fair = fairWage(w);
  const effect = lv === 'happy' ? 'Работает на 10% быстрее.' : lv === 'sad' ? 'Работает на 15% медленнее; при нуле потребует расчёт и уйдёт.' : 'Работает как обычно.';
  const tip = `${Math.round(m)} из ${MOOD_MAX}. ${effect} Справедливая плата для него — ${fair} мон. в день: меньше — недоволен, больше — доволен. Долг кузни злит всех. Уровень комфорта мест отдыха: ${restComfort(s)}${seatCount(s) < s.workers.length ? ', но мест на скамьях не всем хватает' : ''}.`;
  return (
    <div className="wi-mood has-tip" data-tip={tip}>
      Удовлетворённость: <PixelIcon icon={MOOD_ICONS[lv]} className="mood-icon" /> {MOOD_TEXT[lv]}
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
  const role = roleOf(w);
  const helper = role === 'helper';
  const STAT_ROWS = ROLE_STATS[role];
  const planned = STAT_ROWS.reduce((a, st) => a + draft[st], 0);
  const left = (w.points ?? 0) - planned;
  const plan: Worker = {
    ...w,
    stats: { speed: w.stats.speed + draft.speed, smithing: w.stats.smithing + draft.smithing, carpentry: w.stats.carpentry + draft.carpentry, bag: (w.stats.bag ?? 0) + draft.bag, research: (w.stats.research ?? 0) + draft.research, coop: (w.stats.coop ?? 0) + draft.coop, chop: (w.stats.chop ?? 0) + draft.chop, saw: (w.stats.saw ?? 0) + draft.saw, stamina: (w.stats.stamina ?? 0) + draft.stamina, dig: (w.stats.dig ?? 0) + draft.dig, crush: (w.stats.crush ?? 0) + draft.crush },
  };
  const confirm = () => {
    act((g) => STAT_ROWS.forEach((st) => Array.from({ length: draft[st] }).forEach(() => spendStatPoint(g, w.id, st))));
    setDraft(NO_DRAFT);
  };
  const spec = SPECIALTIES[role];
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
            <img src={smithFull(shirtFor(w), helper)} alt="" draggable={false} />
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
                title={helper ? 'Что у него в сумке, вернётся на склад' : role === 'lumberjack' ? 'Дрова в телеге останутся ждать' : role === 'miner' ? 'Руда в вагонетке останется ждать' : role === 'engineer' ? 'Начатый чертёж вернётся в очередь' : 'Что он делал, вернётся в общую очередь, материалы — на склад'}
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
              <div className="wi-xp" title={helper ? 'Опыт растёт за каждую перенесённую единицу груза' : role === 'lumberjack' ? 'Опыт растёт с каждым срубленным деревом' : role === 'miner' ? 'Опыт растёт с каждой добытой жилой' : role === 'engineer' ? 'Опыт растёт с каждым готовым чертежом' : 'Опыт растёт с каждым изделием и чертежом'}>
                <span style={{ width: `${(w.xp / xpForNext(w.level)) * 100}%` }} />
                <em>
                  опыт {w.xp} / {xpForNext(w.level)}
                </em>
              </div>
              <Mood s={s} w={w} />
            </div>
            <div className="wi-wage">
              Плата:{' '}
              {w.isPlayer ? (
                <span className="muted">нет</span>
              ) : (
                <>
                  <button className="wi-plus" disabled={w.wage <= WAGE_MIN} onClick={() => act((g) => setWage(g, w.id, w.wage - 1))} aria-label="Меньше платы">
                    −
                  </button>
                  <span className="coin-num">{w.wage}</span>
                  <button className="wi-plus" disabled={w.wage >= WAGE_MAX} onClick={() => act((g) => setWage(g, w.id, w.wage + 1))} aria-label="Больше платы">
                    +
                  </button>
                </>
              )}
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

          {role === 'miner' ? (
            <div className="wi-job wi-lumber">
              <div className="wi-job-what">
                <PixelIcon icon={spec.icon} className="wi-job-icon" />
                <div className="wi-job-text">
                  <div>
                    Место работы: <b>Шахта</b>
                  </div>
                  <button disabled className="has-tip" data-tip="Скоро: другие шахты">
                    Изменить
                  </button>
                </div>
              </div>
              <div className="wi-tasks">
                {MINE_TASKS_UI.map(([id, label, tip]) => (
                  <label key={id} className="has-tip" data-tip={tip}>
                    <input type="checkbox" checked={mineTasksOf(w).includes(id)} onChange={(e) => act((g) => setMineTask(g, w.id, id, e.target.checked))} />
                    {label}
                  </label>
                ))}
              </div>
              <div className="wi-tasks">
                <span>Добывать:</span>
                <Dropdown
                  value={(mineTargetOf(s, w) ?? 'auto') as string}
                  options={[{ id: 'auto', label: 'Авто — чего меньше' }, ...openOres(s).map((o) => ({ id: o as string, label: ITEMS[o].name }))]}
                  onChange={(id) => act((g) => setMineTarget(g, w.id, id === 'auto' ? null : (id as MineOre)))}
                />
              </div>
            </div>
          ) : role === 'lumberjack' ? (
            <div className="wi-job wi-lumber">
              <div className="wi-job-what">
                <PixelIcon icon={spec.icon} className="wi-job-icon" />
                <div className="wi-job-text">
                  <div>
                    Место работы: <b>Лес</b>
                  </div>
                  <button disabled className="has-tip" data-tip="Скоро: другие леса">
                    Изменить
                  </button>
                </div>
              </div>
              <div className="wi-tasks">
                {LUMBER_TASKS.map(([id, label, tip]) => (
                  <label key={id} className="has-tip" data-tip={tip}>
                    <input type="checkbox" checked={tasksOf(w).includes(id)} onChange={(e) => act((g) => setLumberTask(g, w.id, id, e.target.checked))} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          ) : role === 'engineer' ? (
            <div className="wi-job">
              <div className="wi-job-what">
                <PixelIcon icon={spec.icon} className="wi-job-icon" />
                <div className="wi-job-text">Улучшает чертежи, создавая очки разработки: работает за чертёжным столом</div>
              </div>
            </div>
          ) : helper ? (
            <HelperChores w={w} />
          ) : (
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
          )}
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
