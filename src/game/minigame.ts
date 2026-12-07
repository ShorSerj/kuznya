// Forging mini-game rules: "hammer rhythm + metal heat".
// A marker swings along a bar; strike when it is in the target zone.
// The blank cools down; striking cold metal cracks it, so reheat in time.

export interface Minigame {
  /** How hard the recipe is for this smith: 0 = at their level, higher = harder. */
  diff: number;
  heat: number;
  pos: number;
  dir: 1 | -1;
  strikesLeft: number;
  strikes: number;
  points: number;
  cracks: number;
  reheats: number;
  /** Seconds left in the forge while reheating; marker frozen. */
  reheating: number;
  last: 'perfect' | 'good' | 'miss' | 'crack' | null;
}

export const COLD = 35;

export function createMinigame(recipeLevel: number, smithLevel: number): Minigame {
  const diff = Math.max(0, recipeLevel - smithLevel + 1);
  const strikes = 3 + recipeLevel;
  return {
    diff,
    heat: 100,
    pos: 0,
    dir: 1,
    strikesLeft: strikes,
    strikes,
    points: 0,
    cracks: 0,
    reheats: 0,
    reheating: 0,
    last: null,
  };
}

export function zone(m: Minigame) {
  const good = Math.max(0.07, 0.16 - 0.03 * m.diff);
  return { good, perfect: good * 0.35 };
}

export function update(m: Minigame, dt: number) {
  if (m.reheating > 0) {
    m.reheating = Math.max(0, m.reheating - dt);
    m.heat = Math.min(100, m.heat + 90 * dt);
    return;
  }
  m.heat = Math.max(0, m.heat - (7 + 3 * m.diff) * dt);
  const speed = 0.9 + 0.25 * m.diff; // bar lengths per second
  m.pos += m.dir * speed * dt;
  if (m.pos >= 1) {
    m.pos = 2 - m.pos;
    m.dir = -1;
  } else if (m.pos <= 0) {
    m.pos = -m.pos;
    m.dir = 1;
  }
}

export function strike(m: Minigame) {
  if (m.strikesLeft === 0 || m.reheating > 0) return;
  m.strikesLeft -= 1;
  if (m.heat < COLD) {
    m.cracks += 1;
    m.last = 'crack';
  } else {
    const d = Math.abs(m.pos - 0.5);
    const z = zone(m);
    if (d <= z.perfect) {
      m.points += 1;
      m.last = 'perfect';
    } else if (d <= z.good) {
      m.points += 0.6;
      m.last = 'good';
    } else {
      m.points += 0.15;
      m.last = 'miss';
    }
  }
  m.heat = Math.max(0, m.heat - 6);
}

export function reheat(m: Minigame) {
  if (m.reheating > 0 || m.strikesLeft === 0) return;
  m.reheating = 1.2;
  m.reheats += 1;
}

export function isDone(m: Minigame) {
  return m.strikesLeft === 0;
}

/** Final score 0..1, turned into quality by scoreToQuality(). */
export function score(m: Minigame) {
  const raw = m.points / m.strikes - 0.15 * m.cracks - 0.03 * Math.max(0, m.reheats - 1);
  return Math.max(0, Math.min(1, raw));
}
