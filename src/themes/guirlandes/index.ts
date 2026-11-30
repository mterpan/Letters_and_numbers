/**
 * GUIRLANDES theme (shape: cups). Front view of a garden party.
 *  decor     : sky, bushes and flowers, a wooden post at the top of every cup.
 *  transform : the cups become a garland string hung between the posts (in tracing direction);
 *              colourful pennants pop along it and start swinging; a paper lantern hangs at the
 *              bottom of every cup.
 *  reward    : a little bird slides along the garland exactly as traced, chirping on every post,
 *              and every lantern it passes lights up with a note going up the scale. At the end
 *              evening falls, all the lights glow, fireflies come out, then the finale.
 *  taps      : pennants swing and ding; lanterns change colour; the bird chirps and flutters.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, sun, clouds, hills, ground, flowers, Runner, bounds } from '../side/kit';

const GROUND = 90;
const COLORS = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#f783ac', '#ffa94d', '#b197fc'];

function drawBird(): { g: SVGGElement; wing: SVGElement } {
  const g = s('g');
  g.appendChild(s('ellipse', { cx: 0, cy: 0, rx: 2.6, ry: 2, fill: '#4dabf7' }));
  g.appendChild(s('ellipse', { cx: 0.4, cy: 0.7, rx: 1.6, ry: 1.1, fill: '#e7f5ff' }));
  g.appendChild(s('circle', { cx: 2, cy: -1.4, r: 1.4, fill: '#4dabf7' }));
  g.appendChild(s('circle', { cx: 2.4, cy: -1.7, r: 0.3, fill: P.ink }));
  g.appendChild(s('path', { d: 'M3.2 -1.4 L4.4 -1 L3.2 -0.8 Z', fill: '#ffa94d' }));
  g.appendChild(s('path', { d: 'M-2.4 -0.4 L-4.2 -1.4 L-3.8 0.4 Z', fill: '#1c7ed6' }));
  const wing = s('path', { d: 'M-0.6 -0.6 Q-2.2 -3 -2.8 -0.6 Z', fill: '#1c7ed6' });
  g.appendChild(wing);
  g.appendChild(s('path', { d: 'M-0.4 1.8 L-0.4 2.8 M0.8 1.8 L0.8 2.8', stroke: '#ffa94d', 'stroke-width': 0.35 }));
  return { g, wing };
}

interface Flag {
  g: SVGGElement;
  x: number;
  y: number;
  a: number;
  swing: number;
  ph: number;
}
interface Lantern {
  g: SVGGElement;
  glow: SVGElement;
  body: SVGElement;
  x: number;
  y: number;
  sp: number;
  lit: boolean;
  col: number;
}
interface Scene {
  posts: Pt[];
  flags: Flag[];
  lanterns: Lantern[];
  tops: number[];
}
const scenes = new WeakMap<ThemeCtx, Scene>();

/** arc lengths of the cup tops (where the posts stand) */
function topsOf(ctx: ThemeCtx): number[] {
  const p = ctx.strokes[0];
  const out = [0];
  const ys = p.pts.map((q) => q.y);
  for (let i = 4; i < ys.length - 4; i++) if (ys[i] <= ys[i - 1] && ys[i] <= ys[i + 1] && ys[i] < ys[0] + 1 && i * p.step - out[out.length - 1] > 10) out.push(i * p.step);
  out.push(p.length);
  return out;
}

