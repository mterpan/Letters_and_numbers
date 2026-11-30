/**
 * ROBOT theme (R) — a robot workshop.
 *  transform : a glowing circuit is printed along each stroke in tracing order (dark board, bright
 *              copper trace, solder pads); then pulses of light keep running along it in the
 *              tracing direction.
 *  reward    : a friendly robot on caterpillar tracks follows the tracing (antenna blinking, eyes
 *              looking around), followed by its little rover; sparks fly in the turns.
 *  taps      : the robot beeps a little tune, spins its head and changes eye colour; drones zip.
 *  finale    : fireworks and every light in the lab flashing.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { labScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow } from '../common/vehicles';

interface RobotParts extends Vehicle {
  head?: SVGGElement;
  eyes: SVGElement[];
  antenna?: SVGElement;
  treads: SVGRectElement[];
}

function drawRobot(): RobotParts {
  const g = s('g');
  const body = s('g');
  const treads: SVGRectElement[] = [];
  for (const y of [-3.2, 3.2]) {
    body.appendChild(s('rect', { x: -3.6, y: y - 1, width: 7.2, height: 2, rx: 1, fill: P.ink }));
    for (let k = 0; k < 6; k++) {
      const t = s('rect', { x: -3.4 + k * 1.2, y: y - 1, width: 0.4, height: 2, fill: P.steel });
      body.appendChild(t);
      treads.push(t);
    }
  }
  body.appendChild(s('rect', { x: -3, y: -2.6, width: 6, height: 5.2, rx: 1.2, fill: P.steelLight }));
  body.appendChild(s('rect', { x: -2.4, y: -2, width: 2, height: 4, rx: 0.5, fill: P.blue }));
  for (let k = 0; k < 3; k++) body.appendChild(s('circle', { cx: -1.4, cy: -1.2 + k * 1.2, r: 0.35, fill: [P.red, P.yellow, P.teal][k], class: 'beacon', style: `animation-delay:${k * 0.2}s` }));
  const head = s('g', { transform: 'translate(1.2 0)' });
  head.appendChild(s('rect', { x: -2, y: -2, width: 4, height: 4, rx: 1, fill: P.white }));
  head.appendChild(s('rect', { x: 0.2, y: -1.6, width: 1.6, height: 3.2, rx: 0.6, fill: P.nightDeep }));
  const eyes = [-0.75, 0.75].map((y) => {
    const e = s('circle', { cx: 1, cy: y, r: 0.42, fill: P.teal });
    head.appendChild(e);
    return e;
  });
  const antenna = s('circle', { cx: -0.8, r: 0.6, fill: P.red, class: 'beacon' });
  head.appendChild(s('path', { d: 'M-0.8 0 L-0.8 0', stroke: P.ink }));
  head.appendChild(antenna);
  body.appendChild(head);
  g.appendChild(body);
  return { g, body, shadow: rectShadow(8, 8.4, 1.6), length: 8.4, bogie: 2, head, eyes, antenna, treads };
}

function drawRover(): RobotParts {
  const g = s('g');
  const body = s('g');
  const treads: SVGRectElement[] = [];
  for (const x of [-1.6, 1.6])
    for (const y of [-1.9, 1.9]) {
      body.appendChild(s('circle', { cx: x, cy: y, r: 0.9, fill: P.ink }));
    }
  body.appendChild(s('rect', { x: -2.4, y: -1.6, width: 4.8, height: 3.2, rx: 0.9, fill: P.orange }));
  body.appendChild(s('rect', { x: -2, y: -1.2, width: 2, height: 2.4, rx: 0.4, fill: P.yellow }));
  const eyes = [-0.6, 0.6].map((y) => {
    const e = s('circle', { cx: 1.8, cy: y, r: 0.35, fill: P.teal });
    body.appendChild(e);
    return e;
  });
  g.appendChild(body);
  return { g, body, shadow: rectShadow(5.4, 5, 1.2), length: 5.6, bogie: 1.4, gapBefore: 3, eyes, treads };
}

export const robotTheme: ThemeModule = {
  id: 'robot',
  ghost: { fill: 'rgba(255,255,255,0.7)', edge: 'rgba(80,90,120,0.4)' },
  ink: '#38d9a9',

  decor(ctx) {
    labScenery(ctx);
  },

  demoActor() {
    const r = drawRobot();
    const g = s('g');
    g.appendChild(r.g);
    r.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const boards = ctx.strokes.map((p) => buildCircuit(ctx, p));
    let n = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const b = boards[i];
        b.reveal.forEach((f) => f(front));
        for (const pad of b.pads) {
          if (pad.shown || pad.s > front) continue;
          pad.shown = true;
          pad.el.style.visibility = '';
          void ctx.scope.tween(0.25, (q) => pad.el.setAttribute('transform', `translate(${pad.x} ${pad.y}) rotate(${pad.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          sfx.twinkle(n++ * 2);
        }
        const p = pointAt(ctx.strokes[i], front);
        ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, drag: 3, size: 0.6, sizeEnd: 0.1, maxLife: 0.4, color: P.yellowLight, shape: 'spark' });
        fadeInk(ctx, i, k);
      },
      (i) => {
        boards[i].pulse.setAttribute('opacity', '1');
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.teal, P.yellowLight, P.white], 8, 20);
        sfx.beepBoop();
      },
    );
  },

  reward(ctx) {
    return new RobotReward(ctx);
  },
};

function buildCircuit(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, op = 1) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.shadow, 13), mk('#2f6f5e', 12), mk('#3d8a74', 10.4), mk('#f2b33d', 1.6), mk(P.yellowLight, 0.6)];
  // light pulses running in the tracing direction (dash animation)
  const pulse = s('path', { d: path.d, fill: 'none', stroke: P.teal, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-dasharray': '2 14', class: 'flow', opacity: 0, style: 'animation-duration:0.9s' });
  g.appendChild(pulse);
  const pads: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  let side = 1;
  for (let sp = 4; sp < L - 2; sp += 6) {
    side = -side;
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    const el = s('g');
    el.appendChild(s('path', { d: `M0 0 L0 ${side * 3.4}`, stroke: '#f2b33d', 'stroke-width': 0.5 }));
    el.appendChild(s('circle', { cy: side * 3.6, r: 0.8, fill: '#f2b33d' }));
    el.appendChild(s('circle', { cy: side * 3.6, r: 0.35, fill: '#2f6f5e' }));
    if (pads.length % 3 === 0) el.appendChild(s('rect', { x: -1.4, y: side * 1.6 - 0.6, width: 2.8, height: 1.2, rx: 0.2, fill: P.ink }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    pads.push({ s: sp, el, x: c.x, y: c.y, a: deg(a), shown: false });
  }
  return { reveal, pads, pulse };
}

class RobotReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private bots: RobotParts[];
  private finaleDone = false;
  private headSpin = 0;

  constructor(private ctx: ThemeCtx) {
    this.bots = [drawRobot(), drawRover()];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.bots, { vmax: Math.max(40, Math.min(58, strokeLen / 4)), turnSlow: 0.5, sway: 0.5, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.beepBoop();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.beepBoop();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    const r = this.bots[0];
    // treads move, head looks around
    const ph = (cv.odo * 1.5) % 1.2;
    r.treads.forEach((tr, k) => tr.setAttribute('x', String((-3.4 + (k % 6) * 1.2 + ph).toFixed(2))));
    this.headSpin *= Math.exp(-dt * 2);
    r.head?.setAttribute('transform', `translate(1.2 0) rotate(${(Math.sin(t * 1.4) * 25 + this.headSpin).toFixed(1)})`);
    // sparks in sharp turns
    const turn = Math.abs(cv.turnAt(0));
    if (turn > 0.05 && cv.cars[0].scale > 0.6 && Math.random() < dt * 30) {
      const c = cv.cars[0];
      this.ctx.stage.particles.emit({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.5) * 24, drag: 3, size: 0.5, sizeEnd: 0.1, maxLife: 0.4, color: P.yellow, shape: 'spark' });
    }
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [P.teal, P.blue, P.yellow, P.orange, P.white] });
    this.ctx.scope.later(0.4, () => sfx.beepBoop());
    this.headSpin = 720;
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.beepBoop();
    const cols = [P.teal, P.pink, P.yellow, P.orange, P.blue];
    const col = cols[Math.floor(Math.random() * cols.length)];
    this.bots[i].eyes.forEach((e) => e.setAttribute('fill', col));
    if (i === 0) this.headSpin = 360;
    this.cv.jump(i, 0.6);
    this.cv.started = true;
    return true;
  }
}
