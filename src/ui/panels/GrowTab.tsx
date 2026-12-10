// «Дерево мастерства»: the skills of the smithy as a radial graph: «Кузня» in the
// centre, four branches (left workers, right crafts, up metals, down workshop and trade).
// It scrolls both ways and can be dragged like a map; it opens centred on «Кузня».
// Learned nodes and the lines between them are green; a node's hover shows
// «НАЗВАНИЕ – описание», a click opens its card (what it gives, a picture, «Изучить»).

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NODE_BY_ID, TREE, goalAt, type TreeNode } from '../../game/tree';
import {
  goalText,
  ideasWord,
  isLearned,
  learnNode,
  learnableCount,
  nodeBlocker,
  nodeCost,
  nodeState,
  type GameState,
} from '../../game/state';
import { act } from '../../game/store';
import { useEsc } from '../escape';
import { PixelIcon } from '../PixelIcon';
import { ProcessButton } from '../ProcessCard';
import { ICONS as RES_ICONS } from '../ResourceBar';
import { nodeArt, nodeShot, type Art } from '../treeArt';

const GAP_X = 124;
const GAP_Y = 100;
const NODE = 56;
const PAD = 40;
const MIN_X = Math.min(...TREE.map((n) => n.x));
const MIN_Y = Math.min(...TREE.map((n) => n.y));
const WIDTH = PAD * 2 + (Math.max(...TREE.map((n) => n.x)) - MIN_X) * GAP_X + NODE;
const HEIGHT = PAD * 2 + (Math.max(...TREE.map((n) => n.y)) - MIN_Y) * GAP_Y + NODE;
const ROMAN = ['', 'I', 'II', 'III', 'IV'];
/** Zoom range; the wheel zooms toward the cursor, as on big passive trees. */
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 1.6;
const ZOOM_STEP = 1.15;

/** Top-left corner of a node on the canvas. */
const pos = (n: TreeNode) => ({ x: PAD + (n.x - MIN_X) * GAP_X, y: PAD + (n.y - MIN_Y) * GAP_Y });

function ArtView({ art, className }: { art: Art; className: string }) {
  return 'img' in art ? <img className={className} src={art.img} alt="" draggable={false} /> : <PixelIcon icon={art.icon} className={className} />;
}

/** Price line: ideas for a recipe, coins for an upgrade. */
function Cost({ n }: { n: TreeNode }) {
  const c = nodeCost(n);
  if (c.ideas > 0)
    return (
      <span className="tree-cost">
        {c.ideas} <PixelIcon icon={RES_ICONS.idea} className="tree-cost-icon" />
      </span>
    );
  if (c.coins > 0)
    return (
      <span className="tree-cost">
        {c.coins} <PixelIcon icon={RES_ICONS.coins} className="tree-cost-icon" />
      </span>
    );
  return null;
}

