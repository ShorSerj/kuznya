// «Мастерская» in the forest: only what belongs to the clearing (Ser: no walls or forge equipment here).
// Tiles for the pieces a woodcutter's camp can have, with the price; a click starts placing it on the clearing
// (Q/E turn it), «Переставить» moves a piece, «Разобрать» takes one down for part of the price back.

import { FOREST_DEFS, FOREST_KINDS, sizeOf, type ForestKind } from '../../game/forestMap';
import { REFUND } from '../../game/data';
import { forestBuyBlocker, forestRemoveBlocker, itemsOf, removeForest, type GameState } from '../../game/state';
import { act, getMode, setMode } from '../../game/store';
import { forestThumb } from '../stationThumbs';

const SOLD = FOREST_KINDS.filter((k) => FOREST_DEFS[k].price > 0);
/** Greyed «скоро», as in Ser's sample. */
const SOON = ['Ящик для дров', 'Походная кухня'];

export function ForestShop({ s }: { s: GameState }) {
  const mode = getMode();
  const forestMode = mode?.type === 'forest' ? mode : null;
  const moving = forestMode?.kind === 'move';
  const dropping = forestMode?.kind === 'remove';
  const chosen = forestMode && forestMode.kind !== 'move' && forestMode.kind !== 'remove' ? forestMode.kind : null;

  const tile = (kind: ForestKind) => {
    const d = FOREST_DEFS[kind];
    const why = forestBuyBlocker(s, kind);
    const have = itemsOf(s).filter((i) => i.kind === kind).length;
    return (
      <button
        key={kind}
        className={`shop-tile has-tip${why ? ' poor' : ''}${chosen === kind ? ' chosen' : ''}`}
        aria-disabled={!!why}
        aria-pressed={chosen === kind}
        data-tip={`${d.name}: ${d.desc} Есть: ${have}.${why ? ` ${why}` : ''}`}
        onClick={() => {
          if (why) return;
          setMode(chosen === kind ? null : { type: 'forest', kind });
        }}
      >
        <img src={forestThumb(kind)} alt="" draggable={false} />
        <span className="shop-price">{d.price}</span>
      </button>
    );
  };

  return (
    <div className="shop">
      <div className="shop-hint">
        {chosen ? (
          <div className="shop-chosen">
            <div className="shop-chosen-pic">
              <img src={forestThumb(chosen)} alt="" draggable={false} />
              <span className="shop-size">
                {sizeOf(chosen).w}×{sizeOf(chosen).h}
              </span>
            </div>
            <div className="shop-chosen-text">
              <strong>{FOREST_DEFS[chosen].name}</strong>
              <span className="shop-chosen-price">{FOREST_DEFS[chosen].price}</span>
            </div>
          </div>
        ) : (
          <span className="shop-hint-main">
            {moving
              ? 'Кликните предмет на поляне, затем клетку, куда его поставить. Q/E — повернуть.'
              : dropping
                ? 'Кликните предмет на поляне, чтобы его разобрать.'
                : 'Нажмите на предмет снизу, чтобы выбрать его.'}
          </span>
        )}
      </div>
      <div className="shop-list">
        <section>
          <h4>Лагерь лесоруба</h4>
          <div className="shop-grid">
            {SOLD.map(tile)}
            {SOON.map((n) => (
              <button key={n} className="shop-tile locked soon has-tip" aria-disabled data-tip={`${n}: скоро.`} aria-label={`${n}, скоро`}>
                <span className="forest-soon">?</span>
              </button>
            ))}
          </div>
        </section>
        {dropping && (
          <section>
            <h4>Разобрать</h4>
            {itemsOf(s).map((it) => {
              const why = forestRemoveBlocker(s, it.uid);
              return (
                <div key={it.uid} className="queue-row">
                  <span>{FOREST_DEFS[it.kind].name}</span>
                  <button className="small" disabled={why !== null} title={why ?? `Вернётся ${Math.floor(FOREST_DEFS[it.kind].price * REFUND)} монет`} onClick={() => act((g) => removeForest(g, it.uid))}>
                    Разобрать
                  </button>
                </div>
              );
            })}
          </section>
        )}
      </div>
      <div className="shop-foot">
        <button className={moving ? 'primary' : ''} onClick={() => setMode(moving ? null : { type: 'forest', kind: 'move', uid: null })}>
          Переставить
        </button>
        <button className={dropping ? 'primary' : ''} onClick={() => setMode(dropping ? null : { type: 'forest', kind: 'remove' })}>
          Разобрать
        </button>
      </div>
    </div>
  );
}
