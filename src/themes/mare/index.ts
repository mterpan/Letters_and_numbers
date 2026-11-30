/**
 * MARE theme (shape: bridges / arches). Side view of a pond.
 *  decor     : sky, willows and reeds, the pond surface along the foot of the arches.
 *  transform : each arch becomes a sparkling jump trail (in tracing direction) and a lily pad pops
 *              up at the foot of every arch.
 *  reward    : a frog jumps from lily pad to lily pad following the arches exactly as traced, legs
 *              stretched in the air and folded on landing, with a little splash and a croak at each
 *              pad. At the end, little frogs pop out of the water on every pad and croak in chorus,
 *              dragonflies dance, then the finale.
 *  taps      : frogs croak and hop; pads bob; the water ripples and a fish jumps.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, pointAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, sun, clouds, hills, gradient, splash, Runner, bounds } from '../side/kit';

const WATER = 69;

function drawFrog(small = false): { g: SVGGElement; legs: SVGGElement; folded: SVGGElement } {
  const g = s('g', { transform: small ? 'scale(0.6)' : '' });
  const legs = s('g'); // stretched (in the air)
  legs.appendChild(s('path', { d: 'M-2.4 1.4 L-6.6 3.6 L-8.4 3.2', fill: 'none', stroke: '#2f9e44', 'stroke-width': 1.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  legs.appendChild(s('path', { d: 'M1.8 1.8 L3.6 4.2', fill: 'none', stroke: '#2f9e44', 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
  const folded = s('g'); // sitting
  folded.appendChild(s('ellipse', { cx: -2.2, cy: 1.8, rx: 2.4, ry: 1.4, fill: '#40c057' }));
  folded.appendChild(s('path', { d: 'M-3.6 3 L-0.4 3.2', stroke: '#2f9e44', 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
  folded.appendChild(s('path', { d: 'M1.6 2 L2.4 3.4', stroke: '#2f9e44', 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
  g.append(legs, folded);
  g.appendChild(s('ellipse', { cx: 0, cy: 0, rx: 3.6, ry: 2.6, fill: '#51cf66' }));
  g.appendChild(s('ellipse', { cx: 0.6, cy: 0.9, rx: 2.4, ry: 1.3, fill: '#d3f9d8' }));
  for (const x of [0.6, 2.8]) {
    g.appendChild(s('circle', { cx: x, cy: -2.4, r: 1.25, fill: '#51cf66' }));
    g.appendChild(s('circle', { cx: x, cy: -2.5, r: 0.8, fill: P.white }));
    g.appendChild(s('circle', { cx: x + 0.2, cy: -2.5, r: 0.4, fill: P.ink }));
  }
  g.appendChild(s('path', { d: 'M1.4 -0.6 Q2.8 0.4 3.8 -0.6', fill: 'none', stroke: '#2b8a3e', 'stroke-width': 0.35, 'stroke-linecap': 'round' }));
  g.appendChild(s('ellipse', { cx: 3.2, cy: 0.1, rx: 0.5, ry: 0.3, fill: P.pink, opacity: 0.7 }));
  return { g, legs, folded };
}

function lilyPad(flower: boolean): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { rx: 6, ry: 1.7, fill: '#2f9e44' }));
  g.appendChild(s('ellipse', { rx: 5.4, ry: 1.3, fill: '#51cf66', cy: -0.25 }));
  g.appendChild(s('path', { d: 'M0 -0.2 L5 -1', stroke: '#2f9e44', 'stroke-width': 0.4 }));
  if (flower) {
    for (const a of [-40, -15, 15, 40]) g.appendChild(s('ellipse', { cx: -3, cy: -1.6, rx: 0.6, ry: 1.5, fill: '#fcc2d7', transform: `rotate(${a} -3 -0.8)` }));
    g.appendChild(s('circle', { cx: -3, cy: -1.4, r: 0.5, fill: '#ffd43b' }));
  }
  return g;
}

/** arc lengths where the arches touch the water (the path's lowest points), start and end included */
function feetOf(ctx: ThemeCtx): number[] {
  const p = ctx.strokes[0];
  const out = [0];
  const ys = p.pts.map((q) => q.y);
  for (let i = 4; i < ys.length - 4; i++) {
    if (ys[i] >= ys[i - 1] && ys[i] >= ys[i + 1] && ys[i] > ys[0] - 1 && i * p.step - out[out.length - 1] > 10) out.push(i * p.step);
  }
  out.push(p.length);
  return out;
}

