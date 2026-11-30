/**
 * WAGONNET theme (W) — a mine full of crystals.
 *  transform : a narrow mine railway is laid along the stroke in tracing order: wooden sleepers
 *              thump down one by one, thin rails slide over them; lanterns light up.
 *  reward    : a little miner (helmet lamp shining) rides the first mine cart, pulling two carts
 *              full of gold nuggets and gems that glitter; it brakes in the sharp points of the W.
 *  taps      : the carts jolt and gems fly out sparkling; crystals glow.
 *  finale    : fireworks and a rain of gems.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD, dist } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { mineScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow, wheelPairs } from '../common/vehicles';

const GEMS = [P.yellow, P.purple, P.teal, P.pink, P.blue];

interface CartParts extends Vehicle {
  lamp?: SVGElement;
}

function drawCart(load: 'miner' | 'gold' | 'gems'): CartParts {
  const g = s('g');
  const body = s('g');
  const wheelMarks = wheelPairs(body, [-2, 2], 2.9, 1.8, 1);
  body.appendChild(s('rect', { x: -3.6, y: -2.7, width: 7.2, height: 5.4, rx: 0.8, fill: '#5a4636' }));
  body.appendChild(s('rect', { x: -3, y: -2.1, width: 6, height: 4.2, rx: 0.5, fill: '#3a2e25' }));
  for (const x of [-3.6, 3]) body.appendChild(s('rect', { x, y: -2.7, width: 0.6, height: 5.4, fill: P.steel }));
  let lamp: SVGElement | undefined;
  if (load === 'miner') {
    body.appendChild(s('ellipse', { cx: -0.4, rx: 1.6, ry: 1.5, fill: P.blue }));
    body.appendChild(s('circle', { cx: 0.4, r: 1.2, fill: P.yellow }));
    body.appendChild(s('rect', { x: 1.2, y: -0.4, width: 0.6, height: 0.8, fill: P.ink }));
    lamp = s('path', { d: 'M1.8 0 L9 -3 L9 3 Z', fill: P.yellowLight, opacity: 0.35 });
    body.appendChild(lamp);
    body.appendChild(s('circle', { cx: 1.6, r: 0.35, fill: P.white }));
  } else {
    for (let k = 0; k < 7; k++) {
      const x = -2.2 + (k % 4) * 1.5;
      const y = -1 + Math.floor(k / 4) * 1.8;
      if (load === 'gold') {
        body.appendChild(s('circle', { cx: x, cy: y, r: 0.85, fill: P.yellow }));
        body.appendChild(s('circle', { cx: x - 0.3, cy: y - 0.3, r: 0.3, fill: P.white, opacity: 0.8 }));
      } else {
        body.appendChild(s('path', { d: `M${x} ${y - 0.9} L${x + 0.8} ${y} L${x} ${y + 0.9} L${x - 0.8} ${y} Z`, fill: GEMS[k % GEMS.length] }));
      }
    }
  }
  body.appendChild(s('rect', { x: 3.6, y: -0.3, width: 1, height: 0.6, fill: P.ink }));
  g.appendChild(body);
  return { g, body, shadow: rectShadow(7.6, 6.4, 1), length: 8.2, bogie: 2, gapBefore: 0.8, wheelMarks, wheelLen: 1.8, lamp };
}

export const wagonnetTheme: ThemeModule = {
  id: 'wagonnet',
  ghost: { fill: 'rgba(255,255,255,0.5)', edge: 'rgba(40,25,10,0.4)' },
  ink: '#ffe98a',

  decor(ctx) {
    mineScenery(ctx);
  },

  demoActor() {
    const c = drawCart('miner');
    const g = s('g');
    g.appendChild(c.g);
    c.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const tracks = ctx.strokes.map((p) => buildTrack(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.2,
      (i, front, k) => {
        const tr = tracks[i];
        tr.reveal.forEach((f) => f(front));
        for (const sl of tr.sleepers) {
          if (sl.shown || sl.s > front) continue;
          sl.shown = true;
          sl.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => sl.el.setAttribute('transform', `translate(${sl.x} ${sl.y}) rotate(${sl.a}) scale(${(0.3 + 0.7 * q).toFixed(2)})`), easeOutBack);
          if (performance.now() - last > 60) {
            last = performance.now();
            sfx.click(0.7);
          }
        }
        const rf = Math.max(0, front - 4);
        tr.rails.forEach((f) => f(rf));
        fadeInk(ctx, i, k);
      },
      (i) => {
        tracks[i].rails.forEach((f) => f(1e6));
        sfx.shing();
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, GEMS, 8, 18);
      },
    );
  },

  reward(ctx) {
    return new MineReward(ctx);
  },
};

function buildTrack(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk('#5e4e42', 11.6), mk('#a08a74', 10)];
  const sleepers: Array<{ s: number; el: SVGRectElement; x: number; y: number; a: number; shown: boolean }> = [];
  for (let sp = 1.5; sp < L; sp += 2.8) {
    const c = pointAt(path, sp);
    const el = s('rect', { x: -0.7, y: -3.8, width: 1.4, height: 7.6, rx: 0.3, fill: '#7a5a3e' });
    el.style.visibility = 'hidden';
    g.appendChild(el);
    sleepers.push({ s: sp, el, x: c.x, y: c.y, a: deg(angleAt(path, sp, 1)), shown: false });
  }
  const rails: Array<(front: number) => void> = [];
  for (const side of [-1, 1]) {
    const pts = offsetPolyline(path, side * 2.2);
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    const el = s('path', { d: polyToD(pts), fill: 'none', stroke: P.steelLight, 'stroke-width': 0.8, 'stroke-linecap': 'round' });
    g.appendChild(el);
    el.style.strokeDasharray = `${len} ${len + 1}`;
    el.style.strokeDashoffset = String(len);
    rails.push((front) => (el.style.strokeDashoffset = String(Math.max(0, len - (Math.min(front, L) / L) * len))));
  }
  return { reveal, sleepers, rails };
}

class MineReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private carts: CartParts[];
  private finaleDone = false;
  private clack = 0;

  constructor(private ctx: ThemeCtx) {
    this.carts = [drawCart('miner'), drawCart('gold'), drawCart('gems')];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.carts, { vmax: Math.max(44, Math.min(66, strokeLen / 4)), turnSlow: 0.5, sway: 1.5, pause: 18 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.ding(0.8);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.rumble();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.clack += cv.v * dt;
    if (this.clack > 6 && cv.cars[0].scale > 0.5) {
      this.clack = 0;
      sfx.clack();
    }
    // glitter from the loads, lamp beam flickers
    cv.cars.forEach((c, i) => {
      if (i > 0 && c.scale > 0.6 && Math.random() < dt * 4) this.ctx.stage.particles.emit({ x: c.x + (Math.random() - 0.5) * 4, y: c.y + (Math.random() - 0.5) * 3, maxLife: 0.6, size: 0.9, sizeEnd: 0.1, color: i === 1 ? P.yellow : GEMS[Math.floor(Math.random() * GEMS.length)], shape: 'star', vrot: 4 });
    });
    this.carts[0].lamp?.setAttribute('opacity', (0.3 + Math.random() * 0.1).toFixed(2));
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: GEMS, confetti: 'star' });
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.ding(1 + i * 0.15);
    this.cv.jump(i, 0.7);
    this.cv.started = true;
    const c = this.cv.cars[i];
    this.ctx.stage.particles.burst(10, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 22, vy: -10 - Math.random() * 10, gravity: 30, size: 0.9, sizeEnd: 0.6, maxLife: 1, rot: Math.random() * 6, vrot: 6, color: GEMS[Math.floor(Math.random() * GEMS.length)], shape: 'star' }));
    return true;
  }
}
