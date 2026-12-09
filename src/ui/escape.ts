// Esc for cards over the screen (process card, item info, order picker): they can stand
// on each other, so Esc closes only the top one, and never the window under them.

import { useEffect, useRef } from 'react';

const stack: (() => void)[] = [];

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || stack.length === 0) return;
  e.stopImmediatePropagation();
  stack[stack.length - 1]();
}

/** Closes this card on Esc while it is the topmost one open. */
export function useEsc(onClose: () => void) {
  // the card keeps its place in the stack from mount, whatever its handler becomes
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const close = () => ref.current();
    if (stack.length === 0) window.addEventListener('keydown', onKey, true);
    stack.push(close);
    return () => {
      stack.splice(stack.indexOf(close), 1);
      if (stack.length === 0) window.removeEventListener('keydown', onKey, true);
    };
  }, []);
}
