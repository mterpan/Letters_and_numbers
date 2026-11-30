/**
 * PLUIE theme (shape: vertical lines). Front view.
 *  decor     : soft blue-grey sky, a little cloud above each line, hills and a meadow.
 *  transform : each line becomes a stream of rain falling from its cloud (top to bottom, in
 *              tracing order); a puddle forms at the bottom.
 *  reward    : a smiling raindrop falls down each line in turn, faster and faster, splashes into
 *              the puddle and bounces out of it; then the next cloud lets the next drop go. At the
 *              end the rain stops, the sun comes out, a rainbow arcs over and flowers open.
 *  taps      : clouds shake and pour; puddles splash; the drop says "boing".
 */
import { P } from '../../theme';
import { s, place } from '../../fx/svg';
import { type Pt, pointAt } from '../../engine/geometry';
import { easeOutBack, easeOutCubic } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, sideCloud, hills, ground, flowers, splash, Runner, bounds } from '../side/kit';

const GROUND = 92;

function drawDrop(): SVGGElement {
  const g = s('g');
  g.appendChild(s('path', { d: 'M0 -4.6 Q3.4 -0.4 3.2 1.4 A3.2 3.2 0 0 1 -3.2 1.4 Q-3.4 -0.4 0 -4.6 Z', fill: '#4dabf7', stroke: '#1c7ed6', 'stroke-width': 0.4 }));
  g.appendChild(s('ellipse', { cx: -1.2, cy: -0.4, rx: 0.6, ry: 1.2, fill: P.white, opacity: 0.7 }));
  g.appendChild(s('circle', { cx: -1, cy: 1.2, r: 0.35, fill: P.ink }));
  g.appendChild(s('circle', { cx: 1, cy: 1.2, r: 0.35, fill: P.ink }));
  g.appendChild(s('path', { d: 'M-0.8 2.4 Q0 3.1 0.8 2.4', fill: 'none', stroke: P.ink, 'stroke-width': 0.3, 'stroke-linecap': 'round' }));
  return g;
}

