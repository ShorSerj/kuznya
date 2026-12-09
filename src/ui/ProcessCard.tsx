// «Техпроцесс»: a small button beside a product that opens how it is made, in life and in the game.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AIR_COOL, RECIPE_BY_ID, STATION_DEFS } from '../game/data';
import { PROCESS } from '../game/process';
import { skipsStep, stepTime, type GameState } from '../game/state';

export function ProcessButton({ s, recipeId }: { s: GameState; recipeId: string }) {
  const [open, setOpen] = useState(false);
  if (!PROCESS[recipeId]) return null;
  return (
    <>
      <button className="process-btn" title="Техпроцесс: как это делают" onClick={() => setOpen(true)}>
        ⚒
      </button>
      {open && createPortal(<ProcessCard s={s} recipeId={recipeId} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function ProcessCard({ s, recipeId, onClose }: { s: GameState; recipeId: string; onClose: () => void }) {
  const r = RECIPE_BY_ID[recipeId];
  const p = PROCESS[recipeId];
  useEffect(() => {
    // Esc closes the card first, not the window under it
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="process-overlay" onClick={onClose}>
      <div className="process-card" onClick={(e) => e.stopPropagation()}>
        <div className="window-head">
          <h2>Техпроцесс: {r.study ?? r.name}</h2>
          <button onClick={onClose} title="Закрыть (Esc)">×</button>
        </div>
        <div className="process-body">
          <h3>Как делают в жизни</h3>
          <ol>
            {p.steps.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          {p.note && <p className="muted">{p.note}</p>}
          <h3>В игре</h3>
          <ol>
            {r.steps.map((st, i) => {
              const skipped = skipsStep(s, st);
              return (
                <li key={i} className={skipped ? 'muted' : undefined}>
                  {st.label} <span className="muted">· {STATION_DEFS[st.station].name.toLowerCase()} · {Math.round(stepTime(s, r, i))} с</span>
                  {st.cool && skipped && <span className="muted"> · нет бочки: остынет на воздухе, +{AIR_COOL} с к проковке</span>}
                  {st.forging && <span className="muted"> · здесь решается качество</span>}
                  {st.harden && <span className="muted"> · качество на ступень выше, изредка трещина</span>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
