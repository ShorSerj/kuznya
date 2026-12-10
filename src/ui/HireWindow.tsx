// «Нанять кузнеца» / «Нанять помощника» / «Нанять инженера» / «Нанять лесоруба»: three people asking for work, each as a card with his traits (green frame a
// strength, red a weakness, hover for the line), his wage and a button with his price. A hired
// slot stands empty until the next day or «Обновить». Under the window a legend of the stats.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { HIRE_REFRESH_COST } from '../game/data';
import { NO_SEAT_TEXT, TRAITS, candidatesOf, fullText, hireSlots, hireBlocker, hireCandidate, noSeatForHire, refreshCandidates, roleFull, type GameState, type Role, type TraitId } from '../game/state';
import { act } from '../game/store';
import { useEsc } from './escape';
import { PixelIcon } from './PixelIcon';
import { TRAIT_ICONS } from './traitIcons';
import { WorkerCard } from './WorkerCard';
import { STAT_ICONS } from './workerIcons';

/** A trait's tile. Its line shows at once on hover (our own tooltip: the browser's waits and drops
 * out when the window redraws every tick); `tip={false}` where the line is printed beside it. */
export function TraitTile({ t, tip = true }: { t: TraitId; tip?: boolean }) {
  const d = TRAITS[t];
  return (
    <span className={`trait ${d.good ? 'good' : 'bad'}`} aria-label={d.text}>
      <PixelIcon icon={TRAIT_ICONS[t]} className="trait-icon" />
      {tip && <span className="trait-tip">{d.text}</span>}
    </span>
  );
}

const LEGEND = {
  smith: [
    { st: 'speed', name: 'Скорость ходьбы', text: 'как быстро он носит материалы и изделия.' },
    { st: 'smithing', name: 'Кузнечное дело', text: 'время работы у горна и на наковальне.' },
    { st: 'carpentry', name: 'Столярное дело', text: 'время работы за верстаком.' },
  ],
  engineer: [
    { st: 'speed', name: 'Скорость ходьбы', text: 'как быстро он ходит к чертёжному столу.' },
    { st: 'research', name: 'Исследование', text: 'сколько идей в день он создаёт.' },
    { st: 'coop', name: 'Сотрудничество', text: 'бонус к идеям, когда работают другие инженеры.' },
  ],
  lumberjack: [
    { st: 'speed', name: 'Скорость ходьбы', text: 'как быстро он ходит между деревьями, козлами и телегой.' },
    { st: 'chop', name: 'Рубка', text: 'сколько ударов топора на дерево и на полено.' },
    { st: 'saw', name: 'Распил', text: 'сколько секунд он пилит бревно.' },
    { st: 'stamina', name: 'Выносливость', text: 'сколько он работает, прежде чем ляжет спать.' },
  ],
  miner: [
    { st: 'speed', name: 'Скорость ходьбы', text: 'как быстро он ходит между жилами, дробильным камнем и вагонеткой.' },
    { st: 'dig', name: 'Добыча', text: 'сколько ударов кайлы на жилу.' },
    { st: 'crush', name: 'Дробление', text: 'сколько секунд он дробит породу.' },
    { st: 'stamina', name: 'Выносливость', text: 'сколько он работает, прежде чем ляжет спать.' },
  ],
  helper: [
    { st: 'speed', name: 'Скорость ходьбы', text: 'как быстро он носит материалы и изделия.' },
    { st: 'bag', name: 'Размер сумки', text: 'сколько штук он уносит за одну ходку.' },
  ],
} as const;

export function HireWindow({ s, role = 'smith', onClose }: { s: GameState; role?: Role; onClose: () => void }) {
  const title = role === 'miner' ? 'Нанять шахтёра' : role === 'lumberjack' ? 'Нанять лесоруба' : role === 'helper' ? 'Нанять помощника' : role === 'engineer' ? 'Нанять инженера' : 'Нанять кузнеца';
  const [warn, setWarn] = useState(false);
  // Esc closes the warning first, then the window
  useEsc(() => (warn ? setWarn(false) : onClose()));
  const host = document.querySelector('.stage');
  const full = roleFull(s, role);
  const win = (
    <div className="hire-layer">
      <div className="window window-hire" role="dialog" aria-label={title}>
        <div className="window-head">
          <h2>{title}</h2>
          <button className="small ghost" onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
            ×
          </button>
        </div>
        <div className="hire-body">
          <div className="hire-slots">
            {Array.from({ length: hireSlots(s) }, (_, i) => candidatesOf(s, role)[i]).map((c, i) => {
              if (!c) {
                return (
                  <div key={i} className="hire-slot">
                    <div className="wcard empty" title="Здесь кто-нибудь появится завтра или после «Обновить»" />
                  </div>
                );
              }
              // no free seat: the button still answers, with Ser's «Предупреждение» (his sample)
              const noSeat = !full && role !== 'lumberjack' && role !== 'miner' && noSeatForHire(s);
              const why = noSeat ? null : hireBlocker(s, i, role);
              return (
                <div key={i} className="hire-slot">
                  <WorkerCard p={c} />
                  <div className="hire-traits">
                    {c.traits.map((t) => (
                      <TraitTile key={t} t={t} />
                    ))}
                  </div>
                  <div className="hire-wage">
                    Плата: <span className="coin-num">{c.wage}</span> <small>в день</small>
                  </div>
                  <button
                    className={`hire-price has-tip${!full && s.coins < c.price ? ' poor' : ''}`}
                    disabled={why !== null}
                    data-tip={noSeat ? NO_SEAT_TEXT : (why ?? `Нанять ${c.name} за ${c.price} монет`)}
                    onClick={() => (noSeat ? setWarn(true) : act((g) => hireCandidate(g, i, role)))}
                  >
                    <span className="coin-num">{c.price}</span>
                  </button>
                </div>
              );
            })}
          </div>
          {full && <p className="hire-full">{fullText(role)}</p>}
          <div className="hire-refresh">
            <span>Обновить</span>
            <button
              disabled={s.coins < HIRE_REFRESH_COST}
              title="Позвать трёх новых людей"
              onClick={() => act((g) => refreshCandidates(g, Math.random, role))}
            >
              <span className="coin-num">{HIRE_REFRESH_COST}</span>
            </button>
          </div>
        </div>
      </div>
      {warn && (
        <div className="warn-layer" onClick={() => setWarn(false)}>
          <div className="window warn-window" role="alertdialog" aria-label="Предупреждение" onClick={(e) => e.stopPropagation()}>
            <div className="window-head">
              <h2>Предупреждение</h2>
              <button className="small ghost" onClick={() => setWarn(false)} title="Закрыть (Esc)" aria-label="Закрыть">
                ×
              </button>
            </div>
            <p className="warn-text">{NO_SEAT_TEXT}</p>
          </div>
        </div>
      )}
      <div className="hire-legend">
        {LEGEND[role].map((l) => (
          <div key={l.st}>
            <PixelIcon icon={STAT_ICONS[l.st]} className="hire-legend-icon" />
            <b>{l.name}</b> — {l.text}
          </div>
        ))}
      </div>
    </div>
  );
  return host ? createPortal(win, host) : win;
}
