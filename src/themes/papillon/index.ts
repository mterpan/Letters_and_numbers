/**
 * PAPILLON theme (P) — a flower garden.
 *  transform : a ribbon of fresh grass grows along each stroke in tracing order, a stem follows,
 *              leaves unfold and flowers bloom one by one with a bounce and a rising note.
 *  reward    : three butterflies replay the tracing, wings flapping, fluttering left and right;
 *              two bees buzz around the flowers.
 *  taps      : butterflies scatter petals; flowers puff pollen; bees buzz; trees shake.
 *  finale    : fireworks and a rain of petals.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, dist } from '../../engine/geometry';
import { easeOutElastic, easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { gardenScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const PETALS = [P.pink, P.yellow, P.white, P.purple, P.orange, P.red];

interface ButterflyParts extends Vehicle {
  wings: SVGGElement;
  phase: number;
}

function drawButterfly(c1: string, c2: string, phase: number): ButterflyParts {
  const g = s('g');
  const body = s('g');
  const wings = s('g');
  for (const side of [-1, 1]) {
    wings.appendChild(s('ellipse', { cx: 0.8, cy: side * 2.4, rx: 2.2, ry: 2.4, fill: c1, transform: `rotate(${side * -20} 0.8 ${side * 2.4})` }));
    wings.appendChild(s('ellipse', { cx: -1.4, cy: side * 1.9, rx: 1.6, ry: 1.7, fill: c1 }));
    wings.appendChild(s('circle', { cx: 1.1, cy: side * 2.7, r: 0.8, fill: c2 }));
    wings.appendChild(s('circle', { cx: -1.5, cy: side * 2, r: 0.5, fill: P.white, opacity: 0.8 }));
  }
  body.appendChild(wings);
  body.appendChild(s('ellipse', { rx: 2.6, ry: 0.55, fill: P.ink }));
  body.appendChild(s('circle', { cx: 2.6, r: 0.6, fill: P.ink }));
  body.appendChild(s('path', { d: 'M2.9 -0.3 Q4.2 -1.2 4.4 -1.6 M2.9 0.3 Q4.2 1.2 4.4 1.6', fill: 'none', stroke: P.ink, 'stroke-width': 0.2, 'stroke-linecap': 'round' }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 2.6, ry: 3.4, fill: P.shadow }));
  return { g, body, shadow, length: 6, bogie: 1.2, gapBefore: 5, wings, phase };
}

function drawBee(): SVGGElement {
  const g = s('g');
  const w = s('g', { class: 'buzz' });
  w.appendChild(s('ellipse', { cx: -0.2, cy: -1.1, rx: 0.9, ry: 0.6, fill: P.white, opacity: 0.8 }));
  w.appendChild(s('ellipse', { cx: -0.2, cy: 1.1, rx: 0.9, ry: 0.6, fill: P.white, opacity: 0.8 }));
  g.appendChild(w);
  g.appendChild(s('ellipse', { rx: 1.4, ry: 0.9, fill: P.yellow }));
  for (const x of [-0.6, 0.2]) g.appendChild(s('rect', { x, y: -0.85, width: 0.35, height: 1.7, fill: P.ink }));
  g.appendChild(s('circle', { cx: 1.3, r: 0.45, fill: P.ink }));
  return g;
}

function drawFlower(col: string): SVGGElement {
  const g = s('g');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.appendChild(s('ellipse', { cx: Math.cos(a) * 1.3, cy: Math.sin(a) * 1.3, rx: 1.15, ry: 0.8, fill: col, transform: `rotate(${(a * 180) / Math.PI} ${Math.cos(a) * 1.3} ${Math.sin(a) * 1.3})` }));
  }
  g.appendChild(s('circle', { r: 0.85, fill: col === P.yellow ? P.orange : P.yellow }));
  g.appendChild(s('circle', { cx: -0.25, cy: -0.25, r: 0.3, fill: P.white, opacity: 0.6 }));
  return g;
}

/** flowers planted by the transformation (bees visit them, taps puff pollen) */
let gardenFlowers: Array<{ x: number; y: number; el: SVGGElement }> = [];

export const papillonTheme: ThemeModule = {
  id: 'papillon',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    gardenScenery(ctx);
  },

  demoActor() {
    const b = drawButterfly(P.pink, P.purple, 0);
    const g = s('g');
    g.appendChild(b.g);
    // flap while demonstrating
    let t = 0;
    const tick = () => {
      if (!g.isConnected && t > 0) return;
      t += 0.05;
      b.wings.setAttribute('transform', `scale(1 ${(0.35 + Math.abs(Math.sin(t * 4)) * 0.65).toFixed(2)})`);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    gardenFlowers = [];
    const beds = ctx.strokes.map((p) => buildBed(ctx, p));
    let note = 0;
    await sweepStrokes(
      ctx,
      1.4,
      (i, front, k) => {
        const b = beds[i];
        b.reveal.forEach((f) => f(front));
        for (const it of b.items) {
          if (it.shown || it.s > front - 2) continue;
          it.shown = true;
          it.el.style.visibility = '';
          const flower = it.kind === 'flower';
          void ctx.scope.tween(flower ? 0.8 : 0.4, (q) => it.el.setAttribute('transform', `translate(${it.x} ${it.y}) rotate(${it.a + (1 - q) * (flower ? -120 : 0)}) scale(${Math.max(0.01, q)})`), flower ? easeOutElastic : easeOutBack);
          if (flower) {
            sfx.pop(0.9 + (note % 8) * 0.08);
            note++;
            ctx.stage.particles.burst(4, () => ({ x: it.x, y: it.y, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, drag: 3, size: 0.6, sizeEnd: 0.2, maxLife: 0.6, color: P.yellowLight, shape: 'circle' }));
          }
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.pink, P.yellow, P.white], 8, 20);
        sfx.sparkle();
      },
    );
  },

  reward(ctx) {
    return new PapillonReward(ctx);
  },
};

