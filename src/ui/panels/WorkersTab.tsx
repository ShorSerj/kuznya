// «Работники»: every smith as a card (or a row in list view), in columns by the kind of work he
// takes; a click opens «Информация о работнике» (WorkerInfo.tsx). Only the shared queue exists so far, so the other columns stand greyed until work can
// be assigned. Footer: the day's wages for everyone and hiring. Sizes are fixed so nothing moves
// when you click.

import { useState } from 'react';
import { MAX_WORKERS, STAT_MAX, UPGRADES } from '../../game/data';
import { activity, buyUpgrade, statOf, totalWage, type GameState, type StatId, type Worker } from '../../game/state';
import { act, getSelected, select } from '../../game/store';
import { shirtOf } from '../../scene3d/palette';
import { PixelIcon } from '../PixelIcon';
import { WorkerInfo } from '../WorkerInfo';
import { smithPortrait } from '../stationThumbs';
import { SPECIALTIES, STAT_ICONS, STAT_NAMES, type Specialty } from '../workerIcons';

const APPRENTICE = UPGRADES.find((u) => u.id === 'apprentice')!;
const STATS: StatId[] = ['speed', 'smithing', 'carpentry'];

type View = 'grid' | 'list';

/** Columns by the work a smith takes; only the first one holds anyone yet. */
const COLUMNS: { id: string; name: string; soon?: string }[] = [
  { id: 'all', name: 'Все задачи: заказы и на продажу' },
  { id: 'orders', name: 'Только заказы торговцев', soon: 'Скоро: работник будет брать только задачи по заказам.' },
  { id: 'routes', name: 'Торговые маршруты', soon: 'Скоро: работник будет возить товар торговцам.' },
];

// the view outlives the window
let lastView: View = 'grid';

const specOf = (_w: Worker): Specialty => 'smith';

function Pips({ w, st }: { w: Worker; st: StatId }) {
  const n = statOf(w, st);
  return (
    <span className="wstat" title={`${STAT_NAMES[st]}: ${n} из ${STAT_MAX}`}>
      <PixelIcon icon={STAT_ICONS[st]} className="wstat-icon" />
      <span className="pips">
        {Array.from({ length: STAT_MAX }, (_, i) => (
          <i key={i} className={i < n ? 'on' : ''} />
        ))}
      </span>
    </span>
  );
}

function tipOf(s: GameState, w: Worker) {
  return `${w.name}${w.isPlayer ? ' (вы)' : ''}: ${activity(s, w)}. Клик — подробнее.`;
}

function Card({ s, w, onOpen }: { s: GameState; w: Worker; onOpen: () => void }) {
  const spec = SPECIALTIES[specOf(w)];
  return (
    <button
      className={`wcard${getSelected() === w.id ? ' selected' : ''}`}
      title={tipOf(s, w)}
      onClick={onOpen}
    >
      <span className="wcard-pic">
        <img src={smithPortrait(shirtOf(w.isPlayer))} alt="" draggable={false} />
      </span>
      <span className="wcard-lvl" title={`Уровень ${w.level}`}>{w.level}</span>
      <span className="wcard-spec" title={spec.name}>
        <PixelIcon icon={spec.icon} className="wcard-spec-icon" />
      </span>
      <span className="wcard-name">{w.name}</span>
      <span className="wcard-stats">
        {STATS.map((st) => (
          <Pips key={st} w={w} st={st} />
        ))}
      </span>
    </button>
  );
}

function Row({ s, w, onOpen }: { s: GameState; w: Worker; onOpen: () => void }) {
  return (
    <button className={`wrow${getSelected() === w.id ? ' selected' : ''}`} title={tipOf(s, w)} onClick={onOpen}>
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
            <Pips key={st} w={w} st={st} />
          ))}
        </span>
        <span className="wrow-act">{activity(s, w)}</span>
      </span>
    </button>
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
  const full = s.workers.length >= MAX_WORKERS;
  const poor = s.coins < APPRENTICE.cost;
  const hireTip = full
    ? `В кузне уже ${MAX_WORKERS} работника: больше места нет.`
    : `Нанять подмастерье за ${APPRENTICE.cost} монет. ${APPRENTICE.desc}${poor ? ` Не хватает ${APPRENTICE.cost - s.coins} мон.` : ''}`;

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
          const list = c.soon ? [] : s.workers;
          return (
            <section key={c.id} className={`wcol${c.soon ? ' soon' : ''}`} title={c.soon}>
              <h4>
                {c.name} <span className="muted">({list.length})</span>
              </h4>
              <div className={`wcol-body ${view}`}>
                {list.map((w) => (view === 'grid' ? <Card key={w.id} s={s} w={w} onOpen={() => open(w.id)} /> : <Row key={w.id} s={s} w={w} onOpen={() => open(w.id)} />))}
                {c.soon && <p className="wcol-soon">скоро</p>}
              </div>
            </section>
          );
        })}
      </div>

      <div className="workers-foot">
        <span className="workers-wage" title="Сколько кузня платит всем работникам в день">
          Плата (всего): <span className="coin-num">{totalWage(s.workers)}</span> в день
        </span>
        <span className="workers-btns">
          <button disabled title="Скоро">
            Настройки
          </button>
          <button
            className={`primary${poor && !full ? ' poor' : ''}`}
            disabled={full || poor}
            title={hireTip}
            onClick={() => act((g) => buyUpgrade(g, 'apprentice'))}
          >
            Нанять {!full && <span className="coin-num">{APPRENTICE.cost}</span>}
          </button>
        </span>
      </div>
      {shown && <WorkerInfo key={shown.id} s={s} w={shown} onClose={() => setInfo(null)} />}
    </div>
  );
}
