// «День закончился» (Ser's sample): a dark band across the scene at 19:00 with «Начать следующий день».
// The button stays grey while someone still finishes a piece or walks to his seat, with the line
// «Часть работников ещё занята делом» under the band. Rules: state/workday.ts, sim.ts startNextDay.

import { nextDayBlocker, standingWorkers, startNextDay, type GameState } from '../game/state';
import { act } from '../game/store';

export function DayEndBanner({ s }: { s: GameState }) {
  if (!s.dayOver) return null;
  const why = nextDayBlocker(s);
  const standing = standingWorkers(s);
  return (
    <div className="dayend">
      <div className="dayend-band">
        <h2>День закончился</h2>
        <button disabled={why !== null} onClick={() => act((g) => startNextDay(g))}>
          Начать следующий день
        </button>
      </div>
      {why && (
        <div className="dayend-warn" role="status">
          <svg viewBox="0 0 26 24" aria-hidden>
            <path d="M13 1 L25 23 H1 Z" fill="#b07a2a" stroke="#5a3a10" strokeWidth="1.5" />
            <rect x="12" y="8" width="2.4" height="2.4" fill="#f2e8d8" />
            <rect x="12" y="12" width="2.4" height="8" fill="#f2e8d8" />
          </svg>
          {why}
        </div>
      )}
      {!why && standing > 0 && (
        <div className="dayend-note">Мест на скамьях хватило не всем: {standing} стоит рядом. Купите места в «Мастерской», вкладка «Работники».</div>
      )}
    </div>
  );
}
