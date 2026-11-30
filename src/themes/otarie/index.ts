/**
 * OTARIE theme (O) — a rocky coast.
 *  transform : a lane of clear turquoise water opens along the stroke in tracing order, edged with
 *              white foam, bubbles rising.
 *  reward    : a sea lion balancing a ball on her nose and her pup swim along the tracing (on the O
 *              they keep circling), body undulating, flippers paddling, bubbles behind; fish jump.
 *  taps      : a sea lion barks and claps its flippers, the ball pops up; buoys bob.
 *  finale    : fireworks, fish jumping all around and barks.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD } from '../../engine/geometry';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { coastScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface SeaLionParts extends Vehicle {
  flippers: SVGGElement;
  ball?: SVGGElement;
  scale: number;
}

function drawSeaLion(scale: number, withBall: boolean): SeaLionParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  // tail flippers
  body.appendChild(s('path', { d: 'M-5.6 0 L-8 -2 L-7.4 0 L-8 2 Z', fill: '#6e4f3d' }));
  const flippers = s('g');
  for (const y of [-1, 1]) flippers.appendChild(s('ellipse', { cx: 1.4, cy: y * 2.6, rx: 1.9, ry: 0.7, fill: '#6e4f3d', transform: `rotate(${y * 25} 1.4 ${y * 2.6})` }));
  body.appendChild(flippers);
  body.appendChild(s('ellipse', { rx: 5.8, ry: 2.4, fill: '#8f6a52' }));
  body.appendChild(s('ellipse', { cx: -0.6, cy: -0.8, rx: 3.6, ry: 0.8, fill: '#b08a6e', opacity: 0.7 }));
  body.appendChild(s('circle', { cx: 5.6, r: 1.9, fill: '#8f6a52' }));
  body.appendChild(s('ellipse', { cx: 7.2, rx: 1, ry: 0.8, fill: '#7a5a46' }));
  body.appendChild(s('circle', { cx: 7.9, r: 0.35, fill: P.ink }));
  for (const y of [-0.8, 0.8]) {
    body.appendChild(s('circle', { cx: 5.9, cy: y, r: 0.32, fill: P.ink }));
    body.appendChild(s('path', { d: `M7.4 ${y * 0.5} l1.6 ${y * 0.9}`, stroke: P.cream, 'stroke-width': 0.15 }));
  }
  let ball: SVGGElement | undefined;
  if (withBall) {
    ball = s('g', { transform: 'translate(9.6 0)' });
    ball.appendChild(s('circle', { r: 1.8, fill: P.white }));
    for (let k = 0; k < 3; k++) ball.appendChild(s('path', { d: `M0 0 L${Math.cos(k * 2.09) * 1.8} ${Math.sin(k * 2.09) * 1.8} A1.8 1.8 0 0 1 ${Math.cos(k * 2.09 + 1.05) * 1.8} ${Math.sin(k * 2.09 + 1.05) * 1.8} Z`, fill: [P.red, P.yellow, P.blue][k] }));
    body.appendChild(ball);
  }
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 6.4 * scale, ry: 2.8 * scale, fill: 'rgba(20,70,110,0.25)' }));
  return { g, body, shadow, length: 16 * scale, bogie: 3 * scale, gapBefore: 3, flippers, ball, scale };
}

function drawFish(color: string): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { rx: 2.2, ry: 1, fill: color }));
  g.appendChild(s('path', { d: 'M-1.8 0 L-3.4 -1 L-3.2 0 L-3.4 1 Z', fill: color }));
  g.appendChild(s('circle', { cx: 1.3, r: 0.25, fill: P.ink }));
  return g;
}

export const otarieTheme: ThemeModule = {
  id: 'otarie',
  ghost: { fill: 'rgba(255,255,255,0.55)', edge: 'rgba(20,90,140,0.4)' },
  ink: '#ffffff',

  decor(ctx) {
    coastScenery(ctx);
  },

  demoActor() {
    const o = drawSeaLion(0.7, true);
    const g = s('g');
    g.appendChild(o.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const lanes = ctx.strokes.map((p) => buildLane(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.2,
      (i, front, k) => {
        lanes[i].reveal.forEach((f) => f(front));
        fadeInk(ctx, i, k);
        const p = pointAt(ctx.strokes[i], front);
        for (let n = 0; n < 2; n++) ctx.stage.particles.emit({ x: p.x + (Math.random() - 0.5) * 6, y: p.y + (Math.random() - 0.5) * 6, vy: -4, size: 0.4, sizeEnd: 0.9, maxLife: 0.7, color: P.white, alpha: 0.8, shape: 'circle', front: false });
        if (performance.now() - last > 180) {
          last = performance.now();
          sfx.gurgle();
        }
      },
      (i) => {
        lanes[i].foam.forEach((el) => el.setAttribute('opacity', '0.9'));
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.waterLight], 8, 18);
        sfx.splash(0.5);
      },
    );
  },

  reward(ctx) {
    return new OtarieReward(ctx);
  },
};

function buildLane(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, op = 1) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.white, 13, 0.85), mk('#5fd3d8', 11), mk('#8be6e6', 6, 0.8)];
  const foam: SVGElement[] = [];
  for (const off of [-4.8, 4.8]) {
    const el = s('path', { d: polyToD(offsetPolyline(path, off)), fill: 'none', stroke: P.white, 'stroke-width': 0.8, 'stroke-dasharray': '1.4 2.2', 'stroke-linecap': 'round', class: 'flow', opacity: 0, style: 'animation-duration:2.4s' });
    g.appendChild(el);
    foam.push(el);
  }
  return { reveal, foam };
}

class OtarieReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private lions: SeaLionParts[];
  private finaleDone = false;
  private nextFish = 1.6;
  private ballHop = 0;

  constructor(private ctx: ThemeCtx) {
    this.lions = [drawSeaLion(1, true), drawSeaLion(0.6, false)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.lions, { vmax: Math.max(40, Math.min(58, strokeLen / 4.4)), turnSlow: 0.25, sway: 7, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.splash(0.5);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.bark();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.lions.forEach((l, i) => {
      l.flippers.setAttribute('transform', `rotate(${(Math.sin(t * 6 + i) * 18).toFixed(1)} 1.4 0)`);
      const c = cv.cars[i];
      if (c.scale > 0.6 && Math.random() < dt * 12) {
        const b = cv.localToWorld(i, -c.v.length / 2, (Math.random() - 0.5) * 2);
        this.ctx.stage.particles.emit({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 3, vy: -2, size: 0.35, sizeEnd: 0.8, maxLife: 0.8, color: P.white, alpha: 0.8, shape: 'circle', front: false });
      }
    });
    // the ball bobs on the nose
    this.ballHop = Math.max(0, this.ballHop - dt);
    const lift = this.ballHop > 0 ? Math.sin((1 - this.ballHop / 0.7) * Math.PI) * 6 : Math.abs(Math.sin(t * 3)) * 0.6;
    this.lions[0].ball?.setAttribute('transform', `translate(${(9.6 + lift).toFixed(2)} 0) scale(${(1 + lift * 0.06).toFixed(2)}) rotate(${(t * 90) % 360})`);
    // fish jump now and then
    this.nextFish -= dt;
    if (this.nextFish <= 0) {
      this.nextFish = 1.4 + Math.random() * 2;
      const p = this.ctx.strokes[Math.floor(Math.random() * this.ctx.strokes.length)];
      this.fishJump(p, Math.random() * p.length);
    }
    this.portals.update();
  }

  private fishJump(p: SampledPath, sp: number) {
    const c = pointAt(p, sp);
    const a = angleAt(p, sp, 1);
    const side = Math.random() < 0.5 ? -1 : 1;
    const from = { x: c.x - Math.sin(a) * side * 3.6, y: c.y + Math.cos(a) * side * 3.6 };
    const to = { x: c.x + Math.sin(a) * side * 3.6, y: c.y - Math.cos(a) * side * 3.6 };
    const fish = drawFish(Math.random() < 0.5 ? P.orange : P.yellow);
    this.ctx.stage.layers.overhead.appendChild(fish);
    const heading = deg(Math.atan2(to.y - from.y, to.x - from.x));
    void this.ctx.scope
      .tween(0.7, (k) => {
        const h = Math.sin(k * Math.PI);
        place(fish, from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k - h * 3, heading + (k - 0.5) * 70, 0.7 + h * 0.6);
      }, (k) => k)
      .then(() => {
        fish.remove();
        this.splash(to);
      });
  }

  private splash(p: Pt) {
    sfx.splash(0.3);
    this.ctx.stage.particles.burst(8, () => {
      const a = Math.random() * Math.PI * 2;
      return { x: p.x, y: p.y, vx: Math.cos(a) * 14, vy: Math.sin(a) * 14 - 6, gravity: 30, drag: 1, size: 0.5, sizeEnd: 0.2, maxLife: 0.6, color: P.white, shape: 'drop' };
    });
  }

  private clap(i: number) {
    this.lions[i].flippers.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1,0.3)' }, { transform: 'scale(1,1)' }, { transform: 'scale(1,0.3)' }, { transform: 'scale(1,1)' }], { duration: 500 });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [P.red, P.yellow, P.blue, P.white, P.teal] });
    this.ctx.strokes.forEach((p, i) => {
      for (let k = 1; k <= 5; k++) this.ctx.scope.later(0.12 * k + i * 0.3, () => this.fishJump(p, (p.length * k) / 6));
    });
    this.ctx.scope.later(0.4, () => {
      sfx.bark();
      this.clap(0);
      this.ballHop = 0.7;
    });
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 8);
    if (i < 0) return false;
    sfx.bark();
    this.clap(i);
    if (i === 0) this.ballHop = 0.7;
    this.cv.jump(i, 0.6);
    this.cv.started = true;
    return true;
  }
}
