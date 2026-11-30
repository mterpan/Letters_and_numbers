/**
 * OISEAU theme (O) — a bird park.
 *  transform : a ribbon of soft grass grows along each stroke in tracing order and a trail of
 *              seeds is sown on it, one seed after another with little tweets.
 *  reward    : a mother bird and her two chicks fly along the tracing, wings flapping, gliding a
 *              little above the seeds (on the O they keep circling); feathers drift down.
 *  taps      : a bird tweets and does a loop, dropping a feather; birdbath splashes; trees shake.
 *  finale    : fireworks, a cloud of feathers and a chorus of tweets.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { birdParkScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface BirdParts extends Vehicle {
  wings: SVGGElement;
  phase: number;
}

function drawBird(col: string, belly: string, scale: number, phase: number): BirdParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  const wings = s('g');
  for (const y of [-1, 1]) wings.appendChild(s('path', { d: `M0.6 ${y * 0.8} Q-0.6 ${y * 4.6} -3 ${y * 4.2} Q-2 ${y * 2} -1.6 ${y * 0.8} Z`, fill: col }));
  for (const y of [-1, 1]) wings.appendChild(s('path', { d: `M-0.4 ${y * 2.2} L-2.6 ${y * 3.8}`, stroke: belly, 'stroke-width': 0.4, 'stroke-linecap': 'round' }));
  body.appendChild(wings);
  body.appendChild(s('path', { d: 'M-2.4 0 L-4.6 -1.3 L-4.4 0 L-4.6 1.3 Z', fill: col }));
  body.appendChild(s('ellipse', { rx: 2.6, ry: 1.5, fill: col }));
  body.appendChild(s('ellipse', { cx: 0.4, rx: 1.6, ry: 0.9, fill: belly }));
  body.appendChild(s('circle', { cx: 2.2, r: 1.2, fill: col }));
  body.appendChild(s('path', { d: 'M3.2 -0.35 L4.4 0 L3.2 0.35 Z', fill: P.orange }));
  for (const y of [-0.5, 0.5]) body.appendChild(s('circle', { cx: 2.6, cy: y, r: 0.22, fill: P.ink }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { rx: 3 * scale, ry: 3 * scale, fill: P.shadow }));
  return { g, body, shadow, length: 8 * scale, bogie: 1.5 * scale, gapBefore: 4, wings, phase };
}

export const oiseauTheme: ThemeModule = {
  id: 'oiseau',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    birdParkScenery(ctx);
  },

  demoActor() {
    const b = drawBird(P.blue, P.yellowLight, 0.8, 0);
    const g = s('g');
    g.appendChild(b.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const beds = ctx.strokes.map((p) => buildSeeds(ctx, p));
    let n = 0;
    await sweepStrokes(
      ctx,
      1.3,
      (i, front, k) => {
        const b = beds[i];
        b.reveal.forEach((f) => f(front));
        for (const sd of b.seeds) {
          if (sd.shown || sd.s > front) continue;
          sd.shown = true;
          sd.el.style.visibility = '';
          void ctx.scope.tween(0.3, (q) => sd.el.setAttribute('transform', `translate(${sd.x} ${sd.y}) rotate(${sd.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (n++ % 3 === 0) sfx.twinkle(n);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.yellow, P.white], 6, 16);
        sfx.chirp();
      },
    );
  },

  reward(ctx) {
    return new BirdReward(ctx);
  },
};

function buildSeeds(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.leafDark, 12.2), mk('#c4ecae', 10.8)];
  const seeds: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  for (let sp = 1.5; sp < L - 0.5; sp += 2.2) {
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    const off = (Math.random() - 0.5) * 4;
    const el = s('g');
    el.appendChild(s('ellipse', { rx: 0.7, ry: 0.42, fill: Math.random() < 0.5 ? P.sandDark : P.wood }));
    el.appendChild(s('ellipse', { cx: -0.15, cy: -0.1, rx: 0.3, ry: 0.15, fill: P.white, opacity: 0.6 }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    seeds.push({ s: sp, el, x: c.x - Math.sin(a) * off, y: c.y + Math.cos(a) * off, a: deg(a) + Math.random() * 60, shown: false });
  }
  return { reveal, seeds };
}

class BirdReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private birdsList: BirdParts[];
  private finaleDone = false;
  private chirpT = 1.5;

  constructor(private ctx: ThemeCtx) {
    this.birdsList = [drawBird(P.blue, P.yellowLight, 1, 0), drawBird(P.yellow, P.white, 0.6, 1.2), drawBird(P.yellow, P.white, 0.6, 2.4)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.birdsList, { vmax: Math.max(40, Math.min(58, strokeLen / 4.6)), turnSlow: 0.25, sway: 6, pause: 16 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.chirp();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.chirp();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.cars.forEach((c, i) => {
      if (c.hop < 0.9) c.hop = 0.45 + Math.sin(t * 2.4 + i * 1.7) * 0.12;
    });
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // wing beats with little glides
    this.birdsList.forEach((b) => {
      const beat = Math.sin(t * 2 + b.phase) > -0.3 ? Math.abs(Math.sin(t * 14 + b.phase)) : 0.85;
      b.wings.setAttribute('transform', `scale(1 ${(0.25 + beat * 0.75).toFixed(2)})`);
    });
    this.chirpT -= dt;
    if (this.chirpT <= 0) {
      this.chirpT = 2 + Math.random() * 2.5;
      sfx.chirp();
    }
    this.portals.update();
  }

  private feather(x: number, y: number, col: string) {
    this.ctx.stage.particles.emit({ x, y, vx: (Math.random() - 0.5) * 10, vy: Math.random() * 4, gravity: 5, drag: 1.5, wobble: 10, size: 1.2, sizeEnd: 1, maxLife: 2.4, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 4, color: col, shape: 'petal' });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [P.blue, P.yellow, P.white, P.orange, P.pink], confetti: 'petal' });
    [0.3, 0.55, 0.8, 1.1].forEach((d) => this.ctx.scope.later(d, () => sfx.chirp()));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 7);
    if (i < 0) return false;
    sfx.chirp();
    this.birdsList[i].body.animate([{ transform: `scale(${i ? 0.6 : 1}) rotate(0deg)` }, { transform: `scale(${(i ? 0.6 : 1) * 1.3}) rotate(360deg)` }], { duration: 700, easing: 'ease-in-out' });
    const c = this.cv.cars[i];
    for (let k = 0; k < 3; k++) this.feather(c.x, c.y, i ? P.yellow : P.blue);
    this.cv.boost = 1.4;
    this.cv.started = true;
    return true;
  }
}
