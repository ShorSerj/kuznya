// Window with a chest's contents, opened by clicking a chest on the scene.
// It stands top right, so it never covers or moves the section window on the left.

import { ITEMS, QUALITY_NAMES } from '../game/data';
import { chestCap, chestCount, parseKey, sellFromChest, sellPrice, type GameState } from '../game/state';
import { UpgradeButton } from './UpgradeButton';
import { act, openStore } from '../game/store';

export function ChestWindow({ s, uid }: { s: GameState; uid: number }) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return null;
  const goods = st.goods ?? {};
  const keys = Object.keys(goods).sort();
  const n = chestCount(st);
  // taken orders this piece would do for, so the player does not sell what a customer waits for
  const wanted = (key: string) => {
    const p = parseKey(key);
    return s.orders.some((o) => o.accepted && o.item === p.item && (p.quality ?? 1) >= o.minQuality);
  };
  const others = s.stations.filter((x) => x.kind === 'chest').length - 1;
  const shop = st.kind === 'showcase';
  const title = shop ? 'Окно выдачи' : st.lvl === 2 ? 'Сундук, 2 ур.' : 'Сундук';
  return (
    <div className="window window-chest" role="dialog" aria-label={title}>
      <div className="window-head">
        <h2>{title}</h2>
        {!shop && <UpgradeButton s={s} st={st} />}
        <button className="small ghost" onClick={() => openStore(null)} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="window-body">
        {shop ? (
          <p className="muted">Окно в стене: здесь торговцы забирают заказы. Кузнецы (или помощники, если они есть) приносят сюда изделия для заказов.</p>
        ) : (
          <p className={`muted ${n >= chestCap(st) ? 'warn' : ''}`}>
            Занято {n} из {chestCap(st)}.{others > 0 ? ` Сундуков в кузне: ${others + 1}.` : ''}
          </p>
        )}
        {keys.length === 0 && <p className="muted">{shop ? 'Пусто: всё принесённое забрали заказчики.' : 'Пусто. Кузнецы кладут сюда готовые изделия.'}</p>}
        {keys.map((k) => {
          const { item, quality } = parseKey(k);
          return (
            <div key={k} className="queue-row">
              <span>
                {ITEMS[item].name}
                {quality !== undefined && <span className={`q q${quality}`}> {QUALITY_NAMES[quality]}</span>} ×{goods[k]}
                {wanted(k) && <span className="muted"> · ждёт заказчик</span>}
              </span>
              <button className="small" onClick={() => act((g) => sellFromChest(g, uid, k))}>
                Продать за {sellPrice(s, k)}
              </button>
            </div>
          );
        })}
        {!shop && <p className="muted">Изделия для заказов отсюда относят к окну выдачи: помощники, а без них свободный кузнец.</p>}
      </div>
    </div>
  );
}
