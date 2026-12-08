import { useEffect, useRef, useSyncExternalStore } from 'react';
import { isMuted, onMuteChange, setMuted } from '../audio/sound';
import { newGame, resetSave } from '../game/state';
import { getMode, isPaused, replaceState, rotateMode, setMode, togglePause, useGame } from '../game/store';
import { STATION_DEFS } from '../game/data';
import { createScene } from '../scene/Scene';
import { ForgeOverlay } from './ForgeOverlay';
import { SidePanel } from './panels/SidePanel';
import { QueuePanel } from './QueuePanel';
import { ResourceBar } from './ResourceBar';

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMode(null);
      // e.code, so it works on any keyboard layout (Й/У on Russian)
      else if (e.code === 'KeyQ' && !e.repeat) rotateMode(-1);
      else if (e.code === 'KeyE' && !e.repeat) rotateMode(1);
      else if (e.code === 'KeyP' && !e.repeat) togglePause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const mode = getMode();
  const paused = isPaused();
  const picked = mode?.type === 'move' && mode.uid !== null ? s.stations.find((x) => x.uid === mode.uid) : undefined;
  const modeText =
    mode?.type === 'build'
      ? `Стройка: ${STATION_DEFS[mode.kind].name} — кликните место на полу, Q/E — повернуть`
      : mode?.type === 'move'
        ? picked
          ? `Куда поставить: ${STATION_DEFS[picked.kind].name}? Q/E — повернуть, правый клик — вернуть`
          : 'Перестановка: кликните оборудование'
        : null;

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
      <ResourceBar s={s} paused={paused} onPause={togglePause} />
      <main className="layout">
        <section className="stage">
          <div className="canvas-host">
            <div ref={host} />
            {paused && (
              <button className="pause-banner" onClick={togglePause} title="Продолжить (P)">
                Пауза
              </button>
            )}
            {modeText && (
              <div className="mode-banner">
                {modeText}
                <button className="small" onClick={() => setMode(null)}>
                  Готово (Esc)
                </button>
              </div>
            )}
          </div>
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