function buildBed(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.leafDark, 12.4), mk('#b8e8a4', 11), mk(P.leaf, 1.4)];
  const items: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean; kind: 'leaf' | 'flower' }> = [];
  let side = 1;
  for (let sp = 3; sp < L - 1; sp += 3.2) {
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    side = -side;
    const flower = items.length % 2 === 1;
    const off = flower ? side * 2.6 : side * 1.4;
    const el = s('g');
    if (flower) el.appendChild(drawFlower(PETALS[Math.floor(Math.random() * PETALS.length)]));
    else el.appendChild(s('ellipse', { cx: 1, rx: 1.4, ry: 0.6, fill: P.leaf, transform: `rotate(${side * 50})` }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    const x = c.x - Math.sin(a) * off;
    const y = c.y + Math.cos(a) * off;
    items.push({ s: sp, el, x, y, a: deg(a), shown: false, kind: flower ? 'flower' : 'leaf' });
    if (flower) gardenFlowers.push({ x, y, el });
  }
  return { reveal, items };
}

class PapillonReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private flies: ButterflyParts[];
  private finaleDone = false;

  constructor(private ctx: ThemeCtx) {
    this.flies = [drawButterfly(P.pink, P.purple, 0), drawButterfly(P.blue, P.yellow, 1.3), drawButterfly(P.yellow, P.orange, 2.6)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.flies, { vmax: Math.max(34, Math.min(52, strokeLen / 4.5)), turnSlow: 0.3, sway: 14, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.twinkle(3);
    };
    this.portals = new Portals(ctx, this.cv);
    // flowers react to taps
    for (const f of gardenFlowers) ctx.stage.tappables.push({ x: f.x, y: f.y, r: 2.4, tap: () => this.pollen(f) });
    this.bees();
    ctx.scope.later(0.35, () => {
      sfx.twinkle(0);
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    // butterflies are always a little above the flowers, bobbing
    cv.cars.forEach((c, i) => (c.hop = 0.35 + Math.sin(t * 3 + i * 2) * 0.12));
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.flies.forEach((f) => f.wings.setAttribute('transform', `scale(1 ${(0.3 + Math.abs(Math.sin(t * 9 + f.phase)) * 0.7).toFixed(2)})`));
    this.portals.update();
  }

  /** Two bees flying figure-eights between the flowers. */
  private bees() {
    const ctx = this.ctx;
    for (let b = 0; b < 2; b++) {
      const bee = drawBee();
      ctx.stage.layers.sky.appendChild(bee);
      let from = gardenFlowers[Math.floor(Math.random() * gardenFlowers.length)] ?? { x: 50, y: 50 };
      let to = gardenFlowers[Math.floor(Math.random() * gardenFlowers.length)] ?? { x: 60, y: 40 };
      let k = Math.random();
      const hit = { x: from.x, y: from.y, r: 3, tap: () => sfx.buzz() };
      ctx.stage.tappables.push(hit);
      ctx.scope.add((dt, t) => {
        k += dt / Math.max(0.8, dist(from, to) / 18);
        if (k >= 1) {
          k = 0;
          from = to;
          to = gardenFlowers[Math.floor(Math.random() * gardenFlowers.length)] ?? to;
        }
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const wob = Math.sin(t * 7 + b) * 2.5;
        const ang = Math.atan2(to.y - from.y, to.x - from.x);
        const x = from.x + (to.x - from.x) * e - Math.sin(ang) * wob;
        const y = from.y + (to.y - from.y) * e + Math.cos(ang) * wob;
        hit.x = x;
        hit.y = y;
        place(bee, x, y, deg(ang) + Math.sin(t * 9) * 15);
      });
    }
  }

  private pollen(f: { x: number; y: number; el: SVGGElement }) {
    f.el.firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 400, easing: 'ease-out' });
    this.ctx.stage.particles.burst(10, () => ({ x: f.x, y: f.y, vx: (Math.random() - 0.5) * 12, vy: -6 - Math.random() * 8, gravity: 4, drag: 1.5, size: 0.5, sizeEnd: 0.2, maxLife: 1.2, color: P.yellowLight, shape: 'circle' }));
  }

  private petals(x: number, y: number, n = 16) {
    this.ctx.stage.particles.burst(n, () => ({ x: x + (Math.random() - 0.5) * 6, y: y - 4 - Math.random() * 6, vx: (Math.random() - 0.5) * 16, vy: Math.random() * 6, gravity: 8, drag: 1.2, wobble: 10, size: 1, sizeEnd: 0.8, maxLife: 2, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 6, color: PETALS[Math.floor(Math.random() * PETALS.length)], shape: 'petal' }));
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: PETALS, confetti: 'petal' });
    gardenFlowers.forEach((f, i) => this.ctx.scope.later(0.2 + i * 0.03, () => this.pollen(f)));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.twinkle(5 + i * 2);
    sfx.sparkle();
    this.cv.jump(i, 1);
    this.cv.boost = 1.6;
    this.cv.started = true;
    this.petals(this.cv.cars[i].x, this.cv.cars[i].y);
    return true;
  }
}