interface Scene {
  clouds: Array<{ g: SVGGElement; x: number; y: number }>;
  puddles: Array<{ g: SVGGElement; x: number; y: number }>;
  rains: SVGElement[];
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const pluieTheme: ThemeModule = {
  id: 'pluie',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(28,126,214,0.3)' },
  ink: '#1c7ed6',

  decor(ctx) {
    const b = sky(ctx, [[0, '#a5c8e4'], [0.6, '#d0e6f5'], [1, '#eef6e8']]);
    hills(ctx, GROUND - 8, '#b2dfa0', 5, 70, 4);
    ground(ctx, GROUND, '#8fd17a', '#6fbf5f');
    flowers(ctx, GROUND, Math.round((b.R - b.L) / 12));
    // a cloud above each line, ready to rain
    const sc: Scene = { clouds: [], puddles: [], rains: [] };
    for (const p of ctx.strokes) {
      const top = p.pts[0];
      const g = s('g');
      g.appendChild(sideCloud(1.05, '#f1f5f9'));
      g.appendChild(s('ellipse', { cx: 0, cy: 1.8, rx: 7.5, ry: 1.2, fill: '#cfd9e3' }));
      ctx.stage.layers.sky.appendChild(g);
      const c = { g, x: top.x, y: top.y - 10 };
      place(g, c.x, c.y);
      sc.clouds.push(c);
      // the puddle at the foot of the line (grows during the transform)
      const end = p.pts[p.pts.length - 1];
      const pg = s('g', { opacity: 0 });
      pg.appendChild(s('ellipse', { rx: 7, ry: 1.8, fill: '#4dabf7' }));
      pg.appendChild(s('ellipse', { rx: 5, ry: 1, fill: '#a5d8ff', cy: -0.3 }));
      ctx.stage.layers.track.appendChild(pg);
      sc.puddles.push({ g: pg, x: end.x, y: Math.max(end.y + 6, GROUND + 1.5) });
      place(pg, end.x, Math.max(end.y + 6, GROUND + 1.5), 0, 0.01);
    }
    // gentle cloud bobbing
    ctx.scope.add((_dt, t) => sc.clouds.forEach((c, i) => place(c.g, c.x + Math.sin(t * 0.7 + i) * 0.6, c.y + Math.sin(t * 1.3 + i * 2) * 0.4)));
    scenes.set(ctx, sc);
  },

  demoActor() {
    const g = s('g');
    const d = drawDrop();
    d.setAttribute('transform', 'rotate(-90)');
    g.appendChild(d);
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    // each line becomes falling rain: a pale column with drops sliding down it
    const reveals = ctx.strokes.map((p) => {
      const col = s('path', { d: p.d, stroke: 'rgba(165,216,255,0.55)', 'stroke-width': 6, 'stroke-linecap': 'round', fill: 'none' });
      const rain = s('path', { d: p.d, stroke: '#4dabf7', 'stroke-width': 1.1, 'stroke-linecap': 'round', fill: 'none', 'stroke-dasharray': '2.2 7', class: 'flow' });
      const rain2 = s('path', { d: p.d, stroke: '#74c0fc', 'stroke-width': 0.8, 'stroke-linecap': 'round', fill: 'none', 'stroke-dasharray': '1.6 5.6', class: 'flow', transform: 'translate(2 0)', style: 'animation-delay:-0.5s' });
      const rain3 = s('path', { d: p.d, stroke: '#74c0fc', 'stroke-width': 0.8, 'stroke-linecap': 'round', fill: 'none', 'stroke-dasharray': '1.6 6.2', class: 'flow', transform: 'translate(-2 0)', style: 'animation-delay:-1s' });
      ctx.stage.layers.track.append(col, rain, rain2, rain3);
      sc.rains.push(col, rain, rain2, rain3);
      return [prepReveal(col, p.length), (front: number) => [rain, rain2, rain3].forEach((r) => r.setAttribute('opacity', front > 1 ? '1' : '0'))];
    });
    await sweepStrokes(
      ctx,
      1.5,
      (i, front, k) => {
        reveals[i].forEach((f) => f(front));
        fadeInk(ctx, i, k);
        const q = pointAt(ctx.strokes[i], front);
        ctx.stage.particles.emit({ x: q.x + (Math.random() - 0.5) * 3, y: q.y, vy: 30, size: 0.5, sizeEnd: 0.2, maxLife: 0.3, color: '#74c0fc', shape: 'drop' });
        const pd = sc.puddles[i];
        pd.g.setAttribute('opacity', '1');
        place(pd.g, pd.x, pd.y, 0, Math.max(0.01, k));
      },
      (i) => {
        sfx.splash(0.5);
        splash(ctx, sc.puddles[i], 0.6, ['#a5d8ff', P.white]);
      },
    );
  },

  reward(ctx) {
    return new PluieReward(ctx, scenes.get(ctx)!);
  },
};

class PluieReward implements RewardRun {
  private runner: Runner;
  private drop = drawDrop();
  private bounce: { t: number; x: number; y: number } | null = null;
  private finaleDone = false;
  private dropPos: Pt = { x: 0, y: 0 };

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.drop);
    this.runner = new Runner(ctx, 46, 3, 60);
    // gravity: slow at the cloud, faster and faster down the line
    this.runner.speedAt = (st) => (st.stroke < 0 ? 1.4 : 0.35 + (st.local / ctx.strokes[st.stroke].length) * 1.3);
    this.runner.onStrokeStart = (i) => {
      const c = sc.clouds[i];
      c.g.animate([{ transform: `translate(${c.x}px, ${c.y}px) scale(1)` }, { transform: `translate(${c.x}px, ${c.y}px) scale(1.12, 0.9)` }, { transform: `translate(${c.x}px, ${c.y}px) scale(1)` }], { duration: 350 });
      sfx.pop(1.4);
    };
    this.runner.onStrokeEnd = (i) => {
      const pd = sc.puddles[i];
      sfx.splash(0.8);
      splash(ctx, { x: pd.x, y: pd.y - 0.5 }, 1, ['#74c0fc', '#a5d8ff', P.white]);
      this.ripple(pd);
      this.bounce = { t: 0, x: pd.x, y: pd.y - 2 };
      ctx.scope.later(0.15, () => sfx.boing());
      if (i === ctx.strokes.length - 1 && !this.finaleDone) ctx.scope.later(0.6, () => this.finale());
    };
    ctx.scope.later(0.5, () => (this.runner.v = 6));
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private ripple(pd: { x: number; y: number }) {
    const r = s('ellipse', { cx: pd.x, cy: pd.y, rx: 1, ry: 0.3, fill: 'none', stroke: P.white, 'stroke-width': 0.4 });
    this.ctx.stage.layers.track.appendChild(r);
    void this.ctx.scope.tween(0.8, (k) => {
      r.setAttribute('rx', String(1 + k * 8));
      r.setAttribute('ry', String(0.3 + k * 1.8));
      r.setAttribute('opacity', String(1 - k));
    }).then(() => r.remove());
  }

