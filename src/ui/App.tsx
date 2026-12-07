import { useEffect, useRef, useSyncExternalStore } from 'react';
import { isMuted, onMuteChange, setMuted } from '../audio/sound';
import { DAY_SECONDS } from '../game/data';
import { newGame, resetSave } from '../game/state';
import { replaceState, useGame } from '../game/store';
import { createScene } from '../scene/Scene';
import { ForgeOverlay } from './ForgeOverlay';
import { SidePanel } from './Panels';
import { QueuePanel } from './QueuePanel';

export function App() {
  const s = useGame();
  const host = useRef<HTMLDivElement>(null);
  const muted = useSyncExternalStore(onMuteChange, isMuted);

  useEffect(() => {
    let destroy: (() => void) | undefined;
    let cancelled = false;
    createScene(host.current!).then((d) => {
      if (cancelled) d();
      else destroy = d;
    });
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, []);

  const smith = s.workers.find((w) => w.isPlayer && w.state === 'minigame');
  const job = smith && s.jobs.find((j) => j.id === smith.jobId);

  const restart = () => {
    if (!window.confirm('Начать заново? Прогресс будет удалён.')) return;
    resetSave();
    replaceState(newGame());
  };

  return (
    <div className="app">
      <header className="top">
        <h1>Кузня</h1>
        <div className="stats">
          <span>Монеты: <b>{s.coins}</b></span>
          <span>Знания: <b>{s.knowledge}</b></span>
          <span>День {Math.floor(s.time / DAY_SECONDS) + 1}</span>
          <button
            className="small ghost"
            onClick={() => setMuted(!muted)}
            title={muted ? 'Включить звук' : 'Выключить звук'}
          >
            {muted ? 'Звук: выкл' : 'Звук: вкл'}
          </button>
          <button className="small ghost" onClick={restart}>Заново</button>
        </div>
      </header>
      <main className="layout">
        <section className="stage">
          <div ref={host} className="canvas-host" />
          <QueuePanel s={s} />
          <ul className="log">
            {s.log.slice(0, 6).map((l, i) => (
              <li key={`${s.log.length}-${i}`} style={{ opacity: 1 - i * 0.13 }}>{l}</li>
            ))}
          </ul>
        </section>
        <SidePanel s={s} />
      </main>
      {smith && job && <ForgeOverlay key={job.id} worker={smith} job={job} />}
    </div>
  );
}