export function GrowTab({ s }: { s: GameState }) {
  const [tip, setTip] = useState<{ id: string; r: DOMRect } | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);

  const width = WIDTH;
  const height = HEIGHT;
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  // where to scroll once the new size is laid out: keeps the point under the cursor in place
  const pending = useRef<{ left: number; top: number } | null>(null);

  /** Zooms to z around a point of the view (client coordinates); without one, around the view's centre. */
  const zoomTo = (z: number, at?: { x: number; y: number }) => {
    const el = scroll.current;
    if (!el) return;
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
    const r = el.getBoundingClientRect();
    const vx = at ? at.x - r.left : el.clientWidth / 2;
    const vy = at ? at.y - r.top : el.clientHeight / 2;
    // the graph point under (vx, vy), in unscaled canvas pixels
    const gx = (el.scrollLeft + vx) / zoomRef.current;
    const gy = (el.scrollTop + vy) / zoomRef.current;
    zoomRef.current = next;
    pending.current = { left: gx * next - vx, top: gy * next - vy };
    setZoom(next);
  };

  /** The whole tree in view. */
  const fitAll = () => {
    const el = scroll.current;
    if (!el) return;
    const z = Math.min(el.clientWidth / width, el.clientHeight / height);
    zoomRef.current = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
    pending.current = { left: 0, top: 0 };
    setZoom(zoomRef.current);
  };

  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el || !pending.current) return;
    el.scrollLeft = pending.current.left;
    el.scrollTop = pending.current.top;
    pending.current = null;
  }, [zoom]);

  // open with «Кузня» in the middle of the view
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const c = pos(NODE_BY_ID.smithy);
    el.scrollLeft = c.x + NODE / 2 - el.clientWidth / 2;
    el.scrollTop = c.y + NODE / 2 - el.clientHeight / 2;
  }, []);

  // the wheel zooms (React's wheel handler is passive and cannot stop the page scrolling)
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setTip(null);
      zoomTo(zoomRef.current * (e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP), { x: e.clientX, y: e.clientY });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // zoomTo reads only refs, so the first one stays valid
  }, []);

  const goal = goalAt(s.goal.i);
  const [before, bold, after] = goalText(s.goal.i);
  const free = learnableCount(s);

  // lines: grey first, green (both ends learned) on top
  const edges = TREE.flatMap((n) =>
    n.after.map((pid) => {
      const p = NODE_BY_ID[pid];
      const a = pos(p);
      const b = pos(n);
      // centre to centre (the nodes hide the ends), bending along the way the branch runs
      const x1 = a.x + NODE / 2;
      const y1 = a.y + NODE / 2;
      const x2 = b.x + NODE / 2;
      const y2 = b.y + NODE / 2;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const d =
        Math.abs(x2 - x1) >= Math.abs(y2 - y1)
          ? `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`
          : `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
      return { key: `${pid}-${n.id}`, d, on: isLearned(s, p) && isLearned(s, n) };
    }),
  ).sort((e1, e2) => Number(e1.on) - Number(e2.on));

  return (
    <div className="tree">
      <div className="tree-top">
        <div className="tree-goal">
          {before}
          <b>{bold}</b>
          {after}
          <div className="tree-goal-n">
            {s.goal.n}/{goal.n} <span className="muted">· награда {goal.ideas} {ideasWord(goal.ideas)}</span>
          </div>
        </div>
        <div className={`tree-free ${free > 0 ? 'on' : ''}`}>
          Число навыков, которые можно разблокировать: <b>{free}</b>
        </div>
      </div>
      <div
        className="tree-scroll"
        ref={scroll}
        // the graph can be dragged like a map
        onPointerDown={(e) => {
          const el = scroll.current!;
          drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const el = scroll.current;
          if (!d || !el) return;
          if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true;
          if (!d.moved) return;
          el.scrollLeft = d.left - (e.clientX - d.x);
          el.scrollTop = d.top - (e.clientY - d.y);
        }}
        onPointerUp={() => setTimeout(() => (drag.current = null))}
        onPointerLeave={() => (drag.current = null)}
      >
        <div className="tree-sizer" style={{ width: width * zoom, height: height * zoom }}>
        <div className="tree-canvas" style={{ width, height, transform: `scale(${zoom})` }}>
          <svg className="tree-lines" width={width} height={height} aria-hidden>
            {edges.map((e) => (
              <path key={e.key} d={e.d} className={e.on ? 'on' : ''} />
            ))}
          </svg>
          {TREE.map((n) => {
            const p = pos(n);
            const st = nodeState(s, n);
            const ready = st === 'open' && nodeBlocker(s, n) === null;
            return (
              <button
                key={n.id}
                className={`tree-node ${st} ${ready ? 'ready' : ''}`}
                style={{ left: p.x, top: p.y }}
                aria-label={n.name}
                onMouseEnter={(e) => setTip({ id: n.id, r: e.currentTarget.getBoundingClientRect() })}
                onMouseLeave={() => setTip(null)}
                onClick={() => {
                  if (drag.current?.moved) return;
                  setTip(null);
                  setInfo(n.id);
                }}
              >
                <ArtView art={nodeArt(n.id)} className="tree-node-art" />
                {n.tier && <span className="tree-tier">{ROMAN[n.tier]}</span>}
                {st === 'learned' && <span className="tree-check">✓</span>}
                {st === 'soon' && <span className="tree-soon">скоро</span>}
              </button>
            );
          })}
        </div>
        </div>
      </div>
      <div className="tree-zoom">
        <button className="small" onClick={() => zoomTo(zoomRef.current / ZOOM_STEP)} disabled={zoom <= ZOOM_MIN} aria-label="Отдалить">
          −
        </button>
        <span className="tree-zoom-n">{Math.round(zoom * 100)}%</span>
        <button className="small" onClick={() => zoomTo(zoomRef.current * ZOOM_STEP)} disabled={zoom >= ZOOM_MAX} aria-label="Приблизить">
          +
        </button>
        <button className="small" onClick={fitAll}>
          Всё дерево
        </button>
      </div>
      {tip &&
        createPortal(
          <div className="tree-tip" style={{ left: tip.r.right + 8, top: tip.r.top }}>
            <b>{NODE_BY_ID[tip.id].name.toUpperCase()}</b> – {NODE_BY_ID[tip.id].desc}
            <TipStatus s={s} n={NODE_BY_ID[tip.id]} />
          </div>,
          document.body,
        )}
      {info && createPortal(<NodeInfo s={s} n={NODE_BY_ID[info]} onClose={() => setInfo(null)} />, document.body)}
    </div>
  );
}

function TipStatus({ s, n }: { s: GameState; n: TreeNode }) {
  const st = nodeState(s, n);
  if (st === 'learned') return <div className="tree-tip-state ok">Изучено</div>;
  if (st === 'soon') return <div className="tree-tip-state muted">Скоро</div>;
  const why = nodeBlocker(s, n);
  return (
    <div className="tree-tip-state">
      <Cost n={n} /> {why ? <span className="muted">· {why}</span> : <span className="ok">· можно изучить</span>}
    </div>
  );
}

/** The card of one node: what it gives and a picture; «Изучить» while it is not learned. */
function NodeInfo({ s, n, onClose }: { s: GameState; n: TreeNode; onClose: () => void }) {
  useEsc(onClose);
  const st = nodeState(s, n);
  const why = nodeBlocker(s, n);
  const title = n.tier ? `${n.name} ${ROMAN[n.tier]}` : n.name;
  return (
    <div className="process-overlay" onClick={onClose}>
      <div className="tree-info" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="window-head">
          <h2>{title}</h2>
          <button className="small ghost" onClick={onClose} title="Закрыть (Esc)" aria-label="Закрыть">
            ×
          </button>
        </div>
        <p className="tree-info-text">{n.info}</p>
        <div className="tree-info-pic">
          <ArtView art={nodeShot(n.id)} className="tree-info-art" />
        </div>
        <div className="tree-info-foot">
          {n.recipe && (
            <span className="tree-info-process">
              Техпроцесс <ProcessButton s={s} recipeId={n.recipe} />
            </span>
          )}
          {st === 'learned' && <span className="ok">✓ Изучено</span>}
          {st === 'soon' && <span className="muted">Скоро: появится в следующих версиях</span>}
          {(st === 'open' || st === 'locked') && (
            <>
              <span>
                Цена: <Cost n={n} />
                {why && <span className="muted"> · {why}</span>}
              </span>
              <button disabled={why !== null} onClick={() => act((g) => learnNode(g, n.id))}>
                Изучить
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