  private update(dt: number, t: number) {
    const st = this.runner.update(dt);
    let x = st.x;
    let y = st.y;
    let sc = st.scale;
    // after a splash the drop bounces out of the puddle for a moment
    if (this.bounce) {
      this.bounce.t += dt;
      const k = this.bounce.t / 0.7;
      if (k >= 1) this.bounce = null;
      else {
        x = this.bounce.x + k * 4;
        y = this.bounce.y - Math.sin(k * Math.PI) * 9;
        sc = 1 - k * 0.6;
      }
    }
    const squash = st.stroke >= 0 && !this.bounce ? 1 + Math.min(0.25, this.runner.v / 160) : 1;
    this.dropPos = { x, y };
    place(this.drop, x, y, Math.sin(t * 8) * 4, Math.max(0.01, sc) / squash, Math.max(0.01, sc) * squash);
    // drizzle from the clouds while it rains
    if (!this.finaleDone && Math.random() < dt * 14) {
      const c = this.sc.clouds[Math.floor(Math.random() * this.sc.clouds.length)];
      this.ctx.stage.particles.emit({ x: c.x + (Math.random() - 0.5) * 12, y: c.y + 3, vy: 40, size: 0.45, sizeEnd: 0.3, maxLife: 0.9, color: '#74c0fc', alpha: 0.8, shape: 'drop', front: false });
    }
  }

