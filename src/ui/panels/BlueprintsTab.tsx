// «Чертежи»: cards of everything the smithy can make; a click opens «Информация о предмете».

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ITEMS } from '../../game/data';
import { BLUEPRINT_CATEGORIES, blueprintCards, type BlueprintCategory, type BlueprintSort } from '../../game/blueprints';
import type { GameState } from '../../game/state';
import { Dropdown } from '../Dropdown';
import { ItemInfo } from '../ItemInfo';
import { ITEM_ICONS } from '../orderArt';
import { UnlockBlueprint } from '../UnlockBlueprint';
import { PixelIcon } from '../PixelIcon';
import { ICONS } from '../ResourceBar';

const SORTS: { id: BlueprintSort; label: string }[] = [
  { id: 'price', label: 'По цене' },
  { id: 'name', label: 'По названию' },
  { id: 'level', label: 'По сложности' },
];

export function BlueprintsTab({ s }: { s: GameState }) {
  const [cat, setCat] = useState<BlueprintCategory>('all');
  const [sort, setSort] = useState<BlueprintSort>('price');
  const [info, setInfo] = useState<(typeof ITEMS)[keyof typeof ITEMS]['id'] | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const cards = blueprintCards(s, cat, sort);
  return (
    <div className="bp">
      <div className="bp-bar">
        <div className="bp-tabs">
          {BLUEPRINT_CATEGORIES.map((c) =>
            c.soon ? (
              <button key={c.id} className="bp-tab bp-soon has-tip" data-tip="Скоро" disabled>
                {c.name}
              </button>
            ) : (
              <button key={c.id} className={`bp-tab ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>
                {c.name}
              </button>
            ),
          )}
        </div>
        <Dropdown value={sort} options={SORTS} onChange={setSort} />
      </div>
      <div className="bp-grid">
        {cards.map((c) => {
          const name = ITEMS[c.item].name;
          return (
            <button key={c.recipe.id} className={`bp-card ${c.known ? '' : 'locked'}`} onClick={() => setInfo(c.item)} aria-label={name}>
              <span className="bp-name">{name}</span>
              <span className="bp-price">
                {c.price}
                <PixelIcon icon={ICONS.coins} className="info-coin" />
              </span>
              {ITEM_ICONS[c.item] && <PixelIcon icon={ITEM_ICONS[c.item]!} className="bp-pic" />}
              {!c.known && <span className="bp-lock">изучить в «Развитии»</span>}
              {c.canUpgrade && (
                <span className="bp-up has-tip" data-tip="Чертёж можно улучшить: хватает идей">
                  ↑
                </span>
              )}
            </button>
          );
        })}
        {cards.length === 0 && <div className="muted bp-empty">Здесь пока нет чертежей.</div>}
      </div>
      <div className="bp-foot">
        <button className="bp-new has-tip" data-tip="Разблокировать новый чертёж" onClick={() => setNewOpen(true)}>
          Новый чертёж
          {s.bpPoints > 0 && <span className="bp-new-n">{s.bpPoints}</span>}
        </button>
      </div>
      {newOpen && <UnlockBlueprint s={s} onClose={() => setNewOpen(false)} />}
      {info && createPortal(<ItemInfo s={s} item={info} onClose={() => setInfo(null)} />, document.body)}
    </div>
  );
}
