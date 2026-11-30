/**
 * TOBOGGAN theme (shape: oblique lines). Front view of a playground.
 *  decor     : park sky, round trees, a fence, the lawn; a sandpit at the foot of each line.
 *  transform : each line becomes a shiny slide (top-left to bottom-right, in tracing order), then
 *              its ladder and its little platform pop up on the left.
 *  reward    : a child climbs onto each platform in turn and slides down exactly along the line,
 *              arms up, faster and faster, lands in the sandpit with a puff of sand and stays there
 *              waving. At the end, the three children jump for joy and balloons fly away.
 *  taps      : children jump and giggle; slides sparkle; balloons pop.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, pointAt } from '../../engine/geometry';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, sun, clouds, hills, ground, flowers, Runner, bounds } from '../side/kit';

const GROUND = 90;
const SHIRTS = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c'];
const HAIR = ['#8d5a3b', '#2b2b2b', '#e8a33d', '#c2410c'];

function drawKid(i: number): { g: SVGGElement; arms: SVGElement } {
  const g = s('g');
  g.appendChild(s('rect', { x: -2, y: -1, width: 4, height: 4.6, rx: 1.6, fill: SHIRTS[i % 4] }));
  g.appendChild(s('rect', { x: -1.8, y: 3, width: 1.4, height: 2.6, rx: 0.6, fill: '#364fc7' }));
  g.appendChild(s('rect', { x: 0.4, y: 3, width: 1.4, height: 2.6, rx: 0.6, fill: '#364fc7' }));
  const arms = s('g');
  arms.appendChild(s('path', { d: 'M-1.6 0 L-3.4 -3.4 M1.6 0 L3.4 -3.4', stroke: '#f6c49b', 'stroke-width': 1, 'stroke-linecap': 'round' }));
  g.appendChild(arms);
  g.appendChild(s('circle', { cy: -3.4, r: 2.6, fill: '#f6c49b' }));
  g.appendChild(s('path', { d: 'M-2.6 -3.6 Q-2.4 -6.6 0 -6.4 Q2.6 -6.6 2.6 -3.6 Q1 -5 -2.6 -3.6 Z', fill: HAIR[i % 4] }));
  g.appendChild(s('circle', { cx: -0.9, cy: -3.4, r: 0.32, fill: P.ink }));
  g.appendChild(s('circle', { cx: 0.9, cy: -3.4, r: 0.32, fill: P.ink }));
  g.appendChild(s('path', { d: 'M-1 -2.2 Q0 -1.2 1 -2.2', fill: P.white, stroke: P.ink, 'stroke-width': 0.25 }));
  return { g, arms };
}

function tree(x: number, y: number, r: number): SVGGElement {
  const g = s('g', { transform: `translate(${x} ${y})` });
  g.appendChild(s('rect', { x: -0.9, y: -r * 1.2, width: 1.8, height: r * 1.2, fill: P.trunk }));
  g.appendChild(s('circle', { cy: -r * 1.6, r, fill: '#51cf66' }));
  g.appendChild(s('circle', { cx: -r * 0.4, cy: -r * 1.9, r: r * 0.55, fill: '#69db7c' }));
  return g;
}

interface Scene {
  pits: Pt[];
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const tobogganTheme: ThemeModule = {
  id: 'toboggan',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(240,140,0,0.35)' },
  ink: '#f08c00',

  decor(ctx) {
    const b = sky(ctx);
    sun(ctx, Math.min(b.R - 30, 88), Math.max(b.T + 34, 4), 7);
    clouds(ctx, b.T + 24, 6);
    hills(ctx, GROUND - 10, '#c3e6b0', 6, 80);
    for (let x = b.L + 6; x < b.R; x += ctx.rand.range(14, 26)) {
      if (x > 4 && x < 96) continue; // keep the play area clear
      ctx.stage.layers.ground.appendChild(tree(x, GROUND, ctx.rand.range(4, 6.5)));
    }
    // a little fence along the back of the lawn
    const fence = s('g', { opacity: 0.9 });
    for (let x = b.L; x < b.R; x += 3) fence.appendChild(s('rect', { x, y: GROUND - 5, width: 1.6, height: 5, rx: 0.5, fill: '#fff4e6' }));
    fence.appendChild(s('rect', { x: b.L, y: GROUND - 3.6, width: b.R - b.L, height: 0.8, fill: '#ffe8cc' }));
    ctx.stage.layers.ground.appendChild(fence);
    ground(ctx, GROUND, '#8fd17a', '#6fbf5f');
    flowers(ctx, GROUND, Math.round((b.R - b.L) / 14));
    // sandpits at the foot of each slide
    const pits: Pt[] = [];
    for (const p of ctx.strokes) {
      const end = p.pts[p.pts.length - 1];
      const x = end.x + 4;
      ctx.stage.layers.ground.appendChild(s('ellipse', { cx: x, cy: GROUND + 2, rx: 9, ry: 2.6, fill: '#e9c98b' }));
      ctx.stage.layers.ground.appendChild(s('ellipse', { cx: x, cy: GROUND + 1.6, rx: 7.5, ry: 1.8, fill: '#f3d9a4' }));
      pits.push({ x, y: GROUND + 1 });
    }
    scenes.set(ctx, { pits });
  },

  demoActor() {
    const g = s('g');
    const k = drawKid(0);
    k.g.setAttribute('transform', 'scale(0.9)');
    g.appendChild(k.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const parts = ctx.strokes.map((p, i) => {
      const g = s('g');
      ctx.stage.layers.track.appendChild(g);
      const mk = (stroke: string, w: number, dx = 0, dy = 0) => {
        const el = s('path', { d: p.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', transform: `translate(${dx} ${dy})` });
        g.appendChild(el);
        return prepReveal(el, p.length);
      };
      const col = ['#ff922b', '#4dabf7', '#f06595'][i % 3];
      const rev = [mk('rgba(0,0,0,0.12)', 7.4, 0.8, 1.2), mk(col, 7), mk('rgba(255,255,255,0.45)', 2.2, -1.2, -0.6), mk('#ffffff', 0.7, 2.6, 1)];
      // ladder + platform on the left of the top
      const top = p.pts[0];
      const lad = s('g', { opacity: 0 });
      const lx = top.x - 5;
      lad.appendChild(s('rect', { x: lx - 3, y: top.y - 0.5, width: 8, height: 1.6, rx: 0.6, fill: '#868e96' }));
      for (const x of [lx - 2.4, lx + 1.6]) lad.appendChild(s('rect', { x, y: top.y, width: 0.9, height: GROUND - top.y, fill: '#adb5bd' }));
      for (let y = top.y + 4; y < GROUND; y += 4) lad.appendChild(s('rect', { x: lx - 2.4, y, width: 4.9, height: 0.6, fill: '#ced4da' }));
      // support pole at the bottom end
      const end = p.pts[p.pts.length - 1];
      lad.appendChild(s('rect', { x: end.x - 0.4, y: end.y + 2, width: 0.9, height: Math.max(0, GROUND - end.y - 2), fill: '#adb5bd' }));
      ctx.stage.layers.ground.appendChild(lad);
      return { rev, lad };
    });
    await sweepStrokes(
      ctx,
      1.4,
      (i, front, k) => {
        parts[i].rev.forEach((f) => f(front));
        fadeInk(ctx, i, k);
        const q = pointAt(ctx.strokes[i], front);
        if (Math.random() < 0.5) ctx.stage.particles.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, size: 0.9, sizeEnd: 0.2, maxLife: 0.5, color: Math.random() < 0.5 ? P.white : P.yellowLight, shape: 'star' });
      },
      (i) => {
        const lad = parts[i].lad;
        void ctx.scope.tween(0.35, (k) => lad.setAttribute('opacity', String(k)));
        sfx.pop(1.1);
      },
    );
  },

  reward(ctx) {
    return new TobogganReward(ctx, scenes.get(ctx)!);
  },
};

class TobogganReward implements RewardRun {
  private runner: Runner;
  private kid: { g: SVGGElement; arms: SVGElement } | null = null;
  private landed: Array<{ g: SVGGElement; x: number; y: number; jump: number }> = [];
  private kidPos: Pt = { x: 0, y: 0 };
  private balloons: Array<{ g: SVGGElement; x: number; y: number; v: number; ph: number }> = [];

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    this.runner = new Runner(ctx, 50, 3, 70);
    this.runner.speedAt = (st) => (st.stroke < 0 ? 1 : 0.25 + (st.local / ctx.strokes[st.stroke].length) * 1.2);
    this.runner.onStrokeStart = (i) => {
      if (this.runner.laps > 0) return;
      this.kid?.g.remove();
      this.kid = drawKid(i);
      ctx.stage.layers.actors.appendChild(this.kid.g);
      sfx.whoosh();
    };
    this.runner.onStrokeEnd = (i) => {
      if (this.runner.laps > 0 || !this.kid) return;
      // landing: puff of sand, the child stays in the sandpit
      const pit = sc.pits[i];
      sfx.thump();
      ctx.scope.later(0.1, () => sfx.squeak(1.4));
      ctx.stage.particles.burst(14, () => {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
        return { x: pit.x, y: pit.y, vx: Math.cos(a) * 14, vy: Math.sin(a) * 12, gravity: 30, size: 0.6, sizeEnd: 0.2, maxLife: 0.7, color: '#e9c98b', shape: 'circle' };
      });
      const k = this.kid;
      this.kid = null;
      const stay = { g: k.g, x: pit.x + (i % 2 ? 2 : -2), y: pit.y - 7.8, jump: 0 };
      this.landed.push(stay);
      if (i === ctx.strokes.length - 1) ctx.scope.later(0.5, () => this.finale());
    };
    ctx.scope.later(0.5, () => (this.runner.v = 4));
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    if (this.runner.laps === 0) {
      const st = this.runner.update(dt);
      if (this.kid) {
        // sitting on the slide, leaning back a little, arms up
        const nx = Math.sin(st.a) * 5.8;
        const ny = -Math.cos(st.a) * 5.8;
        this.kidPos = { x: st.x + nx, y: st.y + ny };
        place(this.kid.g, this.kidPos.x, this.kidPos.y, deg(st.a) * 0.35, Math.max(0.01, st.scale) * 1.4);
        this.kid.arms.setAttribute('transform', `rotate(${Math.sin(t * 14) * 8})`);
      }
    }
    for (const k of this.landed) {
      k.jump = Math.max(0, k.jump - dt);
      const hop = k.jump > 0 ? Math.sin((1 - k.jump / 0.5) * Math.PI) * 5 : 0;
      place(k.g, k.x, k.y - hop, Math.sin(t * 3 + k.x) * 6, 1.4);
    }
    for (const bl of this.balloons) {
      bl.y -= bl.v * dt;
      place(bl.g, bl.x + Math.sin(t * 1.5 + bl.ph) * 2, bl.y, Math.sin(t * 2 + bl.ph) * 8);
    }
  }

  private finale() {
    const ctx = this.ctx;
    this.landed.forEach((k, i) => ctx.scope.later(i * 0.15, () => (k.jump = 0.5)));
    this.landed.forEach((k, i) => ctx.scope.later(0.9 + i * 0.15, () => (k.jump = 0.5)));
    sfx.squeak(1.6);
    const b = bounds(ctx, 0);
    for (let n = 0; n < 9; n++) {
      ctx.scope.later(n * 0.12, () => {
        const g = s('g');
        const col = ctx.rand.pick(['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#f783ac', '#b197fc']);
        g.appendChild(s('path', { d: 'M0 3 Q1 7 -0.5 11', fill: 'none', stroke: '#868e96', 'stroke-width': 0.3 }));
        g.appendChild(s('ellipse', { rx: 2.6, ry: 3.2, fill: col }));
        g.appendChild(s('ellipse', { cx: -0.9, cy: -1.2, rx: 0.6, ry: 1, fill: P.white, opacity: 0.6 }));
        g.appendChild(s('path', { d: 'M-0.5 3 L0.5 3 L0 3.8 Z', fill: col }));
        ctx.stage.layers.sky.appendChild(g);
        const pit = this.sc.pits[n % this.sc.pits.length];
        this.balloons.push({ g, x: pit.x + ctx.rand.range(-8, 8), y: GROUND - 6, v: ctx.rand.range(12, 20), ph: Math.random() * 6 });
      });
    }
    void b;
    ctx.scope.later(0.4, () => celebrate(ctx));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    for (const k of this.landed) {
      if (Math.hypot(q.x - k.x, q.y - k.y) < 5) {
        k.jump = 0.5;
        sfx.squeak(1.3 + Math.random() * 0.4);
        starBurst(ctx.stage.particles, k.x, k.y - 4, [P.yellow, P.white], 6, 14);
        return true;
      }
    }
    for (const bl of this.balloons) {
      if (Math.hypot(q.x - bl.x, q.y - bl.y) < 4) {
        sfx.pop(1.2);
        starBurst(ctx.stage.particles, bl.x, bl.y, [P.white, P.yellow], 10, 22);
        bl.g.remove();
        this.balloons.splice(this.balloons.indexOf(bl), 1);
        return true;
      }
    }
    if (this.kid && Math.hypot(q.x - this.kidPos.x, q.y - this.kidPos.y) < 6) {
      sfx.squeak(1.6);
      return true;
    }
    return false;
  }
}
