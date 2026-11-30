/**
 * VOITURE theme (V).
 *  transform : asphalt unrolls along each stroke in tracing order, white edge lines follow, the
 *              yellow centre dashes pop in one by one.
 *  reward    : a traffic light at the first start dot goes red → amber → green, engines start, and
 *              three little cars replay the tracing (out of the red dot, into the end star). They
 *              brake in sharp turns and flash their blinkers on the side they turn to; exhaust puffs.
 *  taps      : the car honks and hops, the others answer; trees shake.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { countrysideDecor, density, clearOfLetter } from '../decor';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow, wheelPairs, blinker } from '../common/vehicles';

interface CarParts extends Vehicle {
  blinkL: SVGElement[];
  blinkR: SVGElement[];
  brake: SVGElement[];
}

function drawCar(color: string, kind: 'compact' | 'van' | 'beetle'): CarParts {
  const g = s('g');
  const body = s('g');
  const L = kind === 'van' ? 11 : kind === 'beetle' ? 8.6 : 9.4;
  const W = kind === 'van' ? 5.6 : 5.2;
  const h = W / 2;
  const wheelX = kind === 'van' ? [-3.4, 3.4] : [-2.7, 2.7];
  const wheelMarks = wheelPairs(body, wheelX, h, 2.2, 1.1);
  const r = kind === 'beetle' ? 2.4 : 1.4;
  // body + darker lower half for volume
  body.appendChild(s('rect', { x: -L / 2, y: -h, width: L, height: W, rx: r, fill: color }));
  body.appendChild(s('rect', { x: -L / 2, y: 0.4, width: L, height: h - 0.4, rx: r, fill: P.ink, opacity: 0.14 }));
  // windows + roof
  const roofX0 = kind === 'van' ? -L / 2 + 0.8 : -L * 0.28;
  const roofX1 = kind === 'van' ? L / 2 - 2.6 : L * 0.2;
  body.appendChild(s('rect', { x: roofX0 - 0.8, y: -h + 0.6, width: roofX1 - roofX0 + 2.4, height: W - 1.2, rx: 1, fill: '#bfe9fb' }));
  body.appendChild(s('rect', { x: roofX0, y: -h + 0.75, width: roofX1 - roofX0, height: W - 1.5, rx: 0.9, fill: color }));
  body.appendChild(s('rect', { x: roofX0 + 0.4, y: -h + 1.1, width: roofX1 - roofX0 - 0.8, height: 0.8, rx: 0.4, fill: P.white, opacity: 0.45 }));
  if (kind === 'beetle') body.appendChild(s('circle', { cx: (roofX0 + roofX1) / 2, cy: 0, r: 0.9, fill: P.white, opacity: 0.85 }));
  // bonnet highlight
  body.appendChild(s('rect', { x: roofX1 + 1.8, y: -h + 0.8, width: L / 2 - roofX1 - 2.4, height: 0.7, rx: 0.35, fill: P.white, opacity: 0.35 }));
  // lights
  for (const y of [-h + 0.9, h - 0.9]) body.appendChild(s('circle', { cx: L / 2 - 0.5, cy: y, r: 0.55, fill: P.yellowLight }));
  const brake: SVGElement[] = [];
  for (const y of [-h + 0.9, h - 0.9]) {
    const b = s('rect', { x: -L / 2 - 0.1, y: y - 0.55, width: 0.6, height: 1.1, rx: 0.25, fill: P.redDark });
    body.appendChild(b);
    brake.push(b);
  }
  const blinkL: SVGElement[] = [];
  const blinkR: SVGElement[] = [];
  for (const x of [L / 2 - 0.6, -L / 2 + 0.6]) {
    const l = s('circle', { cx: x, cy: -h - 0.25, r: 0.75, fill: P.orange, opacity: 0 });
    const rr = s('circle', { cx: x, cy: h + 0.25, r: 0.75, fill: P.orange, opacity: 0 });
    body.append(l, rr);
    blinkL.push(l);
    blinkR.push(rr);
  }
  g.appendChild(body);
  return { g, body, shadow: rectShadow(L, W + 0.6, r), length: L, bogie: L * 0.3, gapBefore: 4.5, wheelMarks, wheelLen: 2.2, blinkL, blinkR, brake };
}

function drawTrafficLight(): { g: SVGGElement; lamps: SVGCircleElement[] } {
  const g = s('g');
  g.appendChild(s('rect', { x: -1.4, y: -4.4, width: 4.4, height: 10.6, rx: 1.4, fill: P.shadow }));
  g.appendChild(s('rect', { x: -2, y: -5, width: 4, height: 10.4, rx: 1.4, fill: P.ink }));
  const cols = [P.red, P.orange, P.teal];
  const lamps = cols.map((c, i) => {
    const l = s('circle', { cx: 0, cy: -3.1 + i * 3.1, r: 1.15, fill: c, opacity: 0.25 });
    g.appendChild(l);
    return l;
  });
  return { g, lamps };
}

export const voitureTheme: ThemeModule = {
  id: 'voiture',
  ghost: { fill: 'rgba(255,255,255,0.55)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    countrysideDecor(ctx, { pond: true, houses: Math.max(4, density(0.08)) });
  },

  demoActor() {
    const c = drawCar(P.red, 'compact');
    const g = s('g');
    g.appendChild(c.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const parts = ctx.strokes.map((p) => buildRoad(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const r = parts[i];
        r.reveal.forEach((f) => f(front));
        r.lines.forEach((f) => f(front));
        while (r.dashIdx < r.dashes.length && r.dashes[r.dashIdx].s <= front - 2) {
          const d = r.dashes[r.dashIdx++];
          d.el.setAttribute('opacity', '1');
          void ctx.scope.tween(0.25, (q) => d.el.setAttribute('transform', `translate(${d.x} ${d.y}) rotate(${d.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (performance.now() - last > 60) {
            last = performance.now();
            sfx.click(1.2);
          }
        }
        fadeInk(ctx, i, k);
        if (Math.random() < 0.4) {
          const p = pointAt(ctx.strokes[i], front);
          ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, drag: 3, size: 0.8, sizeEnd: 2.4, maxLife: 0.6, color: '#d8d4e6', alpha: 0.6, shape: 'puff', front: false });
        }
      },
      (i) => {
        sfx.shing();
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.yellowLight], 6, 18);
      },
    );
  },

  reward(ctx) {
    return new VoitureReward(ctx);
  },
};

function buildRoad(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  // edge lines are a white stroke peeking out under the asphalt: they join cleanly in sharp corners
  const reveal = [mk(P.shadow, 13.6), mk(P.asphaltDark, 12.6), mk(P.white, 10.9), mk(P.asphalt, 9.9)];
  const lines: Array<(front: number) => void> = [];
  const dashes: Array<{ s: number; el: SVGRectElement; x: number; y: number; a: number }> = [];
  for (let sp = 4; sp < L - 3; sp += 5) {
    const p = pointAt(path, sp);
    const a = deg(angleAt(path, sp, 1));
    const el = s('rect', { x: -1.3, y: -0.3, width: 2.6, height: 0.6, rx: 0.3, fill: P.yellow, opacity: 0 });
    g.appendChild(el);
    dashes.push({ s: sp, el, x: p.x, y: p.y, a });
  }
  return { reveal, lines, dashes, dashIdx: 0 };
}

class VoitureReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private cars: CarParts[];
  private finaleDone = false;
  private blinkers: Array<(t: number) => void> = [];

  constructor(private ctx: ThemeCtx) {
    this.cars = [drawCar(P.red, 'compact'), drawCar(P.blue, 'van'), drawCar(P.yellow, 'beetle')];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.cars, { vmax: Math.max(48, Math.min(72, strokeLen / 3.4)), turnSlow: 0.5, sway: 0.4 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.vroom();
    };
    this.portals = new Portals(ctx, this.cv);
    this.cars.forEach((c, i) => {
      this.blinkers.push(blinker(c.blinkL, () => this.cv.turnAt(i) < -0.025 && this.cv.cars[i].scale > 0.5));
      this.blinkers.push(blinker(c.blinkR, () => this.cv.turnAt(i) > 0.025 && this.cv.cars[i].scale > 0.5));
    });
    void this.intro();
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  /** Traffic light next to the first start dot: red → amber → green, then go. */
  private async intro() {
    const ctx = this.ctx;
    const p0 = ctx.strokes[0];
    const o = pointAt(p0, 0);
    const a = angleAt(p0, 0, 2);
    // next to the start dot, on a side that is on screen and off the road
    const vb = ctx.stage.vb;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const spots = [
      { x: o.x + nx * 10, y: o.y + ny * 10 },
      { x: o.x - nx * 10, y: o.y - ny * 10 },
      { x: o.x - Math.cos(a) * 10, y: o.y - Math.sin(a) * 10 },
    ];
    const ok = (q: Pt) => q.x > vb.x + 4 && q.x < vb.x + vb.w - 4 && q.y > vb.y + 12 && q.y < vb.y + vb.h - 6 && clearOfLetter(ctx, q, 7);
    const spot = spots.find(ok);
    if (!spot) {
      await ctx.scope.wait(0.6);
      sfx.honk(1.1);
      this.cv.started = true;
      return;
    }
    const tl = drawTrafficLight();
    ctx.stage.layers.overhead.appendChild(tl.g);
    const { x, y } = spot;
    await ctx.scope.tween(0.4, (k) => tl.g.setAttribute('transform', `translate(${x} ${y}) scale(${Math.max(0.01, k)})`), easeOutBack);
    const light = async (i: number, dur: number) => {
      tl.lamps.forEach((l, k) => l.setAttribute('opacity', k === i ? '1' : '0.25'));
      sfx.click(i === 2 ? 1.6 : 1);
      await ctx.scope.wait(dur);
    };
    await light(0, 0.45);
    await light(1, 0.35);
    await light(2, 0.05);
    sfx.honk(1.1);
    this.cv.started = true;
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    for (const b of this.blinkers) b(t);
    // brake lights when slowing down; exhaust puffs
    this.cars.forEach((c, i) => {
      const braking = cv.accel < -8 || cv.v < 2;
      for (const b of c.brake) b.setAttribute('fill', braking ? '#ff2e4d' : P.redDark);
      const car = cv.cars[i];
      if (car.scale > 0.8 && cv.v > 3 && Math.random() < dt * 4) {
        const e = cv.localToWorld(i, -c.length / 2 - 0.5, 1.4);
        ctx_emitExhaust(this.ctx, e);
      }
    });
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.62;
    celebrate(this.ctx);
    this.cars.forEach((_, i) =>
      this.ctx.scope.later(0.3 + i * 0.25, () => {
        sfx.honk(1 + i * 0.12);
        this.cv.jump(i, 0.8);
      }),
    );
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.honk(1 + i * 0.12);
    this.cv.jump(i, 1);
    this.cv.boost = 1.6;
    this.cv.started = true;
    // the others answer
    this.cars.forEach((_, k) => {
      if (k !== i) this.ctx.scope.later(0.35 + Math.abs(k - i) * 0.2, () => sfx.honk(1 + k * 0.12));
    });
    starBurst(this.ctx.stage.particles, this.cv.cars[i].x, this.cv.cars[i].y, [P.white, P.yellow], 6, 18);
    return true;
  }
}

function ctx_emitExhaust(ctx: ThemeCtx, e: Pt) {
  ctx.stage.particles.emit({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, drag: 1.5, size: 0.4, sizeEnd: 1.8, maxLife: 0.9, color: '#e4e1ee', alpha: 0.65, shape: 'puff', front: false });
}
