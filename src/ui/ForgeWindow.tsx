// Window of a forge, opened by clicking it on the scene (top right, like the smelter window).
// Holds the bellows upgrade: pay once, this forge heats metal faster.

import { BELLOWS_SPEED } from '../game/data';
import { stationName, type GameState } from '../game/state';
import { openStore } from '../game/store';
import { UpgradeButton } from './UpgradeButton';

export function ForgeWindow({ s, uid }: { s: GameState; uid: number }) {
  const st = s.stations.find((x) => x.uid === uid);
  if (!st) return null;
  const speedUp = Math.round((1 - BELLOWS_SPEED) * 100);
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
        {st.lvl === 2 ? (
          <p className="muted">Кожаные меха дуют воздух в горн: уголь горит жарче, нагрев заготовок на {speedUp}% быстрее.</p>
        ) : s.upgrades.includes('bellows') ? (
          <p className="muted">Меха (стрелка вверху): нагрев заготовок в этом горне на {speedUp}% быстрее.</p>
        ) : (
          <p className="muted">Горн без мехов. Изучите «Меха для горна» в «Дереве мастерства», чтобы снабдить ими горн.</p>
        )}
      </div>
    </div>
  );
}
