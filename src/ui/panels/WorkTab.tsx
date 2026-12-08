// «Работа»: recipes to queue for the selected smith.

import { ITEMS, RECIPES, MASTERY_CRAFTS } from '../../game/data';
import { count, enqueue, hasInputs, hasRoom, pendingOutput, isMastered, storageCap, type GameState } from '../../game/state';
import { act, getSelected } from '../../game/store';
import { inputsText } from './common';

export function WorkTab({ s }: { s: GameState }) {
  const sel = getSelected();
  const w = sel === null ? undefined : s.workers.find((x) => x.id === sel);
  const player = s.workers.find((x) => x.isPlayer)!;
  const known = RECIPES.filter((r) => s.unlocked.includes(r.id));
  return (
    <>
      <h3>Задачи для: {w ? w.name : 'любого свободного'}</h3>
      <p className="muted">
        Кликните кузнеца на сцене или выберите его под сценой, затем добавляйте задачи в его очередь.
      </p>
      {known.map((r) => {
        const smith = w ?? player;
        const mastered = isMastered(s, smith, r);
        const practiced = (s.mastery[r.id] ?? 0) >= MASTERY_CRAFTS;
        const mode =
          r.level === 0
            ? 'плавка'
            : mastered
              ? practiced
                ? 'освоено: кует сам'
                : 'по навыку: кует сам'
              : !w
                ? 'зависит от кузнеца'
                : w.isPlayer
                  ? 'мини-игра'
                  : r.level > w.level
                    ? 'кует сам, риск брака'
                    : 'кует сам';
        const room = hasRoom(s, r);
        const pending = pendingOutput(s, r.output);
        return (
          <div key={r.id} className="card">
            <div className="card-head">
              <strong>{r.name}</strong>
              <span
                className={`tag ${mastered ? 'tag-ok' : ''}`}
                title={
                  mastered && !practiced && r.level > 0
                    ? `Уровень кузнеца ${smith.level} намного выше сложности ${r.level}: рецепт освоен без практики`
                    : undefined
                }
              >
                {mode}
              </span>
            </div>
            <div className="muted">
              {inputsText(r.inputs)}
              {r.level > 0 && ` · сложность ${r.level} · освоение ${Math.min(s.mastery[r.id] ?? 0, MASTERY_CRAFTS)}/${MASTERY_CRAFTS}`}
            </div>
            {!room && (
              <div className="muted warn">
                Нет места на складе: {ITEMS[r.output].name.toLowerCase()} {count(s, r.output)}
                {pending > 0 && ` + ${pending} в очереди`} из {storageCap(s, r.output)}. Постройте склад под этот
                ресурс во вкладке «Мастерская».
              </div>
            )}
            {room && !hasInputs(s, r) && (
              <div className="muted">Материалов на складе пока нет: задача подождёт в очереди, пока их не купят.</div>
            )}
            <div className="row">
              <button
                disabled={!room}
                onClick={() => act((g) => enqueue(g, r.id, false, sel))}
              >
                В очередь
              </button>
              {r.level > 0 && mastered && w?.isPlayer && (
                <button
                  disabled={!room}
                  title="Ковать вручную ради шанса на шедевр"
                  onClick={() => act((g) => enqueue(g, r.id, true, sel))}
                >
                  Вручную
                </button>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
