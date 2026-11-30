/**
 * MONTAGNES theme (shape: zigzags). Front view of a mountain landscape.
 *  decor     : early-morning sky, pale far ranges, a meadow with fir trees at the foot.
 *  transform : the zigzag becomes a mountain range rising behind the line, left to right in tracing
 *              direction; a snow cap falls on each peak.
 *  reward    : a little mountain goat climbs the ridge exactly as traced, slower going up, trotting
 *              down, and bleats on every summit (a flag pops up there). At the end the sun rises
 *              behind the peaks, the snow sparkles, an eagle glides over, then the finale.
 *  taps      : the goat bleats and hops; peaks puff snow; fir trees shake.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, pointAt } from '../../engine/geometry';
import { easeOutBack, easeOutCubic } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, clouds, hills, ground, gradient, Runner, bounds, wipe } from '../side/kit';

const GROUND = 80;

function drawGoat(): { g: SVGGElement; legs: SVGElement[] } {
  const g = s('g');
  const legs: SVGElement[] = [];
  for (const x of [-2.4, -1.2, 1.4, 2.6]) {
    const l = s('rect', { x: x - 0.35, y: 1.2, width: 0.7, height: 3, rx: 0.3, fill: '#495057' });
    legs.push(l);
    g.appendChild(l);
  }
  g.appendChild(s('ellipse', { cx: 0, cy: 0, rx: 3.8, ry: 2.3, fill: '#f8f9fa', stroke: '#ced4da', 'stroke-width': 0.3 }));
  g.appendChild(s('path', { d: 'M-3.6 -0.8 L-4.8 -2 L-4 -0.2 Z', fill: '#f8f9fa' }));
  g.appendChild(s('ellipse', { cx: 3.8, cy: -2, rx: 1.8, ry: 1.4, fill: '#f8f9fa', stroke: '#ced4da', 'stroke-width': 0.3 }));
  g.appendChild(s('path', { d: 'M3.2 -3.2 Q2.2 -5.6 0.8 -5.2', fill: 'none', stroke: '#a07855', 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
  g.appendChild(s('path', { d: 'M4 -3.2 Q3.4 -5.8 1.8 -5.8', fill: 'none', stroke: '#c49a6c', 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
  g.appendChild(s('circle', { cx: 4.4, cy: -2.3, r: 0.3, fill: P.ink }));
  g.appendChild(s('path', { d: 'M5.2 -1 L5.4 0.6 L4.8 -0.6 Z', fill: '#ced4da' })); // beard
  g.appendChild(s('ellipse', { cx: 2.6, cy: -2.6, rx: 0.9, ry: 0.4, fill: '#f1f3f5', transform: 'rotate(-30 2.6 -2.6)' }));
  return { g, legs };
}

function fir(x: number, y: number, h: number): SVGGElement {
  const g = s('g', { transform: `translate(${x} ${y})` });
  g.appendChild(s('rect', { x: -0.5, y: -1.5, width: 1, height: 1.6, fill: P.trunk }));
  g.appendChild(s('path', { d: `M0 ${-h} L${h * 0.32} ${-h * 0.45} L${-h * 0.32} ${-h * 0.45} Z`, fill: '#2b8a3e' }));
  g.appendChild(s('path', { d: `M0 ${-h * 0.7} L${h * 0.4} -1.2 L${-h * 0.4} -1.2 Z`, fill: '#2f9e44' }));
  return g;
}

/** arc lengths of the peaks */
function peaksOf(ctx: ThemeCtx): number[] {
  const p = ctx.strokes[0];
  const out: number[] = [];
  const ys = p.pts.map((q) => q.y);
  for (let i = 2; i < ys.length - 2; i++) if (ys[i] < ys[i - 1] && ys[i] <= ys[i + 1] && ys[i] < 40) out.push(i * p.step);
  return out;
}

