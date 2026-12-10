// The game's hover hints: any element with `className="has-tip" data-tip="…"`. One layer for the whole
// page, positioned in JS and kept inside the screen (Ser: a hint at the left edge of the «Работники»
// window was cut off, because a CSS ::after hint cannot leave a scrolling column). It looks under the
// mouse every frame, so the hint stays while the windows redraw each tick.

import { useEffect, useRef } from 'react';

const GAP = 6;
const MARGIN = 8;

export function TooltipLayer() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let x = -1;
    let y = -1;
    let raf = 0;
    const move = (e: MouseEvent) => {
      x = e.clientX;
      y = e.clientY;
    };
    const leave = () => {
      x = y = -1;
    };
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const box = el.current;
      if (!box) return;
      const host = x < 0 ? null : (document.elementFromPoint(x, y)?.closest('.has-tip[data-tip]') as HTMLElement | null);
      const text = host?.dataset.tip;
      if (!host || !text) {
        box.style.display = 'none';
        return;
      }
      if (box.textContent !== text) box.textContent = text;
      box.style.display = 'block';
      const r = host.getBoundingClientRect();
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      // under the element, centred; above it when there is no room below; always inside the screen
      let left = r.left + r.width / 2 - w / 2;
      left = Math.max(MARGIN, Math.min(window.innerWidth - w - MARGIN, left));
      let top = r.bottom + GAP;
      if (top + h > window.innerHeight - MARGIN) top = Math.max(MARGIN, r.top - GAP - h);
      box.style.left = `${Math.round(left)}px`;
      box.style.top = `${Math.round(top)}px`;
    };
    window.addEventListener('mousemove', move);
    document.addEventListener('mouseleave', leave);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', move);
      document.removeEventListener('mouseleave', leave);
    };
  }, []);
  return <div ref={el} className="tip-layer" role="tooltip" />;
}
