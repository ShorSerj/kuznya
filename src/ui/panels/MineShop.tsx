// «Мастерская» in the mine: only what belongs to the clearing (Ser: no walls or forge equipment here).
// Tiles for the pieces a woodcutter's camp can have, with the price; a click starts placing it on the clearing
// (Q/E turn it), «Переставить» moves a piece, «Разобрать» takes one down for part of the price back.

import { MINE_DEFS, MINE_KINDS, sizeOf, type MineKind } from '../../game/mineMap';
import { REFUND } from '../../game/data';
import { mineBuyBlocker, mineRemoveBlocker, mineItems, removeMine, type GameState } from '../../game/state';
import { act, getMode, setMode } from '../../game/store';
import { mineThumb } from '../stationThumbs';

const SOLD = MINE_KINDS.filter((k) => MINE_DEFS[k].price > 0);
/** Greyed «скоро», as in Ser's sample. */
const SOON = ['Вагонетка с рельсами', 'Водоотлив'];

export function MineShop({ s }: { s: GameState }) {
  const mode = getMode();
  const mineMode = mode?.type === 'mine' ? mode : null;
  const moving = mineMode?.kind === 'move';
  const dropping = mineMode?.kind === 'remove';
  const chosen = mineMode && mineMode.kind !== 'move' && mineMode.kind !== 'remove' ? mineMode.kind : null;

  const tile = (kind: MineKind) => {
    const d = MINE_DEFS[kind];
    const why = mineBuyBlocker(s, kind);
    const have = mineItems(s).filter((i) => i.kind === kind).length;
    return (
      <button
        key={kind}
        className={`shop-tile has-tip${why ? ' poor' : ''}${chosen === kind ? ' chosen' : ''}`}
        aria-disabled={!!why}
        aria-pressed={chosen === kind}
        data-tip={`${d.name}: ${d.desc} Есть: ${have}.${why ? ` ${why}` : ''}`}
        onClick={() => {
          if (why) return;
          setMode(chosen === kind ? null : { type: 'mine', kind });
        }}
      >
        <img src={mineThumb(kind)} alt="" draggable={false} />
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
              <img src={mineThumb(chosen)} alt="" draggable={false} />
              <span className="shop-size">
                {sizeOf(chosen).w}×{sizeOf(chosen).h}
              </span>
            </div>
            <div className="shop-chosen-text">
              <strong>{MINE_DEFS[chosen].name}</strong>
              <span className="shop-chosen-price">{MINE_DEFS[chosen].price}</span>
            </div>
          </div>
        ) : (
          <span className="shop-hint-main">
            {moving
              ? 'Кликните предмет в шахте, затем клетку, куда его поставить. Q/E — повернуть.'
              : dropping
                ? 'Кликните предмет в шахте, чтобы его разобрать.'
                : 'Нажмите на предмет снизу, чтобы выбрать его.'}
          </span>
        )}
      </div>
      <div className="shop-list">
        <section>
          <h4>Забой шахтёра</h4>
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
            {mineItems(s).map((it) => {
              const why = mineRemoveBlocker(s, it.uid);
              return (
                <div key={it.uid} className="queue-row">
                  <span>{MINE_DEFS[it.kind].name}</span>
                  <button className="small" disabled={why !== null} title={why ?? `Вернётся ${Math.floor(MINE_DEFS[it.kind].price * REFUND)} монет`} onClick={() => act((g) => removeMine(g, it.uid))}>
                    Разобрать
                  </button>
                </div>
              );
            })}
          </section>
        )}
      </div>
      <div className="shop-foot">
        <button className={moving ? 'primary' : ''} onClick={() => setMode(moving ? null : { type: 'mine', kind: 'move', uid: null })}>
          Переставить
        </button>
        <button className={dropping ? 'primary' : ''} onClick={() => setMode(dropping ? null : { type: 'mine', kind: 'remove' })}>
          Разобрать
        </button>
      </div>
    </div>
  );
}