interface Scene {
  pads: Array<{ g: SVGGElement; x: number; y: number; bob: number }>;
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const mareTheme: ThemeModule = {
  id: 'mare',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(47,158,68,0.35)' },
  ink: '#2f9e44',

  decor(ctx) {
    const b = sky(ctx, [[0, '#a5d8ff'], [0.65, '#e7f5ff'], [1, '#fff9db']]);
    sun(ctx, Math.min(b.R - 28, 86), Math.max(b.T + 34, 6), 7);
    clouds(ctx, b.T + 24, 10);
    hills(ctx, WATER - 6, '#b2f2bb', 6, 70);
    hills(ctx, WATER - 2, '#8ce99a', 4, 50, 10);
    // the pond
    const g = ctx.stage.layers.ground;
    g.appendChild(s('rect', { x: b.L, y: WATER, width: b.R - b.L, height: b.B - WATER, fill: gradient(ctx, [[0, '#74c0fc'], [0.4, '#4dabf7'], [1, '#1c7ed6']]) }));
    g.appendChild(s('rect', { x: b.L, y: WATER - 0.4, width: b.R - b.L, height: 0.9, fill: P.white, opacity: 0.7 }));
    for (let i = 0; i < (b.R - b.L) / 8; i++) g.appendChild(s('ellipse', { cx: ctx.rand.range(b.L, b.R), cy: ctx.rand.range(WATER + 3, Math.min(b.B, WATER + 40)), rx: ctx.rand.range(1.5, 4), ry: 0.35, fill: P.white, class: 'shimmer', style: `animation-delay:${(-ctx.rand() * 3).toFixed(2)}s` }));
    // reeds and cattails at both ends
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const x = side < 0 ? ctx.rand.range(b.L + 2, 0) : ctx.rand.range(100, b.R - 2);
        const h = ctx.rand.range(10, 18);
        const at = s('g', { transform: `translate(${x} ${WATER + 1})` });
        const r = s('g', { class: 'sway', style: `animation-delay:${(-ctx.rand() * 3).toFixed(2)}s` });
        r.appendChild(s('path', { d: `M0 0 Q${side} ${-h / 2} 0 ${-h}`, fill: 'none', stroke: '#2f9e44', 'stroke-width': 0.7 }));
        r.appendChild(s('rect', { x: -0.7, y: -h - 1, width: 1.4, height: 3.6, rx: 0.7, fill: '#8d5a3b' }));
        at.appendChild(r);
        g.appendChild(at);
      }
    }
    // fish swimming under the surface, water weeds on the bottom
    const fishes = Array.from({ length: Math.max(3, Math.round((b.R - b.L) / 30)) }, () => {
      const f = s('g', { opacity: 0.85 });
      const col = ctx.rand.pick(['#ffa94d', '#ffd43b', '#ff8787', '#b197fc']);
      f.appendChild(s('ellipse', { rx: 2.6, ry: 1.2, fill: col }));
      f.appendChild(s('path', { d: 'M-2.2 0 L-4 -1.3 L-3.6 0 L-4 1.3 Z', fill: col }));
      f.appendChild(s('circle', { cx: 1.4, cy: -0.2, r: 0.3, fill: P.ink }));
      g.appendChild(f);
      return { f, x: ctx.rand.range(b.L, b.R), y: ctx.rand.range(WATER + 8, Math.min(b.B - 10, WATER + 60)), v: ctx.rand.range(3, 7) * (ctx.rand() < 0.5 ? -1 : 1), ph: ctx.rand() * 6 };
    });
    ctx.scope.add((dt, t) => {
      for (const f of fishes) {
        f.x += f.v * dt;
        if (f.x > b.R + 5) f.x = b.L - 5;
        if (f.x < b.L - 5) f.x = b.R + 5;
        place(f.f, f.x, f.y + Math.sin(t * 1.4 + f.ph) * 1.2, 0, f.v > 0 ? 1 : -1, 1);
      }
    });
    const bottom = Math.min(b.B - 6, WATER + 75);
    for (let i = 0; i < (b.R - b.L) / 9; i++) {
      const x = ctx.rand.range(b.L, b.R);
      const h = ctx.rand.range(5, 12);
      const at = s('g', { transform: `translate(${x} ${bottom + ctx.rand.range(0, 6)})` });
      const w = s('g', { class: 'sway', style: `animation-delay:${(-ctx.rand() * 3).toFixed(2)}s` });
      w.appendChild(s('path', { d: `M0 0 Q-2 ${-h * 0.4} 0 ${-h * 0.65} T0 ${-h}`, fill: 'none', stroke: '#2b8a3e', 'stroke-width': 1, 'stroke-linecap': 'round', opacity: 0.7 }));
      at.appendChild(w);
      g.appendChild(at);
    }
    // pads appear during the transform
    const sc: Scene = { pads: [] };
    const p = ctx.strokes[0];
    feetOf(ctx).forEach((sp, i) => {
      const q = pointAt(p, sp);
      const pad = lilyPad(i % 2 === 1);
      pad.setAttribute('opacity', '0');
      ctx.stage.layers.track.appendChild(pad);
      sc.pads.push({ g: pad, x: q.x, y: WATER + 0.6, bob: 0 });
      place(pad, q.x, WATER + 0.6, 0, 0.01);
    });
    scenes.set(ctx, sc);
  },

  demoActor() {
    const g = s('g');
    const f = drawFrog();
    f.folded.setAttribute('opacity', '0');
    f.g.setAttribute('transform', 'scale(0.9)');
    g.appendChild(f.g);
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const trail = s('path', { d: p.d, fill: 'none', stroke: 'rgba(255,255,255,0.85)', 'stroke-width': 1.2, 'stroke-linecap': 'round', 'stroke-dasharray': '0.1 3' });
    const glow = s('path', { d: p.d, fill: 'none', stroke: 'rgba(211,249,216,0.6)', 'stroke-width': 4, 'stroke-linecap': 'round' });
    ctx.stage.layers.track.append(glow, trail);
    const r1 = prepReveal(glow, p.length);
    // the dotted trail: reveal by growing a mask copy
    trail.setAttribute('opacity', '0');
    const feet = feetOf(ctx);
    let next = 0;
    await sweepStrokes(
      ctx,
      1.6,
      (i, front, k) => {
        r1(front);
        fadeInk(ctx, i, k);
        trail.setAttribute('opacity', String(Math.min(1, k * 2)));
        while (next < feet.length && feet[next] <= front + 0.5) {
          const pad = sc.pads[next];
          pad.g.setAttribute('opacity', '1');
          void ctx.scope.tween(0.4, (q) => place(pad.g, pad.x, pad.y, 0, Math.max(0.01, q) * 1.3), easeOutBack);
          sfx.pop(1 + next * 0.08);
          splash(ctx, pad, 0.4);
          next++;
        }
      },
      () => sfx.splash(0.6),
    );
  },

  reward(ctx) {
    return new MareReward(ctx, scenes.get(ctx)!);
  },
};

