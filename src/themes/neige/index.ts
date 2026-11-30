/**
 * NEIGE theme (N) — a snowy village.
 *  transform : a sledging track is packed into the snow along each stroke in tracing order: two
 *              runner grooves appear and powder puffs up at the front.
 *  reward    : two children on sledges glide along the tracing, scarves flapping, kicking up snow;
 *              chimneys smoke, snow keeps falling.
 *  taps      : the sledge spins round and the child laughs; snowmen's hats hop; trees shake.
 *  finale    : fireworks and a flurry of snowflakes.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, offsetPolyline, polyToD } from '../../engine/geometry';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { winterScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow } from '../common/vehicles';

interface SledParts extends Vehicle {
  scarf: SVGElement;
}

function drawSled(coat: string, hat: string): SledParts {
  const g = s('g');
  const body = s('g');
  for (const y of [-2, 2]) body.appendChild(s('path', { d: `M-4.6 ${y} L3.6 ${y} Q5.4 ${y} 5.2 ${y * 0.6}`, fill: 'none', stroke: P.redDark, 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
  body.appendChild(s('rect', { x: -4.2, y: -1.8, width: 7.4, height: 3.6, rx: 0.6, fill: P.wood }));
  for (const x of [-3, -1, 1]) body.appendChild(s('rect', { x, y: -1.8, width: 0.4, height: 3.6, fill: P.woodDark, opacity: 0.5 }));
  // child sitting: coat, arms holding the rope, hat with pompom
  const scarf = s('path', { d: 'M-0.6 0.4 L-3.6 1.2', stroke: P.red, 'stroke-width': 0.7, 'stroke-linecap': 'round' });
  body.appendChild(scarf);
  body.appendChild(s('ellipse', { cx: -0.6, rx: 1.8, ry: 1.6, fill: coat }));
  for (const y of [-1, 1]) body.appendChild(s('path', { d: `M0 ${y * 1.2} L2.6 ${y * 0.6}`, stroke: coat, 'stroke-width': 0.7, 'stroke-linecap': 'round' }));
  body.appendChild(s('path', { d: 'M2.6 -0.6 Q4 0 2.6 0.6', fill: 'none', stroke: P.ink, 'stroke-width': 0.25 }));
  body.appendChild(s('circle', { cx: 0.4, r: 1.1, fill: hat }));
  body.appendChild(s('circle', { cx: 0.2, r: 0.45, fill: P.white }));
  g.appendChild(body);
  const shadow = rectShadow(10, 5, 1.4);
  shadow.firstElementChild!.setAttribute('fill', 'rgba(60,90,140,0.18)');
  return { g, body, shadow, length: 10.4, bogie: 3, gapBefore: 4, scarf };
}

let snowmen: Array<{ x: number; y: number; hat: SVGGElement }> = [];

export const neigeTheme: ThemeModule = {
  id: 'neige',
  ghost: { fill: 'rgba(140,200,240,0.35)', edge: 'rgba(60,130,190,0.45)' },
  ink: '#4dabf7',

  decor(ctx) {
    snowmen = winterScenery(ctx).snowmen;
    for (const sm of snowmen) ctx.stage.tappables.push({ x: sm.x, y: sm.y, r: 4, tap: () => hatHop(ctx, sm) });
  },

  demoActor() {
    const sl = drawSled(P.blue, P.red);
    const g = s('g');
    g.appendChild(sl.g);
    sl.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const tracks = ctx.strokes.map((p) => buildSledTrack(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        tracks[i].forEach((f) => f(front));
        const p = pointAt(ctx.strokes[i], front);
        for (let n = 0; n < 2; n++) ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, drag: 3, size: 0.9, sizeEnd: 2.4, maxLife: 0.6, color: P.white, alpha: 0.9, shape: 'puff', front: false });
        if (performance.now() - last > 100) {
          last = performance.now();
          sfx.squish();
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.iceBlue], 8, 18);
        sfx.shing();
      },
    );
  },

  reward(ctx) {
    return new NeigeReward(ctx);
  },
};

function hatHop(ctx: ThemeCtx, sm: { x: number; y: number; hat: SVGGElement }) {
  sfx.boing();
  const base = sm.hat.getAttribute('transform')!;
  void ctx.scope.tween(0.5, (k) => sm.hat.setAttribute('transform', `${base} translate(0 ${(-Math.sin(k * Math.PI) * 2.5).toFixed(2)}) scale(${(1 + Math.sin(k * Math.PI) * 0.4).toFixed(2)})`), (k) => k).then(() => sm.hat.setAttribute('transform', base));
}

function buildSledTrack(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (d: string, stroke: string, w: number, op = 1) => {
    const el = s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  return [
    mk(path.d, P.iceDark, 12.4),
    mk(path.d, '#eef6fc', 11),
    mk(polyToD(offsetPolyline(path, -2)), '#a9cfe8', 0.8, 0.9),
    mk(polyToD(offsetPolyline(path, 2)), '#a9cfe8', 0.8, 0.9),
  ];
}

class NeigeReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private sleds: SledParts[];
  private finaleDone = false;

  constructor(private ctx: ThemeCtx) {
    this.sleds = [drawSled(P.blue, P.red), drawSled(P.pink, P.teal)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.sleds, { vmax: Math.max(46, Math.min(66, strokeLen / 3.6)), turnSlow: 0.3, sway: 3, pause: 18 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing) sfx.squeak(1.1 + i * 0.2);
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
    this.sleds.forEach((sl, i) => {
      const fl = Math.sin(t * 14 + i) * 0.5;
      sl.scarf.setAttribute('d', `M-0.6 0.4 Q-2 ${(1 + fl).toFixed(2)} -3.6 ${(1.2 - fl).toFixed(2)}`);
      const c = cv.cars[i];
      if (c.scale > 0.6 && cv.v > 4 && Math.random() < dt * 20) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const b = cv.localToWorld(i, -4.6, side * 2);
        const a = (c.a * Math.PI) / 180;
        this.ctx.stage.particles.emit({ x: b.x, y: b.y, vx: -Math.cos(a) * 6 - Math.sin(a) * side * 6, vy: -Math.sin(a) * 6 + Math.cos(a) * side * 6, drag: 3, size: 0.7, sizeEnd: 0.2, maxLife: 0.6, color: P.white, shape: 'circle', front: false });
      }
    });
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.white, P.iceBlue, P.red, P.teal, P.yellow], confetti: 'star' });
    snowmen.forEach((sm, i) => this.ctx.scope.later(0.3 + i * 0.2, () => hatHop(this.ctx, sm)));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.squeak(1.3);
    this.ctx.scope.later(0.15, () => sfx.squeak(1.5));
    this.sleds[i].body.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 700, easing: 'ease-in-out' });
    this.cv.boost = 1.5;
    this.cv.started = true;
    const c = this.cv.cars[i];
    starBurst(this.ctx.stage.particles, c.x, c.y, [P.white, P.iceBlue], 10, 22);
    void deg;
    return true;
  }
}
