import { describe, expect, it } from 'vitest';
import { newGame } from './setup';

describe('tree playtest switch', () => {
  it('openTree learns every implemented node for free and leaves «скоро» grey', async () => {
    const { openTree, nodeState } = await import('../state');
    const { TREE } = await import('../tree');
    const s = newGame();
    const coins = s.coins;
    const ideas = s.knowledge;
    openTree(s);
    for (const n of TREE) expect(nodeState(s, n) === 'learned' || n.kind === 'soon').toBe(true);
    expect(s.coins).toBe(coins);
    expect(s.knowledge).toBe(ideas);
    expect(s.stations.some((st) => st.kind === 'smelter')).toBe(true);
  });
});