export const guirlandesTheme: ThemeModule = {
  id: 'guirlandes',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(214,51,108,0.3)' },
  ink: '#d6336c',

  decor(ctx) {
    const b = sky(ctx, [[0, '#91d5ff'], [0.6, '#d8f0ff'], [1, '#fff4e6']]);
    sun(ctx, Math.min(b.R - 28, 88), Math.max(b.T + 30, 4), 7);
    clouds(ctx, b.T + 24, 14);
    hills(ctx, GROUND - 10, '#c0eb75', 6, 80);
    ground(ctx, GROUND, '#94d82d', '#74b816');
    const g = ctx.stage.layers.ground;
    // bushes along the back
    for (let x = b.L; x < b.R; x += ctx.rand.range(10, 18)) {
      const r = ctx.rand.range(3, 5);
      g.appendChild(s('circle', { cx: x, cy: GROUND - r * 0.5, r, fill: '#5c940d' }));
      g.appendChild(s('circle', { cx: x + r * 0.7, cy: GROUND - r * 0.3, r: r * 0.8, fill: '#74b816' }));
    }
    flowers(ctx, GROUND, Math.round((b.R - b.L) / 10));
    // a post at the top of every cup
    const p = ctx.strokes[0];
    const tops = topsOf(ctx);
    const posts = tops.map((sp) => pointAt(p, sp));
    for (const q of posts) {
      g.appendChild(s('rect', { x: q.x - 1.1, y: q.y - 2, width: 2.2, height: GROUND - q.y + 2, rx: 0.6, fill: '#c08552' }));
      g.appendChild(s('rect', { x: q.x - 0.4, y: q.y - 2, width: 0.6, height: GROUND - q.y + 2, fill: '#dda15e', opacity: 0.7 }));
      g.appendChild(s('circle', { cx: q.x, cy: q.y - 2.2, r: 1.5, fill: '#9c6644' }));
    }
    scenes.set(ctx, { posts, flags: [], lanterns: [], tops });
  },

  demoActor() {
    const g = s('g');
    g.appendChild(drawBird().g);
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const rope = s('path', { d: p.d, fill: 'none', stroke: '#868e96', 'stroke-width': 0.6, 'stroke-linecap': 'round' });
    ctx.stage.layers.track.appendChild(rope);
    const rev = prepReveal(rope, p.length);
    // pennants every few units, lanterns at the bottom of each cup
    const flagAt: number[] = [];
    for (let sp = 3; sp < p.length - 2; sp += 4.6) flagAt.push(sp);
    const bottoms: number[] = [];
    for (let i = 0; i < sc.tops.length - 1; i++) bottoms.push((sc.tops[i] + sc.tops[i + 1]) / 2);
    let fi = 0;
    let li = 0;
    await sweepStrokes(
      ctx,
      1.8,
      (i, front, k) => {
        rev(front);
        fadeInk(ctx, i, k);
        while (fi < flagAt.length && flagAt[fi] <= front) {
          const sp = flagAt[fi];
          const q = pointAt(p, sp);
          const a = deg(angleAt(p, sp, 1));
          const fg = s('g');
          const col = COLORS[fi % COLORS.length];
          fg.appendChild(s('path', { d: 'M-1.6 0 L1.6 0 L0 4.2 Z', fill: col }));
          fg.appendChild(s('path', { d: 'M-1.6 0 L0 0 L0 4.2 Z', fill: 'rgba(255,255,255,0.25)' }));
          ctx.stage.layers.track.appendChild(fg);
          const flag: Flag = { g: fg, x: q.x, y: q.y, a, swing: 1, ph: fi * 0.7 };
          sc.flags.push(flag);
          void ctx.scope.tween(0.3, (t) => place(fg, q.x, q.y, a, Math.max(0.01, t)), easeOutBack);
          fi++;
        }
        while (li < bottoms.length && bottoms[li] <= front) {
          const q = pointAt(p, bottoms[li]);
          const lg = s('g');
          const glow = s('circle', { r: 7, fill: '#fff3bf', opacity: 0 });
          lg.appendChild(glow);
          lg.appendChild(s('path', { d: 'M0 0 V2', stroke: '#868e96', 'stroke-width': 0.4 }));
          const col = li % COLORS.length;
          const body = s('ellipse', { cx: 0, cy: 5, rx: 3, ry: 3.4, fill: COLORS[col], opacity: 0.75 });
          lg.appendChild(body);
          for (const dx of [-1.6, 0, 1.6]) lg.appendChild(s('path', { d: `M${dx * 0.7} 1.8 Q${dx * 1.4} 5 ${dx * 0.7} 8.2`, fill: 'none', stroke: 'rgba(0,0,0,0.12)', 'stroke-width': 0.3 }));
          lg.appendChild(s('rect', { x: -1.4, y: 1.4, width: 2.8, height: 0.9, rx: 0.3, fill: '#495057' }));
          lg.appendChild(s('rect', { x: -1.2, y: 7.9, width: 2.4, height: 0.8, rx: 0.3, fill: '#495057' }));
          ctx.stage.layers.track.appendChild(lg);
          sc.lanterns.push({ g: lg, glow, body, x: q.x, y: q.y, sp: bottoms[li], lit: false, col });
          void ctx.scope.tween(0.4, (t) => place(lg, q.x, q.y, 0, Math.max(0.01, t)), easeOutBack);
          sfx.pop(1 + li * 0.1);
          li++;
        }
      },
      () => sfx.sparkle(),
    );
  },

  reward(ctx) {
    return new GuirlandesReward(ctx, scenes.get(ctx)!);
  },
};

