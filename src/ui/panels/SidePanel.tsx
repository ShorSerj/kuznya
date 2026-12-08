// Side panel: the tab strip and the active tab.

import { useState } from 'react';
import type { GameState } from '../../game/state';
import { BuildTab } from './BuildTab';
import { GrowTab } from './GrowTab';
import { OrdersTab } from './OrdersTab';
import { StoreTab } from './StoreTab';
import { WorkTab } from './WorkTab';

type Tab = 'work' | 'store' | 'orders' | 'build' | 'grow';

export function SidePanel({ s }: { s: GameState }) {
  const [tab, setTab] = useState<Tab>('work');
  const tabs: [Tab, string, number?][] = [
    ['work', 'Работа'],
    ['store', 'Склад'],
    ['orders', 'Заказы', s.orders.length],
    ['build', 'Мастерская'],
    ['grow', 'Развитие'],
  ];
  return (
    <aside className="panel">
      <nav className="tabs">
        {tabs.map(([id, label, badge]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            {label}
            {badge ? <span className="badge">{badge}</span> : null}
          </button>
        ))}
      </nav>
      <div className="tab-body">
        {tab === 'work' && <WorkTab s={s} />}
        {tab === 'store' && <StoreTab s={s} />}
        {tab === 'orders' && <OrdersTab s={s} />}
        {tab === 'build' && <BuildTab s={s} />}
        {tab === 'grow' && <GrowTab s={s} />}
      </div>
    </aside>
  );
}
