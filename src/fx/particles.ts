import { ticker, reducedMotion } from './anim';

export type Shape = 'circle' | 'star' | 'puff' | 'confetti' | 'spark' | 'petal' | 'drop';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  sizeEnd: number;
  color: string;
  rot: number;
  vrot: number;
  shape: Shape;
  alpha: number;
  /** flutter amplitude for confetti / petals */
  wobble: number;
  phase: number;
  /** drawn above (true) or below (false) the SVG actors */
  front: boolean;
}

export type ParticleInit = Partial<Particle> & { x: number; y: number };

/**
 * Canvas particle system drawn in letter coordinates. Two canvases: one under the actors (smoke
 * shadows, dust) and one above (stars, confetti). Mapping is kept in sync with the SVG viewBox.
 */
export class Particles {
  private list: Particle[] = [];
  private ctxs: [CanvasRenderingContext2D, CanvasRenderingContext2D];
  private map = { u: 1, vx: 0, vy: 0, dpr: 1, w: 0, h: 0 };
  private off: () => void;
  readonly factor: number;
  private starPath = makeStarPath();

  constructor(
    private back: HTMLCanvasElement,
    private front: HTMLCanvasElement,
  ) {
    this.ctxs = [back.getContext('2d')!, front.getContext('2d')!];
    this.factor = reducedMotion() ? 0.25 : 1;
    this.off = ticker.add((dt) => this.step(dt));
  }

  /** u = letter units per CSS pixel; (vx, vy) = viewBox origin. */
  resize(wCss: number, hCss: number, u: number, vx: number, vy: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [this.back, this.front]) {
      c.width = Math.round(wCss * dpr);
      c.height = Math.round(hCss * dpr);
      c.style.width = `${wCss}px`;
      c.style.height = `${hCss}px`;
    }
    this.map = { u, vx, vy, dpr, w: wCss, h: hCss };
  }

  emit(init: ParticleInit) {
    const p: Particle = {
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      sizeEnd: 2,
      color: '#fff',
      rot: 0,
      vrot: 0,
      shape: 'circle',
      alpha: 1,
      wobble: 0,
      phase: Math.random() * 6.28,
      front: true,
      ...init,
    };
    this.list.push(p);
    if (this.list.length > 900) this.list.splice(0, this.list.length - 900);
  }

  /** Emit n particles (scaled down under reduced motion) using a generator. */
  burst(n: number, gen: (i: number) => ParticleInit) {
    const count = Math.max(1, Math.round(n * this.factor));
    for (let i = 0; i < count; i++) this.emit(gen(i));
  }

  clear() {
    this.list = [];
  }

  dispose() {
    this.off();
    this.list = [];
  }

  private step(dt: number) {
    const { u, vx, vy, dpr, w, h } = this.map;
    const k = dpr / u;
    for (const ctx of this.ctxs) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w * dpr, h * dpr);
      ctx.setTransform(k, 0, 0, k, -vx * k, -vy * k);
    }
    const alive: Particle[] = [];
    for (const p of this.list) {
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      const damping = Math.exp(-p.drag * dt);
      p.vx *= damping;
      p.vy = p.vy * damping + p.gravity * dt;
      p.x += p.vx * dt + (p.wobble ? Math.sin(p.life * 6 + p.phase) * p.wobble * dt : 0);
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      alive.push(p);
      this.draw(this.ctxs[p.front ? 1 : 0], p);
    }
    this.list = alive;
  }

  private draw(ctx: CanvasRenderingContext2D, p: Particle) {
    const k = p.life / p.maxLife;
    const size = p.size + (p.sizeEnd - p.size) * k;
    // fade in quickly, fade out on the last 40 %
    const a = p.alpha * Math.min(1, k * 8) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
    if (a <= 0.01 || size <= 0) return;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    switch (p.shape) {
      case 'circle':
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'puff':
        // soft cloud: wide faint halo + denser core offset toward the light
        ctx.globalAlpha = a * 0.45;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = a * 0.7;
        ctx.beginPath();
        ctx.arc(p.x - size * 0.18, p.y - size * 0.18, size * 0.68, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'star': {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(size, size);
        ctx.fill(this.starPath);
        ctx.restore();
        break;
      }
      case 'spark':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 2.2, size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      case 'confetti': {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.life * 9 + p.phase)); // flipping paper
        ctx.fillRect(-size, -size * 0.55, size * 2, size * 1.1);
        ctx.restore();
        break;
      }
      case 'petal':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      case 'drop':
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, size * 0.7, size, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    ctx.globalAlpha = 1;
  }
}

function makeStarPath() {
  const path = new Path2D();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1 : 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

/** Standard star explosion used on stroke completion and finales. */
export function starBurst(ps: Particles, x: number, y: number, colors: string[], n = 18, power = 40) {
  ps.burst(n, (i) => {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const v = power * (0.5 + Math.random() * 0.7);
    return {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      drag: 3,
      gravity: 20,
      maxLife: 0.7 + Math.random() * 0.6,
      size: 1.4 + Math.random() * 1.8,
      sizeEnd: 0.3,
      color: colors[i % colors.length],
      shape: Math.random() < 0.7 ? 'star' : 'circle',
      rot: Math.random() * 6,
      vrot: (Math.random() - 0.5) * 10,
    };
  });
}
