// «Изменить тип задачи» (Ser's sample, word for word): four cards, one per kind of work a smith takes, with a round picture,
// the name and «Выбрать» / «Выбрано». «Торговые маршруты» is shown but greyed until it exists.
// «Все задачи» is not in the sample: a smith gets it only by dragging his card to that column.

import { createPortal } from 'react-dom';
import { setWorkMode, type WorkMode, type Worker } from '../game/state';
import { act } from '../game/store';
import { useEsc } from './escape';
import { PixelIcon } from './PixelIcon';
import { WORK_ICONS } from './workerIcons';

export const TASK_TYPES: { id: WorkMode | 'routes'; name: string; soon?: string }[] = [
  { id: 'orders', name: 'Изготовление предметов для торговцев' },
  { id: 'stock', name: 'Изготовление предметов для стоек' },
  { id: 'research', name: 'Разработка' },
  { id: 'routes', name: 'Торговые маршруты', soon: 'Скоро: работник будет возить товар торговцам' },
];

export function TaskTypeWindow({ w, onClose }: { w: Worker; onClose: () => void }) {
  useEsc(onClose);
  const host = document.querySelector('.stage');
  const cur = w.work ?? 'all';
  const card = (
    <div className="window window-tasktype" role="dialog" aria-label="Изменить тип задачи">
      <div className="window-head">
        <h2>Изменить тип задачи</h2>
        <button className="small ghost" onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="tt">
        {TASK_TYPES.map((t) => (
          <div key={t.id} className={`tt-card${t.soon ? ' soon' : ''}`}>
            <span className="tt-ring">
              <PixelIcon icon={WORK_ICONS[t.id]} className="tt-icon" />
            </span>
            <span className="tt-name">{t.name}</span>
            {cur === t.id ? (
              <span className="tt-chosen">Выбрано</span>
            ) : t.soon ? (
              <button disabled className="has-tip" data-tip={t.soon}>
                Выбрать
              </button>
            ) : (
              <button
                onClick={() => {
                  act((g) => setWorkMode(g, w.id, t.id as WorkMode));
                  onClose();
                }}
              >
                Выбрать
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
  return host ? createPortal(card, host) : card;
}
