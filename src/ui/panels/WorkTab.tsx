// «Работа»: recipes to queue for the selected smith.

import { MINIGAMES, ITEMS, RECIPES, MASTERY_CRAFTS, STATION_DEFS, type ItemId } from '../../game/data';
import { count, enqueue, freeStock, hasMaterials, hasRoom, hasStations, ideasWord, isGood, pendingOutput, isMastered, storageCap, type GameState } from '../../game/state';
import { act, getSelected, isAssigning } from '../../game/store';
import { inputsText } from './common';
import { ProcessButton } from '../ProcessCard';

export function WorkTab({ s }: { s: GameState }) {
  const assigning = isAssigning();
  // without assigning, every task goes to the shared queue
  // helpers have no queue of their own: with one selected, work goes to anyone
  const picked = assigning ? getSelected() : null;
  const sel = s.workers.some((x) => x.id === picked && (x.role ?? 'smith') === 'smith') ? picked : null;
  const w = sel === null ? undefined : s.workers.find((x) => x.id === sel);
  const player = s.workers.find((x) => x.isPlayer)!;
  const known = RECIPES.filter((r) => s.unlocked.includes(r.id));
  return (
    <>
      {assigning ? (
        <>
          <h3>Задачи для: {w ? w.name : 'любого свободного'}</h3>
          <p className="muted">
            Кликните кузнеца на сцене или выберите его выше, затем добавляйте задачи в его очередь.
          </p>
        </>
      ) : (
        <p className="muted">Задачи встают в общую очередь, их берёт первый свободный кузнец.</p>
      )}
      {known.map((r) => {
        const smith = w ?? player;
        const mastered = isMastered(s, smith, r);
        const practiced = (s.mastery[r.id] ?? 0) >= MASTERY_CRAFTS;
        const mode =
          r.output === null
            ? `+${r.ideas} ${ideasWord(r.ideas ?? 0)}`
            : r.level === 0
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
        const pending = r.output === null ? 0 : pendingOutput(s, r.output);
        const enough = hasMaterials(s, r);
        const stations = hasStations(s, r);
        const lacking = r.steps.find((st) => !st.optional && !s.stations.some((x) => x.kind === st.station));
        const short = (Object.entries(r.inputs) as [ItemId, number][])
          .filter(([it, n]) => freeStock(s, it) < n)
          .map(([it, n]) => `${ITEMS[it].name.toLowerCase()} ${Math.max(0, freeStock(s, it))} из ${n}`)
          .join(', ');
        return (
          <div key={r.id} className="card">
            <div className="card-head">
              <span>
                <strong>{r.name}</strong>
                <ProcessButton s={s} recipeId={r.id} />
              </span>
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
              {r.output === null ? `чертёжный стол · ${r.steps[0].time} с работы` : inputsText(r.inputs)}
              {r.output !== null && r.level === 0 && ` · ${STATION_DEFS[r.steps[0].station].name.toLowerCase()}`}
              {r.level > 0 && ` · сложность ${r.level} · освоение ${Math.min(s.mastery[r.id] ?? 0, MASTERY_CRAFTS)}/${MASTERY_CRAFTS}`}
            </div>
            {!stations && lacking && (
              <div className="muted warn">
                Нужен {STATION_DEFS[lacking.station].name.toLowerCase()}: постройте его во вкладке «Мастерская».
              </div>
            )}
            {!room && r.output !== null && isGood(r.output) && (
              <div className="muted warn">
                Сундуки полны (с учётом очереди): продайте изделия или поставьте ещё сундук во вкладке «Мастерская».
              </div>
            )}
            {!room && r.output !== null && !isGood(r.output) && (
              <div className="muted warn">
                Нет места на складе: {ITEMS[r.output].name.toLowerCase()} {count(s, r.output)}
                {pending > 0 && ` + ${pending} в очереди`} из {storageCap(s, r.output)}. Постройте склад под этот
                ресурс во вкладке «Мастерская».
              </div>
            )}
            <div className="row">
              <button
                disabled={!room || !enough || !stations}
                onClick={() => act((g) => enqueue(g, r.id, false, sel))}
              >
                В очередь
              </button>
              {MINIGAMES && r.level > 0 && mastered && (assigning ? w?.isPlayer : true) && (
                <button
                  disabled={!room || !enough || !stations}
                  title="Ковать вручную ради шанса на шедевр"
                  onClick={() => act((g) => enqueue(g, r.id, true, sel))}
                >
                  Вручную
                </button>
              )}
              {/* beside the buttons, so the list never jumps when it shows up */}
              {room && !enough && (
                <span className="muted warn short" title="С учётом задач, уже стоящих в очереди. Купите материалы на складе.">
                  не хватает: {short}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
