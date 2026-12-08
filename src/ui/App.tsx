import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isMuted, onMuteChange, setMuted } from '../audio/sound';
import { newGame, resetSave } from '../game/state';
import { getMode, getView, isPaused, replaceState, rotateMode, setMode, setView, togglePause, useGame } from '../game/store';
import { STATION_DEFS } from '../game/data';
import { createScene } from '../scene/Scene';
import { ForgeOverlay } from './ForgeOverlay';
import { Dock, SECTIONS, type Section } from './panels/Dock';
import { ResourceBar } from './ResourceBar';

export function App() {
  const s = useGame();
  const host = useRef<HTMLDivElement>(null);
  const muted = useSyncExternalStore(onMuteChange, isMuted);
  const view = getView();
  const [no3d, setNo3d] = useState(false);
  const [section, setSection] = useState<Section | null>(null);

  // one scene at a time; the 3D one is loaded only when asked for, so 2D stays light
  useEffect(() => {
    let destroy: (() => void) | undefined;
    let cancelled = false;
    const made =
      view === '3d'
        ? import('../scene3d/Scene3D').then((m) => m.createScene3D(host.current!))
        : createScene(host.current!);
    made.then(
      (d) => {
        if (cancelled) d();
        else destroy = d;
      },
      () => {
        // no WebGL in this browser: back to 2D and say why
        setNo3d(true);
        setView('2d');
      },
    );
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const n = Number(e.key);
      // Esc leaves equipment placement first, then closes the open window
      if (e.key === 'Escape') {
        if (getMode()) setMode(null);
        else setSection(null);
      } else if (n >= 1 && n <= SECTIONS.length && !e.repeat) {
        const id = SECTIONS[n - 1];
        setSection((cur) => (cur === id ? null : id));
      }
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
        <ResourceBar s={s} paused={paused} onPause={togglePause} />
        <div className="top-btns">
          <button
            className="small ghost"
            onClick={() => setView(view === '3d' ? '2d' : '3d')}
            title="Пробный 3D-вид мастерской"
          >
            {view === '3d' ? 'Вид: 3D' : 'Вид: 2D'}
          </button>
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
      <main className="stage">
        <div ref={host} className="canvas-host" />
        {paused && (
          <button className="pause-banner" onClick={togglePause} title="Продолжить (P)">
            Пауза
          </button>
        )}
        {no3d && view === '2d' && (
          <div className="hint3d">3D-вид не запустился: браузер не дал WebGL. Показан 2D.</div>
        )}
        {view === '3d' && !modeText && !section && (
          <div className="hint3d">Левая кнопка — повернуть, колесо — приблизить, правая — сдвинуть</div>
        )}
        {modeText && (
          <div className="mode-banner">
            {modeText}
            <button className="small" onClick={() => setMode(null)}>
              Готово (Esc)
            </button>
          </div>
        )}
        <ul className="log">
          {s.log.slice(0, 3).map((l, i) => (
            <li key={`${s.log.length}-${i}`} style={{ opacity: 1 - i * 0.25 }}>{l}</li>
          ))}
        </ul>
        <Dock s={s} open={section} onOpen={setSection} />
      </main>
      {smith && job && <ForgeOverlay key={job.id} worker={smith} job={job} />}
    </div>
  );
}
