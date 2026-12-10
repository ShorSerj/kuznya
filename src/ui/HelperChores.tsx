// A helper's chores in his info card, laid out like a smith's work box (Ser: «по аналогии с кузнецами»):
// a line with what he does and «Изменить», which opens «Задачи помощника» with a card per chore.
// Unlike a smith's work, chores mix (Ser's sample: a role or a mix of tasks), so each card switches on its own.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CHORES, CHORE_NAMES, CHORE_TEXT, doesChore, setChore, type Worker } from '../game/state';
import { act } from '../game/store';
import { useEsc } from './escape';
import { PixelIcon } from './PixelIcon';
import { CHORE_ICONS } from './helperIcons';

export function HelperChores({ w }: { w: Worker }) {
  const [picking, setPicking] = useState(false);
  const on = CHORES.filter((c) => doesChore(w, c));
  return (
    <div className="wi-job">
      <div className="wi-job-what">
        <span className="wi-chore-icons">
          {on.length === 0 ? <span className="wi-job-icon" /> : on.map((c) => <PixelIcon key={c} icon={CHORE_ICONS[c]} className="wi-job-icon" />)}
        </span>
        <div className="wi-job-text">
          <div>{on.length === 0 ? 'Без задач: отдыхает' : on.map((c) => CHORE_NAMES[c]).join(', ')}</div>
          <button onClick={() => setPicking(true)}>Изменить</button>
        </div>
      </div>
      {picking && <ChoreWindow w={w} onClose={() => setPicking(false)} />}
    </div>
  );
}

function ChoreWindow({ w, onClose }: { w: Worker; onClose: () => void }) {
  useEsc(onClose);
  const host = document.querySelector('.stage');
  const card = (
    <div className="window window-tasktype window-chores" role="dialog" aria-label="Задачи помощника">
      <div className="window-head">
        <h2>Задачи помощника</h2>
        <button className="small ghost" onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="tt tt-3">
        {CHORES.map((c) => {
          const on = doesChore(w, c);
          return (
            <div key={c} className="tt-card has-tip" data-tip={CHORE_TEXT[c]}>
              <span className="tt-ring">
                <PixelIcon icon={CHORE_ICONS[c]} className="tt-icon" />
              </span>
              <span className="tt-name">{CHORE_NAMES[c]}</span>
              <button className={on ? 'tt-on' : ''} onClick={() => act((g) => setChore(g, w.id, c, !on))}>
                {on ? '✓ Выполняет' : 'Поручить'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
  return host ? createPortal(card, host) : card;
}