class MareReward implements RewardRun {
  private runner: Runner;
  private frog = drawFrog();
  private feet: number[];
  private landedAt = -1;
  private sit = 0; // seconds left sitting on a pad
  private partied = false;
  private frogPos: Pt = { x: 0, y: 0 };
  private babies: Array<{ g: SVGGElement; x: number; y: number; hop: number }> = [];
  private flies: Array<{ g: SVGGElement; ph: number; cx: number; cy: number }> = [];

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.frog.g);
    this.feet = feetOf(ctx);
    this.runner = new Runner(ctx, 72, 3, 300);
    this.runner.speedAt = () => (this.sit > 0 ? 0 : 1);
    this.sit = 0.8;
    ctx.scope.later(0.3, () => sfx.croak());
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const sc = this.sc;
    this.sit = Math.max(0, this.sit - dt);
    {
      const st = this.runner.update(dt);
      if (st.stroke < 0) this.landedAt = -1; // between laps: start again from the first pad
      // landing on the next pad?
      const nextFoot = this.feet.findIndex((f) => f > this.landedAt + 0.5 && Math.abs(st.local - f) < 1.2);
      if (st.stroke === 0 && nextFoot > 0 && this.feet[nextFoot] !== this.landedAt) {
        this.landedAt = this.feet[nextFoot];
        this.runner.odo += this.feet[nextFoot] - st.local; // snap on the pad
        this.runner.v = 0;
        const last = nextFoot === this.feet.length - 1;
        this.sit = last ? (this.partied ? 1.2 : 99) : 0.3;
        const pad = sc.pads[nextFoot];
        pad.bob = 0.6;
        sfx.splash(0.35);
        splash(this.ctx, pad, 0.5);
        this.ctx.scope.later(0.12, () => sfx.croak());
        if (last && !this.partied) this.ctx.scope.later(0.4, () => this.finale());
      }
      const sitting = this.sit > 0;
      this.frog.legs.setAttribute('opacity', sitting ? '0' : '1');
      this.frog.folded.setAttribute('opacity', sitting ? '1' : '0');
      const cur = this.runner.state();
      this.frogPos = { x: cur.x, y: cur.y - 3.4 };
      const tilt = sitting ? 0 : Math.max(-40, Math.min(40, deg(cur.a) * 0.6));
      const squash = sitting ? 1 + Math.sin(t * 6) * 0.03 : 1;
      const k = Math.max(0.01, cur.scale) * 1.5;
      place(this.frog.g, this.frogPos.x, this.frogPos.y, tilt, k * squash, k / squash);
    }
    for (const pad of sc.pads) {
      pad.bob = Math.max(0, pad.bob - dt);
      place(pad.g, pad.x, pad.y + Math.sin(pad.bob * 12) * pad.bob * 1.2 + Math.sin(t * 1.5 + pad.x) * 0.15, 0, 1.3);
    }
    for (const bb of this.babies) {
      bb.hop = Math.max(0, bb.hop - dt);
      place(bb.g, bb.x, bb.y - Math.sin((bb.hop / 0.5) * Math.PI) * 4);
    }
    for (const f of this.flies) {
      const x = f.cx + Math.sin(t * 1.3 + f.ph) * 14;
      const y = f.cy + Math.sin(t * 2.1 + f.ph * 2) * 5;
      place(f.g, x, y, Math.cos(t * 1.3 + f.ph) > 0 ? 0 : 180);
      (f.g.firstChild as SVGElement).setAttribute('opacity', String(0.5 + Math.abs(Math.sin(t * 40)) * 0.5));
    }
  }

  private finale() {
    this.partied = true;
    const ctx = this.ctx;
    // little frogs pop out of the water on every pad, then croak in chorus
    this.sc.pads.slice(0, -1).forEach((pad, i) =>
      ctx.scope.later(0.2 + i * 0.18, () => {
        const f = drawFrog(true);
        f.legs.setAttribute('opacity', '0');
        const holder = s('g');
        holder.appendChild(f.g);
        ctx.stage.layers.actors.appendChild(holder);
        const bb = { g: holder, x: pad.x, y: pad.y - 1.8, hop: 0.5 };
        this.babies.push(bb);
        splash(ctx, pad, 0.5);
        sfx.croak();
      }),
    );
    ctx.scope.later(1.6, () => this.babies.forEach((bb, i) => ctx.scope.later(i * 0.1, () => (bb.hop = 0.5))));
    // dragonflies
    const b = bounds(ctx, 0);
    for (let i = 0; i < 3; i++) {
      const g = s('g');
      const wings = s('g');
      wings.appendChild(s('ellipse', { cx: 0, cy: -1, rx: 2.6, ry: 0.8, fill: '#e7f5ff', opacity: 0.8 }));
      wings.appendChild(s('ellipse', { cx: 0, cy: 1, rx: 2.6, ry: 0.8, fill: '#e7f5ff', opacity: 0.8 }));
      g.appendChild(wings);
      g.appendChild(s('rect', { x: -4, y: -0.4, width: 7, height: 0.8, rx: 0.4, fill: ['#4dabf7', '#f06595', '#20c997'][i] }));
      g.appendChild(s('circle', { cx: 3.4, r: 0.9, fill: ['#1c7ed6', '#c2255c', '#087f5b'][i] }));
      ctx.stage.layers.sky.appendChild(g);
      this.flies.push({ g, ph: i * 2.1, cx: 20 + i * 30, cy: Math.max(b.T + 30, 20) + i * 4 });
    }
    ctx.scope.later(0.6, () => celebrate(ctx, { colors: ['#51cf66', '#94d82d', P.yellow, P.pink, '#4dabf7', P.white] }));
    // after the party the frog jumps on: back to the first pad and around again
    ctx.scope.later(5, () => (this.sit = 0));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (Math.hypot(q.x - this.frogPos.x, q.y - this.frogPos.y) < 6) {
      sfx.croak();
      starBurst(ctx.stage.particles, this.frogPos.x, this.frogPos.y - 3, ['#94d82d', P.white], 6, 14);
      if (this.sit > 0 && this.sit < 50) this.sit = 0;
      return true;
    }
    for (const bb of this.babies) {
      if (Math.hypot(q.x - bb.x, q.y - bb.y) < 4) {
        bb.hop = 0.5;
        sfx.croak();
        return true;
      }
    }
    for (const pad of this.sc.pads) {
      if (Math.abs(q.x - pad.x) < 7 && Math.abs(q.y - pad.y) < 4) {
        pad.bob = 0.6;
        sfx.splash(0.4);
        splash(ctx, pad, 0.6);
        return true;
      }
    }
    if (q.y > WATER) {
      sfx.splash(0.5);
      splash(ctx, { x: q.x, y: WATER }, 0.8);
      const r = s('ellipse', { cx: q.x, cy: WATER + 0.5, rx: 1, ry: 0.3, fill: 'none', stroke: P.white, 'stroke-width': 0.4 });
      ctx.stage.layers.track.appendChild(r);
      void ctx.scope.tween(0.8, (k) => {
        r.setAttribute('rx', String(1 + k * 8));
        r.setAttribute('ry', String(0.3 + k * 1.6));
        r.setAttribute('opacity', String(1 - k));
      }).then(() => r.remove());
      return true;
    }
    return false;
  }
}
