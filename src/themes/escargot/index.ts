/**
 * ESCARGOT theme (E) — the undergrowth after the rain.
 *  transform : a shiny, pearly slime trail glides along each stroke in tracing order, sparkling,
 *              with dew drops popping on its edges.
 *  reward    : a snail and her two little ones replay the tracing, inching forward (body stretches
 *              and squashes), eye stalks wiggling, glitter left behind on the trail.
 *  taps      : a snail hides in its shell and peeks out again; mushrooms bounce; trees shake.
 *  finale    : fireworks and a light shower of drops.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { undergrowthScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface SnailParts extends Vehicle {
  foot: SVGGElement;
  eyes: SVGGElement;
  shell: SVGGElement;
  phase: number;
}

function drawSnail(shellCol: string, swirl: string, scale: number, phase: number): SnailParts {
  const g = s('g');
  const body = s('g', { transform: `scale(${scale})` });
  const foot = s('g');
  foot.appendChild(s('ellipse', { cx: 0.6, rx: 5.6, ry: 1.9, fill: '#f6d98a' }));
  foot.appendChild(s('ellipse', { cx: 0.6, cy: 0.6, rx: 5.2, ry: 0.9, fill: '#e7c26c', opacity: 0.7 }));
  const eyes = s('g', { transform: 'translate(5.6 0)' });
  for (const y of [-1, 1]) {
    eyes.appendChild(s('path', { d: `M0 ${y * 0.4} L2.2 ${y * 1.3}`, stroke: '#e7c26c', 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
    eyes.appendChild(s('circle', { cx: 2.3, cy: y * 1.35, r: 0.55, fill: P.white }));
    eyes.appendChild(s('circle', { cx: 2.45, cy: y * 1.35, r: 0.28, fill: P.ink }));
  }
  foot.appendChild(eyes);
  body.appendChild(foot);
  const shell = s('g', { transform: 'translate(-0.8 0)' });
  shell.appendChild(s('circle', { r: 3.6, fill: shellCol }));
  shell.appendChild(s('path', { d: 'M0 0 m0.6 0 a0.6 0.6 0 1 1 -1.2 0 a1.3 1.3 0 1 1 2.6 0 a2 2 0 1 1 -4 0 a2.8 2.8 0 1 1 5.6 0', fill: 'none', stroke: swirl, 'stroke-width': 0.55, 'stroke-linecap': 'round' }));
  shell.appendChild(s('ellipse', { cx: -1.2, cy: -1.4, rx: 1.1, ry: 0.6, fill: P.white, opacity: 0.45 }));
  body.appendChild(shell);
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('ellipse', { cx: 0, rx: 6.2 * scale, ry: 3.6 * scale, fill: P.shadow }));
  return { g, body, shadow, length: 13 * scale, bogie: 2 * scale, gapBefore: 2.4, foot, eyes, shell, phase };
}

export const escargotTheme: ThemeModule = {
  id: 'escargot',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(58,143,79,0.4)' },
  ink: '#ffffff',

  decor(ctx) {
    undergrowthScenery(ctx);
  },

  demoActor() {
    const sn = drawSnail(P.orange, P.redDark, 0.7, 0);
    const g = s('g');
    g.appendChild(sn.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const trails = ctx.strokes.map((p) => buildSlime(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.3,
      (i, front, k) => {
        const tr = trails[i];
        tr.reveal.forEach((f) => f(front));
        for (const d of tr.drops) {
          if (d.shown || d.s > front) continue;
          d.shown = true;
          d.el.style.visibility = '';
          void ctx.scope.tween(0.35, (q) => d.el.setAttribute('transform', `translate(${d.x} ${d.y}) scale(${Math.max(0.01, q)})`), easeOutBack);
        }
        const p = pointAt(ctx.strokes[i], front);
        if (Math.random() < 0.6) ctx.stage.particles.emit({ x: p.x + (Math.random() - 0.5) * 6, y: p.y + (Math.random() - 0.5) * 6, maxLife: 0.8, size: 0.9, sizeEnd: 0.1, color: P.white, shape: 'star', vrot: 4 });
        if (performance.now() - last > 120) {
          last = performance.now();
          sfx.squish();
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.waterLight, P.yellowLight], 6, 16);
        sfx.sparkle();
      },
    );
  },

  reward(ctx) {
    return new SnailReward(ctx);
  },
};

function buildSlime(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, op = 1) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  // pearly trail: soft edge, silvery body, two shine streaks
  const reveal = [mk('#6aad5c', 12.6, 0.8), mk('#d9eef7', 11, 0.95), mk('#f2f0fb', 7, 0.9), mk(P.white, 1.2, 0.9)];
  const drops: Array<{ s: number; el: SVGGElement; x: number; y: number; shown: boolean }> = [];
  let side = 1;
  for (let sp = 4; sp < L - 2; sp += 7) {
    side = -side;
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    const el = s('g');
    el.appendChild(s('circle', { r: 0.9, fill: P.waterLight }));
    el.appendChild(s('circle', { cx: -0.3, cy: -0.3, r: 0.3, fill: P.white }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    drops.push({ s: sp, el, x: c.x - Math.sin(a) * side * 4.2, y: c.y + Math.cos(a) * side * 4.2, shown: false });
  }
  void deg;
  return { reveal, drops };
}

class SnailReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private snails: SnailParts[];
  private finaleDone = false;
  private hiding = new Set<number>();

  constructor(private ctx: ThemeCtx) {
    this.snails = [drawSnail(P.orange, P.redDark, 1, 0), drawSnail(P.pink, P.purple, 0.62, 1.4), drawSnail(P.yellow, P.orange, 0.62, 2.8)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    // snails are slow… but not too slow for a 3-year-old's patience
    this.cv = new Convoy(ctx, this.snails, { vmax: Math.max(30, Math.min(44, strokeLen / 5.5)), turnSlow: 0.3, sway: 1, pause: 14 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.squish();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.twinkle(2);
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.snails.forEach((sn, i) => {
      // inching: the foot stretches and squashes with the distance travelled
      const st = Math.sin(cv.odo * 0.8 + sn.phase);
      sn.foot.setAttribute('transform', `scale(${(1 + st * 0.08).toFixed(3)} ${(1 - st * 0.05).toFixed(3)})`);
      sn.eyes.setAttribute('transform', `translate(5.6 0) rotate(${(Math.sin(t * 2.5 + sn.phase) * 12).toFixed(1)})`);
      // glitter behind
      const c = cv.cars[i];
      if (c.scale > 0.7 && cv.v > 2 && Math.random() < dt * 5) {
        const b = cv.localToWorld(i, -c.v.length / 2, 0);
        this.ctx.stage.particles.emit({ x: b.x, y: b.y, maxLife: 1.2, size: 0.8, sizeEnd: 0.1, color: P.white, shape: 'star', vrot: 3, front: false });
      }
    });
    this.portals.update();
  }

  /** Hide in the shell, wait, peek out again. */
  private hide(i: number) {
    if (this.hiding.has(i)) return;
    this.hiding.add(i);
    const sn = this.snails[i];
    sfx.squish();
    void this.ctx.scope.tween(0.2, (k) => (sn.foot.style.opacity = String(1 - k))).then(async () => {
      sn.shell.animate([{ transform: 'translate(-0.8px,0) rotate(0deg)' }, { transform: 'translate(-0.8px,0) rotate(-12deg)' }, { transform: 'translate(-0.8px,0) rotate(10deg)' }, { transform: 'translate(-0.8px,0) rotate(0deg)' }], { duration: 600 });
      await this.ctx.scope.wait(0.9);
      await this.ctx.scope.tween(0.3, (k) => (sn.foot.style.opacity = String(k)));
      sfx.pop(1.4);
      this.hiding.delete(i);
    });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.75;
    celebrate(this.ctx, { colors: [P.waterLight, P.white, P.yellow, P.pink, P.orange] });
    // light shower
    const vb = this.ctx.stage.vb;
    this.ctx.stage.particles.burst(60, () => ({ x: vb.x + Math.random() * vb.w, y: vb.y - Math.random() * 30, vy: 40 + Math.random() * 20, maxLife: 3, size: 0.5, sizeEnd: 0.5, color: P.waterLight, alpha: 0.8, shape: 'drop' }));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 8);
    if (i < 0) return false;
    this.hide(i);
    return true;
  }
}
