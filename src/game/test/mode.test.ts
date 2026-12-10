import { describe, expect, it } from 'vitest';
import { newGame, openTree } from '../state';

describe('game mode', () => {
  it('a new game is normal by default and keeps modest money', () => {
    const s = newGame();
    expect(s.mode).toBe('normal');
    expect(s.coins).toBe(60);
    expect(s.upgrades).not.toContain('helpers');
  });
  it('test mode is stored in the state and opens the tree', () => {
    const s = newGame(() => 0.5, 'test');
    expect(s.mode).toBe('test');
    openTree(s);
    expect(s.upgrades).toContain('helpers');
  });
});
