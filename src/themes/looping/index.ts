/**
 * LOOPING theme (shape: loops). Side view of the sky above an airfield.
 *  decor     : bright sky, clouds, hot-air balloons drifting, hills and a little airfield below.
 *  transform : the loops become a dotted flight path in the sky (in tracing direction).
 *  reward    : a stunt plane flies the loops exactly as traced, upside down at the top of each one,
 *              leaving a thick coloured smoke trail that stays in the sky. At the end it does a
 *              victory roll, the trail turns into a rainbow, then the finale. It keeps looping, each
 *              lap with a new smoke colour.
 *  taps      : the plane roars and puffs coloured smoke; balloons bob; clouds puff.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, samplePath, pointAt } from '../../engine/geometry';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, sun, clouds, hills, ground, Runner } from '../side/kit';

const GROUND = 96;
const SMOKE = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa', '#f783ac'];

function drawPlane(): { g: SVGGElement; prop: SVGElement } {
  const g = s('g');
  g.appendChild(s('path', { d: 'M-6 -0.6 Q-2 -2.2 4 -1.6 Q6.4 -1.2 6.6 0 Q6.4 1.2 4 1.6 Q-2 2 -6 0.8 Z', fill: '#e03131' }));
  g.appendChild(s('path', { d: 'M-6 -0.6 L-7.6 -3.6 L-5.4 -3.4 L-4 -0.8 Z', fill: '#c92a2a' })); // tail fin
  g.appendChild(s('rect', { x: -2, y: -3.6, width: 5.2, height: 1, rx: 0.4, fill: '#ffd43b' })); // top wing
  g.appendChild(s('rect', { x: -2, y: 1.6, width: 5.2, height: 1, rx: 0.4, fill: '#ffd43b' })); // bottom wing
  g.appendChild(s('path', { d: 'M-0.2 -2.6 V1.6 M2.4 -2.6 V1.6', stroke: '#868e96', 'stroke-width': 0.3 }));
  g.appendChild(s('path', { d: 'M0.6 -1.4 Q1.6 -3 3 -1.6 Z', fill: '#a5d8ff' })); // canopy
  g.appendChild(s('circle', { cx: 1.6, cy: -1.9, r: 0.7, fill: '#f6c49b' }));
  g.appendChild(s('rect', { x: 6.2, y: -0.5, width: 0.8, height: 1, fill: '#495057' }));
  const prop = s('ellipse', { cx: 7.2, cy: 0, rx: 0.4, ry: 2.8, fill: '#adb5bd', opacity: 0.8 });
  g.appendChild(prop);
  return { g, prop };
}

function balloon(col: string): SVGGElement {
  const g = s('g');
  g.appendChild(s('path', { d: 'M0 -9 C6 -9 7 -2 2 2 L-2 2 C-7 -2 -6 -9 0 -9 Z', fill: col }));
  g.appendChild(s('path', { d: 'M0 -9 C2.4 -9 2.6 -2 0.8 2 L-0.8 2 C-2.6 -2 -2.4 -9 0 -9 Z', fill: 'rgba(255,255,255,0.35)' }));
  g.appendChild(s('path', { d: 'M-2 2 L-1.2 4.6 M2 2 L1.2 4.6', stroke: '#868e96', 'stroke-width': 0.25 }));
  g.appendChild(s('rect', { x: -1.4, y: 4.6, width: 2.8, height: 2, rx: 0.4, fill: '#a0522d' }));
  return g;
}

interface Scene {
  balloons: Array<{ g: SVGGElement; x: number; y: number; v: number; bob: number }>;
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const loopingTheme: ThemeModule = {
  id: 'looping',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(224,49,49,0.3)' },
  ink: '#e03131',

  decor(ctx) {
    const b = sky(ctx, [[0, '#339af0'], [0.6, '#a5d8ff'], [1, '#e7f5ff']]);
    sun(ctx, Math.min(b.R - 26, 90), Math.max(b.T + 32, 4), 6.5);
    clouds(ctx, b.T + 20, GROUND - 20, Math.max(5, Math.round((b.R - b.L) / 22)));
    hills(ctx, GROUND - 6, '#b2f2bb', 6, 80);
    ground(ctx, GROUND, '#8ce99a', '#69db7c');
    // a little airfield: runway and hangar
    const g = ctx.stage.layers.ground;
    g.appendChild(s('rect', { x: b.L + 6, y: GROUND + 2, width: 60, height: 2.4, fill: '#868e96' }));
    for (let x = b.L + 10; x < b.L + 64; x += 6) g.appendChild(s('rect', { x, y: GROUND + 3, width: 3, height: 0.4, fill: P.white }));
    g.appendChild(s('path', { d: `M${b.R - 30} ${GROUND + 1} V${GROUND - 5} Q${b.R - 22} ${GROUND - 12} ${b.R - 14} ${GROUND - 5} V${GROUND + 1} Z`, fill: '#ced4da' }));
    g.appendChild(s('rect', { x: b.R - 25, y: GROUND - 4, width: 6, height: 5, fill: '#495057' }));
    // hot-air balloons
    const balloons: Scene['balloons'] = [];
    for (let i = 0; i < Math.max(2, Math.round((b.R - b.L) / 60)); i++) {
      const bl = balloon(ctx.rand.pick(['#ff8787', '#ffd43b', '#74c0fc', '#b197fc', '#63e6be']));
      ctx.stage.layers.ground.appendChild(bl);
      const x = i % 2 ? ctx.rand.range(b.L + 10, 0) : ctx.rand.range(100, b.R - 10);
      balloons.push({ g: bl, x, y: ctx.rand.range(Math.max(b.T + 30, 0), 80), v: ctx.rand.range(0.6, 1.4), bob: 0 });
    }
    ctx.scope.add((dt, t) => {
      for (const bl of balloons) {
        bl.x += bl.v * dt;
        if (bl.x > b.R + 10) bl.x = b.L - 10;
        bl.bob = Math.max(0, bl.bob - dt);
        place(bl.g, bl.x, bl.y + Math.sin(t * 0.7 + bl.x) * 1.5 - Math.sin((bl.bob / 0.6) * Math.PI) * 4, 0, 1.3);
      }
    });
    scenes.set(ctx, { balloons });
  },

  demoActor() {
    const g = s('g');
    g.appendChild(drawPlane().g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const dots = s('path', { d: p.d, fill: 'none', stroke: 'rgba(255,255,255,0.9)', 'stroke-width': 1, 'stroke-linecap': 'round', 'stroke-dasharray': '0.1 2.6' });
    const glow = s('path', { d: p.d, fill: 'none', stroke: 'rgba(255,255,255,0.35)', 'stroke-width': 5, 'stroke-linecap': 'round' });
    ctx.stage.layers.track.append(glow, dots);
    const r = prepReveal(glow, p.length);
    dots.setAttribute('opacity', '0');
    await sweepStrokes(ctx, 1.4, (i, front, k) => {
      r(front);
      dots.setAttribute('opacity', String(k));
      fadeInk(ctx, i, k);
      const q = pointAt(p, front);
      ctx.stage.particles.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, size: 1.4, sizeEnd: 0.3, maxLife: 0.7, color: P.white, alpha: 0.8, shape: 'circle' });
    }, () => sfx.whoosh());
  },

  reward(ctx) {
    return new LoopingReward(ctx, scenes.get(ctx)!);
  },
};

class LoopingReward implements RewardRun {
  private runner: Runner;
  private plane = drawPlane();
  private pos: Pt = { x: 0, y: 0 };
  private trail: ((front: number) => void) | null = null;
  private trailEls: SVGElement[] = [];
  private lapDone = -1;
  private roll = 0;
  private nextBuzz = 0;
  private partied = false;

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.plane.g);
    this.runner = new Runner(ctx, 46, 3, 50);
    this.runner.onStrokeStart = () => this.newTrail();
    ctx.scope.later(0.2, () => sfx.propeller(1));
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  /** a fresh smoke trail for this lap, in the next colour */
  private newTrail() {
    const p = this.ctx.strokes[0];
    const lap = this.runner.laps;
    if (lap === this.lapDone) return;
    this.lapDone = lap;
    const col = SMOKE[lap % SMOKE.length];
    const el = s('path', { d: p.d, fill: 'none', stroke: col, 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0.75 });
    this.ctx.stage.layers.track.appendChild(el);
    this.trailEls.push(el);
    // older trails fade away
    while (this.trailEls.length > 2) this.trailEls.shift()!.remove();
    this.trailEls.slice(0, -1).forEach((o) => void this.ctx.scope.tween(1.2, (k) => o.setAttribute('opacity', String(0.75 * (1 - k)))));
    this.trail = prepReveal(el as unknown as SVGGeometryElement, p.length);
  }

  private update(dt: number, t: number) {
    this.roll = Math.max(0, this.roll - dt);
    const st = this.runner.update(dt);
    if (st.stroke === 0) this.trail?.(st.local);
    // the plane flies along the path: upside down at the top of each loop
    const a = deg(st.a);
    const rollK = this.roll > 0 ? Math.cos((1 - this.roll / 0.9) * Math.PI * 2) : 1;
    this.pos = { x: st.x, y: st.y };
    place(this.plane.g, st.x, st.y, a, Math.max(0.01, st.scale) * 1.6, Math.max(0.01, st.scale) * 1.6 * rollK);
    this.plane.prop.setAttribute('ry', String(2.8 * Math.abs(Math.sin(t * 50))));
    // puffs of smoke behind
    if (st.scale > 0.5 && Math.random() < dt * 30) {
      const back = { x: st.x - Math.cos(st.a) * 9, y: st.y - Math.sin(st.a) * 9 };
      this.ctx.stage.particles.emit({ x: back.x, y: back.y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, size: 1, sizeEnd: 2.4, maxLife: 0.9, color: SMOKE[this.runner.laps % SMOKE.length], alpha: 0.5, shape: 'circle', front: false });
    }
    this.nextBuzz -= dt;
    if (this.nextBuzz <= 0 && st.scale > 0.5) {
      this.nextBuzz = 0.45;
      sfx.propeller(0.9 + Math.max(0, -Math.sin(st.a)) * 0.6); // higher pitch when climbing
    }
    if (st.stroke === 0 && st.local > this.ctx.strokes[0].length - 1.5 && !this.partied) this.finale();
  }

  private finale() {
    this.partied = true;
    const ctx = this.ctx;
    this.roll = 0.9;
    sfx.whoosh();
    // the trail turns into a rainbow of seven bands
    const p = this.ctx.strokes[0];
    const rainbow = s('g', { opacity: 0 });
    SMOKE.forEach((c, i) => {
      const off = (i - 3) * 0.9;
      const shifted = samplePath(p.d).pts.map((q) => `${q.x.toFixed(2)} ${(q.y + off).toFixed(2)}`);
      rainbow.appendChild(s('path', { d: `M${shifted.join(' L')}`, fill: 'none', stroke: c, 'stroke-width': 1, 'stroke-linecap': 'round' }));
    });
    ctx.stage.layers.track.appendChild(rainbow);
    void ctx.scope.tween(1, (k) => rainbow.setAttribute('opacity', String(0.85 * k)));
    ctx.scope.later(6, () => void ctx.scope.tween(1.5, (k) => rainbow.setAttribute('opacity', String(0.85 * (1 - k)))).then(() => rainbow.remove()));
    ctx.scope.later(0.5, () => celebrate(ctx, { colors: SMOKE }));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (Math.hypot(q.x - this.pos.x, q.y - this.pos.y) < 8) {
      sfx.propeller(1.6);
      this.roll = 0.9;
      ctx.stage.particles.burst(16, () => ({ x: this.pos.x, y: this.pos.y, vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16, drag: 2, size: 1.4, sizeEnd: 3, maxLife: 1, color: SMOKE[Math.floor(Math.random() * SMOKE.length)], alpha: 0.6, shape: 'circle' }));
      return true;
    }
    for (const bl of this.sc.balloons) {
      if (Math.abs(q.x - bl.x) < 8 && q.y > bl.y - 14 && q.y < bl.y + 8) {
        bl.bob = 0.6;
        sfx.whoosh();
        starBurst(ctx.stage.particles, bl.x, bl.y - 6, [P.white, P.yellow], 6, 14);
        return true;
      }
    }
    return false;
  }
}
