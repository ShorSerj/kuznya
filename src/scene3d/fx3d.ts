// Sparks, smoke and dust motes for the 3D scene: one Points cloud per kind,
// a fixed pool of particles updated on the CPU (a few hundred at most).

import * as THREE from 'three';

function dotTexture(soft: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(soft ? 0.2 : 0.4, 'rgba(255,255,255,0.8)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

class Pool {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private next = 0;

  constructor(
    private n: number,
    material: THREE.PointsMaterial,
    private gravity: number,
    private drag: number,
  ) {
    this.pos = new Float32Array(n * 3).fill(-100);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.max = new Float32Array(n).fill(1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(geo, material);
    this.points.frustumCulled = false;
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number) {
    const i = this.next;
    this.next = (this.next + 1) % this.n;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.life[i] = this.max[i] = life;
  }

  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = i * 3;
      if (this.life[i] <= 0) {
        this.pos[k + 1] = -100;
        continue;
      }
      this.vel[k + 1] -= this.gravity * dt;
      const d = Math.max(0, 1 - this.drag * dt);
      for (let a = 0; a < 3; a++) {
        this.vel[k + a] *= d;
        this.pos[k + a] += this.vel[k + a] * dt;
      }
      // sparks bounce off the floor and die out
      if (this.pos[k + 1] < 0.02 && this.vel[k + 1] < 0) {
        this.pos[k + 1] = 0.02;
        this.vel[k + 1] *= -0.3;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

export class Effects3D {
  readonly group = new THREE.Group();
  private spark = new Pool(
    400,
    new THREE.PointsMaterial({ color: '#ffb35c', size: 0.07, map: dotTexture(false), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    6,
    0.6,
  );
  private smoke = new Pool(
    160,
    new THREE.PointsMaterial({ color: '#3a332e', size: 0.6, map: dotTexture(true), transparent: true, opacity: 0.35, depthWrite: false }),
    -0.25,
    0.4,
  );
  private dust = new Pool(
    60,
    new THREE.PointsMaterial({ color: '#c9d4dc', size: 0.035, map: dotTexture(true), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }),
    0,
    0,
  );
  private dustT = 0;

  constructor(private window: THREE.Vector3) {
    this.group.add(this.spark.points, this.smoke.points, this.dust.points);
  }

  sparks(p: THREE.Vector3, n: number, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.8 + Math.random() * 1.6) * power;
      this.spark.emit(p.x, p.y, p.z, Math.cos(a) * sp, (1 + Math.random() * 1.8) * power, Math.sin(a) * sp, 0.4 + Math.random() * 0.5);
    }
  }

  smokeAt(p: THREE.Vector3) {
    this.smoke.emit(p.x + (Math.random() - 0.5) * 0.2, p.y, p.z, (Math.random() - 0.5) * 0.15, 0.5, (Math.random() - 0.5) * 0.15, 2.5);
  }

  update(dt: number) {
    // motes drifting in the window light
    this.dustT -= dt;
    if (this.dustT <= 0) {
      this.dustT = 0.15;
      const w = this.window;
      this.dust.emit(w.x + (Math.random() - 0.5) * 1.2, 0.3 + Math.random() * 1.6, 0.3 + Math.random() * 2.5, (Math.random() - 0.5) * 0.05, 0.02, (Math.random() - 0.5) * 0.05, 6);
    }
    this.spark.update(dt);
    this.smoke.update(dt);
    this.dust.update(dt);
  }
}
