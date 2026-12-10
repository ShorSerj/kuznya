// A helper's chores in his info card (Ser's sample: each helper gets a role or a mix of tasks):
// one row per chore with its picture, name and line, and a switch to take it on or drop it.

import { CHORES, CHORE_NAMES, CHORE_TEXT, doesChore, setChore, type Worker } from '../game/state';
import { act } from '../game/store';
import { PixelIcon } from './PixelIcon';
import { CHORE_ICONS } from './helperIcons';

export function HelperChores({ w }: { w: Worker }) {
  return (
    <div className="wi-job wi-chores">
      <div className="wi-chores-head">Задачи помощника:</div>
      {CHORES.map((c) => {
        const on = doesChore(w, c);
        return (
          <button
            key={c}
            className={`wi-chore has-tip${on ? ' on' : ''}`}
            data-tip={on ? 'Выполняет. Клик — снять задачу' : 'Не выполняет. Клик — поручить'}
            aria-pressed={on}
            onClick={() => act((g) => setChore(g, w.id, c, !on))}
          >
            <span className="wi-chore-box">{on ? '✓' : ''}</span>
            <PixelIcon icon={CHORE_ICONS[c]} className="wi-chore-icon" />
            <span className="wi-chore-text">
              <b>{CHORE_NAMES[c]}</b>
              <small>{CHORE_TEXT[c]}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
