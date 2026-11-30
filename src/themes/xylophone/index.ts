/**
 * XYLOPHONE theme (X) — a music room.
 *  transform : rainbow xylophone bars are laid across each stroke in tracing order; every bar
 *              plays its note as it appears — the letter becomes a rising scale.
 *  reward    : two mallets hop from bar to bar along the tracing; each bar they hit lights up and
 *              rings, so tracing order turns into a melody.
 *  taps      : a mallet plays a quick arpeggio; drums thump; music notes float up.
 *  finale    : fireworks and a glissando over every bar.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { musicScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const BAR_GAP = 5;
const RAINBOW = [P.red, P.orange, P.yellow, P.teal, P.blue, P.purple, P.pink];

interface Bar {
  s: number;
  el: SVGGElement;
  face: SVGElement;
  x: number;
  y: number;
  a: number;
  shown: boolean;
  note: number;
}

let barsByStroke: Bar[][] = [];

function drawMallet(head: string): Vehicle {
  const g = s('g');
  const body = s('g');
  body.appendChild(s('rect', { x: -6, y: -0.35, width: 6, height: 0.7, rx: 0.35, fill: P.wood }));
  body.appendChild(s('circle', { r: 1.8, fill: head }));
  body.appendChild(s('circle', { cx: -0.5, cy: -0.5, r: 0.6, fill: P.white, opacity: 0.6 }));
  g.appendChild(body);
  const shadow = s('g');
  shadow.appendChild(s('circle', { r: 1.8, fill: P.shadow }));
  shadow.appendChild(s('rect', { x: -6, y: -0.35, width: 6, height: 0.7, fill: P.shadow }));
  return { g, body, shadow, length: BAR_GAP, bogie: 0.5, gapBefore: BAR_GAP };
}

export const xylophoneTheme: ThemeModule = {
  id: 'xylophone',
  ghost: { fill: 'rgba(255,255,255,0.75)', edge: 'rgba(180,140,80,0.4)' },
  ink: '#a78bfa',

  decor(ctx) {
    musicScenery(ctx);
  },

  demoActor() {
    const m = drawMallet(P.red);
    const g = s('g');
    g.appendChild(m.g);
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    barsByStroke = [];
    let note = 0;
    const frames = ctx.strokes.map((p) => buildFrame(ctx, p, () => note++));
    await sweepStrokes(
      ctx,
      1.4,
      (i, front, k) => {
        const f = frames[i];
        f.reveal.forEach((r) => r(front));
        for (const b of barsByStroke[i]) {
          if (b.shown || b.s > front) continue;
          b.shown = true;
          b.el.style.visibility = '';
          void ctx.scope.tween(0.3, (q) => b.el.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${b.a}) scale(${Math.max(0.01, q)})`), easeOutBack);
          sfx.xylo(b.note);
        }
        fadeInk(ctx, i, k);
      },
      (i) => {
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, RAINBOW, 10, 20);
      },
    );
  },

  reward(ctx) {
    return new XyloReward(ctx);
  },
};

function buildFrame(ctx: ThemeCtx, path: SampledPath, nextNote: () => number) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (d: string, stroke: string, w: number) => {
    const el = s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  // wooden frame: two rails the bars rest on
  const reveal = [mk(path.d, P.shadow, 12.6), mk(path.d, P.woodDark, 11.6), mk(path.d, '#c9945f', 7.6)];
  const bars: Bar[] = [];
  for (let sp = 0; sp <= L + 0.01; sp += BAR_GAP) {
    const c = pointAt(path, Math.min(sp, L));
    const a = angleAt(path, Math.min(sp, L), 1);
    const n = nextNote();
    const col = RAINBOW[n % RAINBOW.length];
    const el = s('g');
    const len = 10.4 - (n % 7) * 0.5;
    el.appendChild(s('rect', { x: -1.7, y: -len / 2 + 0.5, width: 3.4, height: len, rx: 0.7, fill: P.shadow }));
    const face = s('rect', { x: -1.7, y: -len / 2, width: 3.4, height: len, rx: 0.7, fill: col });
    el.appendChild(face);
    el.appendChild(s('rect', { x: -1.2, y: -len / 2 + 0.6, width: 0.8, height: len - 1.2, rx: 0.4, fill: P.white, opacity: 0.4 }));
    for (const y of [-len / 2 + 1.2, len / 2 - 1.2]) el.appendChild(s('circle', { cx: 0.4, cy: y, r: 0.35, fill: P.steel }));
    el.style.visibility = 'hidden';
    g.appendChild(el);
    bars.push({ s: sp, el, face, x: c.x, y: c.y, a: deg(a), shown: false, note: n });
  }
  barsByStroke.push(bars);
  return { reveal };
}

class XyloReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private mallets: Vehicle[];
  private finaleDone = false;
  private lastPh = [0, 0];
  private bonus = [0, 0];

  constructor(private ctx: ThemeCtx) {
    this.mallets = [drawMallet(P.red), drawMallet(P.blue)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, this.mallets, { vmax: Math.max(26, Math.min(38, strokeLen / 5)), turnSlow: 0, sway: 0, pause: 14 });
    this.cv.onPortal = (c, i, appearing) => portalSparkle(ctx, c, i, appearing);
    this.portals = new Portals(ctx, this.cv);
    ctx.scope.later(0.35, () => (this.cv.started = true));
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  /** Bar under vehicle i (the one it just landed on), if any. */
  private barUnder(i: number): Bar | null {
    const loc = this.cv.strokeLocal(i);
    if (!loc) return null;
    return barsByStroke[loc.stroke]?.[Math.round(loc.s / BAR_GAP)] ?? null;
  }

  private ring(b: Bar) {
    sfx.xylo(b.note);
    b.face.animate([{ fill: P.white }, { fill: RAINBOW[b.note % RAINBOW.length] }] as Keyframe[], { duration: 300 });
    b.el.animate([{ transform: `translate(${b.x}px, ${b.y}px) rotate(${b.a}deg) scale(1.15)` }, { transform: `translate(${b.x}px, ${b.y}px) rotate(${b.a}deg) scale(1)` }], { duration: 250 });
    this.ctx.stage.particles.emit({ x: b.x, y: b.y, size: 1, sizeEnd: 5, maxLife: 0.35, color: P.white, alpha: 0.6, shape: 'circle' });
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.cars.forEach((c, i) => {
      const loc = cv.strokeLocal(i);
      const ph = loc ? (loc.s % BAR_GAP) / BAR_GAP : 0;
      c.hop = Math.sin(Math.PI * ph) * 0.7 + this.bonus[i];
      if (loc && ph < this.lastPh[i] && c.scale > 0.5) {
        const b = this.barUnder(i);
        if (b) this.ring(b);
      }
      this.lastPh[i] = ph;
    });
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.8;
    celebrate(this.ctx, { colors: RAINBOW, confetti: 'star' });
    // glissando over every bar, in tracing order
    const all = barsByStroke.flat();
    all.forEach((b, k) => this.ctx.scope.later(0.4 + k * 0.05, () => this.ring(b)));
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 6);
    if (i < 0) return false;
    [0, 2, 4, 7].forEach((n, k) => this.ctx.scope.later(k * 0.08, () => sfx.xylo(n + i * 2)));
    void this.ctx.scope.tween(0.5, (k) => (this.bonus[i] = Math.sin(k * Math.PI) * 1), (k) => k);
    this.cv.started = true;
    return true;
  }
}
