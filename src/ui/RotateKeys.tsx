// Keycaps over the pointer while equipment is placed: Q turns it left, E turns it right.
// The arrows are drawn in SVG: arrow glyphs look different (and poor) in every system font.

function Arc({ flip }: { flip?: boolean }) {
  // a thick arc from under the key sweeping outwards and down, with a solid head
  return (
    <svg className="rk-arrow" viewBox="0 0 64 34" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M58 6 C40 2 22 6 14 20" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <path d="M2 16 L22 14 L10 32 Z" fill="currentColor" />
    </svg>
  );
}

export function RotateKeys({ x, y }: { x: number; y: number }) {
  return (
    <div className="rotate-keys" style={{ left: x, top: y }} aria-hidden>
      <span className="rk rk-left">
        <kbd>Q</kbd>
        <Arc />
      </span>
      <span className="rk rk-right">
        <kbd>E</kbd>
        <Arc flip />
      </span>
    </div>
  );
}
