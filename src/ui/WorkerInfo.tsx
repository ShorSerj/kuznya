// «Информация о работнике»: opened by clicking a worker card. Large portrait with the name
// (the pencil renames), level and experience, wage, each stat with the seconds he spends per piece
// (hover a piece for the full line), traits (later), what work he takes, and «Уволить».
// Laid out with fixed sizes, so nothing moves while it is open.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ITEMS, RECIPES, STAT_MAX } from '../game/data';
import { WALK_SPEED } from '../game/movement';
import {
  activity, fireWorker, renameWorker, statOf, statTime, walkFactor, xpForNext, type GameState, type StatId, type Worker,
} from '../game/state';
import { act, select } from '../game/store';
import { shirtOf } from '../scene3d/palette';
import { useEsc } from './escape';
import { ITEM_ICONS } from './orderArt';
import { PixelIcon } from './PixelIcon';
import { smithFull } from './stationThumbs';
import { SPECIALTIES, STAT_ICONS, STAT_NAMES } from './workerIcons';

const sec = (x: number) => x.toFixed(1).replace('.', ',');

/** What the smith does with a piece at the stations of this stat, for the tooltip. */
const VERB: Record<Exclude<StatId, 'speed'>, string> = {
  smithing: 'у горна и наковальни',
  carpentry: 'за верстаком',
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
    <span className="wi-stat-head" title={`${STAT_NAMES[st]}: ${n} из ${STAT_MAX}`}>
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
  // every known product whose making uses this stat, with his seconds per piece
  const list = RECIPES.filter((r) => r.output !== null && s.unlocked.includes(r.id))
    .map((r) => ({ r, t: statTime(s, w, r, st) }))
    .filter((x) => x.t > 0);
  return (
    <div className="wi-stat">
      {head}
      {list.length === 0 && <span className="muted">пока нечего делать</span>}
      {list.map(({ r, t }) => {
        const icon = ITEM_ICONS[r.output!];
        return (
          <span key={r.id} className="wi-val">
            {icon && <PixelIcon icon={icon} className="wi-item" />}
            {sec(t)} с
            <span className="wi-tip">
              <strong>{ITEMS[r.output!].name}</strong>
              Работает {VERB[st]} над одним изделием <b>{sec(t)} с</b>.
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
            <span className="wi-spec" title={spec.name}>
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
            <h4>Особенности</h4>
            <p className="muted">Черты характера появятся позже: у новых работников будут сильные и слабые стороны.</p>
          </div>

          <div className="wi-job">
            <div className="wi-job-what">
              <PixelIcon icon={spec.icon} className="wi-job-icon" />
              <div>
                <div>Берёт любые задачи: по заказам торговцев и на продажу</div>
                <button disabled title="Скоро: можно будет оставить ему только заказы">
                  Изменить
                </button>
              </div>
            </div>
            <label className="wi-order">
              Порядок создания:
              <select disabled title="Скоро">
                <option>Нет предпочтений</option>
              </select>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
  return host ? createPortal(card, host) : card;
}
