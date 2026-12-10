// An item's tile (icon in a dark frame), the tooltip it shows on hover (name and
// what it is made of) and «Информация о предмете», the card a click opens.

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ITEMS, RECIPES, type ItemId } from '../game/data';
import type { GameState } from '../game/state';
import { useEsc } from './escape';
import { ARROW, ITEM_ICONS } from './orderArt';
import { PixelIcon } from './PixelIcon';
import { ProcessButton } from './ProcessCard';
import { ICONS } from './ResourceBar';

function recipeOf(item: ItemId) {
  return RECIPES.find((r) => r.output === item);
}

function Inputs({ item }: { item: ItemId }) {
  const r = recipeOf(item);
  if (!r) return <span className="muted">покупают у торговца</span>;
  return (
    <>
      {(Object.entries(r.inputs) as [ItemId, number][]).map(([it, n]) => (
        <span key={it} className="tip-input" title={ITEMS[it].name}>
          <b>{n}</b>
          {ITEM_ICONS[it] && <PixelIcon icon={ITEM_ICONS[it]!} className="tip-icon" />}
        </span>
      ))}
    </>
  );
}

/** A framed item picture; hover shows the tooltip, click opens the item card. */
export function ItemTile({ s, item, children, note }: { s: GameState; item: ItemId; children?: ReactNode; note?: string }) {
  const [tip, setTip] = useState<DOMRect | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="item-tile"
        onMouseEnter={(e) => setTip(e.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setTip(null)}
        onClick={() => {
          setTip(null);
          setOpen(true);
        }}
        aria-label={ITEMS[item].name}
      >
        {ITEM_ICONS[item] && <PixelIcon icon={ITEM_ICONS[item]!} className="item-tile-icon" />}
        {children}
      </button>
      {tip &&
        createPortal(
          // fixed beside the tile, so the scrolling window never clips it
          <div className="item-tip" style={{ left: tip.right + 8, top: tip.top }}>
            <div className="item-tip-name">{ITEMS[item].name}</div>
            {note && <div className="muted">{note}</div>}
            <div className="tip-inputs">
              <Inputs item={item} />
            </div>
          </div>,
          document.body,
        )}
      {open && createPortal(<ItemInfo s={s} item={item} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** «Информация о предмете»: what goes in, an arrow, and the item's card with price. */
export function ItemInfo({ s, item: first, onClose }: { s: GameState; item: ItemId; onClose: () => void }) {
  // a click on an input that is made here too (an ingot) shows that one; «Назад» returns
  const [trail, setTrail] = useState<ItemId[]>([first]);
  const item = trail[trail.length - 1];
  const r = recipeOf(item);
  useEsc(onClose);
  const inputs = r ? (Object.entries(r.inputs) as [ItemId, number][]) : [];
  return (
    <div
      className="process-overlay"
      onClick={(e) => {
        // the card is portalled: keep the click from reaching what is under it in React
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="process-card item-info" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Информация о предмете">
        <div className="window-head">
          <h2>Информация о предмете</h2>
          <button onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
            ×
          </button>
        </div>
        <div className="item-info-body">
          <div className="info-inputs">
            {inputs.length === 0 && <div className="muted">Не куётся здесь: покупают у торговца.</div>}
            {inputs.map(([it, n]) => {
              const made = !!recipeOf(it);
              return (
                <button
                  key={it}
                  className={`info-slot ${made ? 'info-slot-made' : ''}`}
                  title={made ? `${ITEMS[it].name}: из чего делают` : ITEMS[it].name}
                  onClick={() => made && setTrail([...trail, it])}
                >
                  {ITEM_ICONS[it] && <PixelIcon icon={ITEM_ICONS[it]!} className="info-slot-icon" />}
                  <span className="info-slot-n">{n}</span>
                </button>
              );
            })}
          </div>
          <PixelIcon icon={ARROW} className="info-arrow" />
          <div className="info-card">
            <div className="info-card-name">{ITEMS[item].name}</div>
            <div className="info-card-price" title="Цена обычного качества">
              {ITEMS[item].price}
              <PixelIcon icon={ICONS.coins} className="info-coin" />
            </div>
            {ITEM_ICONS[item] && <PixelIcon icon={ITEM_ICONS[item]!} className="info-card-icon" />}
          </div>
        </div>
        <div className="item-info-foot">
          <span className="muted">{inputs.some(([it]) => recipeOf(it)) ? 'Нажмите на слиток: из чего он.' : ''}</span>
          <span>
            {trail.length > 1 && (
              <button className="small ghost" onClick={() => setTrail(trail.slice(0, -1))}>
                Назад
              </button>
            )}
            {r && (
              <span className="info-process">
                Техпроцесс <ProcessButton s={s} recipeId={r.id} />
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