class GuirlandesReward implements RewardRun {
  private runner: Runner;
  private bird = drawBird();
  private birdPos: Pt = { x: 0, y: 0 };
  private nextLantern = 0;
  private nextTop = 1;
  private pause = 0;
  private partied = false;
  private dusk: SVGRectElement;
  private flies: Array<{ x: number; y: number; ph: number; el: SVGElement }> = [];
  private flutter = 0;

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.bird.g);
    const b = bounds(ctx);
    this.dusk = s('rect', { x: b.L, y: b.T, width: b.R - b.L, height: b.B - b.T, fill: '#3b2f6b', opacity: 0 });
    ctx.stage.layers.ground.appendChild(this.dusk);
    this.runner = new Runner(ctx, 50, 3, 100);
    this.runner.speedAt = () => (this.pause > 0 ? 0 : 1);
    this.pause = 0.6;
    ctx.scope.later(0.3, () => sfx.chirp());
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private light(l: Lantern, n: number) {
    l.lit = true;
    l.body.setAttribute('opacity', '1');
    void this.ctx.scope.tween(0.4, (k) => l.glow.setAttribute('opacity', String(0.55 * k)));
    sfx.xylo(n);
    starBurst(this.ctx.stage.particles, l.x, l.y + 5, [P.yellowLight, P.white, COLORS[l.col]], 8, 16);
  }

  private update(dt: number, t: number) {
    const sc = this.sc;
    this.pause = Math.max(0, this.pause - dt);
    this.flutter = Math.max(0, this.flutter - dt);
    const st = this.runner.update(dt);
    if (st.stroke < 0) {
      this.nextLantern = 0;
      this.nextTop = 1;
    }
    if (st.stroke === 0) {
      const l = sc.lanterns[this.nextLantern];
      if (l && st.local >= l.sp) {
        if (!l.lit) this.light(l, this.nextLantern);
        else sfx.xylo(this.nextLantern);
        this.nextLantern++;
      }
      const top = sc.tops[this.nextTop];
      if (top !== undefined && st.local >= top - 0.5) {
        this.nextTop++;
        this.pause = 0.35;
        sfx.chirp();
        if (this.nextTop >= sc.tops.length && !this.partied) this.finale();
      }
    }
    const hop = this.flutter > 0 ? Math.sin((this.flutter / 0.5) * Math.PI) * 3 : 0;
    this.birdPos = { x: st.x, y: st.y - 2.4 - hop };
    place(this.bird.g, this.birdPos.x, this.birdPos.y, Math.max(-30, Math.min(30, deg(st.a) * 0.5)), Math.max(0.01, st.scale) * 1.3);
    this.bird.wing.setAttribute('transform', `rotate(${this.pause > 0 && this.flutter <= 0 ? 0 : Math.sin(t * 30) * 25} -0.6 -0.6)`);
    // pennants swing in the breeze (more when the bird has just passed)
    for (const f of sc.flags) {
      const near = Math.abs(f.x - st.x) < 4 && Math.abs(f.y - st.y) < 4;
      if (near) f.swing = Math.min(3, f.swing + dt * 12);
      f.swing = Math.max(1, f.swing - dt * 1.5);
      place(f.g, f.x, f.y, f.a + Math.sin(t * 3 + f.ph) * 8 * f.swing);
    }
    for (const l of sc.lanterns) place(l.g, l.x, l.y, Math.sin(t * 1.6 + l.x) * 6);
    for (const f of this.flies) {
      f.el.setAttribute('cx', String(f.x + Math.sin(t * 0.8 + f.ph) * 4));
      f.el.setAttribute('cy', String(f.y + Math.sin(t * 1.1 + f.ph * 2) * 3));
      f.el.setAttribute('opacity', String(0.3 + Math.abs(Math.sin(t * 2 + f.ph)) * 0.7));
    }
  }

  private finale() {
    this.partied = true;
    const ctx = this.ctx;
    void ctx.scope.tween(1.5, (k) => this.dusk.setAttribute('opacity', String(0.35 * k)));
    this.sc.lanterns.forEach((l, i) => ctx.scope.later(0.2 + i * 0.12, () => !l.lit && this.light(l, i)));
    const b = bounds(ctx, 0);
    for (let i = 0; i < 18; i++) {
      const el = s('circle', { r: 0.6, fill: '#fff3bf', opacity: 0 });
      ctx.stage.layers.sky.appendChild(el);
      this.flies.push({ x: ctx.rand.range(b.L, b.R), y: ctx.rand.range(40, GROUND - 2), ph: Math.random() * 6, el });
    }
    ctx.scope.later(0.8, () => celebrate(ctx, { colors: COLORS }));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (Math.hypot(q.x - this.birdPos.x, q.y - this.birdPos.y) < 5) {
      sfx.chirp();
      this.flutter = 0.5;
      return true;
    }
    for (const l of this.sc.lanterns) {
      if (Math.hypot(q.x - l.x, q.y - (l.y + 5)) < 5) {
        l.col = (l.col + 1) % COLORS.length;
        l.body.setAttribute('fill', COLORS[l.col]);
        if (!l.lit) this.light(l, l.col);
        else sfx.ding(1 + l.col * 0.1);
        return true;
      }
    }
    let hit = false;
    for (const f of this.sc.flags) {
      if (Math.hypot(q.x - f.x, q.y - (f.y + 2)) < 6) {
        f.swing = 3;
        hit = true;
      }
    }
    if (hit) {
      sfx.ding(1.2 + Math.random() * 0.3);
      starBurst(ctx.stage.particles, q.x, q.y, COLORS, 6, 14);
    }
    return hit;
  }
}
