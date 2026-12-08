// «Развитие»: blueprints, upgrades, smith skills.

import { RECIPES, RECIPE_BY_ID, UPGRADES } from '../../game/data';
import { buyUpgrade, canUnlock, count, unlock, xpForNext, type GameState } from '../../game/state';
import { act, select } from '../../game/store';
import { inputsText } from './common';

export function GrowTab({ s }: { s: GameState }) {
  const locked = RECIPES.filter((r) => !s.unlocked.includes(r.id));
  return (
    <>
      <h3>Кузнецы</h3>
      {s.workers.map((w) => (
        <div key={w.id} className="queue-row clickable" onClick={() => select(w.id)}>
          <span>
            {w.name} <span className="muted">· ковка {w.level}</span>
          </span>
          <span className="muted">
            опыт {w.xp}/{xpForNext(w.level)}
          </span>
        </div>
      ))}

      <h3>Улучшения</h3>
      {UPGRADES.map((u) => {
        const owned = u.id !== 'apprentice' && s.upgrades.includes(u.id);
        const full = u.id === 'apprentice' && s.workers.length >= 3;
        return (
          <div key={u.id} className="card">
            <div className="card-head">
              <strong>{u.name}</strong>
              <span className="tag">{owned ? 'есть' : `${u.cost} мон.`}</span>
            </div>
            <div className="muted">{u.desc}</div>
            {!owned && (
              <button
                disabled={s.coins < u.cost || full}
                onClick={() => act((g) => buyUpgrade(g, u.id))}
              >
                {full ? 'Мест нет' : 'Купить'}
              </button>
            )}
          </div>
        );
      })}

      <h3>Древо развития</h3>
      {locked.length === 0 && <p className="muted">Все чертежи прототипа открыты.</p>}
      {locked.map((r) => {
        const why = r.requires && !s.upgrades.includes(r.requires)
          ? `нужны ${UPGRADES.find((u) => u.id === r.requires)!.name.toLowerCase()}`
          : r.after && !s.unlocked.includes(r.after)
            ? `сначала «${RECIPE_BY_ID[r.after].name}»`
            : null;
        return (
          <div key={r.id} className="card">
            <div className="card-head">
              <strong>{r.name}</strong>
              <span className="tag">{r.unlockCost} знаний</span>
            </div>
            <div className="muted">{why ?? inputsText(r.inputs)}</div>
            <button disabled={!canUnlock(s, r)} onClick={() => act((g) => unlock(g, r.id))}>
              Изучить
            </button>
          </div>
        );
      })}
      <p className="muted">
        Медь на складе: {count(s, 'copper_ingot')} слитк. Знания дают первые изделия и выполненные заказы.
      </p>
    </>
  );
}