interface Scene {
  sun: SVGGElement;
  sunPos: Pt;
  skyWarm: SVGRectElement;
  firs: Array<{ g: SVGGElement; x: number; y: number }>;
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const montagnesTheme: ThemeModule = {
  id: 'montagnes',
  ghost: { fill: 'rgba(255,255,255,0.65)', edge: 'rgba(95,61,196,0.3)' },
  ink: '#5f3dc4',

  decor(ctx) {
    const b = sky(ctx, [[0, '#748ffc'], [0.55, '#bac8ff'], [1, '#ffe8cc']]);
    const g = ctx.stage.layers.ground;
    // warm dawn light that grows at the finale
    const skyWarm = s('rect', { x: b.L, y: b.T, width: b.R - b.L, height: b.B - b.T, fill: gradient(ctx, [[0, '#ffd8a8'], [0.6, '#ffc9c9'], [1, '#fff3bf']]), opacity: 0 });
    g.appendChild(skyWarm);
    // the sun, hidden behind the range until the finale
    const sun = s('g');
    sun.append(s('circle', { r: 11, fill: '#fff3bf', opacity: 0.5 }), s('circle', { r: 8, fill: '#ffd43b' }), s('circle', { r: 6.4, fill: '#ffe066' }));
    g.appendChild(sun);
    const sunPos = { x: 57, y: 62 };
    place(sun, sunPos.x, sunPos.y + 20);
    clouds(ctx, b.T + 24, 6);
    // pale far ranges
    for (const [y, col, amp, w] of [
      [44, '#91a7ff', 14, 26],
      [56, '#a5b4fc', 10, 18],
    ] as const) {
      let d = `M${b.L} ${b.B} L${b.L} ${y}`;
      for (let x = b.L, k = 0; x <= b.R + w; x += w, k++) d += ` L${x + w / 2} ${y - amp * (0.6 + 0.4 * Math.sin(k * 1.7))} L${x + w} ${y}`;
      d += ` L${b.R + w} ${b.B} Z`;
      g.appendChild(s('path', { d, fill: col, opacity: 0.8 }));
    }
    hills(ctx, GROUND - 3, '#a9e34b', 4, 50);
    ground(ctx, GROUND, '#82c91e', '#66a80f');
    const firs: Scene['firs'] = [];
    for (let x = b.L + 3; x < b.R; x += ctx.rand.range(5, 9)) {
      const y = GROUND + ctx.rand.range(1, 14);
      const t = fir(x, y, ctx.rand.range(6, 10));
      ctx.stage.layers.shadows.appendChild(t);
      firs.push({ g: t, x, y });
    }
    scenes.set(ctx, { sun, sunPos, skyWarm, firs });
  },

  demoActor() {
    const g = s('g');
    g.appendChild(drawGoat().g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const first = p.pts[0];
    const last = p.pts[p.pts.length - 1];
    const body = s('g');
    const rock = s('path', { d: `${p.d} L${last.x + 6} ${GROUND + 2} L${first.x - 6} ${GROUND + 2} Z`, fill: gradient(ctx, [[0, '#9c88d8'], [0.6, '#7048e8'], [1, '#5f3dc4']]) });
    const shade = s('path', { d: p.d, fill: 'none', stroke: '#5f3dc4', 'stroke-width': 1.2, 'stroke-linejoin': 'round' });
    body.append(rock, shade);
    // a lighter face on the left of each mountain
    const pts = p.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    for (let i = 2; i + 3 < pts.length; i += 4) {
      const [x0, y0, x1, y1] = [pts[i - 2], pts[i - 1], pts[i], pts[i + 1]];
      if (y1 < y0) body.appendChild(s('path', { d: `M${x0} ${y0} L${x1} ${y1} L${x1 + 2} ${y0} Z`, fill: '#b197fc', opacity: 0.55 }));
    }
    ctx.stage.layers.track.appendChild(body);
    const wipeK = wipe(ctx, body, first.x - 8, last.x + 8);
    const ridge = s('path', { d: p.d, fill: 'none', stroke: '#e5dbff', 'stroke-width': 0.6, 'stroke-linejoin': 'round' });
    ctx.stage.layers.track.appendChild(ridge);
    const rr = prepReveal(ridge, p.length);
    const peaks = peaksOf(ctx);
    let pi = 0;
    await sweepStrokes(
      ctx,
      1.6,
      (i, front, k) => {
        wipeK(Math.min(1, (pointAt(p, front).x - first.x + 8) / (last.x - first.x + 16)));
        rr(front);
        fadeInk(ctx, i, k);
        if (Math.random() < 0.4) {
          const q = pointAt(p, front);
          ctx.stage.particles.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 8, vy: -4 - Math.random() * 6, size: 0.8, sizeEnd: 0.2, maxLife: 0.6, color: '#d0bfff', shape: 'circle' });
        }
        while (pi < peaks.length && peaks[pi] + 6 <= front) {
          const q = pointAt(p, peaks[pi]);
          const cap = s('path', { d: 'M0 0 L4.6 7.4 L3 6.4 L1.6 8 L0 6.6 L-1.6 8 L-3 6.4 L-4.6 7.4 Z', fill: P.white });
          ctx.stage.layers.track.appendChild(cap);
          void ctx.scope.tween(0.45, (t) => place(cap, q.x, q.y - (1 - t) * 6, 0, 1, Math.max(0.01, t)), easeOutBack);
          sfx.pop(0.9 + pi * 0.1);
          pi++;
        }
      },
      () => {
        wipeK(1);
        sfx.rocks();
      },
    );
  },

