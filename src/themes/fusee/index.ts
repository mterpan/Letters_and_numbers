/**
 * FUSÉE theme (F) — outer space.
 *  transform : a glowing trail of stars lights up along each stroke in tracing order, each star
 *              popping with a rising note; the trail keeps twinkling.
 *  reward    : a rocket with a flickering flame replays the tracing, leaving sparks and smoke;
 *              planets turn, an astronaut floats by, shooting stars cross the sky.
 *  taps      : the rocket does a loop with a whoosh; the astronaut somersaults; planets bounce.
 *  finale    : fireworks and a rain of little stars.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { spaceScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle, starPath } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow } from '../common/vehicles';

interface RocketParts extends Vehicle {
  flame: SVGGElement;
}

function drawRocket(): RocketParts {
  const g = s('g');
  const body = s('g');
  // flame (behind, toward -x)
  const flame = s('g', { transform: 'translate(-5.4 0)' });
  flame.appendChild(s('ellipse', { cx: -2.2, rx: 3, ry: 1.6, fill: P.orange, opacity: 0.9 }));
  flame.appendChild(s('ellipse', { cx: -1.4, rx: 1.9, ry: 1, fill: P.yellow }));
  flame.appendChild(s('ellipse', { cx: -0.8, rx: 0.9, ry: 0.55, fill: P.white }));
  body.appendChild(flame);
  // fins
  body.appendChild(s('path', { d: 'M-5 -1.6 L-6.4 -4 L-2.6 -2 Z M-5 1.6 L-6.4 4 L-2.6 2 Z', fill: P.red, 'stroke-linejoin': 'round' }));
  // body + nose cone
  body.appendChild(s('path', { d: 'M-5.4 -2.1 L2.6 -2.1 Q6.6 -1.4 7.4 0 Q6.6 1.4 2.6 2.1 L-5.4 2.1 Q-5.9 0 -5.4 -2.1 Z', fill: P.white }));
  body.appendChild(s('path', { d: 'M2.6 -2.1 Q6.6 -1.4 7.4 0 Q6.6 1.4 2.6 2.1 Z', fill: P.red }));
  body.appendChild(s('rect', { x: -5.2, y: 0.7, width: 7.6, height: 1.2, rx: 0.6, fill: P.steelLight, opacity: 0.8 }));
  body.appendChild(s('rect', { x: -2.8, y: -2.15, width: 0.7, height: 4.3, fill: P.red }));
  // porthole
  body.appendChild(s('circle', { cx: 0.6, r: 1.2, fill: P.steel }));
  body.appendChild(s('circle', { cx: 0.6, r: 0.85, fill: '#7fd3f5' }));
  body.appendChild(s('circle', { cx: 0.35, cy: -0.3, r: 0.3, fill: P.white }));
  g.appendChild(body);
  // in space the "shadow" is a soft glow instead
  const glow = rectShadow(13, 5, 2.5);
  glow.firstElementChild!.setAttribute('fill', 'rgba(255,220,150,0.18)');
  return { g, body, shadow: glow, length: 13, bogie: 3.5, flame };
}

export const fuseeTheme: ThemeModule = {
  id: 'fusee',
  ghost: { fill: 'rgba(255,255,255,0.22)', edge: 'rgba(255,255,255,0.4)' },
  ink: '#fff6c2',

  decor(ctx) {
    const sc = spaceScenery(ctx);
    if (sc.astronaut) {
      const a = sc.astronaut;
      ctx.stage.tappables.push({
        x: a.x,
        y: a.y,
        r: 6,
        tap: () => {
          sfx.boing();
          a.el.firstElementChild?.animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(360deg) scale(1.3)' }], { duration: 800, easing: 'ease-in-out' });
        },
      });
    }
  },

  demoActor() {
    const r = drawRocket();
    const g = s('g');
    g.appendChild(r.g);
    r.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const trails = ctx.strokes.map((p) => buildTrail(ctx, p));
    let step = 0;
    await sweepStrokes(
      ctx,
      1.2,
      (i, front, k) => {
        const tr = trails[i];
        tr.reveal.forEach((f) => f(front));
        for (const st of tr.stars) {
          if (st.shown || st.s > front) continue;
          st.shown = true;
          st.el.style.visibility = '';
          void ctx.scope.tween(0.4, (q) => st.el.setAttribute('transform', `translate(${st.x} ${st.y}) rotate(${st.a + (1 - q) * 90}) scale(${Math.max(0.01, q)})`), easeOutBack);
          sfx.twinkle(step++);
          ctx.stage.particles.emit({ x: st.x, y: st.y, size: 0.8, sizeEnd: 4, maxLife: 0.4, color: P.yellowLight, alpha: 0.6, shape: 'circle' });
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.white, P.yellowLight, P.pink], 8, 22);
        sfx.sparkle();
      },
    );
  },

  reward(ctx) {
    return new FuseeReward(ctx);
  },
};

function buildTrail(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number, op: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.purple, 13, 0.25), mk(P.pink, 8, 0.25), mk(P.yellowLight, 0.9, 0.9)];
  const stars: Array<{ s: number; el: SVGGElement; x: number; y: number; a: number; shown: boolean }> = [];
  for (let sp = 2; sp < L; sp += 5) {
    const c = pointAt(path, sp);
    const big = stars.length % 3 === 0;
    const el = s('g');
    const inner = s('g', { class: 'shimmer-soft', style: `animation-delay:${(-Math.random() * 2).toFixed(2)}s` });
    inner.appendChild(s('path', { d: starPath(big ? 2.4 : 1.5), fill: big ? P.yellow : P.white }));
    el.appendChild(inner);
    el.style.visibility = 'hidden';
    g.appendChild(el);
    stars.push({ s: sp, el, x: c.x, y: c.y, a: deg(angleAt(path, sp, 1)), shown: false });
  }
  return { reveal, stars };
}

class FuseeReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private rocket: RocketParts;
  private finaleDone = false;

  constructor(private ctx: ThemeCtx) {
    this.rocket = drawRocket();
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.rocket], { vmax: Math.max(50, Math.min(74, strokeLen / 3.2)), turnSlow: 0.4, sway: 1.5, pause: 20 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing) sfx.whoosh();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.rumble();
      sfx.whoosh();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // flickering flame, longer when going fast
    const len = 0.6 + Math.min(1, cv.v / 50) * 0.7 + Math.random() * 0.25;
    this.rocket.flame.setAttribute('transform', `translate(-5.4 0) scale(${len.toFixed(2)} ${(0.85 + Math.random() * 0.25).toFixed(2)})`);
    const c = cv.cars[0];
    if (c.scale > 0.5) {
      const ps = this.ctx.stage.particles;
      const back = cv.localToWorld(0, -8, 0);
      const a = (c.a * Math.PI) / 180;
      for (let n = 0; n < 2; n++) {
        ps.emit({ x: back.x, y: back.y, vx: -Math.cos(a) * 12 + (Math.random() - 0.5) * 8, vy: -Math.sin(a) * 12 + (Math.random() - 0.5) * 8, drag: 2, size: 0.8, sizeEnd: 0.1, maxLife: 0.5, color: Math.random() < 0.5 ? P.orange : P.yellow, shape: 'spark', front: false });
      }
      if (Math.random() < 0.5) ps.emit({ x: back.x, y: back.y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, drag: 1, size: 0.8, sizeEnd: 3, maxLife: 1.2, color: '#c9c3e8', alpha: 0.45, shape: 'puff', front: false });
    }
    this.portals.update();
  }

  private loop() {
    this.rocket.body.animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(180deg) scale(1.3)' }, { transform: 'rotate(360deg) scale(1)' }], { duration: 750, easing: 'ease-in-out' });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.65;
    celebrate(this.ctx, { colors: [P.yellow, P.white, P.pink, P.teal, P.purple, P.orange], confetti: 'star' });
    this.ctx.scope.later(0.5, () => this.loop());
  }

  tap(q: Pt): boolean {
    if (this.cv.hit(q, 9) < 0) return false;
    sfx.whoosh();
    this.loop();
    this.cv.boost = 1.8;
    this.cv.started = true;
    const c = this.cv.cars[0];
    starBurst(this.ctx.stage.particles, c.x, c.y, [P.yellow, P.white, P.orange], 14, 30);
    return true;
  }
}
