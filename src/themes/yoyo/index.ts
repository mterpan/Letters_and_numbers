/**
 * YOYO theme (Y) — a playroom.
 *  transform : a soft play-mat ribbon is rolled out along each stroke in tracing order, dotted
 *              with little stars.
 *  reward    : a yoyo rolls along the tracing, spinning, and its string unrolls behind it from
 *              the start dot — the string draws the letter exactly as the child did. At the end
 *              of each stroke the string fades and the yoyo pops out of the next red dot.
 *  taps      : the yoyo spins super fast and bounces ("walk the dog"); the beach ball spins.
 *  finale    : fireworks and confetti.
 */
import { P } from '../../theme';
import { s } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { playroomScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle, starPath } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

interface YoyoParts extends Vehicle {
  disc: SVGGElement;
}

function drawYoyo(c1: string, c2: string): YoyoParts {
  const g = s('g');
  const body = s('g');
  body.appendChild(s('circle', { r: 3.4, fill: c1 }));
  const disc = s('g');
  for (let k = 0; k < 4; k++) disc.appendChild(s('path', { d: 'M0 0 L3.2 -1 A3.4 3.4 0 0 1 3.2 1 Z', fill: c2, transform: `rotate(${k * 90})` }));
  body.appendChild(disc);
  body.appendChild(s('circle', { r: 1.2, fill: P.white }));
  body.appendChild(s('circle', { r: 0.5, fill: c1 }));
  body.appendChild(s('ellipse', { cx: -1.4, cy: -1.6, rx: 1, ry: 0.5, fill: P.white, opacity: 0.5 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('circle', { r: 3.4, fill: P.shadow }));
  return { g, body, shadow, length: 7, bogie: 1, disc };
}

export const yoyoTheme: ThemeModule = {
  id: 'yoyo',
  ghost: { fill: 'rgba(255,255,255,0.65)', edge: 'rgba(140,100,50,0.4)' },
  ink: '#ffffff',

  decor(ctx) {
    playroomScenery(ctx);
  },

  demoActor() {
    const y = drawYoyo(P.red, P.yellow);
    const g = s('g');
    g.appendChild(y.g);
    y.g.setAttribute('transform', 'scale(0.8)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const mats = ctx.strokes.map((p) => buildMat(ctx, p));
    let n = 0;
    await sweepStrokes(
      ctx,
      1.1,
      (i, front, k) => {
        const m = mats[i];
        m.reveal.forEach((f) => f(front));
        for (const st of m.stars) {
          if (st.shown || st.s > front) continue;
          st.shown = true;
          st.el.style.visibility = '';
          void ctx.scope.tween(0.3, (q) => st.el.setAttribute('transform', `translate(${st.x} ${st.y}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (n++ % 2 === 0) sfx.twinkle(n);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.red, P.yellow, P.blue, P.white], 8, 18);
      },
    );
  },

  reward(ctx) {
    return new YoyoReward(ctx);
  },
};

function buildMat(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.shadow, 13), mk(P.blue, 12), mk('#a8d8ff', 10)];
  const stars: Array<{ s: number; el: SVGGElement; x: number; y: number; shown: boolean }> = [];
  let side = 1;
  for (let sp = 3; sp < L - 1; sp += 6) {
    side = -side;
    const c = pointAt(path, sp);
    const a = angleAt(path, sp, 1);
    const el = s('g');
    el.appendChild(s('path', { d: starPath(1.1), fill: P.white, opacity: 0.9 }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    stars.push({ s: sp, el, x: c.x - Math.sin(a) * side * 3.4, y: c.y + Math.cos(a) * side * 3.4, shown: false });
  }
  return { reveal, stars };
}

class YoyoReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private yoyo: YoyoParts;
  private finaleDone = false;
  private spin = 0;
  private spinBoost = 0;
  /** one string per stroke, unrolled behind the yoyo */
  private strings: Array<{ el: SVGPathElement; L: number; front: number; fade: number }> = [];

  constructor(private ctx: ThemeCtx) {
    this.yoyo = drawYoyo(P.red, P.yellow);
    for (const p of ctx.strokes) {
      const el = s('path', { d: p.d, fill: 'none', stroke: P.redDark, 'stroke-width': 0.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      ctx.stage.layers.track.appendChild(el);
      el.setAttribute('pathLength', String(p.length));
      el.style.strokeDasharray = `${p.length} ${p.length + 1}`;
      el.style.strokeDashoffset = String(p.length);
      this.strings.push({ el, L: p.length, front: 0, fade: 1 });
    }
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.yoyo], { vmax: Math.max(40, Math.min(58, strokeLen / 3)), turnSlow: 0.3, sway: 0, pause: 18 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing) sfx.boing();
    };
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => {
      sfx.boing();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    // spinning disc
    this.spinBoost *= Math.exp(-dt * 1.5);
    this.spin = (this.spin + (cv.v * 14 + this.spinBoost) * dt) % 360;
    this.yoyo.disc.setAttribute('transform', `rotate(${this.spin.toFixed(1)})`);
    // the string follows the yoyo on its stroke; the other strings fade away
    const loc = cv.strokeLocal(0);
    this.strings.forEach((st, k) => {
      if (loc && loc.stroke === k) {
        st.front = loc.s;
        st.fade = 1;
      } else {
        st.fade = Math.max(0, st.fade - dt * 1.5);
        if (st.fade === 0) st.front = 0;
      }
      st.el.style.strokeDashoffset = String(Math.max(0, st.L - st.front));
      st.el.setAttribute('opacity', st.fade.toFixed(2));
    });
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.7;
    celebrate(this.ctx, { colors: [P.red, P.yellow, P.blue, P.teal, P.pink] });
    this.spinBoost = 2000;
  }

  tap(q: Pt): boolean {
    if (this.cv.hit(q, 6) < 0) return false;
    sfx.boing();
    sfx.whoosh();
    this.spinBoost = 2500;
    this.cv.jump(0, 1);
    this.cv.boost = 1.6;
    this.cv.started = true;
    return true;
  }
}
