/**
 * KAYAK theme (K) — a mountain torrent in a canyon.
 *  transform : white water rushes along each stroke in tracing order between rocky banks; foam
 *              streaks race downstream and stones pop up on the edges.
 *  reward    : two kayakers paddle down the torrent following the tracing; the double paddle dips
 *              left, right, left… with splashes, and the kayaks rock on the rapids.
 *  taps      : the kayak does an eskimo roll with a big splash; the campfire smokes; trees shake.
 *  finale    : fireworks and splashes all along the river.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { canyonScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow } from '../common/vehicles';

interface KayakParts extends Vehicle {
  paddle: SVGGElement;
  phase: number;
}

function drawKayak(hull: string, helmet: string, phase: number): KayakParts {
  const g = s('g');
  const body = s('g');
  const shape = 'M-6 0 Q-5 -1.7 0 -1.9 Q5 -1.7 6.6 0 Q5 1.7 0 1.9 Q-5 1.7 -6 0 Z';
  body.appendChild(s('path', { d: shape, fill: hull }));
  body.appendChild(s('path', { d: 'M-5.6 0 Q-4.6 -0.7 0 -0.8 Q4.6 -0.7 6.2 0', fill: 'none', stroke: P.white, 'stroke-width': 0.4, opacity: 0.6 }));
  body.appendChild(s('ellipse', { cx: -0.4, rx: 1.8, ry: 1.2, fill: P.ink, opacity: 0.6 }));
  // paddler: life jacket + helmet
  body.appendChild(s('ellipse', { cx: -0.4, rx: 1.3, ry: 1.5, fill: P.orange }));
  body.appendChild(s('circle', { cx: 0.1, r: 0.95, fill: helmet }));
  body.appendChild(s('circle', { cx: -0.1, cy: -0.3, r: 0.3, fill: P.white, opacity: 0.6 }));
  // double paddle, rotates around the paddler
  const paddle = s('g', { transform: 'translate(0.4 0)' });
  paddle.appendChild(s('rect', { x: -0.2, y: -4.6, width: 0.4, height: 9.2, rx: 0.2, fill: P.ink }));
  for (const y of [-4.6, 4.6]) paddle.appendChild(s('ellipse', { cy: y, rx: 0.6, ry: 1.1, fill: P.yellow }));
  body.appendChild(paddle);
  g.appendChild(body);
  return { g, body, shadow: rectShadow(12, 3.6, 1.8), length: 13, bogie: 3.5, gapBefore: 4, paddle, phase };
}

export const kayakTheme: ThemeModule = {
  id: 'kayak',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.4)' },
  ink: '#ffffff',

  decor(ctx) {
    canyonScenery(ctx);
  },

  demoActor() {
    const k = drawKayak(P.yellow, P.red, 0);
    const g = s('g');
    g.appendChild(k.g);
    k.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const rivers = ctx.strokes.map((p) => buildTorrent(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const r = rivers[i];
        r.reveal.forEach((f) => f(front));
        for (const st of r.stones) {
          if (st.shown || st.s > front) continue;
          st.shown = true;
          st.el.style.visibility = '';
          void ctx.scope.tween(0.3, (q) => st.el.setAttribute('transform', `translate(${st.x} ${st.y}) scale(${Math.max(0.01, q)})`), easeOutBack);
        }
        const p = pointAt(ctx.strokes[i], front);
        const a = angleAt(ctx.strokes[i], front, 1);
        for (let n = 0; n < 3; n++) ctx.stage.particles.emit({ x: p.x, y: p.y, vx: Math.cos(a) * 20 + (Math.random() - 0.5) * 16, vy: Math.sin(a) * 20 + (Math.random() - 0.5) * 16, drag: 4, size: 1, sizeEnd: 0.2, maxLife: 0.5, color: P.white, shape: 'circle', front: false });
        if (performance.now() - last > 150) {
          last = performance.now();
          sfx.splash(0.4);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        r_flow(rivers[i]);
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.waterLight], 8, 20);
      },
    );
  },

  reward(ctx) {
    return new KayakReward(ctx);
  },
};

function r_flow(r: { flow: SVGElement[] }) {
  r.flow.forEach((el) => el.setAttribute('opacity', '1'));
}

function buildTorrent(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk('#b49a86', 15), mk('#cdb7a3', 13.6), mk(P.waterDark, 11.4), mk('#4fb6e6', 9.6)];
  // fast foam streaks racing downstream
  const flow: SVGElement[] = [];
  for (const off of [-3, -1, 1.2, 3.2]) {
    const el = s('path', { d: polyToD(offsetPolyline(path, off)), fill: 'none', stroke: P.white, 'stroke-width': 0.6, 'stroke-linecap': 'round', 'stroke-dasharray': '3 5', class: 'flow', opacity: 0, style: `animation-duration:0.7s;animation-delay:${off * 0.1}s` });
    g.appendChild(el);
    flow.push(el);
  }
  // stones in the water near the banks
  const stones: Array<{ s: number; el: SVGGElement; x: number; y: number; shown: boolean }> = [];
  let side = 1;
  for (let sp = 6; sp < L - 4; sp += 8) {
    side = -side;
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    const el = s('g');
    el.appendChild(s('ellipse', { rx: 1.3, ry: 1, fill: '#b49a86' }));
    el.appendChild(s('ellipse', { cx: -0.3, cy: -0.3, rx: 0.6, ry: 0.4, fill: '#e2d2c2' }));
    el.appendChild(s('path', { d: 'M-1.6 1 Q0 1.8 1.6 1', fill: 'none', stroke: P.white, 'stroke-width': 0.35 }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    stones.push({ s: sp, el, x: c.x - Math.sin(a) * side * 4, y: c.y + Math.cos(a) * side * 4, shown: false });
  }
  void deg;
  return { reveal, flow, stones };
}

class KayakReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private kayaks: KayakParts[];
  private finaleDone = false;
  private lastDip = [0, 0];

  constructor(private ctx: ThemeCtx) {
    this.kayaks = [drawKayak(P.yellow, P.red, 0), drawKayak(P.red, P.blue, 1.6)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.kayaks, { vmax: Math.max(44, Math.min(64, strokeLen / 3.4)), turnSlow: 0.35, sway: 4, pause: 18 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing) sfx.splash(0.6);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.splash(0.8);
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.kayaks.forEach((k, i) => {
      // paddle swings around: dips on alternate sides
      const ph = t * 4 + k.phase;
      const ang = Math.sin(ph) * 40;
      k.paddle.setAttribute('transform', `translate(0.4 0) rotate(${ang.toFixed(1)})`);
      const dip = Math.sign(Math.sin(ph));
      const c = cv.cars[i];
      if (dip !== this.lastDip[i] && c.scale > 0.6 && cv.v > 2) {
        this.lastDip[i] = dip;
        const w = cv.localToWorld(i, -1, -dip * 4.6);
        this.ctx.stage.particles.burst(5, () => ({ x: w.x, y: w.y, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, drag: 3, size: 0.6, sizeEnd: 0.2, maxLife: 0.5, color: P.white, shape: 'drop', front: false }));
        if (i === 0) sfx.splash(0.2);
      }
      // wake
      if (c.scale > 0.6 && Math.random() < dt * 14) {
        const b = cv.localToWorld(i, -6, (Math.random() - 0.5) * 2);
        this.ctx.stage.particles.emit({ x: b.x, y: b.y, size: 0.5, sizeEnd: 1.8, maxLife: 0.7, color: P.white, alpha: 0.6, shape: 'circle', front: false });
      }
    });
    this.portals.update();
  }

  private roll(i: number) {
    this.kayaks[i].body.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1,-1)' }, { transform: 'scale(1,1)' }], { duration: 800, easing: 'ease-in-out' });
    const c = this.cv.cars[i];
    sfx.splash(1);
    this.ctx.stage.particles.burst(18, () => {
      const a = Math.random() * Math.PI * 2;
      return { x: c.x, y: c.y, vx: Math.cos(a) * 22, vy: Math.sin(a) * 22 - 6, gravity: 30, drag: 1, size: 0.7, sizeEnd: 0.2, maxLife: 0.8, color: Math.random() < 0.5 ? P.white : P.waterLight, shape: 'drop' };
    });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.yellow, P.red, P.blue, P.white, P.teal] });
    for (const p of this.ctx.strokes) {
      for (let k = 1; k <= 3; k++) {
        const c = pointAt(p, (p.length * k) / 4);
        this.ctx.scope.later(0.2 * k, () => {
          sfx.splash(0.5);
          this.ctx.stage.particles.burst(10, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 20, vy: -14 - Math.random() * 14, gravity: 36, size: 0.6, sizeEnd: 0.3, maxLife: 1, color: P.white, shape: 'drop' }));
        });
      }
    }
    this.ctx.scope.later(0.6, () => this.roll(0));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 8);
    if (i < 0) return false;
    this.roll(i);
    this.cv.boost = 1.5;
    this.cv.started = true;
    return true;
  }
}
