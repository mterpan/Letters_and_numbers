/** Small animation toolkit: rAF ticker, easings, tweens, seeded random. */

export type Updater = (dt: number, t: number) => void | boolean; // return false to unregister

class Ticker {
  private fns = new Set<Updater>();
  private raf = 0;
  private lastT = 0;
  time = 0;

  add(fn: Updater): () => void {
    this.fns.add(fn);
    if (!this.raf) this.start();
    return () => this.fns.delete(fn);
  }

  private start() {
    this.lastT = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastT) / 1000); // clamp after tab switches
      this.lastT = now;
      this.time += dt;
      for (const fn of [...this.fns]) {
        if (fn(dt, this.time) === false) this.fns.delete(fn);
      }
      this.raf = this.fns.size ? requestAnimationFrame(loop) : 0;
    };
    this.raf = requestAnimationFrame(loop);
  }
}

export const ticker = new Ticker();

/** A group of updaters / timers that can all be cancelled together (one per screen or reward). */
export class Scope {
  private offs: Array<() => void> = [];
  dead = false;

  add(fn: Updater) {
    if (this.dead) return () => {};
    const off = ticker.add(fn);
    this.offs.push(off);
    return off;
  }

  /** Promise-based tween; resolves when done (or immediately if the scope is disposed). */
  tween(duration: number, fn: (k: number) => void, ease: (k: number) => number = easeInOutCubic): Promise<void> {
    return new Promise((resolve) => {
      if (this.dead) return resolve();
      let t = 0;
      fn(ease(0));
      this.add((dt) => {
        if (this.dead) {
          resolve();
          return false;
        }
        t += dt;
        const k = Math.min(1, t / duration);
        fn(ease(k));
        if (k >= 1) {
          resolve();
          return false;
        }
      });
    });
  }

  wait(seconds: number): Promise<void> {
    return this.tween(seconds, () => {}, (k) => k);
  }

  later(seconds: number, fn: () => void) {
    void this.wait(seconds).then(() => !this.dead && fn());
  }

  onDispose(fn: () => void) {
    this.offs.push(fn);
  }

  dispose() {
    this.dead = true;
    for (const off of this.offs) off();
    this.offs = [];
  }
}

// --- easings ---
export const linear = (k: number) => k;
export const easeInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const easeOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeInCubic = (k: number) => k * k * k;
export const easeOutQuad = (k: number) => 1 - (1 - k) * (1 - k);
export const easeInOutSine = (k: number) => -(Math.cos(Math.PI * k) - 1) / 2;
export const easeOutBack = (k: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};
export const easeOutElastic = (k: number) => {
  if (k === 0 || k === 1) return k;
  return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};
export const easeOutBounce = (k: number) => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (k < 1 / d1) return n1 * k * k;
  if (k < 2 / d1) return n1 * (k -= 1.5 / d1) * k + 0.75;
  if (k < 2.5 / d1) return n1 * (k -= 2.25 / d1) * k + 0.9375;
  return n1 * (k -= 2.625 / d1) * k + 0.984375;
};

/** Critically damped spring step toward a target (frame-rate independent smoothing). */
export function damp(current: number, target: number, lambda: number, dt: number) {
  return target + (current - target) * Math.exp(-lambda * dt);
}

/** Mulberry32 seeded PRNG: decor stays identical for a given letter. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(r, {
    range: (lo: number, hi: number) => lo + r() * (hi - lo),
    pick: <T>(arr: readonly T[]): T => arr[Math.floor(r() * arr.length)],
  });
}
export type Rng = ReturnType<typeof rng>;

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
