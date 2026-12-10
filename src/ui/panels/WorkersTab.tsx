// «Работники»: tabs «Кузнец» and «Помощник» (once learned); every worker as a card (or a row in
// list view), in columns by the kind of work he takes (a helper: by his chores, in every column of
// a chore he does, or «Все задачи» when he does all of them); a click opens «Информация о работнике» (WorkerInfo.tsx). Only the shared queue exists so
// a card can be dragged to another column to change the work he takes; «Торговые маршруты» is for later. Footer: the day's wages for
// everyone, and «Нанять» with its list of specialties, which opens the hiring window (HireWindow.tsx).
// Sizes are fixed so nothing moves when you click.

import { useState } from 'react';
import { CHORES, CHORE_NAMES, MOOD_MAX, activity, engineers, helpers, isHelper, lumberjacks, miners, moodLevel, setChores, setWorkMode, smiths, teamMood, totalWage, type Chore, type GameState, type Role, type WorkMode, type Worker } from '../../game/state';
import { act, getSelected, select } from '../../game/store';
import { HireWindow } from '../HireWindow';
import { WorkerInfo } from '../WorkerInfo';
import { StatPips, WorkerCard, portraitOf, statsOf } from '../WorkerCard';
import { MOOD_ICONS, MOOD_TEXT, type Specialty } from '../workerIcons';
import { PixelIcon } from '../PixelIcon';