  private finale() {
    this.finaleDone = true;
    const ctx = this.ctx;
    const b = bounds(ctx, 0);
    // the rain stops
    void ctx.scope.tween(0.8, (k) => this.sc.rains.forEach((r) => r.setAttribute('opacity', String(1 - k))));
    // the clouds drift apart and the sun comes out from behind
    const sunG = s('g');
    const rays = s('g', { class: 'spin' });
    for (let i = 0; i < 12; i++) rays.appendChild(s('path', { d: 'M0 -9.6 L1.1 -12.6 L-1.1 -12.6 Z', fill: '#ffd43b', transform: `rotate(${i * 30})` }));
    sunG.append(rays, s('circle', { r: 8, fill: '#ffe066' }), s('circle', { r: 6.2, fill: '#fff3bf' }));
    sunG.append(s('circle', { cx: -2.4, cy: -1, r: 0.7, fill: P.ink }), s('circle', { cx: 2.4, cy: -1, r: 0.7, fill: P.ink }), s('path', { d: 'M-2.6 1.8 Q0 4 2.6 1.8', fill: 'none', stroke: P.ink, 'stroke-width': 0.55, 'stroke-linecap': 'round' }));
    ctx.stage.layers.ground.appendChild(sunG);
    const sx = 50;
    const sy = Math.max(b.T + 22, -14);
    void ctx.scope.tween(1.2, (k) => place(sunG, sx, sy + (1 - k) * 18, 0, 0.4 + k * 0.6), easeOutBack);
    this.sc.clouds.forEach((c, i) => {
      const x0 = c.x;
      const dir = c.x < 50 ? -1 : c.x > 50 ? 1 : i % 2 ? 1 : -1;
      void ctx.scope.tween(1.4, (k) => (c.x = x0 + dir * k * 22), easeOutCubic);
    });
    // a rainbow over the whole scene
    const rb = s('g', { opacity: 0.85 });
    const colors = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'];
    const R0 = 52;
    const els = colors.map((c, i) => {
      const r = R0 - i * 2.6;
      const el = s('path', { d: `M${50 - r} ${GROUND} A${r} ${r} 0 0 1 ${50 + r} ${GROUND}`, fill: 'none', stroke: c, 'stroke-width': 2.7 });
      rb.appendChild(el);
      return prepReveal(el as unknown as SVGGeometryElement, Math.PI * r);
    });
    ctx.stage.layers.ground.insertBefore(rb, ctx.stage.layers.ground.children[3] ?? null);
    void ctx.scope.tween(1.6, (k) => els.forEach((f, i) => f(Math.PI * (R0 - i * 2.6) * k)), easeOutCubic);
    sfx.sparkle();
    // flowers open around the puddles
    this.sc.puddles.forEach((pd, i) =>
      [-9, -5, 5, 9].forEach((dx, n) =>
        ctx.scope.later(0.4 + i * 0.25 + n * 0.08, () => {
          const f = s('g');
          const col = [P.pink, P.yellow, '#b197fc', '#ff8787'][n];
          f.appendChild(s('path', { d: 'M0 0 V-4', stroke: '#2f9e44', 'stroke-width': 0.5 }));
          for (let k = 0; k < 5; k++) f.appendChild(s('circle', { cx: Math.cos((k * 2 * Math.PI) / 5) * 1.1, cy: -4.4 + Math.sin((k * 2 * Math.PI) / 5) * 1.1, r: 0.85, fill: col }));
          f.appendChild(s('circle', { cx: 0, cy: -4.4, r: 0.6, fill: '#ffd43b' }));
          ctx.stage.layers.actors.appendChild(f);
          void ctx.scope.tween(0.4, (k) => place(f, pd.x + dx, pd.y + 1, 0, Math.max(0.01, k)), easeOutBack);
          sfx.pop(1.2 + n * 0.1);
        }),
      ),
    );
    ctx.scope.later(0.9, () => celebrate(ctx, { colors: ['#4dabf7', '#74c0fc', P.yellow, P.pink, '#69db7c', P.white], confetti: 'drop' }));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (Math.hypot(q.x - this.dropPos.x, q.y - this.dropPos.y) < 6) {
      sfx.boing();
      starBurst(ctx.stage.particles, this.dropPos.x, this.dropPos.y, ['#74c0fc', P.white], 8, 18);
      this.runner.v *= 1.6;
      return true;
    }
    for (const c of this.sc.clouds) {
      if (Math.abs(q.x - c.x) < 10 && Math.abs(q.y - c.y) < 6) {
        c.g.animate([{ opacity: 1 }, { opacity: 0.7 }, { opacity: 1 }], { duration: 300 });
        sfx.splash(0.4);
        ctx.stage.particles.burst(24, () => ({ x: c.x + (Math.random() - 0.5) * 14, y: c.y + 3, vy: 30 + Math.random() * 20, size: 0.55, sizeEnd: 0.3, maxLife: 1, color: '#4dabf7', shape: 'drop' }));
        return true;
      }
    }
    for (const pd of this.sc.puddles) {
      if (Math.abs(q.x - pd.x) < 9 && Math.abs(q.y - pd.y) < 5) {
        sfx.splash(0.9);
        splash(ctx, pd, 1.2, ['#74c0fc', '#a5d8ff', P.white]);
        this.ripple(pd);
        return true;
      }
    }
    return false;
  }
}
