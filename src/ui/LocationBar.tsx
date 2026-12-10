// Bottom left: icons that take you to the other locations (the forest for wood, the quarry for ore, «скоро»),
// each opened by a node of «Дерево мастерства». In the forest a button on the left leads back to the forge,
// and a card shows the cart and who works there. The forge goes on while you look at the forest.

import { FOREST, ITEMS, MINE } from '../game/data';
import { MINE_ORES } from '../game/mineMap';
import { activity, cartTotal, lumberjacks, miners, type GameState } from '../game/state';
import { getLocation, setLocation } from '../game/store';
import { MATERIAL_ICONS } from './materialIcons';
import { PixelIcon } from './PixelIcon';
import { PICK } from './treeArt';

export function LocationBar({ s }: { s: GameState }) {
  const at = getLocation();
  const forestOpen = s.upgrades.includes('lumber');
  const mineOpen = s.upgrades.includes('mining');
  const crew = lumberjacks(s.workers);
  const diggers = miners(s.workers);
  return (
    <>
      <div className="locbar" role="group" aria-label="Места">
        <button
          className={`loc-btn has-tip${at === 'forest' ? ' active' : ''}`}
          disabled={!forestOpen}
          data-tip={forestOpen ? (at === 'forest' ? 'Вы в лесу' : 'Лес: добыча дерева') : 'Изучите «Лесорубы» в «Дереве мастерства»'}
          onClick={() => setLocation(at === 'forest' ? 'forge' : 'forest')}
        >
          <PixelIcon icon={MATERIAL_ICONS.wood} className="loc-icon" />
        </button>
        <button
          className={`loc-btn has-tip${at === 'mine' ? ' active' : ''}`}
          disabled={!mineOpen}
          data-tip={mineOpen ? (at === 'mine' ? 'Вы в шахте' : 'Шахта: добыча руды') : 'Изучите «Шахтёры» в «Дереве мастерства»'}
          onClick={() => setLocation(at === 'mine' ? 'forge' : 'mine')}
        >
          <PixelIcon icon={PICK} className="loc-icon" />
        </button>
      </div>
      {at === 'mine' && (
        <>
          <button className="loc-back" onClick={() => setLocation('forge')} title="Вернуться в кузню">
            ← В кузню
          </button>
          <div className="forest-card">
            <h3>Шахта</h3>
            <div className="forest-cart has-tip" data-tip="Руда в вагонетке: на рассвете её привозят в ящики для руды в кузне">
              <PixelIcon icon={PICK} className="loc-icon" />
              Вагонетка: <b>{cartTotal(s)}</b> / {MINE.cart}
            </div>
            <p className="muted">
              {MINE_ORES.map((o) => `${ITEMS[o].name.toLowerCase()} ${s.mine.cart[o] ?? 0}`).join(', ')}
            </p>
            {diggers.length === 0 ? (
              <p className="muted">Шахтёров нет. Наймите их в окне «Работники» (вкладка «Шахтёр»).</p>
            ) : (
              <ul>
                {diggers.map((w) => (
                  <li key={w.id}>
                    {w.name}: {activity(s, w)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      {at === 'forest' && (
        <>
          <button className="loc-back" onClick={() => setLocation('forge')} title="Вернуться в кузню">
            ← В кузню
          </button>
          <div className="forest-card">
            <h3>Лес</h3>
            <div className="forest-cart has-tip" data-tip="Дрова в телеге: на рассвете их привозят в хранилище дерева в кузне">
              <PixelIcon icon={MATERIAL_ICONS.wood} className="loc-icon" />
              Телега: <b>{s.forest.cart}</b> / {FOREST.cart}
            </div>
            <p className="muted">Брёвен у козел: {s.forest.logs ?? 0}, чурок у колоды: {s.forest.billets ?? 0}</p>
            {crew.length === 0 ? (
              <p className="muted">Лесорубов нет. Наймите их в окне «Работники» (вкладка «Лесоруб»).</p>
            ) : (
              <ul>
                {crew.map((w) => (
                  <li key={w.id}>
                    {w.name}: {activity(s, w)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </>
  );
}
