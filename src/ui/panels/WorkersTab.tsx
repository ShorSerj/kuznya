// «Работники»: every smith as a card (or a row in list view), in columns by the kind of work he
// takes; a click opens «Информация о работнике» (WorkerInfo.tsx). Only the shared queue exists so
// a card can be dragged to another column to change the work he takes; «Торговые маршруты» is for later. Footer: the day's wages for
// everyone, and «Нанять» with its list of specialties, which opens the hiring window (HireWindow.tsx).
// Sizes are fixed so nothing moves when you click.

import { useState } from 'react';
import { MOOD_MAX, activity, moodLevel, setWorkMode, teamMood, totalWage, type GameState, type WorkMode, type Worker } from '../../game/state';
import { act, getSelected, select } from '../../game/store';
import { shirtOf } from '../../scene3d/palette';
import { HireWindow } from '../HireWindow';
import { WorkerInfo } from '../WorkerInfo';
import { STATS, StatPips, WorkerCard } from '../WorkerCard';
import { smithPortrait } from '../stationThumbs';
import { MOOD_ICONS, MOOD_TEXT, type Specialty } from '../workerIcons';
import { PixelIcon } from '../PixelIcon';

/** «Нанять» opens this list of specialties; only the smith can be hired so far. */
const HIRE_MENU: { name: string; spec?: Specialty }[] = [
  { name: 'Кузнец', spec: 'smith' },
  { name: 'Помощник' },
  { name: 'Учёный' },
  { name: 'Кассир' },
  { name: 'Шахтёр' },
  { name: 'Лесоруб' },
];

type View = 'grid' | 'list';

/** Columns by the shared work a smith takes (Worker.work); drag a card to another column to change it. */
const COLUMNS: { id: WorkMode | 'routes'; name: string; soon?: string }[] = [
  { id: 'all', name: 'Все задачи' },
  { id: 'orders', name: 'Изготовление для торговцев' },
  { id: 'stock', name: 'Изготовление для стоек' },
  { id: 'research', name: 'Разработка' },
  { id: 'routes', name: 'Торговые маршруты', soon: 'Скоро: работник будет возить товар торговцам.' },
];

// the view outlives the window
let lastView: View = 'grid';

function tipOf(s: GameState, w: Worker) {
  return `${w.name}${w.isPlayer ? ' (вы)' : ''}: ${activity(s, w)}. Клик — подробнее, перетащите в другую колонку — сменить работу.`;
}

function Row({ s, w, onOpen }: { s: GameState; w: Worker; onOpen: () => void }) {
  return (
    <button className={`wrow has-tip${getSelected() === w.id ? ' selected' : ''}`} data-tip={tipOf(s, w)} onClick={onOpen}>
      <span className="wrow-pic">
        <img src={smithPortrait(shirtOf(w.isPlayer))} alt="" draggable={false} />
        <span className="wcard-lvl">{w.level}</span>
      </span>
      <span className="wrow-main">
        <span className="wrow-name">
          {w.name}
          <span className="wrow-wage">{w.isPlayer ? 'вы' : <span className="coin-num">{w.wage}</span>}</span>
        </span>
        <span className="wrow-stats">
          {STATS.map((st) => (
            <StatPips key={st} p={w} st={st} />
          ))}
        </span>
        <span className="wrow-act">{activity(s, w)}</span>
      </span>
    </button>
  );
}

/** The hired smiths' average «Удовлетворённость» as a face (Ser's sample: beside the total wage). */
function TeamMood({ s }: { s: GameState }) {
  const m = teamMood(s);
  if (m === null) return <span className="workers-mood muted">Удовлетворённость: нанятых нет</span>;
  const lv = moodLevel(m);
  return (
    <span className="workers-mood has-tip" data-tip={`В среднем ${Math.round(m)} из ${MOOD_MAX}: ${MOOD_TEXT[lv]}. Подробнее — в карточке работника.`}>
      Удовлетворённость: <PixelIcon icon={MOOD_ICONS[lv]} className="mood-icon" />
    </span>
  );
}

export function WorkersTab({ s }: { s: GameState }) {
  const [view, setViewState] = useState<View>(lastView);
  const setView = (v: View) => {
    lastView = v;
    setViewState(v);
  };
  const [info, setInfo] = useState<number | null>(null);
  const open = (id: number) => {
    select(id);
    setInfo(id);
  };
  const shown = info === null ? undefined : s.workers.find((w) => w.id === info);
  const [menu, setMenu] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [hiring, setHiring] = useState(false);
  return (
    <div className="workers">
      <div className="workers-top">
        <div className="shop-tabs workers-tabs">
          <button className="shop-tab active">Кузнец</button>
        </div>
        <div className="view-toggle" role="group" aria-label="Вид">
          <button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} title="Карточки" aria-pressed={view === 'grid'}>
            <span className="vt-grid" />
          </button>
          <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} title="Список" aria-pressed={view === 'list'}>
            <span className="vt-list" />
          </button>
        </div>
      </div>

      <div className="workers-cols">
        {COLUMNS.map((c) => {
          const list = c.soon ? [] : s.workers.filter((w) => (w.work ?? 'all') === c.id);
          const mode = c.soon ? null : (c.id as WorkMode);
          return (
            <section
              key={c.id}
              className={`wcol${c.soon ? ' soon' : ''}${dragOver === c.id ? ' drop' : ''}`}
              title={c.soon}
              onDragOver={(e) => {
                if (!mode || dragging === null) return;
                e.preventDefault();
                setDragOver(c.id);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (mode && dragging !== null) act((g) => setWorkMode(g, dragging, mode));
                setDragging(null);
                setDragOver(null);
              }}
            >
              <h4>
                {c.name} <span className="muted">({list.length})</span>
              </h4>
              <div className={`wcol-body ${view}`}>
                {list.map((w) => (
                  <div
                    key={w.id}
                    className="wdrag"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      setDragging(w.id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setDragOver(null);
                    }}
                  >
                    {view === 'grid' ? (
                      <WorkerCard p={w} title={tipOf(s, w)} selected={getSelected() === w.id} onClick={() => open(w.id)} />
                    ) : (
                      <Row s={s} w={w} onOpen={() => open(w.id)} />
                    )}
                  </div>
                ))}
                {c.soon && <p className="wcol-soon">скоро</p>}
              </div>
            </section>
          );
        })}
      </div>

      <div className="workers-foot">
        <span className="workers-wage" title="Сколько кузня платит всем работникам в день">
          Плата (всего): <span className="coin-num">{totalWage(s.workers)}</span> в день
          <TeamMood s={s} />
        </span>
        <span className="workers-btns">
          <button disabled className="has-tip" data-tip="Скоро: общие настройки работников">
            Настройки
          </button>
          <span className="hire-wrap">
            {menu && (
              <div className="hire-menu" role="menu">
                {HIRE_MENU.map((m) => (
                  <button
                    key={m.name}
                    role="menuitem"
                    disabled={!m.spec}
                    title={m.spec ? undefined : 'Скоро'}
                    onClick={() => {
                      setMenu(false);
                      setHiring(true);
                    }}
                  >
                    {m.name}
                    {m.spec && <span className="hire-count"> ({s.workers.length})</span>}
                  </button>
                ))}
              </div>
            )}
            <button className={menu ? 'primary' : ''} onClick={() => setMenu(!menu)} aria-expanded={menu}>
              Нанять
            </button>
          </span>
        </span>
      </div>
      {hiring && <HireWindow s={s} onClose={() => setHiring(false)} />}
      {shown && <WorkerInfo key={shown.id} s={s} w={shown} onClose={() => setInfo(null)} />}
    </div>
  );
}
