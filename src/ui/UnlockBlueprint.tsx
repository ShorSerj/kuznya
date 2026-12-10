// «Разблокировать новый чертёж»: locked blueprints in two tabs (available / not yet) and the item card
// that unlocks one for a point. Texts and layout follow Ser's sample; the pictures are ours.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ITEMS, type ItemId } from '../game/data';
import { unlockCards, type UnlockCard } from '../game/blueprints';
import { canUnlockBlueprint, unlockBlueprint, type GameState } from '../game/state';
import { act } from '../game/store';
import { useEsc } from './escape';
import { ARROW, ITEM_ICONS } from './orderArt';
import { PixelIcon } from './PixelIcon';
import { ICONS } from './ResourceBar';

function Cost({ card }: { card: UnlockCard }) {
  if (!card.recipe) return <span className="muted ub-cost">{card.material}</span>;
  return (
    <span className="ub-cost">
      {(Object.entries(card.recipe.inputs) as [ItemId, number][]).map(([it, n]) => (
        <span key={it} className="tip-input" title={ITEMS[it].name}>
          <b>{n}</b>
          {ITEM_ICONS[it] && <PixelIcon icon={ITEM_ICONS[it]!} className="tip-icon" />}
        </span>
      ))}
    </span>
  );
}

function Picture({ card, cls }: { card: UnlockCard; cls: string }) {
  if (card.item && ITEM_ICONS[card.item]) return <PixelIcon icon={ITEM_ICONS[card.item]!} className={cls} />;
  return <span className={`${cls} ub-unknown`}>?</span>;
}

export function UnlockBlueprint({ s, onClose }: { s: GameState; onClose: () => void }) {
  const [tab, setTab] = useState<'on' | 'off'>('on');
  const [pick, setPick] = useState<string | null>(null);
  const cards = unlockCards(s, tab === 'on');
  // the card open now, found again every tick so it closes by itself once unlocked
  const open = pick ? [...unlockCards(s, true), ...unlockCards(s, false)].find((c) => c.key === pick) : undefined;
  useEsc(() => (open ? setPick(null) : onClose()));
  return createPortal(
    <div className="process-overlay" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="process-card ub" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Разблокировать новый чертёж">
        <div className="window-head">
          <h2>Разблокировать новый чертёж</h2>
          <button onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">×</button>
        </div>
        <div className="ub-bar">
          <div className="bp-tabs">
            <button className={`bp-tab ${tab === 'on' ? 'on' : ''}`} onClick={() => setTab('on')}>Доступно</button>
            <button className={`bp-tab ${tab === 'off' ? 'on' : ''}`} onClick={() => setTab('off')}>Недоступно</button>
          </div>
          <div className="ub-points">
            Число чертежей, которые можно разблокировать: <b>{s.bpPoints}</b>
          </div>
        </div>
        <div className="bp-grid ub-grid">
          {cards.map((c) => (
            <div key={c.key} className="ub-slot">
              <button className={`bp-card ${c.available ? '' : 'locked'}`} onClick={() => setPick(c.key)} aria-label={c.name}>
                <span className="bp-name">{c.name}</span>
                <span className="bp-price">{c.price}<PixelIcon icon={ICONS.coins} className="info-coin" /></span>
                <Picture card={c} cls="bp-pic" />
                {!c.available && <span className="ub-lock">🔒</span>}
              </button>
              <Cost card={c} />
            </div>
          ))}
          {cards.length === 0 && <div className="muted bp-empty">{tab === 'on' ? 'Пока нечего разблокировать: изучайте навыки в «Развитии».' : 'Все чертежи уже доступны.'}</div>}
        </div>
      </div>
      {open && <LockedInfo s={s} card={open} onClose={() => setPick(null)} />}
    </div>,
    document.body,
  );
}

/** «Информация о предмете» of a locked blueprint: what it is made of, and how to get it. */
function LockedInfo({ s, card, onClose }: { s: GameState; card: UnlockCard; onClose: () => void }) {
  const can = !!card.recipe && canUnlockBlueprint(s, card.recipe);
  return (
    <div className="process-overlay ub-info-overlay" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="process-card item-info" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Информация о предмете">
        <div className="window-head">
          <h2>Информация о предмете</h2>
          <button onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">×</button>
        </div>
        <div className="item-info-body">
          <div className="info-inputs">
            {card.recipe ? (
              (Object.entries(card.recipe.inputs) as [ItemId, number][]).map(([it, n]) => (
                <div key={it} className="info-slot" title={ITEMS[it].name}>
                  {ITEM_ICONS[it] && <PixelIcon icon={ITEM_ICONS[it]!} className="info-slot-icon" />}
                  <span className="info-slot-n">{n}</span>
                </div>
              ))
            ) : (
              <div className="muted">Из чего: {card.material}</div>
            )}
          </div>
          <PixelIcon icon={ARROW} className="info-arrow" />
          <div className="info-card">
            <div className="info-card-name">{card.name}</div>
            <div className="info-card-price">{card.price}<PixelIcon icon={ICONS.coins} className="info-coin" /></div>
            <Picture card={card} cls="info-card-icon" />
          </div>
        </div>
        <div className="ub-locked">🔒 Этот предмет заблокирован 🔒</div>
        {card.available ? (
          <div className="info-upgrade">
            <button
              className="info-upgrade-btn has-tip"
              data-tip={can ? 'Потратить одно очко разблокировки' : 'Нет очков разблокировки: изучайте навыки в «Развитии»'}
              disabled={!can}
              onClick={() => { act((g) => unlockBlueprint(g, card.key)); onClose(); }}
            >
              Разблокировать
            </button>
          </div>
        ) : (
          <div className="ub-note">Чтобы получить доступ к этому чертежу, вам нужно разблокировать «{card.need.name}».</div>
        )}
      </div>
    </div>
  );
}
