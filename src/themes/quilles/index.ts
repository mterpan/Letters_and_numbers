/**
 * QUILLES theme (Q) — bowling at a garden party.
 *  transform : a polished wooden bowling lane is laid along each stroke in tracing order (planks,
 *              guide arrows pointing in the tracing direction); a set of pins pops up at the end
 *              of each stroke.
 *  reward    : a bowling ball rolls along the tracing (finger holes turning) and, at the end of
 *              each stroke, crashes into the pins: STRIKE! The pins fly, then stand up again.
 *  taps      : the ball bounces and speeds up; pins wobble and fall; balloons pop… back.
 *  finale    : fireworks and confetti.
 */
import { P, FESTIVE } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, dist } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { partyScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface BallParts extends Vehicle {
  holes: SVGGElement;
}

function drawBall(): BallParts {
  const g = s('g');
  const body = s('g');
  body.appendChild(s('circle', { r: 3.4, fill: P.purple }));
  const holes = s('g');
  for (const [x, y, r] of [
    [0.9, -0.8, 0.5],
    [1.4, 0.4, 0.5],
    [-0.4, 0.2, 0.6],
  ])
    holes.appendChild(s('circle', { cx: x, cy: y, r, fill: P.nightDeep }));
  body.appendChild(holes);
  body.appendChild(s('ellipse', { cx: -1.2, cy: -1.3, rx: 1.2, ry: 0.7, fill: P.white, opacity: 0.45 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('circle', { r: 3.4, fill: P.shadow }));
  return { g, body, shadow, length: 7, bogie: 1, holes };
}

function drawPin(): SVGGElement {
  const g = s('g');
  g.appendChild(s('circle', { cx: 0.4, cy: 0.5, r: 1.3, fill: P.shadow }));
  g.appendChild(s('circle', { r: 1.3, fill: P.white }));
  g.appendChild(s('circle', { r: 1.3, fill: 'none', stroke: P.red, 'stroke-width': 0.35 }));
  g.appendChild(s('circle', { r: 0.6, fill: P.white, stroke: P.steelLight, 'stroke-width': 0.2 }));
  return g;
}

interface PinSet {
  x: number;
  y: number;
  pins: Array<{ el: SVGGElement; x: number; y: number }>;
  down: boolean;
}

let pinSets: PinSet[] = [];

export const quillesTheme: ThemeModule = {
  id: 'quilles',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    partyScenery(ctx);
  },

  demoActor() {
    const b = drawBall();
    const g = s('g');
    g.appendChild(b.g);
    b.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    pinSets = [];
    const lanes = ctx.strokes.map((p) => buildLane(ctx, p));
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const ln = lanes[i];
        ln.reveal.forEach((f) => f(front));
        for (const ar of ln.arrows) {
          if (ar.shown || ar.s > front) continue;
          ar.shown = true;
          ar.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => ar.el.setAttribute('transform', `translate(${ar.x} ${ar.y}) rotate(${ar.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          sfx.click(1.2);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        sfx.shing();
        addPins(ctx, ctx.strokes[i]);
      },
    );
  },

  reward(ctx) {
    return new BowlingReward(ctx);
  },
};

function buildLane(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, extra: Record<string, string | number> = {}) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.shadow, 13.6), mk(P.steelLight, 12.6), mk('#f0cf96', 10.6), mk('#e5bd7c', 10.6, { 'stroke-dasharray': '0.3 1.6', opacity: 0.5 })];
  // guide arrows pointing in the tracing direction
  const arrows: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  for (let sp = 8; sp < L - 6; sp += 9) {
    const c = pointAt(path, sp);
    const el = s('g');
    el.appendChild(s('path', { d: 'M-1 -1.2 L1 0 L-1 1.2 Z', fill: P.redDark, opacity: 0.75 }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    arrows.push({ s: sp, el, x: c.x, y: c.y, a: deg(angleAt(path, sp, 1)), shown: false });
  }
  return { reveal, arrows };
}

/** Pins in a small triangle right at the end of a stroke, pointing along its direction. */
function addPins(ctx: ThemeCtx, path: SampledPath) {
  const end = pointAt(path, path.length);
  const a = angleAt(path, path.length, 2);
  const set: PinSet = { x: end.x, y: end.y, pins: [], down: false };
  const layout = [
    [0, 0],
    [1.9, -1.2],
    [1.9, 1.2],
    [3.8, -2.4],
    [3.8, 0],
    [3.8, 2.4],
  ];
  layout.forEach(([lx, ly], k) => {
    const x = end.x + Math.cos(a) * (lx - 1.4) - Math.sin(a) * ly;
    const y = end.y + Math.sin(a) * (lx - 1.4) + Math.cos(a) * ly;
    const el = drawPin();
    ctx.stage.layers.overhead.appendChild(el);
    set.pins.push({ el, x, y });
    void ctx.scope.wait(k * 0.05).then(() => ctx.scope.tween(0.35, (q) => place(el, x, y, 0, Math.max(0.01, q)), easeOutBack));
  });
  pinSets.push(set);
}

function knock(ctx: ThemeCtx, set: PinSet) {
  if (set.down) return;
  set.down = true;
  sfx.strike();
  set.pins.forEach((p) => {
    const a = Math.atan2(p.y - set.y, p.x - set.x) + (Math.random() - 0.5) * 1.2;
    const sp = 10 + Math.random() * 10;
    const rot = (Math.random() - 0.5) * 720;
    void ctx.scope.tween(0.7, (k) => place(p.el, p.x + Math.cos(a) * sp * k, p.y + Math.sin(a) * sp * k - Math.sin(k * Math.PI) * 4, rot * k, 1 - k * 0.3), (k) => 1 - (1 - k) * (1 - k)).then(() => (p.el.style.opacity = '0'));
  });
  starBurst(ctx.stage.particles, set.x, set.y, FESTIVE, 18, 36);
  // set the pins up again
  ctx.scope.later(1.6, () => {
    set.pins.forEach((p, k) => {
      p.el.style.opacity = '1';
      void ctx.scope.wait(k * 0.06).then(() => ctx.scope.tween(0.35, (q) => place(p.el, p.x, p.y, 0, Math.max(0.01, q)), easeOutBack));
    });
    sfx.pop(1.2);
    ctx.scope.later(0.5, () => (set.down = false));
  });
}

class BowlingReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private ball: BallParts;
  private finaleDone = false;
  private spin = 0;

  constructor(private ctx: ThemeCtx) {
    this.ball = drawBall();
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.ball], { vmax: Math.max(50, Math.min(74, strokeLen / 3.2)), turnSlow: 0.2, sway: 0, pause: 22 });
    this.cv.onPortal = (c, i, appearing) => {
      if (appearing) {
        portalSparkle(ctx, c, i, appearing);
        sfx.rumble();
        return;
      }
      // reaching the end star: strike on the nearest set of pins
      const set = pinSets.reduce<PinSet | null>((b, p) => (!b || dist(p, c) < dist(b, c) ? p : b), null);
      if (set && dist(set, c) < 12) knock(ctx, set);
      else portalSparkle(ctx, c, i, appearing);
    };
    this.portals = new Portals(ctx, this.cv);
    for (const set of pinSets) ctx.stage.tappables.push({ x: set.x, y: set.y, r: 5, tap: () => knock(ctx, set) });
    ctx.scope.later(0.35, () => {
      sfx.rumble();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // the ball rolls: finger holes slide across and wrap around
    this.spin = (this.spin + cv.v * dt * 0.9) % 7;
    this.ball.holes.setAttribute('transform', `translate(${(this.spin - 3.5).toFixed(2)} 0)`);
    this.ball.holes.setAttribute('opacity', String(1 - Math.abs(this.spin - 3.5) / 3.5));
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx);
  }

  tap(q: Pt): boolean {
    if (this.cv.hit(q, 6) < 0) return false;
    sfx.boing();
    this.cv.jump(0, 1);
    this.cv.boost = 1.7;
    this.cv.started = true;
    return true;
  }
}
