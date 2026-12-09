// «Информация о работнике»: opened by clicking a worker card. Large portrait with the name
// (the pencil renames), level and experience, wage, each stat with his average seconds per piece of
// each material (hover: «Кузнец придаёт форму слитку за N с.»), traits, what work he takes, and «Уволить».
// Laid out with fixed sizes, so nothing moves while it is open.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ITEMS, STAT_MAX } from '../game/data';
import { WALK_SPEED } from '../game/movement';
import {
  PICK_ORDERS, PICK_TEXT, TRAITS, WORK_MODES, WORK_TEXT, activity, fireWorker, setPickOrder, setWorkMode, materialTimes, renameWorker, statOf, walkFactor, xpForNext, type GameState, type StatId, type Worker,
} from '../game/state';
import { act, select } from '../game/store';
import { shirtOf } from '../scene3d/palette';
import { useEsc } from './escape';
import { TraitTile } from './HireWindow';
import { ITEM_ICONS } from './orderArt';
import { PixelIcon } from './PixelIcon';
import { smithFull } from './stationThumbs';
import { SPECIALTIES, STAT_ICONS, STAT_NAMES } from './workerIcons';

const sec = (x: number) => x.toFixed(1).replace('.', ',');

/** The tooltip line over a material's time, as in Ser's sample: «Кузнец придаёт форму слитку за 22 с.» */
const VERB: Record<Exclude<StatId, 'speed'>, string> = {
  smithing: 'Кузнец придаёт форму слитку за',
  carpentry: 'Столяр обрабатывает дерево за',
};

function Pips({ n }: { n: number }) {
  return (
    <span className="pips">
      {Array.from({ length: STAT_MAX }, (_, i) => (
        <i key={i} className={i < n ? 'on' : ''} />
      ))}
    </span>
  );
}

function StatRow({ s, w, st }: { s: GameState; w: Worker; st: StatId }) {
  const n = statOf(w, st);
  const head = (
    <span className="wi-stat-head has-tip" data-tip={`${STAT_NAMES[st]}: ${n} из ${STAT_MAX}`}>
      <PixelIcon icon={STAT_ICONS[st]} className="wi-stat-icon" />
      <Pips n={n} />
    </span>
  );
  if (st === 'speed') {
    const v = WALK_SPEED * walkFactor(w);
    return (
      <div className="wi-stat">
        {head}
        <span className="wi-val">
          {sec(v)} кл./с
          <span className="wi-tip">
            <strong>Скорость ходьбы</strong>
            Проходит {sec(v)} клетки в секунду: быстрее носит материалы и изделия.
          </span>
        </span>
      </div>
    );
  }
  // one entry per material (copper, bronze, wood): his average seconds per piece made of it
  const list = materialTimes(s, w, st);
  return (
    <div className="wi-stat">
      {head}
      {list.length === 0 && <span className="muted">пока нечего делать</span>}
      {list.map(({ item, avg }) => {
        const icon = ITEM_ICONS[item];
        return (
          <span key={item} className="wi-val">
            {icon && <PixelIcon icon={icon} className="wi-item" />}
            {sec(avg)} с
            <span className="wi-tip">
              <strong>{ITEMS[item].name}</strong>
              {VERB[st]} <b>{`${sec(avg)}\u00a0с.`}</b>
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
  const [ordering, setOrdering] = useState(false);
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
              <div className="wi-level">Уровень {w.level}</div>
              <div className="wi-xp" title="Опыт растёт с каждым изделием и чертежом">
                <span style={{ width: `${(w.xp / xpForNext(w.level)) * 100}%` }} />
                <em>
                  опыт {w.xp} / {xpForNext(w.level)}
                </em>
              </div>
            </div>
            <div className="wi-wage">
              Плата: {w.isPlayer ? <span className="muted">нет</span> : <span className="coin-num">{w.wage}</span>}
              <small>в день</small>
            </div>
          </div>

          <div className="wi-stats">
            {(['speed', 'smithing', 'carpentry'] as StatId[]).map((st) => (
              <StatRow key={st} s={s} w={w} st={st} />
            ))}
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
              <PixelIcon icon={spec.icon} className="wi-job-icon" />
              <div className="wi-job-text">
                <div>{WORK_TEXT[w.work ?? 'all']}</div>
                <button onClick={() => setPicking(!picking)} aria-expanded={picking}>
                  Изменить
                </button>
                {picking && (
                  <div className="wi-work-menu" role="menu">
                    {WORK_MODES.map((m) => (
                      <button
                        key={m}
                        role="menuitemradio"
                        aria-checked={(w.work ?? 'all') === m}
                        className={(w.work ?? 'all') === m ? 'active' : ''}
                        onClick={() => {
                          act((g) => setWorkMode(g, w.id, m));
                          setPicking(false);
                        }}
                      >
                        {WORK_TEXT[m]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {/* our own drop-down in the window's style, not the browser's select */}
            <div className="wi-order">
              Порядок создания:
              <div className="dd">
                <button className={`dd-btn${ordering ? ' open' : ''}`} onClick={() => setOrdering(!ordering)} aria-expanded={ordering}>
                  <span>{PICK_TEXT[w.pick ?? 'none']}</span>
                  <i className="dd-arrow" />
                </button>
                {ordering && (
                  <div className="dd-menu" role="listbox">
                    {PICK_ORDERS.map((p) => (
                      <button
                        key={p}
                        role="option"
                        aria-selected={(w.pick ?? 'none') === p}
                        className={(w.pick ?? 'none') === p ? 'active' : ''}
                        onClick={() => {
                          act((g) => setPickOrder(g, w.id, p));
                          setOrdering(false);
                        }}
                      >
                        {PICK_TEXT[p]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
  return host ? createPortal(card, host) : card;
}
