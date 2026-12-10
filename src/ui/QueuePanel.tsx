// Job queues in the «Работа» window. By default there is one shared queue
// that the first free smith takes from; with assigning on, pick a smith
// (here or by clicking him on the scene) and work goes to his own queue.

import { RECIPE_BY_ID } from '../game/data';
import {
  activity,
  cancelJob,
  hasInputs,
  jobStation,
  moveJob,
  queueOf,
  reassignJob,
  stepTime,
  type GameState,
  type Job,
  smiths,
} from '../game/state';
import { act, getSelected, isAssigning, select } from '../game/store';

function jobName(j: Job) {
  return RECIPE_BY_ID[j.recipeId].name + (j.manual ? ' (вручную)' : '');
}

/** Smith picker, shown only when work is assigned to particular smiths. */
export function SmithChips({ s }: { s: GameState }) {
  const sel = getSelected();
  return (
    <div className="chips">
      {smiths(s.workers).map((x) => {
        const n = queueOf(s, x.id).length + (x.jobId !== null ? 1 : 0);
        return (
          <button
            key={x.id}
            className={`chip ${sel === x.id ? 'active' : ''} ${x.state === 'idle' ? 'chip-idle' : ''}`}
            onClick={() => select(x.id)}
            title={`${x.name}: ${activity(s, x)}`}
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
        Любой свободный <span className="muted">· задач: {queueOf(s, null).length}</span>
      </button>
    </div>
  );
}

export function QueuePanel({ s }: { s: GameState }) {
  const assigning = isAssigning();
  // helpers have no queue of their own: with one selected, work goes to anyone
  const picked = assigning ? getSelected() : null;
  const sel = s.workers.some((x) => x.id === picked && (x.role ?? 'smith') === 'smith') ? picked : null;
  const w = sel === null ? undefined : s.workers.find((x) => x.id === sel);
  // shared mode lists every waiting job, so ones assigned earlier are not lost from view
  const queue = assigning ? queueOf(s, sel) : s.jobs.filter((j) => j.workerId === null);
  const busy = assigning ? (w ? [w] : []) : s.workers;
  const nameOf = (id: number | null) => s.workers.find((x) => x.id === id)?.name;

  return (
    <div className="queue-list">
      {busy.map((x) => {
        const current = s.jobs.find((j) => j.id === x.jobId);
        return (
          <div key={x.id} className="queue-row">
            <span>
              <b>{x.name}</b> <span className="muted">· ковка {x.level} · {activity(s, x)}</span>
            </span>
            {current && <CurrentJob s={s} job={current} />}
          </div>
        );
      })}
      {queue.length === 0 && (
        <p className="muted">
          {w
            ? `Очередь пуста. Добавьте задачи выше${s.workers.length > 1 ? ' или кликните другого кузнеца на сцене' : ''}.`
            : assigning
              ? 'Общая очередь пуста. Её берёт тот, у кого кончилась своя.'
              : 'Очередь пуста. Добавьте задачи выше.'}
        </p>
      )}
      {queue.map((j, i) => {
        const same = queue.filter((x) => x.assignee === j.assignee);
        const k = same.indexOf(j);
        return (
          <div key={j.id} className="queue-row">
            <span>
              <span className="muted">{i + 1}.</span> {jobName(j)}
              {!assigning && j.assignee !== null && <span className="muted"> · {nameOf(j.assignee)}</span>}
              {!hasInputs(s, RECIPE_BY_ID[j.recipeId]) && <span className="muted warn"> · нет материалов</span>}
            </span>
            <span className="row tight">
              <button className="small" disabled={k === 0} title="Выше" onClick={() => act((g) => moveJob(g, j.id, -1))}>
                ↑
              </button>
              <button
                className="small"
                disabled={k === same.length - 1}
                title="Ниже"
                onClick={() => act((g) => moveJob(g, j.id, 1))}
              >
                ↓
              </button>
              {assigning && !j.manual && (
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
                  {smiths(s.workers)
                    .filter((x) => x.id !== sel)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  {sel !== null && <option value="any">Любому свободному</option>}
                </select>
              )}
              <button className="small" title="Отменить" onClick={() => act((g) => cancelJob(g, j.id))}>
                ✕
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function CurrentJob({ s, job }: { s: GameState; job: Job }) {
  const r = RECIPE_BY_ID[job.recipeId];
  const f =
    job.stepIndex >= r.steps.length
      ? 1
      : job.stepIndex / r.steps.length + Math.min(1, job.progress / stepTime(s, r, job.stepIndex, s.workers.find((w) => w.id === job.workerId), jobStation(s, job))) / r.steps.length;
  return (
    <span className="current">
      {jobName(job)}
      <span className="progress">
        <span style={{ width: `${Math.round(f * 100)}%` }} />
      </span>
    </span>
  );
}
