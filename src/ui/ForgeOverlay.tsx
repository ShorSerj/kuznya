import { useEffect, useRef, useState } from 'react';
import { QUALITY_NAMES, RECIPE_BY_ID } from '../game/data';
import {
  COLD,
  createMinigame,
  isDone,
  reheat,
  score,
  strike,
  update,
  zone,
  type Minigame,
} from '../game/minigame';
import { finishMinigame, scoreToQuality, type Job, type Worker } from '../game/state';
import { act, isPaused, togglePause } from '../game/store';
import { emitStrike } from '../scene3d/strike';
import { playReheat, playStrike } from '../audio/sound';

const LAST_TEXT = {
  perfect: 'Точно!',
  good: 'Хорошо',
  miss: 'Мимо',
  crack: 'Трещина: металл остыл',
} as const;

export function ForgeOverlay({ worker, job }: { worker: Worker; job: Job }) {
  const recipe = RECIPE_BY_ID[job.recipeId];
  const mg = useRef<Minigame>(createMinigame(recipe.level, worker.level));
  const [, setFrame] = useState(0);
  const [result, setResult] = useState<number | null>(null);


  const hit = () => {
    if (isPaused()) return;
    const before = mg.current.strikesLeft;
    strike(mg.current);
    if (mg.current.strikesLeft < before && mg.current.last) {
      emitStrike(mg.current.last);
      playStrike(mg.current.last);
    }
  };

  const toForge = () => {
    if (isPaused()) return;
    const before = mg.current.reheats;
    reheat(mg.current);
    if (mg.current.reheats > before) playReheat();
  };

  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      if (!isPaused()) update(mg.current, Math.min((now - prev) / 1000, 0.05));
      prev = now;
      setFrame((f) => f + 1);
      if (isDone(mg.current)) {
        setResult(score(mg.current));
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        hit();
      } else if (e.code === 'KeyR') {
        toForge();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const m = mg.current;
  const z = zone(m);
  const paused = isPaused();
  const done = () => act((s) => finishMinigame(s, worker.id, result ?? 0));

  return (
    <div className="overlay">
      <div className="minigame">
        <h2>Ковка: {recipe.name}</h2>
        <p className="muted">
          Бейте, когда метка в светлой зоне (Пробел). Металл остывает: верните его в горн (R), иначе
          пойдут трещины.
        </p>

        <div className="mg-label">
          Жар металла {m.reheating > 0 && <span className="muted">— в горне…</span>}
        </div>
        <div className="heat">
          <div
            className="heat-fill"
            style={{ width: `${m.heat}%`, background: heatColor(m.heat) }}
          />
          <div className="heat-cold" style={{ left: `${COLD}%` }} />
        </div>

        <div className="mg-label">Удары: осталось {m.strikesLeft} из {m.strikes}</div>
        <div className="rhythm" onMouseDown={hit}>
          <div
            className="zone-good"
            style={{ left: `${(0.5 - z.good) * 100}%`, width: `${z.good * 200}%` }}
          />
          <div
            className="zone-perfect"
            style={{ left: `${(0.5 - z.perfect) * 100}%`, width: `${z.perfect * 200}%` }}
          />
          <div className="marker" style={{ left: `${m.pos * 100}%` }} />
        </div>
        <div className={`last last-${m.last ?? 'none'}`}>
          {paused ? 'Пауза' : m.last ? LAST_TEXT[m.last] : ' '}
        </div>

        {result === null ? (
          <div className="row">
            <button onClick={hit} disabled={paused}>Удар (Пробел)</button>
            <button onClick={toForge} disabled={paused || m.reheating > 0}>
              В горн (R)
            </button>
            <button className="ghost" onClick={togglePause}>
              {paused ? 'Продолжить (P)' : 'Пауза (P)'}
            </button>
          </div>
        ) : (
          <div className="row">
            <strong>Качество: {QUALITY_NAMES[scoreToQuality(result)]}</strong>
            <button className="primary" onClick={done}>
              Готово
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function heatColor(h: number) {
  if (h < COLD) return '#7a3a2a';
  if (h < 65) return '#d0632b';
  return '#ffb35c';
}
