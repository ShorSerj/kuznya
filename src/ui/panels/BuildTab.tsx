// «Мастерская»: building, moving and removing equipment.

import { useState } from 'react';
import { ITEMS, MATERIALS, STATION_DEFS, type StationKind, BIN_CAP, CHEST_CAP, GENERAL_STORAGE, REFUND, type ItemId } from '../../game/data';
import { removeBlocker, removeStation, stationBusy, stationName, type GameState } from '../../game/state';
import { act, getMode, setMode } from '../../game/store';

// the general storage is off (GENERAL_STORAGE): only storages for one material
const BUILDABLE: StationKind[] = ['forge', 'anvil', 'workbench', 'drafting', 'barrel', ...(GENERAL_STORAGE ? ['storage' as const] : []), 'bin', 'chest'];

export function BuildTab({ s }: { s: GameState }) {
  const [binItem, setBinItem] = useState<ItemId>('copper_ingot');
  const mode = getMode();
  const moving = mode?.type === 'move';
  return (
    <>
      <h3>Перестановка</h3>
      <p className="muted">
        Кликните оборудование на сцене, затем клетку, куда его поставить. Занятое кузнецом не двигается.
      </p>
      <button className={moving ? 'primary' : ''} onClick={() => setMode(moving ? null : { type: 'move', uid: null })}>
        {moving ? 'Готово' : 'Переставить оборудование'}
      </button>

      <h3>Построить</h3>
      <p className="muted">На одном месте работает один кузнец: больше горнов и наковален — меньше ожидания.</p>
      {BUILDABLE.map((kind) => {
        const d = STATION_DEFS[kind];
        const active = mode?.type === 'build' && mode.kind === kind;
        return (
          <div key={kind} className="card">
            <div className="card-head">
              <strong>{d.name}</strong>
              <span className="tag">{d.cost} мон.</span>
            </div>
            <div className="muted">
              {kind === 'bin' ? `Хранит ещё ${BIN_CAP} выбранного материала.` : kind === 'chest' ? `${d.desc} Вмещает ${CHEST_CAP} изделий.` : d.desc} Есть:{' '}
              {s.stations.filter((x) => x.kind === kind).length}.
            </div>
            <div className="row">
              {kind === 'bin' && (
                <select className="small" value={binItem} onChange={(e) => setBinItem(e.target.value as ItemId)}>
                  {MATERIALS.map((id) => (
                    <option key={id} value={id}>
                      {ITEMS[id].name}
                    </option>
                  ))}
                </select>
              )}
              <button
                className={active ? 'primary' : ''}
                disabled={!active && s.coins < d.cost}
                onClick={() =>
                  setMode(active ? null : { type: 'build', kind, item: kind === 'bin' ? binItem : undefined })
                }
              >
                {active ? 'Отмена' : 'Поставить'}
              </button>
            </div>
          </div>
        );
      })}

      <h3>Оборудование</h3>
      <div className="station-list">
        {s.stations.map((st) => {
          const why = removeBlocker(s, st.uid);
          return (
            <div key={st.uid} className="queue-row">
              <span>
                {stationName(st)}
                {stationBusy(s, st.uid) && <span className="muted"> · занято</span>}
              </span>
              <button
                className="small"
                disabled={why !== null}
                title={why ?? `Вернётся ${Math.floor(STATION_DEFS[st.kind].cost * REFUND)} монет`}
                onClick={() => act((g) => removeStation(g, st.uid))}
              >
                Разобрать
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