  reward(ctx) {
    return new MontagnesReward(ctx, scenes.get(ctx)!);
  },
};

class MontagnesReward implements RewardRun {
  private runner: Runner;
  private goat = drawGoat();
  private goatPos: Pt = { x: 0, y: 0 };
  private peaks: number[];
  private nextPeak = 0;
  private pause = 0;
  private hop = 0;
  private partied = false;
  private flags: SVGGElement[] = [];

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.goat.g);
    this.peaks = peaksOf(ctx);
    this.runner = new Runner(ctx, 56, 3, 140);
    // slower going up, trotting down
    this.runner.speedAt = (st) => (this.pause > 0 ? 0 : st.stroke < 0 ? 1 : Math.sin(st.a) < 0 ? 0.65 : 1.25);
    this.pause = 0.5;
    ctx.scope.later(0.3, () => sfx.bleat());
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    this.pause = Math.max(0, this.pause - dt);
    this.hop = Math.max(0, this.hop - dt);
    const st = this.runner.update(dt);
    if (st.stroke < 0) this.nextPeak = 0;
    const pk = this.peaks[this.nextPeak];
    if (st.stroke === 0 && pk !== undefined && st.local >= pk) {
      this.nextPeak++;
      this.pause = 0.45;
      this.hop = 0.4;
      sfx.bleat();
      const q = pointAt(this.ctx.strokes[0], pk);
      starBurst(this.ctx.stage.particles, q.x, q.y - 2, [P.white, '#e5dbff', P.yellowLight], 10, 18);
      if (this.flags.length < this.peaks.length) this.plantFlag(q);
    }
    if (st.stroke === 0 && st.local > this.ctx.strokes[0].length - 1 && !this.partied) this.finale();
    const moving = this.pause <= 0 && st.stroke >= 0;
    this.goat.legs.forEach((l, i) => l.setAttribute('transform', moving ? `rotate(${Math.sin(t * 16 + i * 1.6) * 22} ${[-2.4, -1.2, 1.4, 2.6][i]} 1.2)` : ''));
    const hopY = this.hop > 0 ? Math.sin((this.hop / 0.4) * Math.PI) * 3 : 0;
    // stands on the ridge (feet on the line), leaning with the slope
    const tilt = Math.max(-35, Math.min(35, deg(st.a) * 0.7));
    this.goatPos = { x: st.x, y: st.y - 4 - hopY };
    place(this.goat.g, this.goatPos.x, this.goatPos.y, tilt, Math.max(0.01, st.scale) * 1.25);
  }

  private plantFlag(q: Pt) {
    const f = s('g');
    f.appendChild(s('rect', { x: -0.25, y: -7, width: 0.5, height: 7, fill: '#495057' }));
    f.appendChild(s('path', { d: 'M0.25 -7 L4 -5.8 L0.25 -4.6 Z', fill: ['#ff6b6b', '#ffd43b', '#4dabf7'][this.flags.length % 3], class: 'flap' }));
    this.ctx.stage.layers.track.appendChild(f);
    this.flags.push(f);
    void this.ctx.scope.tween(0.35, (k) => place(f, q.x + 0.8, q.y + 1, 0, 1, Math.max(0.01, k)), easeOutBack);
  }

  private finale() {
    this.partied = true;
    const ctx = this.ctx;
    const sc = this.sc;
    void ctx.scope.tween(2.2, (k) => {
      place(sc.sun, sc.sunPos.x, sc.sunPos.y + 20 - k * 52);
      sc.skyWarm.setAttribute('opacity', String(0.75 * k));
    }, easeOutCubic);
    sfx.sparkle();
    // the snow sparkles on every peak
    const p = ctx.strokes[0];
    this.peaks.forEach((pk, i) => ctx.scope.later(0.5 + i * 0.25, () => {
      const q = pointAt(p, pk);
      starBurst(ctx.stage.particles, q.x, q.y + 3, [P.white, P.yellowLight, '#ffc9c9'], 14, 22);
    }));
    // an eagle glides over the range
    const b = bounds(ctx, 0);
    const eagle = s('g');
    const wing = s('path', { d: '', fill: '#8d5a3b' });
    eagle.append(wing, s('ellipse', { rx: 2.4, ry: 1, fill: '#6f4e37' }), s('circle', { cx: 2.6, cy: -0.4, r: 0.9, fill: P.white }), s('path', { d: 'M3.4 -0.4 L4.4 0 L3.4 0.3 Z', fill: '#ffd43b' }));
    ctx.stage.layers.sky.appendChild(eagle);
    let ex = b.L - 10;
    const ey = Math.max(b.T + 30, 6);
    ctx.scope.add((dt, t) => {
      ex += dt * 16;
      const f = Math.sin(t * 3) * 2;
      wing.setAttribute('d', `M-1 0 Q-4 ${-3 + f} -8 ${-1 + f} Q-4 -0.5 -1 0.6 Z M1 0 Q4 ${-3 + f} 8 ${-1 + f} Q4 -0.5 1 0.6 Z`);
      place(eagle, ex, ey + Math.sin(t * 0.8) * 3, 0, 1.3);
      if (ex > b.R + 20) {
        eagle.remove();
        return false;
      }
    });
    ctx.scope.later(0.6, () => celebrate(ctx, { colors: ['#ffd43b', '#ff8787', '#b197fc', P.white, '#74c0fc'], confetti: 'star' }));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (Math.hypot(q.x - this.goatPos.x, q.y - this.goatPos.y) < 6) {
      sfx.bleat();
      this.hop = 0.4;
      return true;
    }
    const p = ctx.strokes[0];
    for (const pk of this.peaks) {
      const top = pointAt(p, pk);
      if (Math.abs(q.x - top.x) < 7 && q.y > top.y - 4 && q.y < top.y + 14) {
        sfx.whoosh();
        ctx.stage.particles.burst(20, () => ({ x: top.x + (Math.random() - 0.5) * 4, y: top.y + 2, vx: (Math.random() - 0.5) * 24, vy: -6 - Math.random() * 12, gravity: 20, size: 0.6, sizeEnd: 0.3, maxLife: 1.2, color: P.white, shape: 'circle' }));
        return true;
      }
    }
    for (const f of this.sc.firs) {
      if (Math.abs(q.x - f.x) < 3 && q.y < f.y + 1 && q.y > f.y - 10) {
        f.g.animate([{ transform: `translate(${f.x}px, ${f.y}px) rotate(0)` }, { transform: `translate(${f.x}px, ${f.y}px) rotate(8deg)` }, { transform: `translate(${f.x}px, ${f.y}px) rotate(-6deg)` }, { transform: `translate(${f.x}px, ${f.y}px) rotate(0)` }], { duration: 500 });
        sfx.pop(0.8);
        return true;
      }
    }
    return false;
  }
}
