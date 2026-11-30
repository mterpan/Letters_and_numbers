/**
 * BATEAU theme (B).
 *  transform : water flows from each start dot in tracing order between sandy banks, foam at the
 *              front; then wavelets drift downstream and reeds / lily pads pop on the banks.
 *  reward    : a little sailboat replays the tracing, followed by a mother duck and two ducklings,
 *              leaving a V-shaped wake. Fish jump across the river now and then.
 *  taps      : boat sounds its horn and bobs; ducks quack and hop; tapping the water makes a fish
 *              jump with a splash; trees shake.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD, dist, distanceToPath } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { clearOfLetter } from '../decor';
import { lakeScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow } from '../common/vehicles';

interface BoatParts extends Vehicle {
  sail: SVGGElement;
  flag: SVGElement;
}

function drawBoat(): BoatParts {
  const g = s('g');
  const body = s('g');
  // hull: pointed bow toward +x
  const hull = 'M-5.4 -2.6 L2.2 -2.6 Q6.2 -2.2 6.8 0 Q6.2 2.2 2.2 2.6 L-5.4 2.6 Q-6.2 2.6 -6.2 1.8 L-6.2 -1.8 Q-6.2 -2.6 -5.4 -2.6 Z';
  body.appendChild(s('path', { d: hull, fill: P.white }));
  body.appendChild(s('path', { d: hull, fill: P.red, transform: 'scale(0.86)' }));
  body.appendChild(s('path', { d: hull, fill: P.wood, transform: 'scale(0.7)' }));
  for (const x of [-2.6, -0.8, 1]) body.appendChild(s('rect', { x, y: -1.7, width: 0.25, height: 3.4, fill: P.woodDark, opacity: 0.5 }));
  // mast + boom + sail (seen from above: a curved wedge that flutters)
  const sail = s('g', { transform: 'translate(1.4 0)' });
  sail.appendChild(s('path', { d: 'M0 0 Q-3.2 2.8 -6.8 1.4 L0 0 Z', fill: P.cream }));
  sail.appendChild(s('path', { d: 'M0 0 Q-3 1.6 -6.8 1.4', fill: 'none', stroke: P.blue, 'stroke-width': 0.5 }));
  body.appendChild(sail);
  body.appendChild(s('circle', { cx: 1.4, r: 0.75, fill: P.woodDark }));
  const flag = s('path', { d: 'M1.4 0 L-0.6 -0.9 L1.4 -1.6 Z', fill: P.yellow });
  body.appendChild(flag);
  g.appendChild(body);
  return { g, body, shadow: rectShadow(12, 5.6, 2.6), length: 13, bogie: 3.5, sail, flag };
}

function drawDuck(baby: boolean): Vehicle {
  const g = s('g');
  const body = s('g');
  const k = baby ? 0.6 : 1;
  const b = s('g', { transform: `scale(${k})` });
  b.appendChild(s('ellipse', { cx: -0.6, rx: 3, ry: 2.1, fill: baby ? P.yellow : P.white }));
  b.appendChild(s('path', { d: 'M-3.6 0 L-2.4 -0.8 L-2.4 0.8 Z', fill: baby ? P.yellow : P.white }));
  b.appendChild(s('ellipse', { cx: -1, cy: 0, rx: 1.6, ry: 1.3, fill: baby ? P.yellowLight : '#ece8f4' }));
  b.appendChild(s('circle', { cx: 1.9, r: 1.3, fill: baby ? P.yellow : P.leaf }));
  b.appendChild(s('path', { d: 'M2.9 -0.5 L4.2 0 L2.9 0.5 Z', fill: P.orange }));
  b.appendChild(s('circle', { cx: 2.2, cy: -0.6, r: 0.25, fill: P.ink }));
  b.appendChild(s('circle', { cx: 2.2, cy: 0.6, r: 0.25, fill: P.ink }));
  body.appendChild(b);
  g.appendChild(body);
  return { g, body, shadow: rectShadow(6 * k, 4 * k, 2 * k), length: 7.5 * k, bogie: 1.5 * k, gapBefore: baby ? 1.4 : 3.5 };
}

function drawFish(color: string): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { rx: 2.4, ry: 1.1, fill: color }));
  g.appendChild(s('path', { d: 'M-2 0 L-3.6 -1.1 L-3.4 0 L-3.6 1.1 Z', fill: color }));
  g.appendChild(s('ellipse', { cx: 0.3, cy: -0.35, rx: 1.3, ry: 0.35, fill: P.white, opacity: 0.5 }));
  g.appendChild(s('circle', { cx: 1.4, cy: 0, r: 0.28, fill: P.ink }));
  return g;
}

export const bateauTheme: ThemeModule = {
  id: 'bateau',
  ghost: { fill: 'rgba(255,255,255,0.55)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    lakeScenery(ctx);
  },

  demoActor() {
    const b = drawBoat();
    const g = s('g');
    g.appendChild(b.g);
    b.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const rivers = ctx.strokes.map((p) => buildRiver(ctx, p));
    let gurgle = 0;
    await sweepStrokes(
      ctx,
      1.2,
      (i, front, k) => {
        rivers[i].reveal.forEach((f) => f(front));
        fadeInk(ctx, i, k);
        const p = ctx.strokes[i];
        const q = pointAt(p, front);
        const a = angleAt(p, front, 1);
        // foam at the front of the flow
        for (let n = 0; n < 2; n++) {
          ctx.stage.particles.emit({ x: q.x, y: q.y, vx: Math.cos(a) * 14 + (Math.random() - 0.5) * 12, vy: Math.sin(a) * 14 + (Math.random() - 0.5) * 12, drag: 4, size: 0.9, sizeEnd: 0.2, maxLife: 0.5, color: P.white, shape: 'circle', front: false });
        }
        if (performance.now() - gurgle > 180) {
          gurgle = performance.now();
          sfx.gurgle();
        }
      },
      (i) => {
        const r = rivers[i];
        r.flow.forEach((el) => el.setAttribute('opacity', '1'));
        r.extras.forEach((e, n) => {
          ctx.scope.later(n * 0.04, () => {
            e.el.setAttribute('opacity', '1');
            void ctx.scope.tween(0.35, (q) => e.el.setAttribute('transform', `translate(${e.x} ${e.y}) rotate(${e.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          });
        });
        sfx.splash(0.6);
      },
    );
  },

  reward(ctx) {
    return new BateauReward(ctx);
  },
};

function buildRiver(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, parent: SVGGElement = g) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    parent.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.sandDark, 15.5), mk(P.sand, 14.2), mk(P.waterDark, 11.6), mk(P.water, 10), mk('#7fd3f5', 4.5)];
  // wavelets drifting downstream (dash pattern animated by CSS)
  const flow: SVGElement[] = [];
  for (const off of [-2.6, 0.8, 3]) {
    const el = s('path', { d: polyToD(offsetPolyline(path, off)), fill: 'none', stroke: P.waterLight, 'stroke-width': 0.55, 'stroke-linecap': 'round', 'stroke-dasharray': '2.2 7', class: 'flow', opacity: 0, style: `animation-delay:${off}s` });
    g.appendChild(el);
    flow.push(el);
  }
  // reeds and lily pads on the banks (pop in after the water)
  const extras: Array<{ el: SVGGElement; x: number; y: number; a: number }> = [];
  for (let sp = 6; sp < L - 4; sp += 9 + Math.random() * 6) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const a = angleAt(path, sp, 1);
    const c = pointAt(path, sp);
    const lily = Math.random() < 0.4;
    const off = lily ? side * 3.3 : side * 6.6;
    const q = { x: c.x - Math.sin(a) * off, y: c.y + Math.cos(a) * off };
    if (!lily && !clearOfLetter(ctx, { x: c.x - Math.sin(a) * side * 9, y: c.y + Math.cos(a) * side * 9 }, 5.5)) continue;
    const el = s('g', { opacity: 0 });
    if (lily) {
      el.appendChild(s('path', { d: 'M0 0 m1.6 0 a1.6 1.6 0 1 1 -0.5 -1.2 z', fill: P.leaf }));
      if (Math.random() < 0.5) el.appendChild(s('circle', { cx: -0.3, cy: -0.2, r: 0.55, fill: P.pink }));
    } else {
      for (let k = 0; k < 3; k++) el.appendChild(s('path', { d: `M${k - 1} 0 l${(k - 1) * 0.6} -2.4`, stroke: P.leafDark, 'stroke-width': 0.4, 'stroke-linecap': 'round' }));
      el.appendChild(s('ellipse', { cx: 0, cy: -2.3, rx: 0.35, ry: 0.8, fill: P.trunk }));
    }
    g.appendChild(el);
    extras.push({ el, x: q.x, y: q.y, a: deg(a) });
  }
  return { reveal, flow, extras };
}

class BateauReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private boat: BoatParts;
  private ducks: Vehicle[];
  private finaleDone = false;
  private nextFish = 1.5;

  constructor(private ctx: ThemeCtx) {
    this.boat = drawBoat();
    this.ducks = [drawDuck(false), drawDuck(true), drawDuck(true)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.boat, ...this.ducks], { vmax: Math.max(40, Math.min(62, strokeLen / 4)), turnSlow: 0.35, sway: 2.2, pause: 24 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.splash(0.5);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.4, () => {
      sfx.horn();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // sail flutters, flag waves, ducklings paddle
    this.boat.sail.setAttribute('transform', `translate(1.4 0) scale(1 ${(1 + Math.sin(t * 7) * 0.08).toFixed(3)})`);
    this.boat.flag.setAttribute('transform', `scale(1 ${(1 + Math.sin(t * 12) * 0.25).toFixed(3)})`);
    // wake: two diverging rows of foam behind the boat and each duck
    cv.cars.forEach((c, i) => {
      if (c.scale < 0.8 || cv.v < 3 || Math.random() > dt * (i === 0 ? 30 : 10)) return;
      const back = cv.localToWorld(i, -c.v.length / 2, 0);
      const a = (c.a * Math.PI) / 180;
      for (const side of [-1, 1]) {
        const sp = i === 0 ? 7 : 4;
        this.ctx.stage.particles.emit({ x: back.x, y: back.y, vx: -Math.cos(a) * 4 - Math.sin(a) * side * sp, vy: -Math.sin(a) * 4 + Math.cos(a) * side * sp, drag: 2.5, size: i === 0 ? 0.6 : 0.4, sizeEnd: 0.15, maxLife: 0.9, color: P.white, alpha: 0.85, shape: 'circle', front: false });
      }
    });
    // fish jump now and then
    this.nextFish -= dt;
    if (this.nextFish <= 0) {
      this.nextFish = 1.2 + Math.random() * 1.8;
      const p = this.ctx.strokes[Math.floor(Math.random() * this.ctx.strokes.length)];
      this.fishJump(p, Math.random() * p.length);
    }
    this.portals.update();
  }

  /** A fish leaps across the river at arc length sp of path p. */
  private fishJump(p: SampledPath, sp: number, big = false) {
    const ctx = this.ctx;
    const c = pointAt(p, sp);
    const a = angleAt(p, sp, 1);
    const side = Math.random() < 0.5 ? -1 : 1;
    const nx = -Math.sin(a) * side;
    const ny = Math.cos(a) * side;
    const from = { x: c.x - nx * 3.6 - Math.cos(a) * 2, y: c.y - ny * 3.6 - Math.sin(a) * 2 };
    const to = { x: c.x + nx * 3.6 + Math.cos(a) * 2, y: c.y + ny * 3.6 + Math.sin(a) * 2 };
    const fish = drawFish(Math.random() < 0.5 ? P.orange : P.yellow);
    ctx.stage.layers.overhead.appendChild(fish);
    const heading = deg(Math.atan2(to.y - from.y, to.x - from.x));
    this.splash(from, 0.6);
    void ctx.scope
      .tween(big ? 0.9 : 0.7, (k) => {
        const h = Math.sin(k * Math.PI);
        place(fish, from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k - h * 3, heading + (k - 0.5) * 70, (0.6 + h * (big ? 1.1 : 0.7)) * (big ? 1.3 : 1));
      }, (k) => k)
      .then(() => {
        fish.remove();
        this.splash(to, 0.8);
      });
  }

  private splash(p: Pt, size: number) {
    sfx.splash(size * 0.6);
    const ps = this.ctx.stage.particles;
    ps.burst(Math.round(8 * size + 4), () => {
      const a = Math.random() * Math.PI * 2;
      const v = 10 + Math.random() * 14;
      return { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, gravity: 30, drag: 1, size: 0.5 + Math.random() * 0.4, sizeEnd: 0.2, maxLife: 0.6, color: Math.random() < 0.6 ? P.white : P.waterLight, shape: 'drop' };
    });
    ps.emit({ x: p.x, y: p.y, size: 0.5, sizeEnd: 4 * size, maxLife: 0.6, color: P.white, alpha: 0.5, shape: 'circle', front: false });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.blue, P.teal, P.yellow, P.orange, P.pink, P.white] });
    sfx.horn();
    // a fountain of fish all along the letter
    this.ctx.strokes.forEach((p, i) => {
      for (let k = 1; k <= 4; k++) this.ctx.scope.later(0.15 * k + i * 0.3, () => this.fishJump(p, (p.length * k) / 5, true));
    });
    this.cv.cars.forEach((_, i) => this.ctx.scope.later(0.4 + i * 0.15, () => this.cv.jump(i, 0.6)));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i === 0) {
      sfx.horn();
      this.cv.jump(0, 0.6);
      this.cv.boost = 1.8;
      this.cv.started = true;
      this.splash(this.cv.cars[0], 0.7);
      this.ducks.forEach((_, k) => this.ctx.scope.later(0.3 + k * 0.15, () => sfx.quack()));
      return true;
    }
    if (i > 0) {
      sfx.quack();
      this.cv.jump(i, 1);
      starBurst(this.ctx.stage.particles, this.cv.cars[i].x, this.cv.cars[i].y, [P.yellow, P.white], 5, 14);
      return true;
    }
    // tapping the river: a fish jumps right there
    for (const p of this.ctx.strokes) {
      if (distanceToPath(p, q) < 6) {
        let best = 0;
        let bd = Infinity;
        p.pts.forEach((pt, k) => {
          const d = dist(pt, q);
          if (d < bd) {
            bd = d;
            best = k * p.step;
          }
        });
        this.fishJump(p, best, true);
        return true;
      }
    }
    return false;
  }
}
