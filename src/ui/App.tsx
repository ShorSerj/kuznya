import { useEffect, useRef, useState } from 'react';
import { getOpenStore, getMode, getView, isPaused, openStore, rotateMode, setMode, setView, togglePause, useGame } from '../game/store';
import { STATION_DEFS } from '../game/data';
import { createScene } from '../scene/Scene';
import { BinWindow } from './BinWindow';
import { ChestWindow } from './ChestWindow';
import { ForgeOverlay } from './ForgeOverlay';
import { Dock, SECTIONS, type Section } from './panels/Dock';
import { TopBar } from './TopBar';

export function App() {
  const s = useGame();
  const host = useRef<HTMLDivElement>(null);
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
      // Esc leaves equipment placement first, then closes the chest or storage window, then the open window
      if (e.key === 'Escape') {
        if (getMode()) setMode(null);
        else if (getOpenStore() !== null) openStore(null);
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

  const chest = getOpenStore();
  const opened = chest !== null ? s.stations.find((x) => x.uid === chest) : undefined;
  const smith = s.workers.find((w) => w.isPlayer && w.state === 'minigame');
  const job = smith && s.jobs.find((j) => j.id === smith.jobId);


  return (
    <div className="app">
      <TopBar s={s} />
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
        {/* steps aside while equipment is placed, like the section windows */}
        {opened && !mode && (opened.kind === 'bin' ? <BinWindow key={opened.uid} s={s} uid={opened.uid} /> : <ChestWindow s={s} uid={opened.uid} />)}
      </main>
      {smith && job && <ForgeOverlay key={job.id} worker={smith} job={job} />}
    </div>
  );
}
