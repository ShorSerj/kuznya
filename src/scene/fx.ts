// Particle effects (sparks, smoke) and a tiny event bus so the React
// mini-game can ask the scene for a burst of sparks on each strike.

import { Container, Graphics } from 'pixi.js';

type Kind = 'spark' | 'smoke';

interface Particle {
  g: Graphics;
  kind: Kind;
  vx: number;
  vy: number;
  life: number;
  max: number;
}

const strikeListeners = new Set<(quality: 'perfect' | 'good' | 'miss' | 'crack') => void>();

export function onStrike(fn: (q: 'perfect' | 'good' | 'miss' | 'crack') => void) {
  strikeListeners.add(fn);
  return () => strikeListeners.delete(fn);
}

export function emitStrike(q: 'perfect' | 'good' | 'miss' | 'crack') {
  strikeListeners.forEach((l) => l(q));
}

const SPARK_COLORS = [0xffe2a0, 0xffb35c, 0xff8a3d];

export class Particles {
  readonly layer = new Container();
  private list: Particle[] = [];

  sparks(x: number, y: number, n: number, power = 1) {
    for (let i = 0; i < n; i++) {
      const g = new Graphics().rect(-1.5, -1.5, 3, 3).fill(SPARK_COLORS[i % 3]);
      g.position.set(x, y);
      g.blendMode = 'add';
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = (90 + Math.random() * 160) * power;
      const max = 0.35 + Math.random() * 0.35;
      this.layer.addChild(g);
      this.list.push({ g, kind: 'spark', vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: max, max });
    }
  }

  /** Grey smoke; steam (from the quench barrel) is paler. */
  smoke(x: number, y: number, color = 0x8a8178) {
    const s = 3 + Math.random() * 3;
    const g = new Graphics().rect(-s / 2, -s / 2, s, s).fill(color);
    g.position.set(x + (Math.random() - 0.5) * 8, y);
    g.alpha = 0;
    const max = 2.2 + Math.random();
    this.layer.addChild(g);
    this.list.push({ g, kind: 'smoke', vx: 4 + Math.random() * 6, vy: -18 - Math.random() * 8, life: max, max });
  }

  update(dt: number) {
    for (const p of this.list) {
      p.life -= dt;
      p.g.x += p.vx * dt;
      p.g.y += p.vy * dt;
      const t = p.life / p.max;
      if (p.kind === 'spark') {
        p.vy += 420 * dt;
        p.g.alpha = Math.min(1, t * 2);
      } else {
        p.g.alpha = 0.22 * Math.sin(Math.PI * t);
        p.g.scale.set(1 + (1 - t) * 1.5);
      }
    }
    const dead = this.list.filter((p) => p.life <= 0);
    dead.forEach((p) => p.g.destroy());
    if (dead.length) this.list = this.list.filter((p) => p.life > 0);
  }
}
