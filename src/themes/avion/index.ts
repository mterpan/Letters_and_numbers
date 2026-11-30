/**
 * AVION theme (A) — an airfield.
 *  transform : a runway unrolls along each stroke in tracing order (white edges, centre dashes,
 *              threshold stripes at the start), then the edge lights start chasing in the tracing
 *              direction, like real approach lights.
 *  reward    : a little propeller plane replays the tracing: it rolls out of the red dot, gathers
 *              speed and takes off near the end of each stroke (shadow moves away, wingtip trails),
 *              then dives into the end star and lands again at the next start dot.
 *  taps      : the plane does a barrel roll with coloured smoke; windsocks swing; trees shake.
 *  finale    : fireworks, and the plane leaves blue / white / red smoke trails.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { airfieldScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow } from '../common/vehicles';

interface PlaneParts extends Vehicle {
  prop: SVGGElement;
}

function drawPlane(color: string, accent = P.white): PlaneParts {
  const g = s('g');
  const body = s('g');
  // wings + tailplane (drawn first, under the fuselage)
  body.appendChild(s('path', { d: 'M1.6 -7.4 L3.2 -7.4 L2.6 7.4 L0.6 7.4 L-0.6 0 Z', fill: color }));
  body.appendChild(s('path', { d: 'M1.6 -7.4 L3.2 -7.4 L3 -6 L1.4 -6 Z M0.6 7.4 L2.6 7.4 L2.7 6 L0.8 6 Z', fill: accent }));
  body.appendChild(s('path', { d: 'M-4.4 -3 L-3.4 -3 L-3.4 3 L-4.4 3 L-5.2 0 Z', fill: color }));
  // fuselage
  body.appendChild(s('ellipse', { cx: 0, rx: 6.2, ry: 1.5, fill: P.white }));
  body.appendChild(s('ellipse', { cx: 0, cy: 0.5, rx: 6, ry: 0.9, fill: P.steelLight, opacity: 0.8 }));
  body.appendChild(s('rect', { x: -5, y: -0.35, width: 9, height: 0.7, rx: 0.35, fill: color }));
  body.appendChild(s('ellipse', { cx: 2.6, rx: 1.3, ry: 0.9, fill: '#7fd3f5' }));
  body.appendChild(s('ellipse', { cx: 2.3, cy: -0.3, rx: 0.5, ry: 0.25, fill: P.white, opacity: 0.8 }));
  body.appendChild(s('path', { d: 'M-4.6 0 L-6.6 -0.4 L-6.6 0.4 Z', fill: color }));
  // propeller: blurred disc + two blades that spin
  body.appendChild(s('ellipse', { cx: 6.3, rx: 0.5, ry: 2.6, fill: P.white, opacity: 0.35 }));
  const prop = s('g', { transform: 'translate(6.3 0)' });
  prop.appendChild(s('rect', { x: -0.2, y: -2.5, width: 0.4, height: 5, rx: 0.2, fill: P.ink }));
  body.appendChild(prop);
  body.appendChild(s('circle', { cx: 6.4, r: 0.5, fill: P.red }));
  g.appendChild(body);
  return { g, body, shadow: planeShadow(), length: 13, bogie: 3.5, prop };
}

function planeShadow(): SVGGElement {
  const g = rectShadow(12, 3, 1.5);
  g.appendChild(s('path', { d: 'M1.6 -7.4 L3.2 -7.4 L2.6 7.4 L0.6 7.4 L-0.6 0 Z M-4.4 -3 L-3.4 -3 L-3.4 3 L-4.4 3 Z', fill: P.shadow }));
  return g;
}

export const avionTheme: ThemeModule = {
  id: 'avion',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    airfieldScenery(ctx, (c) => drawPlane(c).g);
  },

  demoActor() {
    const p = drawPlane(P.red);
    const g = s('g');
    g.appendChild(p.g);
    p.g.setAttribute('transform', 'scale(0.75)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const rws = ctx.strokes.map((p) => buildRunway(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const r = rws[i];
        r.reveal.forEach((f) => f(front));
        for (const it of r.items) {
          if (it.shown || it.s > front - 1) continue;
          it.shown = true;
          it.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => it.el.setAttribute('transform', `translate(${it.x} ${it.y}) rotate(${it.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (performance.now() - last > 60) {
            last = performance.now();
            sfx.click(1.3);
          }
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        sfx.shing();
        rws[i].lights.forEach((l) => l.classList.add('chase'));
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.yellowLight], 6, 18);
      },
    );
  },

  reward(ctx) {
    return new AvionReward(ctx);
  },
};

function buildRunway(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.shadow, 14.4), mk(P.white, 12.8), mk(P.asphalt, 11.6)];
  const items: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  const add = (sp: number, el: SVGGElement, off = 0) => {
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    el.style.visibility = 'hidden';
    g.appendChild(el);
    items.push({ s: sp, el, x: c.x - Math.sin(a) * off, y: c.y + Math.cos(a) * off, a: deg(a), shown: false });
  };
  // threshold "piano keys" at the start of the stroke
  const keys = s('g');
  for (let k = -3; k <= 3; k++) keys.appendChild(s('rect', { x: -1.6, y: k * 1.3 - 0.4, width: 3.2, height: 0.8, rx: 0.2, fill: P.white }));
  add(3, keys);
  // centre dashes
  for (let sp = 8; sp < L - 4; sp += 5) {
    const d = s('g');
    d.appendChild(s('rect', { x: -1.5, y: -0.3, width: 3, height: 0.6, rx: 0.3, fill: P.white }));
    add(sp, d);
  }
  // edge lights that chase in the tracing direction once the runway is built
  const lights: SVGElement[] = [];
  let n = 0;
  for (let sp = 2; sp < L - 1; sp += 4.5) {
    for (const side of [-1, 1]) {
      const l = s('g');
      const bulb = s('circle', { r: 0.55, fill: P.yellowLight, style: `animation-delay:${(n * 0.07).toFixed(2)}s` });
      l.appendChild(bulb);
      lights.push(bulb);
      add(sp, l, side * 5.1);
    }
    n++;
  }
  return { reveal, items, lights };
}

class AvionReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private plane: PlaneParts;
  private finaleDone = false;
  private propA = 0;
  private flagSmoke = 0;
  private wasUp = false;

  constructor(private ctx: ThemeCtx) {
    this.plane = drawPlane(P.red);
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.plane], { vmax: Math.max(48, Math.min(70, strokeLen / 3.4)), turnSlow: 0.4, sway: 0.6, pause: 20 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing) sfx.buzz();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.buzz();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    // altitude: rolls on the first part of each stroke, takes off over the last 40 %
    const k = cv.strokeProgress(0);
    const car = cv.cars[0];
    const target = k === null ? 0 : k < 0.6 ? 0 : Math.min(1, (k - 0.6) / 0.4) ** 1.5 * 0.9;
    car.hop += (target - car.hop) * Math.min(1, dt * 8);
    const up = car.hop > 0.25;
    if (up && !this.wasUp) sfx.whoosh();
    this.wasUp = up;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // propeller spin
    this.propA = (this.propA + dt * 1800) % 360;
    this.plane.prop.setAttribute('transform', `translate(6.3 0) rotate(${this.propA.toFixed(0)} 0 0) scale(1 ${Math.cos((this.propA * Math.PI) / 180).toFixed(2)})`);
    // wingtip trails in the air, coloured smoke during the finale
    if (car.scale > 0.6 && cv.v > 3) {
      const ps = this.ctx.stage.particles;
      if (this.flagSmoke > 0) {
        this.flagSmoke -= dt;
        [P.blue, P.white, P.red].forEach((col, n) => {
          const w = cv.localToWorld(0, -6, (n - 1) * 2.4);
          ps.emit({ x: w.x, y: w.y, drag: 1, size: 1.2, sizeEnd: 3, maxLife: 1.8, color: col, alpha: 0.85, shape: 'puff', front: false });
        });
      } else if (up) {
        for (const side of [-1, 1]) {
          const w = cv.localToWorld(0, 2, side * 7.2);
          ps.emit({ x: w.x, y: w.y, size: 0.5, sizeEnd: 1.4, maxLife: 0.8, color: P.white, alpha: 0.75, shape: 'puff', front: true });
        }
      } else if (Math.random() < dt * 6) {
        const w = cv.localToWorld(0, -6, 0);
        ps.emit({ x: w.x, y: w.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, size: 0.5, sizeEnd: 2, maxLife: 0.7, color: '#e9e6f0', alpha: 0.6, shape: 'puff', front: false });
      }
    }
    void t;
    this.portals.update();
  }

  private roll() {
    this.plane.body.animate([{ transform: 'scale(1, 1)' }, { transform: 'scale(1, -1)' }, { transform: 'scale(1, 1)' }], { duration: 700, easing: 'ease-in-out' });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.blue, P.white, P.red, P.yellow, P.teal] });
    this.flagSmoke = 3.5;
    this.ctx.scope.later(0.6, () => this.roll());
  }

  tap(q: Pt): boolean {
    if (this.cv.hit(q, 9) < 0) return false;
    sfx.whoosh();
    sfx.buzz();
    this.roll();
    this.cv.boost = 1.5;
    this.cv.started = true;
    const c = this.cv.cars[0];
    this.ctx.stage.particles.burst(14, (n) => ({ x: c.x, y: c.y, vx: Math.cos(n) * 14, vy: Math.sin(n) * 14, drag: 2, size: 1, sizeEnd: 3, maxLife: 1.2, color: [P.pink, P.yellow, P.teal, P.purple][n % 4], alpha: 0.8, shape: 'puff' }));
    return true;
  }
}
