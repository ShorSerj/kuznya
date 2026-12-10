// Window of a smelter, opened by clicking it on the scene (top right, like the chest window).
// Holds the fireclay lining upgrade: pay once, the smelter melts faster and saves ore.

import { LINING_BONUS_EVERY, LINING_SPEED } from '../game/data';
import { stationName, type GameState } from '../game/state';
import { openStore } from '../game/store';
import { UpgradeButton } from './UpgradeButton';

export function SmelterWindow({ s, uid }: { s: GameState; uid: number }) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return null;
  const lined = st.lvl === 2;
  const speedUp = Math.round((1 - LINING_SPEED) * 100);
  return (
    <div className="window window-chest" role="dialog" aria-label={stationName(st)}>
      <div className="window-head">
        <h2>{stationName(st)}</h2>
        <UpgradeButton s={s} st={st} />
        <button className="small ghost" onClick={() => openStore(null)} title="Закрыть (Esc)" aria-label="Закрыть">
          ×
        </button>
      </div>
      <div className="window-body">
        {lined ? (
          <p className="muted">
            Шахта обмазана огнеупорной глиной с шамотом: плавка на {speedUp}% быстрее, а каждый {LINING_BONUS_EVERY}-й слиток выходит лишним: руда не уходит в шлак.
            {st.melts ? ` Плавок с обмазкой: ${st.melts}.` : ''}
          </p>
        ) : s.upgrades.includes('lining') ? (
          <p className="muted">Обмазка из глины, песка и шамота (стрелка вверху): плавка на {speedUp}% быстрее, каждый {LINING_BONUS_EVERY}-й слиток лишний.</p>
        ) : (
          <p className="muted">Глиняная шахта без обмазки. Изучите «Огнеупорную обмазку» в «Дереве мастерства», чтобы улучшить плавильню.</p>
        )}
      </div>
    </div>
  );
}
