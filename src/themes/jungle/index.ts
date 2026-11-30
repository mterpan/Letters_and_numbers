/**
 * JUNGLE theme (J).
 *  transform : a liana grows along each stroke in tracing order, leaves unfold on both sides and
 *              a few flowers open on it.
 *  reward    : two monkeys swing along the liana following the tracing (swinging arcs, long curly
 *              tails); parrots fly over the canopy.
 *  taps      : a monkey hoots and does a somersault, dropping a banana peel; palms shake.
 *  finale    : fireworks, a shower of leaves and the monkeys hooting.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, polyToD } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { jungleScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const SWING = 9;

interface MonkeyParts extends Vehicle {
  tail: SVGGElement;
  arms: SVGGElement;
}

function drawMonkey(scale: number, fur = '#9a6a4a', face = '#e6c193'): MonkeyParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  const tail = s('g', { transform: 'translate(-2.4 0)' });
  tail.appendChild(s('path', { d: 'M0 0 C-3 1 -5 -2 -3.6 -3.6 C-2.6 -4.6 -1.4 -3.6 -2 -2.8', fill: 'none', stroke: fur, 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
  body.appendChild(tail);
  // arms stretched forward, holding the liana
  const arms = s('g');
  for (const y of [-1, 1]) arms.appendChild(s('path', { d: `M0.6 ${y * 1.4} L3.8 ${y * 1.1}`, stroke: fur, 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
  body.appendChild(arms);
  for (const y of [-1, 1]) body.appendChild(s('ellipse', { cx: -2, cy: y * 1.5, rx: 1.1, ry: 0.6, fill: fur }));
  body.appendChild(s('ellipse', { rx: 2.6, ry: 2, fill: fur }));
  body.appendChild(s('ellipse', { cx: -0.3, rx: 1.4, ry: 1.1, fill: face, opacity: 0.6 }));
  // head with ears and face
  body.appendChild(s('circle', { cx: 2.6, cy: -1.5, r: 0.7, fill: face }));
  body.appendChild(s('circle', { cx: 2.6, cy: 1.5, r: 0.7, fill: face }));
  body.appendChild(s('circle', { cx: 2.8, r: 1.6, fill: fur }));
  body.appendChild(s('ellipse', { cx: 3.3, rx: 1, ry: 1.2, fill: face }));
  for (const y of [-0.5, 0.5]) body.appendChild(s('circle', { cx: 3.4, cy: y, r: 0.22, fill: P.ink }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 3.6 * scale, ry: 2.6 * scale, fill: P.shadow }));
  return { g, body, shadow, length: 9 * scale, bogie: 1.6 * scale, gapBefore: SWING - 9 * scale + 2, tail, arms };
}

export const jungleTheme: ThemeModule = {
  id: 'jungle',
  ghost: { fill: 'rgba(255,255,255,0.55)', edge: 'rgba(30,90,50,0.4)' },
  ink: '#ffffff',

  decor(ctx) {
    jungleScenery(ctx);
  },

  demoActor() {
    const m = drawMonkey(0.8);
    const g = s('g');
    g.appendChild(m.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const vines = ctx.strokes.map((p) => buildVine(ctx, p));
    let note = 0;
    await sweepStrokes(
      ctx,
      1.3,
      (i, front, k) => {
        const v = vines[i];
        v.reveal.forEach((f) => f(front));
        for (const it of v.items) {
          if (it.shown || it.s > front - 1) continue;
          it.shown = true;
          it.el.style.visibility = '';
          void ctx.scope.tween(0.4, (q) => it.el.setAttribute('transform', `translate(${it.x} ${it.y}) rotate(${it.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (it.flower) sfx.twinkle(note++);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.yellow, P.leafLight, P.white], 6, 18);
        sfx.pop(1.1);
      },
    );
  },

  reward(ctx) {
    return new JungleReward(ctx);
  },
};

function buildVine(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (d: string, stroke: string, w: number, op = 1) => {
    const el = s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  // a mossy band under, then a twisted liana (two intertwined strands)
  const twist = (sign: number) => {
    const pts = [];
    for (let sp = 0; sp <= L; sp += 0.8) {
      const c = pointAt(path, sp);
      const a = angleAt(path, sp, 1);
      const off = Math.sin(sp * 0.7) * 0.9 * sign;
      pts.push({ x: c.x - Math.sin(a) * off, y: c.y + Math.cos(a) * off });
    }
    return polyToD(pts);
  };
  const reveal = [mk(path.d, '#2f7d45', 12, 0.45), mk(path.d, '#7ccf8a', 9, 0.35), mk(twist(1), '#7a5236', 1.4), mk(twist(-1), '#9a6a4a', 1.2)];
  const items: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean; flower: boolean }> = [];
  let side = 1;
  for (let sp = 2.5; sp < L - 1; sp += 3) {
    side = -side;
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    const flower = items.length % 5 === 3;
    const el = s('g');
    if (flower) {
      for (let k = 0; k < 5; k++) {
        const b = (k / 5) * Math.PI * 2;
        el.appendChild(s('circle', { cx: Math.cos(b) * 0.9, cy: Math.sin(b) * 0.9, r: 0.8, fill: P.pink }));
      }
      el.appendChild(s('circle', { r: 0.5, fill: P.yellow }));
    } else {
      el.appendChild(s('path', { d: 'M0 0 Q1.4 -1 2.8 0 Q1.4 1 0 0 Z', fill: side > 0 ? '#3fa05a' : '#5fbf6a', transform: `rotate(${side * 70})` }));
    }
    el.style.visibility = 'hidden';
    g.appendChild(el);
    const off = flower ? side * 1.8 : side * 0.6;
    items.push({ s: sp, el, x: c.x - Math.sin(a) * off, y: c.y + Math.cos(a) * off, a: deg(a), shown: false, flower });
  }
  return { reveal, items };
}

class JungleReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private monkeys: MonkeyParts[];
  private finaleDone = false;
  private bonus = [0, 0];

  constructor(private ctx: ThemeCtx) {
    this.monkeys = [drawMonkey(1), drawMonkey(0.7, '#b98159', '#f0d4a8')];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.monkeys, { vmax: Math.max(34, Math.min(50, strokeLen / 3)), turnSlow: 0.3, sway: 0, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.hoot();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.hoot();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    // swinging from hand-hold to hand-hold: arcs between grips, body sways sideways
    cv.cars.forEach((c, i) => {
      const loc = cv.strokeLocal(i);
      const ph = loc ? (loc.s % SWING) / SWING : 0;
      c.hop = Math.sin(Math.PI * ph) * 0.55 + this.bonus[i];
      const m = this.monkeys[i];
      m.body.setAttribute('transform', `scale(${i ? 0.7 : 1}) rotate(${(Math.sin(ph * Math.PI * 2) * 18).toFixed(1)})`);
      m.tail.setAttribute('transform', `translate(-2.4 0) rotate(${(Math.sin(t * 3 + i) * 20).toFixed(1)})`);
      m.arms.setAttribute('transform', `scale(${(1 + Math.sin(Math.PI * ph) * 0.25).toFixed(2)} 1)`);
    });
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [P.leaf, P.leafLight, P.yellow, P.pink, P.orange], confetti: 'petal' });
    this.ctx.scope.later(0.5, () => sfx.hoot());
    this.ctx.scope.later(1.1, () => sfx.hoot());
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.hoot();
    this.cv.started = true;
    const m = this.monkeys[i];
    m.g.firstElementChild?.animate([{ transform: `scale(${i ? 0.7 : 1}) rotate(0deg)` }, { transform: `scale(${i ? 0.7 : 1}) rotate(360deg)` }], { duration: 600, easing: 'ease-in-out' });
    void this.ctx.scope.tween(0.6, (k) => (this.bonus[i] = Math.sin(k * Math.PI) * 1), (k) => k);
    // a banana falls
    const c = this.cv.cars[i];
    this.ctx.stage.particles.emit({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 10, vy: -10, gravity: 30, size: 1.4, sizeEnd: 1.2, maxLife: 1, rot: 0, vrot: 8, color: P.yellow, shape: 'petal' });
    return true;
  }
}
