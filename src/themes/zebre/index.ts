/**
 * ZÈBRE theme (Z) — the savanna.
 *  transform : a dusty trail is trampled along the stroke in tracing order and hoofprints appear
 *              in pairs, clip-clop.
 *  reward    : a zebra and her foal gallop along the tracing — legs galloping, mane and tail
 *              flowing, dust clouds behind; they slow down in the sharp corners of the Z.
 *  taps      : a zebra neighs and rears up; trees sway; the giraffe watches.
 *  finale    : fireworks and a big dust cloud of confetti.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { savannaScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface ZebraParts extends Vehicle {
  legs: SVGElement[];
  tail: SVGGElement;
  scale: number;
}

function drawZebra(scale: number): ZebraParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  const legs: SVGElement[] = [];
  for (const [x, y] of [
    [3, -1.8],
    [3, 1.8],
    [-3, -1.8],
    [-3, 1.8],
  ]) {
    const l = s('ellipse', { cx: x, cy: y, rx: 1.2, ry: 0.55, fill: P.ink });
    body.appendChild(l);
    legs.push(l);
  }
  const tail = s('g', { transform: 'translate(-4.6 0)' });
  tail.appendChild(s('path', { d: 'M0 0 L-2.6 0', stroke: P.white, 'stroke-width': 0.5, 'stroke-linecap': 'round' }));
  tail.appendChild(s('ellipse', { cx: -2.8, rx: 0.8, ry: 0.45, fill: P.ink }));
  body.appendChild(tail);
  body.appendChild(s('ellipse', { rx: 4.8, ry: 2.3, fill: P.white }));
  for (let k = -3; k <= 3; k++) body.appendChild(s('path', { d: `M${k * 1.3} -2.2 Q${k * 1.3 + 0.6} 0 ${k * 1.3} 2.2`, fill: 'none', stroke: P.ink, 'stroke-width': 0.55, 'stroke-linecap': 'round' }));
  body.appendChild(s('ellipse', { cx: -0.4, rx: 3.6, ry: 0.5, fill: P.ink }));
  // neck + head
  body.appendChild(s('rect', { x: 4, y: -0.9, width: 2.6, height: 1.8, rx: 0.9, fill: P.white }));
  for (const x of [4.6, 5.6]) body.appendChild(s('path', { d: `M${x} -0.9 L${x} 0.9`, stroke: P.ink, 'stroke-width': 0.45 }));
  body.appendChild(s('rect', { x: 4, y: -0.25, width: 2.6, height: 0.5, fill: P.ink }));
  body.appendChild(s('ellipse', { cx: 7.4, rx: 1.6, ry: 1.1, fill: P.white }));
  body.appendChild(s('ellipse', { cx: 8.5, rx: 0.6, ry: 0.8, fill: P.ink }));
  for (const y of [-0.9, 0.9]) body.appendChild(s('ellipse', { cx: 6.6, cy: y, rx: 0.6, ry: 0.3, fill: P.white, stroke: P.ink, 'stroke-width': 0.2 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { cx: 1.2 * scale, rx: 7.2 * scale, ry: 2.8 * scale, fill: P.shadow }));
  return { g, body, shadow, length: 15 * scale, bogie: 3 * scale, gapBefore: 3, legs, tail, scale };
}

export const zebreTheme: ThemeModule = {
  id: 'zebre',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(150,110,40,0.45)' },
  ink: '#ffffff',

  decor(ctx) {
    savannaScenery(ctx);
  },

  demoActor() {
    const z = drawZebra(0.6);
    const g = s('g');
    g.appendChild(z.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const trails = ctx.strokes.map((p) => buildTrail(ctx, p));
    await sweepStrokes(
      ctx,
      1.2,
      (i, front, k) => {
        const tr = trails[i];
        tr.reveal.forEach((f) => f(front));
        for (const hp of tr.prints) {
          if (hp.shown || hp.s > front) continue;
          hp.shown = true;
          hp.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => hp.el.setAttribute('transform', `translate(${hp.x} ${hp.y}) rotate(${hp.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (hp.first) sfx.clipclop();
        }
        const p = pointAt(ctx.strokes[i], front);
        if (Math.random() < 0.6) ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, drag: 3, size: 1, sizeEnd: 3, maxLife: 0.7, color: '#e9cf8c', alpha: 0.7, shape: 'puff', front: false });
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.yellow, P.orange, P.white], 8, 18);
      },
    );
  },

  reward(ctx) {
    return new ZebraReward(ctx);
  },
};

function buildTrail(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk('#c49d3e', 12.6), mk('#e9cf8c', 11), mk('#f2dca6', 6)];
  const prints: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean; first: boolean }> = [];
  for (let sp = 3; sp < L - 1; sp += 6) {
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    [-1.4, 1.4].forEach((off, k) => {
      const el = s('g');
      el.appendChild(s('path', { d: 'M-0.7 -0.8 A0.9 0.9 0 1 1 -0.7 0.8 L-0.2 0 Z', fill: '#b08a4a' }));
      el.style.visibility = 'hidden';
      g.appendChild(el);
      prints.push({ s: sp + k * 0.6, el, x: c.x - Math.sin(a) * off + Math.cos(a) * k * 1.4, y: c.y + Math.cos(a) * off + Math.sin(a) * k * 1.4, a: deg(a), shown: false, first: k === 0 });
    });
  }
  return { reveal, prints };
}

class ZebraReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private zebras: ZebraParts[];
  private finaleDone = false;
  private hoof = 0;

  constructor(private ctx: ThemeCtx) {
    this.zebras = [drawZebra(1), drawZebra(0.65)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.zebras, { vmax: Math.max(46, Math.min(66, strokeLen / 4.4)), turnSlow: 0.5, sway: 1.5, pause: 18 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.neigh();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.neigh();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    const ph = cv.odo * 0.8;
    this.zebras.forEach((z, i) => {
      // gallop: front pair and back pair move in opposition, a little bounce
      z.legs.forEach((l, k) => l.setAttribute('transform', `translate(${(Math.sin(ph + i + (k < 2 ? 0 : Math.PI)) * 1.2).toFixed(2)} 0)`));
      z.tail.setAttribute('transform', `translate(-4.6 0) rotate(${(Math.sin(t * 6 + i) * 20).toFixed(1)})`);
      const c = cv.cars[i];
      if (cv.v > 6 && c.scale > 0.6) c.hop = Math.abs(Math.sin(ph + i)) * 0.15;
      if (c.scale > 0.6 && cv.v > 4 && Math.random() < dt * 14) {
        const b = cv.localToWorld(i, -c.v.length / 2, (Math.random() - 0.5) * 3);
        this.ctx.stage.particles.emit({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, drag: 1.5, size: 1, sizeEnd: 3.4, maxLife: 0.9, color: '#e9cf8c', alpha: 0.6, shape: 'puff', front: false });
      }
    });
    this.hoof += cv.v * dt;
    if (this.hoof > 6 && cv.cars[0].scale > 0.5) {
      this.hoof = 0;
      sfx.clipclop();
    }
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.ink, P.white, P.yellow, P.orange, P.leafLight] });
    this.ctx.scope.later(0.5, () => sfx.neigh());
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 8);
    if (i < 0) return false;
    sfx.neigh();
    this.cv.jump(i, 1.2);
    this.cv.started = true;
    return true;
  }
}
