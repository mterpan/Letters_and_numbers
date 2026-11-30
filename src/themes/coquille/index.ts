/**
 * COQUILLE theme (shape: spiral). Front view, down at grass level in the garden.
 *  decor     : tall grass, mushrooms, clover and leaves, a ladybug, morning light.
 *  transform : the spiral becomes a big snail shell, its stripe drawn from the outside in, in tracing
 *              direction, over a glossy shell disc.
 *  reward    : a tiny snail crawls along the stripe exactly as traced, leaving a shiny trail and
 *              getting smaller as it reaches the centre, where it slips in with a "slurp". Then the
 *              shell comes alive: a big snail body slides out underneath, its horns pop out and it
 *              smiles; ladybugs and butterflies come to say hello. Then the finale.
 *  taps      : the big snail pulls its horns in and out; mushrooms boing; the ladybug flies away.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, pointAt } from '../../engine/geometry';
import { easeOutCubic } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, gradient, Runner, bounds } from '../side/kit';

const GROUND = 98;
const C = { x: 46, y: 54 };

function tinySnail(): SVGGElement {
  const g = s('g');
  g.appendChild(s('path', { d: 'M-3.4 1.2 Q-1 -0.4 2.6 0.4 Q3.8 0.6 4 1.6 L-3.6 1.8 Z', fill: '#ffe066' }));
  g.appendChild(s('circle', { cx: -0.8, cy: -1, r: 2.2, fill: '#e8590c' }));
  g.appendChild(s('path', { d: 'M-0.8 -1 m1.2 0 a1.2 1.2 0 1 1 -1.4 -1 a0.6 0.6 0 1 1 0.4 0.6', fill: 'none', stroke: '#ffd8a8', 'stroke-width': 0.4 }));
  g.appendChild(s('path', { d: 'M3 0.4 L3.6 -1.6 M3.6 0.6 L4.6 -1.2', stroke: '#fab005', 'stroke-width': 0.3 }));
  g.appendChild(s('circle', { cx: 3.6, cy: -1.6, r: 0.3, fill: P.ink }));
  g.appendChild(s('circle', { cx: 4.6, cy: -1.2, r: 0.3, fill: P.ink }));
  return g;
}

function mushroom(x: number, y: number, r: number, col: string): SVGGElement {
  const g = s('g', { transform: `translate(${x} ${y})` });
  g.appendChild(s('rect', { x: -r * 0.3, y: -r * 1.2, width: r * 0.6, height: r * 1.2, rx: r * 0.2, fill: '#fff4e6' }));
  g.appendChild(s('path', { d: `M${-r} ${-r * 1.1} Q0 ${-r * 2.4} ${r} ${-r * 1.1} Z`, fill: col }));
  for (const [dx, dy] of [[-0.4, -1.5], [0.35, -1.7], [0.1, -1.3]]) g.appendChild(s('circle', { cx: dx * r, cy: dy * r, r: r * 0.14, fill: P.white }));
  return g;
}

interface Scene {
  mushrooms: Array<{ g: SVGGElement; x: number; y: number; r: number; boing: number }>;
  bug: { g: SVGGElement; x: number; y: number; flying: number };
  shellR: number;
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const coquilleTheme: ThemeModule = {
  id: 'coquille',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(232,89,12,0.3)' },
  ink: '#e8590c',

  decor(ctx) {
    // frame the shell AND the snail's head and foot that will come out at the end
    ctx.stage.setFit([...ctx.strokes.flatMap((p) => p.pts), { x: C.x - 44, y: GROUND + 2 }, { x: C.x + 58, y: GROUND - 34 }]);
    const b = sky(ctx, [[0, '#c5f6fa'], [0.55, '#e3fafc'], [1, '#d3f9d8']]);
    const g = ctx.stage.layers.ground;
    // soft light rays from the top
    for (let i = 0; i < 5; i++) g.appendChild(s('path', { d: `M${b.L + 20 + i * 30} ${b.T} L${b.L + 40 + i * 30} ${b.T} L${b.L + 10 + i * 30 + 60} ${b.B} L${b.L + i * 30 + 50} ${b.B} Z`, fill: '#fff9db', opacity: 0.25 }));
    // far grass blades
    for (let x = b.L; x < b.R; x += 1.6) {
      const h = 10 + Math.sin(x * 0.7) * 4 + Math.random() * 8;
      g.appendChild(s('path', { d: `M${x} ${GROUND + 2} Q${x + 1} ${GROUND - h / 2} ${x + 2} ${GROUND - h}`, fill: 'none', stroke: '#8ce99a', 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
    }
    g.appendChild(s('rect', { x: b.L, y: GROUND, width: b.R - b.L, height: b.B - GROUND, fill: gradient(ctx, [[0, '#8d6e63'], [1, '#6d4c41']]) }));
    g.appendChild(s('rect', { x: b.L, y: GROUND - 1, width: b.R - b.L, height: 2.4, fill: '#69db7c' }));
    // mushrooms and clover on both sides of the shell
    const mushrooms: Scene['mushrooms'] = [];
    for (const [x, r, col] of [
      [b.L + 10, 5, '#fa5252'],
      [b.L + 22, 3.4, '#fd7e14'],
      [112, 4.2, '#fa5252'],
      [b.R - 12, 5.6, '#f783ac'],
    ] as Array<[number, number, string]>) {
      const m = mushroom(x, GROUND, r, col);
      ctx.stage.layers.shadows.appendChild(m);
      mushrooms.push({ g: m, x, y: GROUND, r, boing: 0 });
    }
    // near grass in front
    for (let x = b.L; x < b.R; x += 2.4) {
      if (x > -2 && x < 102) continue;
      const h = 6 + Math.random() * 7;
      ctx.stage.layers.shadows.appendChild(s('path', { d: `M${x} ${GROUND + 1} Q${x - 1} ${GROUND - h / 2} ${x + 0.6} ${GROUND - h}`, fill: 'none', stroke: '#51cf66', 'stroke-width': 1, 'stroke-linecap': 'round' }));
    }
    // a ladybug on a mushroom
    const bug = s('g');
    bug.append(s('ellipse', { rx: 1.8, ry: 1.3, fill: '#fa5252' }), s('path', { d: 'M0 -1.3 V1.3', stroke: P.ink, 'stroke-width': 0.2 }), s('circle', { cx: 1.8, r: 0.8, fill: P.ink }), s('circle', { cx: -0.8, cy: -0.4, r: 0.3, fill: P.ink }), s('circle', { cx: 0.6, cy: 0.5, r: 0.3, fill: P.ink }));
    ctx.stage.layers.actors.appendChild(bug);
    const m0 = mushrooms[0];
    const bugState = { g: bug, x: m0.x, y: m0.y - m0.r * 2.1, flying: 0 };
    place(bug, bugState.x, bugState.y);
    scenes.set(ctx, { mushrooms, bug: bugState, shellR: 39 });
  },

  demoActor() {
    const g = s('g');
    g.appendChild(tinySnail());
    g.setAttribute('transform', 'scale(1.3)');
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const shell = s('g');
    const disc = s('circle', { cx: C.x, cy: C.y, r: sc.shellR, fill: gradient(ctx, [[0, '#ffc078'], [0.6, '#fd7e14'], [1, '#d9480f']]), opacity: 0 });
    const shine = s('ellipse', { cx: C.x - 14, cy: C.y - 18, rx: 14, ry: 9, fill: P.white, opacity: 0, transform: `rotate(-30 ${C.x - 14} ${C.y - 18})` });
    const stripeDark = s('path', { d: p.d, fill: 'none', stroke: '#a33f0b', 'stroke-width': 4.4, 'stroke-linecap': 'round' });
    const stripe = s('path', { d: p.d, fill: 'none', stroke: '#ffd8a8', 'stroke-width': 2, 'stroke-linecap': 'round' });
    shell.append(disc, stripeDark, stripe, shine);
    ctx.stage.layers.track.appendChild(shell);
    const r1 = prepReveal(stripeDark, p.length);
    const r2 = prepReveal(stripe, p.length);
    await sweepStrokes(ctx, 1.8, (i, front, k) => {
      r1(front);
      r2(front);
      fadeInk(ctx, i, k);
      disc.setAttribute('opacity', String(Math.min(1, k * 1.4)));
      shine.setAttribute('opacity', String(0.3 * k));
      if (Math.random() < 0.4) {
        const q = pointAt(p, front);
        ctx.stage.particles.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, size: 0.8, sizeEnd: 0.2, maxLife: 0.5, color: '#fff4e6', shape: 'star' });
      }
    }, () => sfx.squish());
    (sc as Scene & { shell?: SVGGElement }).shell = shell;
  },

  reward(ctx) {
    return new CoquilleReward(ctx, scenes.get(ctx)! as Scene & { shell: SVGGElement });
  },
};

class CoquilleReward implements RewardRun {
  private runner: Runner;
  private snail = tinySnail();
  private trail: (front: number) => void;
  private inside = false;
  private body: SVGGElement | null = null;
  private horns: SVGGElement | null = null;
  private hornsK = 0;
  private hornsTarget = 1;
  private flies: Array<{ g: SVGGElement; ph: number; cx: number; cy: number }> = [];

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene & { shell: SVGGElement },
  ) {
    const p = ctx.strokes[0];
    const slime = s('path', { d: p.d, fill: 'none', stroke: 'rgba(255,255,255,0.75)', 'stroke-width': 1.2, 'stroke-linecap': 'round' });
    ctx.stage.layers.track.appendChild(slime);
    this.trail = prepReveal(slime, p.length);
    ctx.stage.layers.actors.appendChild(this.snail);
    this.runner = new Runner(ctx, 44, 3, 60);
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const p = this.ctx.strokes[0];
    if (!this.inside) {
      const st = this.runner.update(dt);
      if (st.stroke === 0) {
        this.trail(st.local);
        const k = st.local / p.length;
        // crawls on the stripe, getting smaller towards the centre (going into the shell)
        place(this.snail, st.x, st.y, deg(st.a), Math.max(0.01, st.scale) * (2.4 - k * 1.6) * (1 + Math.sin(t * 8) * 0.04), Math.max(0.01, st.scale) * (2.4 - k * 1.6));
        if (Math.random() < dt * 4) sfx.squish();
        if (st.local > p.length - 1) this.goInside();
      } else {
        this.snail.setAttribute('opacity', '0');
      }
    }
    // the big snail
    if (this.horns) {
      this.hornsK += (this.hornsTarget - this.hornsK) * Math.min(1, dt * 8);
      this.horns.setAttribute('transform', `translate(0 ${(1 - this.hornsK) * 5}) scale(1 ${Math.max(0.05, this.hornsK)})`);
    }
    if (this.body) this.body.setAttribute('transform', `translate(0 ${Math.sin(t * 2) * 0.3})`);
    for (const f of this.flies) {
      const x = f.cx + Math.sin(t * 0.9 + f.ph) * 18;
      const y = f.cy + Math.sin(t * 1.7 + f.ph * 2) * 7;
      place(f.g, x, y, 0, Math.cos(t * 0.9 + f.ph) > 0 ? 1 : -1, 1);
      const w = f.g.firstChild as SVGElement;
      w.setAttribute('transform', `scale(1 ${0.3 + Math.abs(Math.sin(t * 14 + f.ph)) * 0.7})`);
    }
    const bug = this.sc.bug;
    if (bug.flying > 0) {
      bug.flying -= dt;
      bug.x += dt * 20;
      bug.y -= dt * 14;
      place(bug.g, bug.x, bug.y + Math.sin(t * 20) * 0.5, -20);
      if (bug.flying <= 0) bug.g.remove();
    }
    for (const m of this.sc.mushrooms) {
      m.boing = Math.max(0, m.boing - dt);
      const k = 1 + Math.sin(m.boing * 25) * m.boing * 0.4;
      m.g.setAttribute('transform', `translate(${m.x} ${m.y}) scale(${1 / k} ${k})`);
    }
  }

  private goInside() {
    this.inside = true;
    const ctx = this.ctx;
    sfx.slurp();
    void ctx.scope.tween(0.3, (k) => this.snail.setAttribute('opacity', String(1 - k))).then(() => this.snail.remove());
    starBurst(ctx.stage.particles, C.x, C.y, ['#ffd8a8', P.white, '#ffc078'], 10, 18);
    // the shell comes alive: the body slides out underneath, then the horns pop out
    ctx.scope.later(0.6, () => {
      const R = this.sc.shellR;
      const body = s('g');
      const foot = s('path', { d: `M${C.x - R - 4} ${GROUND} Q${C.x} ${GROUND - 6} ${C.x + R + 2} ${GROUND - 4} Q${C.x + R + 14} ${GROUND - 8} ${C.x + R + 16} ${GROUND - 20} Q${C.x + R + 20} ${GROUND - 30} ${C.x + R + 9} ${GROUND - 30} Q${C.x + R + 2} ${GROUND - 24} ${C.x + R} ${GROUND - 10} L${C.x - R - 4} ${GROUND + 1} Z`, fill: gradient(ctx, [[0, '#ffe066'], [1, '#fcc419']]) });
      body.appendChild(foot);
      const hx = C.x + R + 11;
      const hy = GROUND - 26;
      const horns = s('g');
      horns.appendChild(s('path', { d: `M${hx - 2} ${hy - 2} L${hx - 5} ${hy - 13} M${hx + 2} ${hy - 2} L${hx + 4} ${hy - 13}`, stroke: '#fcc419', 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
      for (const [ex, ey] of [[hx - 5, hy - 13], [hx + 4, hy - 13]]) {
        horns.appendChild(s('circle', { cx: ex, cy: ey, r: 2, fill: P.white }));
        horns.appendChild(s('circle', { cx: ex + 0.4, cy: ey, r: 1, fill: P.ink }));
      }
      const hornsWrap = s('g', { style: `transform-box: fill-box; transform-origin: center bottom` });
      hornsWrap.appendChild(horns);
      body.appendChild(hornsWrap);
      body.appendChild(s('path', { d: `M${hx - 3} ${hy + 3} Q${hx + 1} ${hy + 7} ${hx + 5} ${hy + 2}`, fill: 'none', stroke: '#e67700', 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
      body.appendChild(s('ellipse', { cx: hx + 5, cy: hy, rx: 2, ry: 1.2, fill: '#ff8787', opacity: 0.6 }));
      ctx.stage.layers.track.insertBefore(body, this.sc.shell);
      this.body = body;
      this.horns = hornsWrap;
      this.hornsK = 0;
      void ctx.scope.tween(0.9, (k) => body.setAttribute('opacity', String(k)), easeOutCubic);
      // the shell gives a happy wobble
      void ctx.scope.tween(0.8, (k) => this.sc.shell.setAttribute('transform', `rotate(${Math.sin(k * Math.PI * 4) * (1 - k) * 6} ${C.x} ${GROUND})`));
      sfx.boing();
      ctx.scope.later(0.4, () => sfx.slurp());
      // visitors: butterflies
      const b = bounds(ctx, 0);
      for (let i = 0; i < 3; i++) {
        const g = s('g');
        const wing = s('g');
        const col = ['#f783ac', '#74c0fc', '#ffd43b'][i];
        wing.append(s('ellipse', { cx: -1.4, cy: -1, rx: 1.6, ry: 2.2, fill: col }), s('ellipse', { cx: 1.4, cy: -1, rx: 1.6, ry: 2.2, fill: col }));
        g.appendChild(wing);
        g.appendChild(s('rect', { x: -0.3, y: -2.4, width: 0.6, height: 3.4, rx: 0.3, fill: P.ink }));
        ctx.stage.layers.sky.appendChild(g);
        this.flies.push({ g, ph: i * 2, cx: 20 + i * 30, cy: Math.max(b.T + 20, 0) + i * 5 });
      }
      ctx.scope.later(0.5, () => celebrate(ctx, { colors: ['#ffc078', '#fd7e14', '#ffe066', '#69db7c', '#f783ac', P.white] }));
    });
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    const R = this.sc.shellR;
    if (this.horns && q.x > C.x + R - 2 && q.y > GROUND - 46) {
      this.hornsTarget = 0;
      sfx.slurp();
      ctx.scope.later(0.9, () => (this.hornsTarget = 1));
      return true;
    }
    if (Math.hypot(q.x - C.x, q.y - C.y) < R) {
      sfx.ding(0.9);
      starBurst(ctx.stage.particles, q.x, q.y, ['#ffd8a8', P.white], 8, 16);
      return true;
    }
    for (const m of this.sc.mushrooms) {
      if (Math.abs(q.x - m.x) < m.r && q.y < m.y && q.y > m.y - m.r * 2.4) {
        m.boing = 0.5;
        sfx.boing();
        if (m === this.sc.mushrooms[0] && this.sc.bug.flying === 0) this.sc.bug.flying = 3;
        return true;
      }
    }
    return false;
  }
}
