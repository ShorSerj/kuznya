// Personal job queues, shown under the scene so they are always in view.
// Pick a smith (here or by clicking him on the scene), then add work
// from the «Работа» tab: it goes to that smith's queue.

import { RECIPE_BY_ID } from '../game/data';
import {
  cancelJob,
  moveJob,
  queueOf,
  reassignJob,
  stepTime,
  type GameState,
  type Job,
  type Worker,
} from '../game/state';
import { act, getSelected, select } from '../game/store';

const STATE_TEXT: Record<Worker['state'], string> = {
  idle: 'без дела',
  walking: 'идёт',
  waiting: 'ждёт свободное место',
  working: 'работает',
  minigame: 'ждёт вас',
};

function jobName(j: Job) {
  return RECIPE_BY_ID[j.recipeId].name + (j.manual ? ' (вручную)' : '');
}

export function QueuePanel({ s }: { s: GameState }) {
  const sel = getSelected();
  const w = sel === null ? undefined : s.workers.find((x) => x.id === sel);
  const queue = queueOf(s, sel);
  const current = w && s.jobs.find((j) => j.id === w.jobId);
  const shared = queueOf(s, null).length;

  return (
    <div className="queues">
      <div className="chips">
        {s.workers.map((x) => {
          const n = queueOf(s, x.id).length + (x.jobId !== null ? 1 : 0);
          return (
            <button
              key={x.id}
              className={`chip ${sel === x.id ? 'active' : ''} ${x.state === 'idle' ? 'chip-idle' : ''}`}
              onClick={() => select(x.id)}
              title={`${x.name}: ${STATE_TEXT[x.state]}`}
            >
              {x.name} <span className="muted">· задач: {n}</span>
            </button>
          );
        })}
        <button
          className={`chip ${sel === null ? 'active' : ''}`}
          onClick={() => select(null)}
          title="Задачи, которые берёт первый освободившийся кузнец"
        >
          Любой свободный <span className="muted">· задач: {shared}</span>
        </button>
      </div>

      <div className="queue-list">
        {w && (
          <div className="queue-row">
            <span>
              <b>{w.name}</b> <span className="muted">· ковка {w.level} · {STATE_TEXT[w.state]}</span>
            </span>
            {current && <CurrentJob s={s} job={current} />}
          </div>
        )}
        {queue.length === 0 && (
          <p className="muted">
            {w
              ? `Очередь пуста. Добавьте задачи во вкладке «Работа»${s.workers.length > 1 ? ' или кликните другого кузнеца на сцене' : ''}.`
              : 'Общая очередь пуста. Её берёт тот, у кого кончилась своя.'}
          </p>
        )}
        {queue.map((j, i) => (
          <div key={j.id} className="queue-row">
            <span>
              <span className="muted">{i + 1}.</span> {jobName(j)}
            </span>
            <span className="row tight">
              <button className="small" disabled={i === 0} title="Выше" onClick={() => act((g) => moveJob(g, j.id, -1))}>
                ↑
              </button>
              <button
                className="small"
                disabled={i === queue.length - 1}
                title="Ниже"
                onClick={() => act((g) => moveJob(g, j.id, 1))}
              >
                ↓
              </button>
              {!j.manual && (
                <select
                  className="small"
                  value=""
                  title="Передать другому"
                  onChange={(e) =>
                    act((g) => reassignJob(g, j.id, e.target.value === 'any' ? null : Number(e.target.value)))
                  }
                >
                  <option value="" disabled>
                    Передать…
                  </option>
                  {s.workers
                    .filter((x) => x.id !== sel)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  {sel !== null && <option value="any">Любому свободному</option>}
                </select>
              )}
              <button className="small" title="Отменить, материалы вернутся" onClick={() => act((g) => cancelJob(g, j.id))}>
                ✕
              </button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CurrentJob({ s, job }: { s: GameState; job: Job }) {
  const r = RECIPE_BY_ID[job.recipeId];
  const f = job.stepIndex / r.steps.length + Math.min(1, job.progress / stepTime(s, r, job.stepIndex)) / r.steps.length;
  return (
    <span className="current">
      {jobName(job)}
      <span className="progress">
        <span style={{ width: `${Math.round(f * 100)}%` }} />
      </span>
    </span>
  );
}
