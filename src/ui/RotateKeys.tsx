// Keycaps over the pointer while equipment is placed: Q turns it left, E turns it right.

export function RotateKeys({ x, y }: { x: number; y: number }) {
  return (
    <div className="rotate-keys" style={{ left: x, top: y }} aria-hidden>
      <span className="rk">
        <kbd>Q</kbd>
        <span className="rk-arrow">↶</span>
      </span>
      <span className="rk">
        <kbd>E</kbd>
        <span className="rk-arrow">↷</span>
      </span>
    </div>
  );
}
