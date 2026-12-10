import { useEffect, useRef, useState } from 'react';
import { getOpenStore, getMode, isPaused, openStore, rotateMode, setMode, togglePause, useGame } from '../game/store';
import { FLOOR_DEFS, STATION_DEFS, WALL_DEFS } from '../game/data';
import { FOREST_DEFS } from '../game/forestMap';
import { MINE_DEFS } from '../game/mineMap';
import { createScene3D } from '../scene3d/Scene3D';
import { BinWindow } from './BinWindow';
import { ChestWindow } from './ChestWindow';
import { SmelterWindow } from './SmelterWindow';
import { BloomeryWindow } from './BloomeryWindow';
import { ForgeWindow } from './ForgeWindow';
import { DayEndBanner } from './DayEndBanner';
import { ForgeOverlay } from './ForgeOverlay';
import { Dock, SECTIONS, type Section } from './panels/Dock';
import { LocationBar } from './LocationBar';
import { TopBar } from './TopBar';
import { TooltipLayer } from './Tooltip';

export function App() {
  const s = useGame();
  const host = useRef<HTMLDivElement>(null);
  const [noGl, setNoGl] = useState(false);
  const [section, setSection] = useState<Section | null>(null);

  useEffect(() => {
    try {
      return createScene3D(host.current!);
    } catch {
      // no WebGL in this browser: the workshop cannot be drawn, say why
      setNoGl(true);
    }
  }, []);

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
        : mode?.type === 'forest'
          ? mode.kind === 'remove'
            ? 'Снос: кликните предмет на поляне, правый клик — закончить'
            : mode.kind === 'move'
              ? mode.uid != null
                ? 'Куда поставить? Q/E — повернуть, правый клик — отмена'
                : 'Перестановка: кликните предмет на поляне'
              : `Лес: ${FOREST_DEFS[mode.kind].name} — кликните место на поляне, Q/E — повернуть`
        : mode?.type === 'mine'
          ? mode.kind === 'remove'
            ? 'Снос: кликните предмет в шахте, правый клик — закончить'
            : mode.kind === 'move'
              ? mode.uid != null
                ? 'Куда поставить? Q/E — повернуть, правый клик — отмена'
                : 'Перестановка: кликните предмет в шахте'
              : `Шахта: ${MINE_DEFS[mode.kind].name} — кликните место на полу, Q/E — повернуть`
        : mode?.type === 'wall'
          ? mode.kind === 'remove'
            ? 'Снос: кликните стену, правый клик — закончить'
            : `Стройка: ${WALL_DEFS[mode.kind].name} — кликните линию огромной клетки, правый клик — закончить`
          : mode?.type === 'floor'
            ? mode.kind === 'remove'
              ? 'Снять пол: кликните огромную клетку, правый клик — закончить'
              : `Пол: ${FLOOR_DEFS[mode.kind].name} — кликните огромную клетку, правый клик — закончить`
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
        <DayEndBanner s={s} />
        {noGl && <div className="hint3d">Мастерская не рисуется: браузер не дал WebGL. Включите аппаратное ускорение.</div>}
        {!noGl && !modeText && !section && (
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
        <LocationBar s={s} />
        <Dock s={s} open={section} onOpen={setSection} />
        {/* steps aside while equipment is placed, like the section windows */}
        {opened && !mode && (opened.kind === 'bin' ? <BinWindow key={opened.uid} s={s} uid={opened.uid} /> : opened.kind === 'smelter' ? <SmelterWindow s={s} uid={opened.uid} /> : opened.kind === 'bloomery' ? <BloomeryWindow s={s} uid={opened.uid} /> : opened.kind === 'forge' ? <ForgeWindow s={s} uid={opened.uid} /> : <ChestWindow s={s} uid={opened.uid} />)}
      </main>
      {smith && job && <ForgeOverlay key={job.id} worker={smith} job={job} />}
      <TooltipLayer />
    </div>
  );
}
