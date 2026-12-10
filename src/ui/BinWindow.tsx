// Window of a resource storage, opened by clicking it on the scene: which material it
// holds (and switching that), how full it is, buying more right into it.
// It stands in the middle of the screen; every part keeps its size, so nothing jumps on a click.

import { useState } from 'react';
import { ITEMS, SHOP, type ItemId } from '../game/data';
import { binCap, binKind, binRoom, binStock, restockBin, restockBlocker, retypeBin, retypeBlocker, type GameState } from '../game/state';
import { act, openStore } from '../game/store';
import { UpgradeButton } from './UpgradeButton';
import { PixelIcon } from './PixelIcon';
import { ICONS } from './ResourceBar';

const PACKS = [1, 5, 10];

export function BinWindow({ s, uid }: { s: GameState; uid: number }) {
  const [picking, setPicking] = useState(false);
  const st = s.stations.find((x) => x.uid === uid);
  if (!st?.item) return null;
  const item = st.item;
  const kind = binKind(item);
  const here = binStock(s, st);
  const price = SHOP[item];
  const others = kind.items.filter((m) => m !== item);
  const choices = others.map((m) => ({ m, why: retypeBlocker(s, uid, m) }));
  const canChange = choices.some((c) => c.why === null);
  const room = binRoom(s, uid);
  const pick = (m: ItemId) => {
    act((g) => retypeBin(g, uid, m));
    setPicking(false);
  };
  return (
    <div className="window window-chest window-bin" role="dialog" aria-label={`Информация о ${kind.title}`}>
      <div className="window-head">
        <h2>Информация о {kind.title}</h2>
        <UpgradeButton s={s} st={st} />
        <button className="small ghost" onClick={() => openStore(null)} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="window-body bin-body">
        <div className="bin-type">
          <div className="bin-pic">
            <PixelIcon icon={ICONS[item]} className="bin-icon" />
          </div>
          <div className="bin-type-text">
            <div>
              <span className="muted">{kind.type}:</span> {ITEMS[item].name}
            </div>
            <div className="bin-change">
              <button
                className="small"
                disabled={others.length === 0}
                title={others.length === 0 ? 'Другого такого материала пока нет' : 'Хранить здесь другой материал этого вида'}
                onClick={() => setPicking((p) => !p)}
              >
                Изменить
              </button>
              {/* floats over the window, so opening it moves nothing */}
              {picking && (
                <div className="bin-pick" role="menu">
                  {choices.map(({ m, why }) => (
                    <button key={m} className="small" disabled={why !== null} title={why ?? ''} onClick={() => pick(m)}>
                      <PixelIcon icon={ICONS[m]} className="bin-pick-icon" /> {ITEMS[m].name}
                    </button>
                  ))}
                  {!canChange && <p className="muted">{choices[0]?.why}</p>}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className={`bin-count ${here >= binCap(st) ? 'warn' : ''}`}>
          {here}/{binCap(st)}
        </div>
        <div className="bin-restock">
          <div className="muted">Пополнить запасы:</div>
          <div className="bin-packs">
            {PACKS.map((n) => {
              const why = restockBlocker(s, uid, n);
              return (
                <button
                  key={n}
                  disabled={why !== null}
                  className={why === 'не хватает монет' ? 'short' : ''}
                  title={why ? `Нельзя: ${why}` : `Купить ${n} у торговца`}
                  onClick={() => act((g) => restockBin(g, uid, n))}
                >
                  {price === undefined ? `${n}` : `${n} за ${price * n}`}
                  <PixelIcon icon={ICONS.coins} className="bin-coin" />
                </button>
              );
            })}
          </div>
          <p className="muted bin-note">
            {room === 0 ? 'Склад полон.' : `Войдёт ещё ${room}.`} В долг торговец не продаёт.
          </p>
        </div>
      </div>
    </div>
  );
}
