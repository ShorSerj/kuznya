// Window of a bloomery, opened by clicking it on the scene (top right, like the smelter's).
// The bloomery is easily mistaken for the forge, so it says what it is, what it needs and what comes next,
// and holds the button that puts a bloom in the queue.

import { ITEMS, RECIPE_BY_ID } from '../game/data';
import { count, enqueue, hasMaterials, hasRoom, stationName, type GameState } from '../game/state';
import { act, openStore } from '../game/store';

export function BloomeryWindow({ s, uid }: { s: GameState; uid: number }) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return null;
  const r = RECIPE_BY_ID.iron_bloom;
  const bar = RECIPE_BY_ID.iron_bar;
  const room = hasRoom(s, r);
  const enough = hasMaterials(s, r);
  const need = (Object.entries(r.inputs) as [keyof typeof ITEMS, number][])
    .map(([it, n]) => `${n} ${ITEMS[it].name.toLowerCase()} (есть ${count(s, it)})`)
    .join(' и ');
  const why = !enough ? 'не хватает руды или угля: купите у торговца или добудьте в шахте' : !room ? 'нет места под крицу: поставьте склад слитков' : null;
  return (
    <div className="window window-chest" role="dialog" aria-label={stationName(st)}>
      <div className="window-head">
        <h2>{stationName(st)}</h2>
        <button className="small ghost" onClick={() => openStore(null)} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="window-body">
        <p className="muted">
          Это не горн, где греют заготовки перед ковкой: в глиняной шахте железо не плавится, а собирается губчатой крицей со шлаком.
        </p>
        <p>
          <strong>Что нужно:</strong> {need}. Плавка идёт {r.steps[0].time} с.
        </p>
        <div className="row">
          <button disabled={!!why} onClick={() => act((g) => enqueue(g, r.id))}>
            Выплавить крицу
          </button>
          {why && <span className="muted warn short">{why}</span>}
        </div>
        <p className="muted">
          Крица: {count(s, 'iron_bloom')} шт. Дальше её греют в горне и проковывают на наковальне в железные прутья
          {s.unlocked.includes(bar.id) ? ' (задача «Железный прут» в «Работе»).' : ': изучите «Железо» в «Дереве мастерства».'}
        </p>
      </div>
    </div>
  );
}
