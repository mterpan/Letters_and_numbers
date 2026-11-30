/**
 * MOTO theme (M) — a race circuit.
 *  transform : the track is laid along each stroke in tracing order, red-and-white kerbs pop on
 *              both edges one block at a time, and a chequered start line appears at each start.
 *  reward    : three motorbikes race along the tracing, leaning into the turns (bike and rider
 *              tilt), engines revving with the speed, little exhaust puffs.
 *  taps      : the bike pulls a wheelie with a rev; spectators cheer; flags wave.
 *  finale    : fireworks, chequered confetti and a big rev.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { circuitScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow } from '../common/vehicles';

interface BikeParts extends Vehicle {
  lean: SVGGElement;
}

function drawBike(color: string, helmet: string): BikeParts {
  const g = s('g');
  const body = s('g');
  const lean = s('g');
  // wheels (front & back), seen from above as thin dark capsules
  for (const x of [-3.6, 3.6]) lean.appendChild(s('rect', { x: x - 1.5, y: -0.55, width: 3, height: 1.1, rx: 0.55, fill: P.ink }));
  // bike body + fairing
  lean.appendChild(s('path', { d: 'M-3 -1 L2.4 -1.3 Q4.6 -1 4.8 0 Q4.6 1 2.4 1.3 L-3 1 Q-3.6 0 -3 -1 Z', fill: color }));
  lean.appendChild(s('rect', { x: 2, y: -2.2, width: 0.5, height: 4.4, rx: 0.25, fill: P.steel }));
  lean.appendChild(s('rect', { x: -2.6, y: -0.35, width: 5, height: 0.7, rx: 0.35, fill: P.white, opacity: 0.6 }));
  // rider: back, arms, helmet
  lean.appendChild(s('ellipse', { cx: -0.6, rx: 1.8, ry: 1.5, fill: P.ink }));
  for (const y of [-1, 1]) lean.appendChild(s('path', { d: `M-0.2 ${y * 1.1} L2 ${y * 1.9}`, stroke: P.ink, 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
  lean.appendChild(s('circle', { cx: 0.6, r: 1.2, fill: helmet }));
  lean.appendChild(s('path', { d: 'M1.3 -0.8 A1.2 1.2 0 0 1 1.3 0.8', fill: 'none', stroke: P.ink, 'stroke-width': 0.6 }));
  lean.appendChild(s('circle', { cx: 0.2, cy: -0.4, r: 0.35, fill: P.white, opacity: 0.6 }));
  body.appendChild(lean);
  g.appendChild(body);
  return { g, body, shadow: rectShadow(10, 3, 1.4), length: 10.5, bogie: 3.6, gapBefore: 5, lean };
}

export const motoTheme: ThemeModule = {
  id: 'moto',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    circuitScenery(ctx);
  },

  demoActor() {
    const b = drawBike(P.red, P.yellow);
    const g = s('g');
    g.appendChild(b.g);
    b.g.setAttribute('transform', 'scale(0.85)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const tracks = ctx.strokes.map((p) => buildTrack(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const tr = tracks[i];
        tr.reveal.forEach((f) => f(front));
        for (const it of tr.items) {
          if (it.shown || it.s > front) continue;
          it.shown = true;
          it.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => it.el.setAttribute('transform', `translate(${it.x} ${it.y}) rotate(${it.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (performance.now() - last > 50) {
            last = performance.now();
            sfx.click(1.4);
          }
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        sfx.rev(0.8);
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.red, P.white, P.yellow], 6, 18);
      },
    );
  },

  reward(ctx) {
    return new MotoReward(ctx);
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
  const reveal = [mk(P.shadow, 14), mk(P.asphaltDark, 12.6), mk(P.asphalt, 10.6)];
  const items: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  const add = (sp: number, el: SVGGElement, off: number) => {
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    el.style.visibility = 'hidden';
    g.appendChild(el);
    items.push({ s: sp, el, x: c.x - Math.sin(a) * off, y: c.y + Math.cos(a) * off, a: deg(a), shown: false });
  };
  // chequered start line
  const start = s('g');
  for (let r = 0; r < 2; r++) for (let k = -4; k < 4; k++) start.appendChild(s('rect', { x: -1 + r, y: k * 1.2, width: 1, height: 1.2, fill: (r + k) % 2 ? P.white : P.ink }));
  add(3, start, 0);
  // kerbs alternating red / white blocks on both edges
  let n = 0;
  for (let sp = 1.5; sp < L - 1; sp += 2.2) {
    for (const side of [-1, 1]) {
      const kb = s('g');
      kb.appendChild(s('rect', { x: -1.1, y: -0.55, width: 2.2, height: 1.1, fill: n % 2 ? P.white : P.red }));
      add(sp, kb, side * 5.6);
    }
    n++;
  }
  return { reveal, items };
}

class MotoReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private bikes: BikeParts[];
  private finaleDone = false;
  private revT = 0;
  private wheelie = [0, 0, 0];

  constructor(private ctx: ThemeCtx) {
    this.bikes = [drawBike(P.red, P.yellow), drawBike(P.blue, P.white), drawBike(P.teal, P.orange)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.bikes, { vmax: Math.max(52, Math.min(78, strokeLen / 3.2)), turnSlow: 0.5, sway: 0, pause: 18 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.rev(1);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.3, () => sfx.rev(0.8));
    ctx.scope.later(0.8, () => {
      sfx.rev(1.2);
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.bikes.forEach((b, i) => {
      // lean into turns: narrower silhouette + rotation toward the inside
      const turn = cv.turnAt(i);
      const lean = Math.max(-1, Math.min(1, turn * 18));
      b.lean.setAttribute('transform', `rotate(${(lean * 10).toFixed(1)}) scale(${(1 + this.wheelie[i] * 0.15).toFixed(2)} ${(1 - Math.abs(lean) * 0.25).toFixed(3)})`);
      const c = cv.cars[i];
      if (c.scale > 0.7 && cv.v > 4 && Math.random() < dt * 10) {
        const e = cv.localToWorld(i, -5.4, 0.6);
        this.ctx.stage.particles.emit({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, drag: 1.5, size: 0.4, sizeEnd: 1.6, maxLife: 0.7, color: '#e4e1ee', alpha: 0.6, shape: 'puff', front: false });
      }
    });
    // engine note follows the speed
    this.revT -= dt;
    if (this.revT <= 0 && cv.cars[0].scale > 0.5 && cv.v > 10) {
      this.revT = 0.9;
      sfx.rev(0.6 + Math.min(1, cv.v / this.cv.vmax) * 0.6);
    }
    void t;
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.62;
    celebrate(this.ctx, { colors: [P.ink, P.white, P.red, P.yellow, P.blue] });
    this.ctx.scope.later(0.4, () => sfx.rev(1.4));
    this.bikes.forEach((_, i) => this.ctx.scope.later(0.5 + i * 0.25, () => this.doWheelie(i)));
  }

  private doWheelie(i: number) {
    void this.ctx.scope.tween(0.8, (k) => {
      this.wheelie[i] = Math.sin(k * Math.PI);
      this.cv.cars[i].hop = Math.sin(k * Math.PI) * 0.4;
    }, (k) => k);
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.rev(1.3);
    this.doWheelie(i);
    this.cv.boost = 1.5;
    this.cv.started = true;
    return true;
  }
}
