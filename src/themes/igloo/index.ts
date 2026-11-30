/**
 * IGLOO theme (I) — the ice floe.
 *  transform : a glazed ice slide forms along each stroke in tracing order (frosty edge, glossy
 *              blue body, shine streaks) with snow sparkles; snow keeps falling softly.
 *  reward    : three penguins slide on their bellies along the tracing, flippers out, kicking up
 *              snow; penguins standing around wobble and cheer.
 *  taps      : a sliding penguin squeaks and flaps; standing penguins hop and squeak.
 *  finale    : fireworks and a flurry of snowflakes.
 */
import { P } from '../../theme';
import { s } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt } from '../../engine/geometry';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { iceScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface PenguinParts extends Vehicle {
  flippers: SVGGElement;
  feet: SVGGElement;
  scarf: string;
}

/** Penguin lying on its belly, seen from above (back is dark, white face, flippers out). */
function drawSlider(scarf: string, scale: number): PenguinParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  const feet = s('g');
  for (const y of [-0.8, 0.8]) feet.appendChild(s('ellipse', { cx: -4, cy: y, rx: 1, ry: 0.5, fill: P.orange }));
  body.appendChild(feet);
  const flippers = s('g');
  for (const y of [-1, 1]) flippers.appendChild(s('ellipse', { cx: 0, cy: y * 2.9, rx: 1.8, ry: 0.65, fill: P.ink, transform: `rotate(${y * -25} 0 ${y * 2.9})` }));
  body.appendChild(flippers);
  body.appendChild(s('ellipse', { rx: 3.8, ry: 2.4, fill: P.ink }));
  body.appendChild(s('ellipse', { cx: -0.6, cy: -0.8, rx: 2.2, ry: 0.6, fill: P.white, opacity: 0.18 }));
  // head with white face, beak and scarf
  body.appendChild(s('rect', { x: 1.9, y: -1.8, width: 0.9, height: 3.6, rx: 0.4, fill: scarf }));
  body.appendChild(s('circle', { cx: 3.6, r: 1.7, fill: P.ink }));
  body.appendChild(s('ellipse', { cx: 4.1, rx: 1.2, ry: 1.3, fill: P.white }));
  for (const y of [-0.55, 0.55]) body.appendChild(s('circle', { cx: 4.4, cy: y, r: 0.25, fill: P.ink }));
  body.appendChild(s('path', { d: 'M5 -0.35 L6.1 0 L5 0.35 Z', fill: P.orange }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 4.6 * scale, ry: 3.2 * scale, fill: 'rgba(60,110,160,0.18)' }));
  return { g, body, shadow, length: 11 * scale, bogie: 2 * scale, gapBefore: 3, flippers, feet, scarf };
}

let standing: Array<{ x: number; y: number; el: SVGGElement }> = [];

export const iglooTheme: ThemeModule = {
  id: 'igloo',
  ghost: { fill: 'rgba(140,200,240,0.35)', edge: 'rgba(60,130,190,0.45)' },
  ink: '#4dabf7',

  decor(ctx) {
    standing = iceScenery(ctx).penguins;
    for (const p of standing) {
      ctx.stage.tappables.push({
        x: p.x,
        y: p.y,
        r: 4.5,
        tap: () => {
          sfx.squeak(1.2);
          p.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 400 });
        },
      });
    }
  },

  demoActor() {
    const p = drawSlider(P.red, 0.8);
    const g = s('g');
    g.appendChild(p.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const slides = ctx.strokes.map((p) => buildSlide(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        slides[i].forEach((f) => f(front));
        const p = pointAt(ctx.strokes[i], front);
        for (let n = 0; n < 2; n++) ctx.stage.particles.emit({ x: p.x + (Math.random() - 0.5) * 8, y: p.y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 6, vy: -4, maxLife: 0.7, size: 0.8, sizeEnd: 0.1, color: P.white, shape: 'star', vrot: 4 });
        if (performance.now() - last > 90) {
          last = performance.now();
          sfx.twinkle(Math.floor(k * 10));
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.iceBlue, P.blue], 8, 18);
        sfx.shing();
      },
    );
  },

  reward(ctx) {
    return new IglooReward(ctx);
  },
};

function buildSlide(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, op = 1, extra: Record<string, string | number> = {}) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op, ...extra });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  return [
    mk('rgba(60,110,160,0.2)', 13.4, 1, { transform: 'translate(0.6 0.8)' }),
    mk(P.white, 12.6),
    mk(P.iceBlue, 10.2),
    mk('#b5e0f7', 7),
    mk(P.white, 1.4, 0.8, { transform: 'translate(-1.6 -1.2)' }),
    mk(P.white, 0.7, 0.6, { transform: 'translate(1.6 1)' }),
  ];
}

class IglooReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private pens: PenguinParts[];
  private finaleDone = false;

  constructor(private ctx: ThemeCtx) {
    this.pens = [drawSlider(P.red, 1), drawSlider(P.yellow, 0.8), drawSlider(P.teal, 0.8)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.pens, { vmax: Math.max(44, Math.min(64, strokeLen / 2.2)), turnSlow: 0.3, sway: 5, pause: 18 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing) sfx.squeak(1 + i * 0.15);
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.whoosh();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.pens.forEach((p, i) => {
      // flippers flutter for balance, feet kick
      p.flippers.setAttribute('transform', `scale(1 ${(1 + Math.sin(t * 10 + i) * 0.12).toFixed(3)})`);
      p.feet.setAttribute('transform', `translate(${(Math.sin(t * 12 + i) * 0.3).toFixed(2)} 0)`);
      const c = cv.cars[i];
      if (c.scale > 0.6 && cv.v > 4 && Math.random() < dt * 22) {
        const a = (c.a * Math.PI) / 180;
        const side = Math.random() < 0.5 ? -1 : 1;
        const b = cv.localToWorld(i, -c.v.length / 2 + 1, side * 2);
        this.ctx.stage.particles.emit({ x: b.x, y: b.y, vx: -Math.cos(a) * 6 - Math.sin(a) * side * 8, vy: -Math.sin(a) * 6 + Math.cos(a) * side * 8, drag: 3, size: 0.7, sizeEnd: 0.2, maxLife: 0.6, color: P.white, shape: 'circle', front: false });
      }
    });
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.white, P.iceBlue, P.blue, P.red, P.yellow], confetti: 'star' });
    standing.forEach((p, i) => this.ctx.scope.later(0.3 + i * 0.08, () => p.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 400 })));
    this.pens.forEach((_, i) => this.ctx.scope.later(0.5 + i * 0.2, () => sfx.squeak(1 + i * 0.2)));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.squeak(1 + i * 0.2);
    this.cv.jump(i, 0.8);
    this.cv.boost = 1.6;
    this.cv.started = true;
    this.pens[i].flippers.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1,1.6)' }, { transform: 'scale(1,1)' }, { transform: 'scale(1,1.6)' }, { transform: 'scale(1,1)' }], { duration: 500 });
    const c = this.cv.cars[i];
    starBurst(this.ctx.stage.particles, c.x, c.y, [P.white, P.iceBlue], 8, 18);
    return true;
  }
}
