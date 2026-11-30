/**
 * LAPIN theme (L) — the vegetable patch.
 *  transform : a furrow of fresh soil is dug along each stroke in tracing order and carrots sprout
 *              one after another: leaves pop, then the orange tops appear.
 *  reward    : a rabbit and its little one hop along the furrow following the tracing, ears
 *              flopping, landing with a puff of soil; now and then a rabbit pops out of a burrow.
 *  taps      : the rabbit jumps high and munches a carrot (crunch!); burrows reveal a rabbit.
 *  finale    : fireworks and carrots… flying around as confetti.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { veggieScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const HOP = 6;

interface RabbitParts extends Vehicle {
  ears: SVGGElement;
  scale: number;
}

function drawRabbit(scale: number, fur = P.white, inner = P.pink): RabbitParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  body.appendChild(s('circle', { cx: -3, r: 1, fill: P.white }));
  for (const y of [-1, 1]) body.appendChild(s('ellipse', { cx: -1.8, cy: y * 1.6, rx: 1.4, ry: 0.7, fill: fur }));
  body.appendChild(s('ellipse', { rx: 2.8, ry: 2.1, fill: fur }));
  body.appendChild(s('ellipse', { cx: -0.4, cy: 0.4, rx: 2.2, ry: 1.3, fill: P.steelLight, opacity: 0.35 }));
  body.appendChild(s('circle', { cx: 2.4, r: 1.5, fill: fur }));
  const ears = s('g', { transform: 'translate(1.8 0)' });
  for (const y of [-1, 1]) {
    ears.appendChild(s('ellipse', { cx: -1.8, cy: y * 0.8, rx: 2, ry: 0.55, fill: fur, transform: `rotate(${y * 12})` }));
    ears.appendChild(s('ellipse', { cx: -1.8, cy: y * 0.8, rx: 1.4, ry: 0.25, fill: inner, transform: `rotate(${y * 12})` }));
  }
  body.appendChild(ears);
  for (const y of [-0.6, 0.6]) body.appendChild(s('circle', { cx: 3, cy: y, r: 0.25, fill: P.ink }));
  body.appendChild(s('circle', { cx: 3.8, r: 0.3, fill: inner }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 3.4 * scale, ry: 2.6 * scale, fill: P.shadow }));
  return { g, body, shadow, length: 8 * scale, bogie: 1.5 * scale, gapBefore: HOP * 2 - 8 * scale, ears, scale };
}

function carrot(): SVGGElement {
  const g = s('g');
  for (const a of [-35, 0, 35]) g.appendChild(s('ellipse', { cx: -1.2, rx: 1.4, ry: 0.4, fill: P.leaf, transform: `rotate(${180 + a} 0 0)` }));
  g.appendChild(s('circle', { r: 0.9, fill: P.orange }));
  g.appendChild(s('circle', { cx: -0.2, cy: -0.25, r: 0.3, fill: '#ffc58a' }));
  return g;
}

let burrows: Array<{ x: number; y: number }> = [];

export const lapinTheme: ThemeModule = {
  id: 'lapin',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    burrows = veggieScenery(ctx).burrows;
  },

  demoActor() {
    const r = drawRabbit(0.8);
    const g = s('g');
    g.appendChild(r.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const furrows = ctx.strokes.map((p) => buildFurrow(ctx, p));
    let note = 0;
    await sweepStrokes(
      ctx,
      1.3,
      (i, front, k) => {
        const f = furrows[i];
        f.reveal.forEach((r) => r(front));
        for (const c of f.carrots) {
          if (c.shown || c.s > front - 1) continue;
          c.shown = true;
          c.el.style.visibility = '';
          void ctx.scope.tween(0.5, (q) => c.el.setAttribute('transform', `translate(${c.x} ${c.y}) rotate(${c.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          sfx.pop(0.8 + (note++ % 6) * 0.08);
        }
        const p = pointAt(ctx.strokes[i], front);
        if (Math.random() < 0.5) ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 12, vy: (Math.random() - 0.5) * 12, drag: 3, size: 0.6, sizeEnd: 0.2, maxLife: 0.5, color: P.plowed, shape: 'circle', front: false });
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.orange, P.leafLight, P.white], 6, 18);
      },
    );
  },

  reward(ctx) {
    return new LapinReward(ctx);
  },
};

function buildFurrow(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.woodDark, 12.4), mk(P.plowed, 11), mk('#b07d55', 2.4)];
  const carrots: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  let side = 1;
  for (let sp = 3; sp < L - 1; sp += 4.2) {
    side = -side;
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    const el = carrot();
    el.style.visibility = 'hidden';
    g.appendChild(el);
    carrots.push({ s: sp, el, x: c.x - Math.sin(a) * side * 3.2, y: c.y + Math.cos(a) * side * 3.2, a: deg(a) - 90, shown: false });
  }
  return { reveal, carrots };
}

class LapinReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private rabbits: RabbitParts[];
  private finaleDone = false;
  private lastPh = [0, 0];
  private bonus = [0, 0];
  private peekT = 2;

  constructor(private ctx: ThemeCtx) {
    this.rabbits = [drawRabbit(1), drawRabbit(0.65, '#d9c4ae', P.pink)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.rabbits, { vmax: Math.max(32, Math.min(48, strokeLen / 3.4)), turnSlow: 0.2, sway: 0, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.boing();
    };
    this.portals = new Portals(ctx, this.cv);
    for (const b of burrows) ctx.stage.tappables.push({ x: b.x, y: b.y, r: 4, tap: () => this.peek(b) });
    ctx.scope.later(0.35, () => {
      sfx.boing();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.cars.forEach((c, i) => {
      const loc = cv.strokeLocal(i);
      const ph = loc ? (loc.s % HOP) / HOP : 0;
      c.hop = Math.sin(Math.PI * ph) * 0.8 + this.bonus[i];
      const r = this.rabbits[i];
      // ears flop back in the air
      r.ears.setAttribute('transform', `translate(1.8 0) scale(${(1 + Math.sin(Math.PI * ph) * 0.25).toFixed(2)} ${(1 - Math.sin(Math.PI * ph) * 0.3).toFixed(2)})`);
      if (loc && ph < this.lastPh[i] && c.scale > 0.5) {
        this.ctx.stage.particles.burst(3, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, drag: 3, size: 0.8, sizeEnd: 2, maxLife: 0.5, color: P.plowed, alpha: 0.6, shape: 'puff', front: false }));
      }
      this.lastPh[i] = ph;
    });
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // a rabbit pops out of a burrow from time to time
    this.peekT -= dt;
    if (this.peekT <= 0 && burrows.length) {
      this.peekT = 3 + Math.random() * 3;
      this.peek(burrows[Math.floor(Math.random() * burrows.length)]);
    }
    void t;
    this.portals.update();
  }

  private peek(b: { x: number; y: number }) {
    const r = drawRabbit(0.7, '#c9b39c');
    const el = r.g;
    this.ctx.stage.layers.actors.appendChild(el);
    sfx.boing();
    void this.ctx.scope
      .tween(1.4, (k) => {
        const h = k < 0.3 ? k / 0.3 : k > 0.75 ? (1 - k) / 0.25 : 1;
        place(el, b.x, b.y, -90, Math.max(0.01, easeOutBack(Math.min(1, h))));
      }, (k) => k)
      .then(() => el.remove());
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [P.orange, P.leafLight, P.yellow, P.pink, P.white] });
    burrows.forEach((b, i) => this.ctx.scope.later(0.3 + i * 0.25, () => this.peek(b)));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.munch();
    this.cv.started = true;
    void this.ctx.scope.tween(0.6, (k) => (this.bonus[i] = Math.sin(k * Math.PI) * 1.4), (k) => k);
    const c = this.cv.cars[i];
    this.ctx.stage.particles.burst(6, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 14, vy: -8 - Math.random() * 8, gravity: 20, size: 0.5, sizeEnd: 0.4, maxLife: 0.8, color: P.orange, shape: 'circle' }));
    return true;
  }
}