/** «Нанять» opens this list of specialties; the smith, and the helper once learned. */
const HIRE_MENU: { name: string; spec?: Specialty }[] = [
  { name: 'Кузнец', spec: 'smith' },
  { name: 'Помощник', spec: 'helper' },
  { name: 'Инженер', spec: 'engineer' },
  { name: 'Кассир' },
  { name: 'Шахтёр', spec: 'miner' },
  { name: 'Лесоруб', spec: 'lumberjack' },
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

type ChoreCol = Chore | 'all' | 'none';
/** A helper's columns: all chores, each chore, none. */
const HELPER_COLUMNS: { id: ChoreCol; name: string }[] = [
  { id: 'all', name: 'Все задачи' },
  ...CHORES.map((c) => ({ id: c as ChoreCol, name: CHORE_NAMES[c] })),
  { id: 'none', name: 'Без задач' },
];

/** Is the helper shown in this column? */
function inChoreCol(w: Worker, id: ChoreCol) {
  const n = (w.chores ?? CHORES).length;
  if (id === 'all') return n === CHORES.length;
  if (id === 'none') return n === 0;
  return n < CHORES.length && (w.chores ?? CHORES).includes(id);
}

// the view and the tab outlive the window
let lastView: View = 'grid';
let lastTab: Role = 'smith';

function tipOf(s: GameState, w: Worker) {
  const drag = w.role === 'miner' ? 'он сам работает в шахте' : w.role === 'lumberjack' ? 'он сам работает в лесу' : w.role === 'engineer' ? 'он сам чертит за чертёжным столом' : isHelper(w) ? 'перетащите в колонку задачи — поручить только её' : 'перетащите в другую колонку — сменить работу';
  return `${w.name}${w.isPlayer ? ' (вы)' : ''}: ${activity(s, w)}. Клик — подробнее, ${drag}.`;
}

function Row({ s, w, onOpen }: { s: GameState; w: Worker; onOpen: () => void }) {
  return (
    <button className={`wrow has-tip${getSelected() === w.id ? ' selected' : ''}`} data-tip={tipOf(s, w)} onClick={onOpen}>
      <span className="wrow-pic">
        <img src={portraitOf(w)} alt="" draggable={false} />
        <span className="wcard-lvl">{w.level}</span>
      </span>
      <span className="wrow-main">
        <span className="wrow-name">
          {w.name}
          <span className="wrow-wage">{w.isPlayer ? 'вы' : <span className="coin-num">{w.wage}</span>}</span>
        </span>
        <span className="wrow-stats">
          {statsOf(w).map((st) => (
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
  const [hiring, setHiring] = useState<Role | null>(null);
  const learned = s.upgrades.includes('helpers');
  const engLearned = s.upgrades.includes('engineers');
  const lumLearned = s.upgrades.includes('lumber');
  const minLearned = s.upgrades.includes('mining');
  const [tab, setTabState] = useState<Role>(lastTab === 'helper' && !learned ? 'smith' : lastTab === 'engineer' && !engLearned ? 'smith' : lastTab === 'lumberjack' && !lumLearned ? 'smith' : lastTab === 'miner' && !minLearned ? 'smith' : lastTab);
  const setTab = (t: Role) => {
    lastTab = t;
    setTabState(t);
  };
  // one list of columns for either tab: who is in it, and what dropping a card there does
  const cols =
    tab === 'miner'
      ? [{ id: 'ore', name: 'Добыча руды', soon: undefined as string | undefined, list: miners(s.workers), drop: () => undefined }]
      : tab === 'lumberjack'
      ? [{ id: 'wood', name: 'Заготовка дров', soon: undefined as string | undefined, list: lumberjacks(s.workers), drop: () => undefined }]
      : tab === 'engineer'
      ? [{ id: 'research', name: 'Разработка', soon: undefined as string | undefined, list: engineers(s.workers), drop: () => undefined }]
      : tab === 'helper'
      ? HELPER_COLUMNS.map((c) => ({
          id: c.id as string,
          name: c.name,
          soon: undefined as string | undefined,
          list: helpers(s.workers).filter((w) => inChoreCol(w, c.id)),
          drop: (g: GameState, id: number) => setChores(g, id, c.id === 'all' ? CHORES : c.id === 'none' ? [] : [c.id]),
        }))
      : COLUMNS.map((c) => ({
          id: c.id as string,
          name: c.name,
          soon: c.soon,
          list: c.soon ? [] : smiths(s.workers).filter((w) => (w.work ?? 'all') === c.id),
          drop: (g: GameState, id: number) => setWorkMode(g, id, c.id as WorkMode),
        }));
  return (
    <div className="workers">
      <div className="workers-top">
        <div className="shop-tabs workers-tabs">
          <button className={`shop-tab${tab === 'smith' ? ' active' : ''}`} onClick={() => setTab('smith')}>
            Кузнец
          </button>
          <button
            className={`shop-tab${learned ? '' : ' has-tip'}${tab === 'helper' ? ' active' : ''}`}
            disabled={!learned}
            data-tip={learned ? undefined : 'Изучите «Помощники» в «Дереве мастерства»'}
            onClick={() => setTab('helper')}
          >
            Помощник
          </button>
          <button
            className={`shop-tab${engLearned ? '' : ' has-tip'}${tab === 'engineer' ? ' active' : ''}`}
            disabled={!engLearned}
            data-tip={engLearned ? undefined : 'Изучите «Инженеры» в «Дереве мастерства»'}
            onClick={() => setTab('engineer')}
          >
            Инженер
          </button>
          <button
            className={`shop-tab${lumLearned ? '' : ' has-tip'}${tab === 'lumberjack' ? ' active' : ''}`}
            disabled={!lumLearned}
            data-tip={lumLearned ? undefined : 'Изучите «Лесорубы» в «Дереве мастерства»'}
            onClick={() => setTab('lumberjack')}
          >
            Лесоруб
          </button>
          <button
            className={`shop-tab${minLearned ? '' : ' has-tip'}${tab === 'miner' ? ' active' : ''}`}
            disabled={!minLearned}
            data-tip={minLearned ? undefined : 'Изучите «Шахтёры» в «Дереве мастерства»'}
            onClick={() => setTab('miner')}
          >
            Шахтёр
          </button>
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
        {cols.map((c) => {
          const list = c.list;
          const mode = !c.soon;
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
                if (mode && dragging !== null) act((g) => c.drop(g, dragging));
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
                    disabled={!m.spec || (m.spec === 'helper' && !learned) || (m.spec === 'engineer' && !engLearned) || (m.spec === 'lumberjack' && !lumLearned) || (m.spec === 'miner' && !minLearned)}
                    title={!m.spec ? 'Скоро' : m.spec === 'helper' && !learned ? 'Сначала изучите «Помощники» в «Дереве мастерства»' : m.spec === 'engineer' && !engLearned ? 'Сначала изучите «Инженеры» в «Дереве мастерства»' : m.spec === 'lumberjack' && !lumLearned ? 'Сначала изучите «Лесорубы» в «Дереве мастерства»' : m.spec === 'miner' && !minLearned ? 'Сначала изучите «Шахтёры» в «Дереве мастерства»' : undefined}
                    onClick={() => {
                      setMenu(false);
                      setHiring(m.spec!);
                      setTab(m.spec!);
                    }}
                  >
                    {m.name}
                    {m.spec && <span className="hire-count"> ({(m.spec === 'helper' ? helpers : m.spec === 'engineer' ? engineers : m.spec === 'lumberjack' ? lumberjacks : m.spec === 'miner' ? miners : smiths)(s.workers).length})</span>}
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
      {hiring && <HireWindow s={s} role={hiring} onClose={() => setHiring(null)} />}
      {shown && <WorkerInfo key={shown.id} s={s} w={shown} onClose={() => setInfo(null)} />}
    </div>
  );
}
