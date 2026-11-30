/**
 * GRENOUILLE theme (G) — a pond.
 *  transform : a ribbon of duckweed spreads along each stroke in tracing order, and lily pads pop up
 *              one after another with a ripple, like stepping stones.
 *  reward    : a frog and her little one hop from lily pad to lily pad along the tracing: legs
 *              stretch in the air, squash on landing, ripples and droplets. Dragonflies dart around.
 *  taps      : the frog croaks, shoots out its tongue and makes a big jump; the little one too.
 *  finale    : fireworks, a frog chorus and a fountain of droplets.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { pondScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const PAD_GAP = 7;

interface FrogParts extends Vehicle {
  legsIn: SVGGElement;
  legsOut: SVGGElement;
  tongue: SVGElement;
  throat: SVGElement;
}

function drawFrog(scale: number, col = '#5cc46a', dark = '#3f9e52'): FrogParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  const legsIn = s('g');
  for (const y of [-1, 1]) {
    legsIn.appendChild(s('ellipse', { cx: -2.2, cy: y * 2.4, rx: 2, ry: 1.1, fill: dark }));
    legsIn.appendChild(s('ellipse', { cx: 2, cy: y * 2.2, rx: 1, ry: 0.7, fill: dark }));
  }
  const legsOut = s('g', { opacity: 0 });
  for (const y of [-1, 1]) {
    legsOut.appendChild(s('path', { d: `M-1.6 ${y * 1.6} L-6 ${y * 3.2} L-6.8 ${y * 2.6}`, fill: 'none', stroke: dark, 'stroke-width': 1.1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    legsOut.appendChild(s('path', { d: `M1.6 ${y * 1.6} L3.6 ${y * 3}`, fill: 'none', stroke: dark, 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
  }
  body.appendChild(legsIn);
  body.appendChild(legsOut);
  const tongue = s('path', { d: 'M3 0 L3 0', stroke: P.pink, 'stroke-width': 0.6, 'stroke-linecap': 'round' });
  body.appendChild(tongue);
  body.appendChild(s('ellipse', { rx: 3.4, ry: 2.6, fill: col }));
  body.appendChild(s('ellipse', { cx: -0.6, rx: 2.2, ry: 1.6, fill: '#7fd68a', opacity: 0.7 }));
  for (const [x, y] of [
    [-1.6, -1],
    [-0.4, 1.3],
  ])
    body.appendChild(s('circle', { cx: x, cy: y, r: 0.45, fill: dark }));
  const throat = s('ellipse', { cx: 2.6, rx: 1.4, ry: 1.6, fill: '#c9f0b0', style: 'transform-box: fill-box; transform-origin: center; transform: scale(0)' });
  body.appendChild(throat);
  for (const y of [-1.3, 1.3]) {
    body.appendChild(s('circle', { cx: 2, cy: y, r: 1.1, fill: col }));
    body.appendChild(s('circle', { cx: 2.2, cy: y, r: 0.75, fill: P.white }));
    body.appendChild(s('circle', { cx: 2.35, cy: y, r: 0.4, fill: P.ink }));
  }
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 3.6 * scale, ry: 3 * scale, fill: P.shadow }));
  return { g, body, shadow, length: 8 * scale, bogie: 1.5 * scale, gapBefore: PAD_GAP * 2 - 8 * scale, legsIn, legsOut, tongue, throat };
}

export const grenouilleTheme: ThemeModule = {
  id: 'grenouille',
  ghost: { fill: 'rgba(255,255,255,0.55)', edge: 'rgba(30,110,160,0.4)' },
  ink: '#ffffff',

  decor(ctx) {
    pondScenery(ctx);
  },

  demoActor() {
    const f = drawFrog(0.8);
    const g = s('g');
    g.appendChild(f.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const paths = ctx.strokes.map((p) => buildPads(ctx, p));
    await sweepStrokes(
      ctx,
      1.3,
      (i, front, k) => {
        const pp = paths[i];
        pp.reveal.forEach((f) => f(front));
        for (const pad of pp.pads) {
          if (pad.shown || pad.s > front) continue;
          pad.shown = true;
          pad.el.style.visibility = '';
          void ctx.scope.tween(0.45, (q) => pad.el.setAttribute('transform', `translate(${pad.x} ${pad.y}) rotate(${pad.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          sfx.pop(0.7 + Math.random() * 0.3);
          ripple(ctx, pad, 1);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.leafLight], 6, 16);
        sfx.splash(0.5);
      },
    );
  },

  reward(ctx) {
    return new FrogReward(ctx);
  },
};

function ripple(ctx: ThemeCtx, p: Pt, size: number) {
  ctx.stage.particles.emit({ x: p.x, y: p.y, size: 0.5, sizeEnd: 5 * size, maxLife: 0.7, color: P.white, alpha: 0.45, shape: 'circle', front: false });
  ctx.stage.particles.emit({ x: p.x, y: p.y, size: 0.3, sizeEnd: 3 * size, maxLife: 0.5, color: P.waterLight, alpha: 0.6, shape: 'circle', front: false });
}

function buildPads(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, op: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk('#3f9e52', 12, 0.35), mk('#9fe08a', 10, 0.55)];
  const pads: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  for (let sp = 0; sp <= L + 0.01; sp += PAD_GAP) {
    const c = pointAt(path, Math.min(sp, L));
    const el = s('g');
    const rot = Math.random() * 360;
    el.appendChild(s('path', { d: 'M0 0 m3 0 a3 3 0 1 1 -0.9 -2.2 z', fill: P.shadow, transform: `translate(0.4 0.5) rotate(${rot})` }));
    el.appendChild(s('path', { d: 'M0 0 m3 0 a3 3 0 1 1 -0.9 -2.2 z', fill: pads.length % 2 ? P.leaf : P.leafLight, transform: `rotate(${rot})` }));
    el.appendChild(s('path', { d: 'M0 0 L2.4 0 M0 0 L-1.6 1.6 M0 0 L-1.4 -1.8', stroke: P.leafDark, 'stroke-width': 0.25, transform: `rotate(${rot})`, opacity: 0.6 }));
    if (pads.length % 4 === 2) el.appendChild(s('circle', { cx: 1, cy: -1, r: 0.9, fill: P.pink }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    pads.push({ s: sp, el, x: c.x, y: c.y, a: deg(angleAt(path, Math.min(sp, L), 1)), shown: false });
  }
  return { reveal, pads };
}

class FrogReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private frogs: FrogParts[];
  private finaleDone = false;
  private lastHopPhase: number[] = [0, 0];
  private bonus: number[] = [0, 0];
  private croakT = 2;

  constructor(private ctx: ThemeCtx) {
    this.frogs = [drawFrog(1), drawFrog(0.65, '#8bd66a', '#5fae55')];
    this.frogs[0].gapBefore = 0;
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.frogs, { vmax: Math.max(30, Math.min(46, strokeLen / 5)), turnSlow: 0.15, sway: 0, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.croak();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.croak();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    // hop from pad to pad: altitude follows the distance between two pads
    cv.cars.forEach((c, i) => {
      const loc = cv.strokeLocal(i);
      if (!loc) {
        c.hop = this.bonus[i];
        return;
      }
      const ph = (loc.s % PAD_GAP) / PAD_GAP;
      const h = Math.sin(Math.PI * ph);
      c.hop = h * 0.9 + this.bonus[i];
      const f = this.frogs[i];
      f.legsOut.setAttribute('opacity', h > 0.25 ? '1' : '0');
      f.legsIn.setAttribute('opacity', h > 0.25 ? '0' : '1');
      // landing: splash ripple + squash
      if (ph < this.lastHopPhase[i] && c.scale > 0.5) {
        ripple(this.ctx, c, i === 0 ? 1 : 0.6);
        f.body.animate([{ transform: `scale(${i ? 0.65 : 1}) scale(1.15, 0.85)` }, { transform: `scale(${i ? 0.65 : 1})` }], { duration: 220, easing: 'ease-out' });
        if (i === 0) sfx.splash(0.25);
      }
      this.lastHopPhase[i] = ph;
    });
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // croak now and then (throat bubble)
    this.croakT -= dt;
    if (this.croakT <= 0) {
      this.croakT = 2.5 + Math.random() * 3;
      this.croak(0);
    }
    void t;
    this.portals.update();
  }

  private croak(i: number) {
    sfx.croak();
    const th = this.frogs[i].throat;
    th.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }, { transform: 'scale(0.2)' }, { transform: 'scale(1)' }, { transform: 'scale(0)' }], { duration: 600 });
  }

  private tongue(i: number) {
    const tg = this.frogs[i].tongue;
    void this.ctx.scope.tween(0.35, (k) => tg.setAttribute('d', `M3 0 L${(3 + Math.sin(k * Math.PI) * 6).toFixed(2)} 0`), (k) => k);
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.75;
    celebrate(this.ctx, { colors: [P.leafLight, P.pink, P.yellow, P.white, P.teal] });
    [0, 0.35, 0.7].forEach((d, k) => this.ctx.scope.later(0.4 + d, () => this.croak(k % 2)));
    // fountain of droplets from each stroke
    for (const p of this.ctx.strokes) {
      const c = pointAt(p, p.length / 2);
      this.ctx.stage.particles.burst(16, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 24, vy: -20 - Math.random() * 20, gravity: 40, size: 0.6, sizeEnd: 0.3, maxLife: 1.2, color: Math.random() < 0.5 ? P.white : P.waterLight, shape: 'drop' }));
    }
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    this.croak(i);
    this.tongue(i);
    void this.ctx.scope.tween(0.6, (k) => (this.bonus[i] = Math.sin(k * Math.PI) * 1.2), (k) => k);
    this.cv.started = true;
    return true;
  }
}
