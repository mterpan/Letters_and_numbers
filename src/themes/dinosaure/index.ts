/**
 * DINOSAURE theme (D) — a prehistoric land with a smoking volcano.
 *  transform : a trail of trodden earth follows each stroke in tracing order and big three-toed
 *              footprints stamp down one after another, left, right, left… with a thud.
 *  reward    : a friendly dinosaur (and its baby) replays the tracing, legs stepping, tail wagging;
 *              every step of the big one raises dust and gently shakes the ground.
 *  taps      : the dinosaur roars and jumps; the baby squeaks; the volcano erupts; palms shake.
 *  finale    : fireworks and the volcano erupts.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { prehistoricScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface DinoParts extends Vehicle {
  legs: SVGElement[];
  tail: SVGGElement;
  head: SVGGElement;
}

function drawDino(color: string, dark: string, scale = 1): DinoParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  const legs: SVGElement[] = [];
  for (const [x, y] of [
    [2.4, -2.6],
    [2.4, 2.6],
    [-2.2, -2.8],
    [-2.2, 2.8],
  ]) {
    const l = s('ellipse', { cx: x, cy: y, rx: 1.3, ry: 0.9, fill: dark });
    body.appendChild(l);
    legs.push(l);
  }
  const tail = s('g', { transform: 'translate(-3.6 0)' });
  tail.appendChild(s('path', { d: 'M0 -2 Q-4 -1.4 -7 0 Q-4 1.4 0 2 Z', fill: color }));
  for (const x of [-1.6, -3.6, -5.4]) tail.appendChild(s('path', { d: `M${x + 0.7} 0 L${x} -0.9 L${x - 0.7} 0 L${x} 0.9 Z`, fill: P.orange }));
  body.appendChild(tail);
  body.appendChild(s('ellipse', { rx: 4.6, ry: 3.1, fill: color }));
  body.appendChild(s('ellipse', { cx: -0.4, cy: 0.9, rx: 4, ry: 1.8, fill: dark, opacity: 0.35 }));
  // back plates
  for (const x of [-2.4, -0.6, 1.2, 2.8]) body.appendChild(s('path', { d: `M${x + 0.9} 0 L${x} -1.2 L${x - 0.9} 0 L${x} 1.2 Z`, fill: P.orange }));
  // spots
  for (const [x, y] of [
    [-1.6, -1.8],
    [0.8, 1.9],
    [2.2, -1.6],
  ])
    body.appendChild(s('circle', { cx: x, cy: y, r: 0.5, fill: P.yellowLight, opacity: 0.8 }));
  const head = s('g', { transform: 'translate(5.2 0)' });
  head.appendChild(s('ellipse', { rx: 2.4, ry: 2, fill: color }));
  head.appendChild(s('ellipse', { cx: 1.2, rx: 1.3, ry: 1.3, fill: color }));
  for (const y of [-1, 1]) {
    head.appendChild(s('circle', { cx: 0.2, cy: y, r: 0.55, fill: P.white }));
    head.appendChild(s('circle', { cx: 0.35, cy: y, r: 0.28, fill: P.ink }));
  }
  for (const y of [-0.4, 0.4]) head.appendChild(s('circle', { cx: 2.2, cy: y, r: 0.15, fill: dark }));
  body.appendChild(head);
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { cx: -0.6 * scale, rx: 8 * scale, ry: 3.4 * scale, fill: P.shadow }));
  return { g, body, shadow, length: 16 * scale, bogie: 3 * scale, gapBefore: 2, legs, tail, head };
}

function footprint(): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { rx: 1.5, ry: 1.3, fill: P.earthDark }));
  for (const a of [-35, 0, 35]) g.appendChild(s('ellipse', { cx: 1.9, rx: 1.1, ry: 0.45, fill: P.earthDark, transform: `rotate(${a})` }));
  return g;
}

export const dinosaureTheme: ThemeModule = {
  id: 'dinosaure',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(110,90,50,0.4)' },
  ink: '#ffffff',

  decor(ctx) {
    const sc = prehistoricScenery(ctx);
    volcano = sc.volcano;
  },

  demoActor() {
    const d = drawDino(P.teal, '#26a07c', 0.6);
    const g = s('g');
    g.appendChild(d.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const trails = ctx.strokes.map((p) => buildTrail(ctx, p));
    await sweepStrokes(
      ctx,
      1.3,
      (i, front, k) => {
        const tr = trails[i];
        tr.reveal.forEach((f) => f(front));
        for (const fp of tr.prints) {
          if (fp.shown || fp.s > front) continue;
          fp.shown = true;
          fp.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => fp.el.setAttribute('transform', `translate(${fp.x} ${fp.y}) rotate(${fp.a}) scale(${(1.6 - 0.6 * q).toFixed(2)})`), easeOutBack);
          sfx.stomp();
          ctx.stage.particles.burst(4, () => ({ x: fp.x, y: fp.y, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, drag: 3, size: 0.8, sizeEnd: 2.4, maxLife: 0.6, color: P.earth, alpha: 0.7, shape: 'puff', front: false }));
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.yellow, P.orange, P.white], 6, 18);
      },
    );
  },

  reward(ctx) {
    return new DinoReward(ctx);
  },
};

let volcano: { x: number; y: number; erupt: () => void } | undefined;

function buildTrail(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.shadow, 13.4), mk(P.earthDark, 12.4), mk(P.earth, 11)];
  const prints: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  let side = 1;
  for (let sp = 3; sp < L - 1; sp += 5) {
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    side = -side;
    const el = footprint();
    el.style.visibility = 'hidden';
    g.appendChild(el);
    prints.push({ s: sp, el, x: c.x - Math.sin(a) * side * 2.3, y: c.y + Math.cos(a) * side * 2.3, a: deg(a), shown: false });
  }
  return { reveal, prints };
}

class DinoReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private dinos: DinoParts[];
  private finaleDone = false;
  private stepAcc = 0;

  constructor(private ctx: ThemeCtx) {
    this.dinos = [drawDino(P.teal, '#26a07c'), drawDino('#9fe08a', P.leaf, 0.6)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.dinos, { vmax: Math.max(34, Math.min(52, strokeLen / 4.6)), turnSlow: 0.4, sway: 3, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.roar();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.roar();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // legs step in diagonal pairs, tail wags, head bobs — speed follows the walk
    const phase = cv.odo * 0.9;
    this.dinos.forEach((d, i) => {
      const ph = phase + i * 1.7;
      d.legs.forEach((l, k) => {
        const sign = k === 0 || k === 3 ? 1 : -1;
        l.setAttribute('transform', `translate(${(Math.sin(ph) * sign * 0.9).toFixed(2)} 0)`);
      });
      d.tail.setAttribute('transform', `translate(-3.6 0) rotate(${(Math.sin(t * 4 + i) * 14).toFixed(1)})`);
      d.head.setAttribute('transform', `translate(${(5.2 + Math.abs(Math.sin(ph)) * 0.3).toFixed(2)} 0) rotate(${(Math.sin(t * 1.3 + i) * 10).toFixed(1)})`);
    });
    // big dino footsteps: thud, dust, a tiny ground shake
    this.stepAcc += cv.v * dt;
    if (this.stepAcc > 3.5) {
      this.stepAcc = 0;
      const c = cv.cars[0];
      if (c.scale > 0.7) {
        sfx.stomp();
        this.ctx.stage.particles.burst(3, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 12, vy: (Math.random() - 0.5) * 12, drag: 3, size: 0.8, sizeEnd: 2.6, maxLife: 0.6, color: P.earth, alpha: 0.6, shape: 'puff', front: false }));
        this.ctx.stage.layers.ground.animate([{ transform: 'translate(0px, 0px)' }, { transform: 'translate(0px, 0.5px)' }, { transform: 'translate(0px, 0px)' }], { duration: 120 });
      }
    }
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [P.teal, P.orange, P.yellow, P.leafLight, P.pink] });
    this.ctx.scope.later(0.4, () => volcano?.erupt());
    this.ctx.scope.later(1.2, () => volcano?.erupt());
    this.ctx.scope.later(0.8, () => sfx.roar());
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 9);
    if (i < 0) return false;
    if (i === 0) sfx.roar();
    else sfx.squeak(0.8);
    this.cv.jump(i, 1);
    this.cv.started = true;
    const c = this.cv.cars[i];
    this.ctx.stage.particles.burst(8, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16, drag: 3, size: 1, sizeEnd: 3, maxLife: 0.7, color: P.earth, alpha: 0.7, shape: 'puff', front: false }));
    return true;
  }
}

