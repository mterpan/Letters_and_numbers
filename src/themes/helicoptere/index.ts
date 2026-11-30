/**
 * HÉLICOPTÈRE theme (H) — mountains and pine forests.
 *  transform : a flight path lights up along each stroke in tracing order: a soft glowing band and
 *              orange/white beacons popping one after another, with a small helipad at each start.
 *  reward    : a rescue helicopter replays the tracing, always in the air (shadow far below), main
 *              rotor and tail rotor spinning, downwash blowing leaves and dust under it.
 *  taps      : the helicopter spins round on itself; trees shake.
 *  finale    : fireworks and confetti, the helicopter does a pirouette.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { mountainScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface HeliParts extends Vehicle {
  rotor: SVGGElement;
  tail: SVGGElement;
}

function drawHeli(): HeliParts {
  const g = s('g');
  const body = s('g');
  // skids
  for (const y of [-2.4, 2.4]) body.appendChild(s('rect', { x: -3.2, y: y - 0.25, width: 6.4, height: 0.5, rx: 0.25, fill: P.ink }));
  // tail boom + fin + tail rotor
  body.appendChild(s('rect', { x: -9, y: -0.5, width: 7, height: 1, rx: 0.5, fill: P.red }));
  body.appendChild(s('path', { d: 'M-9.4 -0.4 L-8.2 -2 L-7.6 -0.4 Z', fill: P.redDark }));
  const tail = s('g', { transform: 'translate(-8.8 1.2)' });
  tail.appendChild(s('rect', { x: -1.2, y: -0.15, width: 2.4, height: 0.3, rx: 0.15, fill: P.ink }));
  body.appendChild(tail);
  // cabin
  body.appendChild(s('ellipse', { cx: 0.6, rx: 4.2, ry: 2.6, fill: P.red }));
  body.appendChild(s('ellipse', { cx: 0.6, cy: 0.9, rx: 4, ry: 1.4, fill: P.redDark, opacity: 0.6 }));
  body.appendChild(s('ellipse', { cx: 2.7, rx: 1.9, ry: 1.9, fill: '#7fd3f5' }));
  body.appendChild(s('ellipse', { cx: 2.4, cy: -0.7, rx: 0.8, ry: 0.4, fill: P.white, opacity: 0.8 }));
  body.appendChild(s('rect', { x: -2.6, y: -0.5, width: 1, height: 1, fill: P.white }));
  body.appendChild(s('rect', { x: -2.6, y: -0.15, width: 1, height: 0.3, fill: P.red }));
  body.appendChild(s('rect', { x: -2.25, y: -0.5, width: 0.3, height: 1, fill: P.red }));
  // main rotor: blurred disc + 4 blades that spin
  body.appendChild(s('circle', { cx: 0.4, r: 7.4, fill: P.white, opacity: 0.18 }));
  const rotor = s('g', { transform: 'translate(0.4 0)' });
  for (let k = 0; k < 2; k++) rotor.appendChild(s('rect', { x: -7.4, y: -0.35, width: 14.8, height: 0.7, rx: 0.35, fill: P.ink, opacity: 0.85, transform: `rotate(${k * 90})` }));
  rotor.appendChild(s('circle', { r: 0.8, fill: P.steel }));
  body.appendChild(rotor);
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { cx: 0.6, rx: 4.4, ry: 2.6, fill: P.shadow }));
  shadow.appendChild(s('rect', { x: -9, y: -0.5, width: 7, height: 1, fill: P.shadow }));
  shadow.appendChild(s('circle', { cx: 0.4, r: 7.4, fill: P.shadow, opacity: 0.35 }));
  return { g, body, shadow, length: 14, bogie: 3, rotor, tail };
}

export const helicoptereTheme: ThemeModule = {
  id: 'helicoptere',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    mountainScenery(ctx);
  },

  demoActor() {
    const h = drawHeli();
    const g = s('g');
    g.appendChild(h.g);
    h.g.setAttribute('transform', 'scale(0.7)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const paths = ctx.strokes.map((p) => buildFlightPath(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const fp = paths[i];
        fp.reveal.forEach((f) => f(front));
        for (const b of fp.items) {
          if (b.shown || b.s > front) continue;
          b.shown = true;
          b.el.style.visibility = '';
          void ctx.scope.tween(0.35, (q) => b.el.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${b.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (performance.now() - last > 60) {
            last = performance.now();
            sfx.click(1.1);
          }
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        sfx.shing();
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.orange], 6, 18);
      },
    );
  },

  reward(ctx) {
    return new HeliReward(ctx);
  },
};

function buildFlightPath(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, op: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.white, 11.5, 0.45), mk(P.orange, 0.7, 0.8)];
  const items: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  // helipad at the start of the stroke
  const pad = s('g');
  pad.appendChild(s('circle', { r: 4.2, fill: P.pavementDark }));
  pad.appendChild(s('circle', { r: 3.4, fill: 'none', stroke: P.yellow, 'stroke-width': 0.5 }));
  pad.appendChild(s('path', { d: 'M-1.3 -1.8 V1.8 M1.3 -1.8 V1.8 M-1.3 0 H1.3', stroke: P.white, 'stroke-width': 0.7, 'stroke-linecap': 'round', transform: 'rotate(-90)' }));
  pad.style.visibility = 'hidden';
  g.appendChild(pad);
  const c0 = pointAt(path, 0);
  items.push({ s: 0, el: pad, x: c0.x, y: c0.y, a: deg(angleAt(path, 0, 1)), shown: false });
  // beacons along the path
  let n = 0;
  for (let sp = 8; sp < L - 2; sp += 5.5) {
    const c = pointAt(path, sp);
    const el = s('g');
    el.appendChild(s('circle', { r: 1, fill: n % 2 ? P.white : P.orange }));
    el.appendChild(s('circle', { r: 0.45, fill: n % 2 ? P.orange : P.white, class: 'beacon', style: `animation-delay:${(n * 0.1).toFixed(1)}s` }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    items.push({ s: sp, el, x: c.x, y: c.y, a: deg(angleAt(path, sp, 1)), shown: false });
    n++;
  }
  return { reveal, items };
}

class HeliReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private heli: HeliParts;
  private finaleDone = false;
  private rot = 0;
  private beat = 0;

  constructor(private ctx: ThemeCtx) {
    this.heli = drawHeli();
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.heli], { vmax: Math.max(42, Math.min(62, strokeLen / 3.8)), turnSlow: 0.45, sway: 2.5, pause: 20 });
    this.cv.onPortal = (c, i, appearing) => portalSparkle(ctx, c, i, appearing);
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.whoosh();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    const c = cv.cars[0];
    // always flying, gently bobbing; lifts off right after coming out of the start pad
    const k = cv.strokeProgress(0);
    const lift = k === null ? 0 : Math.min(1, k * 6);
    c.hop = lift * (0.75 + Math.sin(t * 2.2) * 0.06);
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.rot = (this.rot + dt * 1500) % 360;
    this.heli.rotor.setAttribute('transform', `translate(0.4 0) rotate(${this.rot.toFixed(0)})`);
    this.heli.tail.setAttribute('transform', `translate(-8.8 1.2) rotate(${((this.rot * 2) % 360).toFixed(0)})`);
    if (c.scale > 0.5) {
      // rotor beat
      this.beat += dt;
      if (this.beat > 0.16) {
        this.beat = 0;
        sfx.thump();
      }
      // downwash: leaves and dust swirling on the ground under the helicopter (at its shadow)
      const gx = c.x + 0.9 + c.hop * 2;
      const gy = c.y + 1.3 + c.hop * 3;
      if (Math.random() < dt * 25) {
        const a = Math.random() * Math.PI * 2;
        this.ctx.stage.particles.emit({ x: gx, y: gy, vx: Math.cos(a) * 18, vy: Math.sin(a) * 18, drag: 3, size: 0.6, sizeEnd: 0.4, maxLife: 0.7, rot: a, vrot: 8, color: Math.random() < 0.5 ? P.leafLight : P.sand, shape: Math.random() < 0.5 ? 'petal' : 'circle', front: false });
      }
    }
    this.portals.update();
  }

  private pirouette() {
    this.heli.body.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 900, easing: 'ease-in-out' });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.red, P.white, P.yellow, P.teal, P.blue] });
    this.ctx.scope.later(0.5, () => this.pirouette());
  }

  tap(q: Pt): boolean {
    if (this.cv.hit(q, 10) < 0) return false;
    sfx.whoosh();
    this.pirouette();
    this.cv.boost = 1.5;
    this.cv.started = true;
    return true;
  }
}
