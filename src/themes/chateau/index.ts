/**
 * CHATEAU theme (shape: battlements). Front view of a fairy-tale castle on a hill.
 *  decor     : blue sky, a green hill, banners of clouds, a moat at the bottom.
 *  transform : the battlements become the top of a stone castle, built up left to right in
 *              tracing direction (towers where the line is high, walls where it is low); windows
 *              and a gate appear, then a flag pops up on every tower.
 *  reward    : a little knight runs along the battlements exactly as traced, climbing up and down
 *              the towers, and blows his trumpet on top of each one, making its flag flutter. At the
 *              end every window lights up, the gate opens, then fireworks over the castle.
 *  taps      : the knight blows his trumpet; flags flutter; windows light up.
 */
import { P } from '../../theme';
import { s, place } from '../../fx/svg';
import { type Pt, pointAt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, sun, clouds, hills, ground, gradient, Runner, wipe } from '../side/kit';

const GROUND = 92;

function drawKnight(): { g: SVGGElement; legs: SVGElement[]; trumpet: SVGGElement } {
  const g = s('g');
  const legs: SVGElement[] = [];
  for (const x of [-0.9, 0.9]) {
    const l = s('rect', { x: x - 0.5, y: 1.6, width: 1, height: 2.6, rx: 0.4, fill: '#868e96' });
    legs.push(l);
    g.appendChild(l);
  }
  g.appendChild(s('rect', { x: -2, y: -2, width: 4, height: 4.4, rx: 1, fill: '#adb5bd' }));
  g.appendChild(s('rect', { x: -1.6, y: -1.4, width: 3.2, height: 3.6, rx: 0.6, fill: '#e03131' }));
  g.appendChild(s('path', { d: 'M0 -1.2 V1.8 M-1.2 0.2 H1.2', stroke: '#ffd43b', 'stroke-width': 0.5 }));
  g.appendChild(s('circle', { cy: -4, r: 2.4, fill: '#ced4da' }));
  g.appendChild(s('rect', { x: -1.4, y: -4.6, width: 2.8, height: 1.4, rx: 0.4, fill: '#f6c49b' }));
  g.appendChild(s('circle', { cx: -0.6, cy: -3.9, r: 0.28, fill: P.ink }));
  g.appendChild(s('circle', { cx: 0.6, cy: -3.9, r: 0.28, fill: P.ink }));
  g.appendChild(s('path', { d: 'M0 -6.4 Q2.6 -8.4 1.4 -5.6', fill: '#e03131' })); // plume
  const trumpet = s('g', { opacity: 0 });
  trumpet.appendChild(s('path', { d: 'M1 -3.4 L5 -4.4 L6.4 -5.6 L6.4 -2.6 L5 -3.6 Z', fill: '#fab005' }));
  trumpet.appendChild(s('path', { d: 'M5.4 -5 L4 -1.8 L7.6 -2.4 Z', fill: '#4dabf7' }));
  g.appendChild(trumpet);
  return { g, legs, trumpet };
}

interface Scene {
  windows: Array<{ el: SVGElement; x: number; y: number; lit: boolean }>;
  flags: Array<{ g: SVGGElement; cloth: SVGElement; x: number; y: number; flutter: number }>;
  gate: SVGElement | null;
}
const scenes = new WeakMap<ThemeCtx, Scene>();

/** horizontal runs of the line: [x0, x1, y] (high = tower tops, low = walls) */
function runsOf(ctx: ThemeCtx): Array<{ x0: number; x1: number; y: number; s0: number; s1: number }> {
  const p = ctx.strokes[0];
  const out: Array<{ x0: number; x1: number; y: number; s0: number; s1: number }> = [];
  let start = -1;
  for (let i = 1; i < p.pts.length; i++) {
    const flat = Math.abs(p.pts[i].y - p.pts[i - 1].y) < 0.01;
    if (flat && start < 0) start = i - 1;
    if ((!flat || i === p.pts.length - 1) && start >= 0) {
      const a = p.pts[start];
      const b = p.pts[i - 1];
      if (Math.abs(b.x - a.x) > 4) out.push({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y: a.y, s0: start * p.step, s1: (i - 1) * p.step });
      start = -1;
    }
  }
  return out;
}

export const chateauTheme: ThemeModule = {
  id: 'chateau',
  ghost: { fill: 'rgba(255,255,255,0.65)', edge: 'rgba(73,80,87,0.3)' },
  ink: '#495057',

  decor(ctx) {
    const b = sky(ctx, [[0, '#74c0fc'], [0.6, '#d0ebff'], [1, '#fff9db']]);
    sun(ctx, Math.min(b.R - 26, 92), Math.max(b.T + 32, 2), 6.5, true);
    clouds(ctx, b.T + 24, 14);
    hills(ctx, GROUND - 12, '#b2f2bb', 7, 90);
    hills(ctx, GROUND - 4, '#8ce99a', 5, 60, 12);
    ground(ctx, GROUND, '#69db7c', '#51cf66');
    // moat
    ctx.stage.layers.ground.appendChild(s('rect', { x: b.L, y: GROUND + 4, width: b.R - b.L, height: 5, fill: '#4dabf7' }));
    ctx.stage.layers.ground.appendChild(s('rect', { x: b.L, y: GROUND + 4, width: b.R - b.L, height: 1, fill: '#a5d8ff' }));
    scenes.set(ctx, { windows: [], flags: [], gate: null });
  },

  demoActor() {
    const g = s('g');
    g.appendChild(drawKnight().g);
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const first = p.pts[0];
    const last = p.pts[p.pts.length - 1];
    const castle = s('g');
    const wall = s('path', { d: `${p.d} L${last.x} ${GROUND + 1} L${first.x} ${GROUND + 1} Z`, fill: gradient(ctx, [[0, '#dee2e6'], [1, '#adb5bd']]) });
    castle.appendChild(wall);
    // stone pattern
    for (let y = 34; y < GROUND; y += 4) {
      for (let x = first.x + ((y / 4) % 2) * 3; x < last.x; x += 6) castle.appendChild(s('rect', { x, y, width: 5.4, height: 3.4, rx: 0.5, fill: 'none', stroke: '#ced4da', 'stroke-width': 0.3 }));
    }
    castle.appendChild(s('path', { d: p.d, fill: 'none', stroke: '#868e96', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }));
    // windows on the towers, a gate in the middle tower
    const runs = runsOf(ctx);
    const towers = runs.filter((r) => r.y < 50);
    towers.forEach((r, i) => {
      const cx = (r.x0 + r.x1) / 2;
      for (const wy of [r.y + 10, r.y + 22]) {
        if (i === Math.floor(towers.length / 2) && wy > r.y + 15) continue;
        const el = s('path', { d: `M${cx - 2} ${wy + 4} V${wy} A2 2 0 0 1 ${cx + 2} ${wy} V${wy + 4} Z`, fill: '#495057' });
        castle.appendChild(el);
        sc.windows.push({ el, x: cx, y: wy + 2, lit: false });
      }
    });
    const mid = towers[Math.floor(towers.length / 2)];
    if (mid) {
      const cx = (mid.x0 + mid.x1) / 2;
      castle.appendChild(s('path', { d: `M${cx - 5} ${GROUND + 1} V${GROUND - 9} A5 5 0 0 1 ${cx + 5} ${GROUND - 9} V${GROUND + 1} Z`, fill: '#5c3d2e' }));
      const gate = s('path', { d: `M${cx - 5} ${GROUND + 1} V${GROUND - 9} A5 5 0 0 1 ${cx + 5} ${GROUND - 9} V${GROUND + 1} Z`, fill: '#a0522d', stroke: '#6f4e37', 'stroke-width': 0.5 });
      castle.appendChild(gate);
      for (let x = cx - 3.4; x < cx + 4; x += 2.2) castle.appendChild(s('path', { d: `M${x} ${GROUND - 12} V${GROUND + 1}`, stroke: '#6f4e37', 'stroke-width': 0.4 }));
      sc.gate = gate;
      // drawbridge over the moat
      ctx.stage.layers.ground.appendChild(s('rect', { x: cx - 5.5, y: GROUND + 3, width: 11, height: 2.6, fill: '#c08552' }));
    }
    ctx.stage.layers.track.appendChild(castle);
    const wipeK = wipe(ctx, castle, first.x - 2, last.x + 2);
    const edge = s('path', { d: p.d, fill: 'none', stroke: P.white, 'stroke-width': 0.6, 'stroke-linejoin': 'round' });
    ctx.stage.layers.track.appendChild(edge);
    const rr = prepReveal(edge, p.length);
    await sweepStrokes(
      ctx,
      1.8,
      (i, front, k) => {
        const q = pointAt(p, front);
        wipeK((q.x - first.x + 2) / (last.x - first.x + 4));
        rr(front);
        fadeInk(ctx, i, k);
        if (Math.random() < 0.35) ctx.stage.particles.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 10, vy: -3 - Math.random() * 6, gravity: 20, size: 0.7, sizeEnd: 0.3, maxLife: 0.6, color: '#ced4da', shape: 'circle' });
      },
      () => {
        wipeK(1);
        sfx.rocks();
        // a flag on every tower
        towers.forEach((r, i) => {
          const cx = (r.x0 + r.x1) / 2;
          const fg = s('g');
          fg.appendChild(s('rect', { x: -0.3, y: -11, width: 0.6, height: 11, fill: '#495057' }));
          const cloth = s('path', { d: 'M0.3 -11 Q3 -12 6 -10.4 Q3 -9 0.3 -7.4 Z', fill: ['#e03131', '#1971c2', '#f08c00'][i % 3] });
          fg.appendChild(cloth);
          ctx.stage.layers.track.appendChild(fg);
          sc.flags.push({ g: fg, cloth, x: cx, y: r.y, flutter: 1 });
          ctx.scope.later(i * 0.2, () => {
            void ctx.scope.tween(0.4, (t) => place(fg, cx, r.y - 0.6, 0, 1, Math.max(0.01, t)), easeOutBack);
            sfx.pop(1 + i * 0.15);
          });
        });
      },
    );
  },

  reward(ctx) {
    return new ChateauReward(ctx, scenes.get(ctx)!);
  },
};

class ChateauReward implements RewardRun {
  private runner: Runner;
  private knight = drawKnight();
  private pos: Pt = { x: 0, y: 0 };
  private runs: ReturnType<typeof runsOf>;
  private nextTop = 0;
  private pause = 0;
  private toot = 0;
  private partied = false;

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.knight.g);
    this.runs = runsOf(ctx).filter((r) => r.y < 50);
    this.runner = new Runner(ctx, 62, 3, 140);
    this.runner.speedAt = (st) => (this.pause > 0 ? 0 : st.stroke >= 0 && Math.abs(Math.cos(st.a)) < 0.3 ? 0.7 : 1);
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private blow(flagI: number) {
    this.toot = 0.7;
    sfx.trumpet();
    const f = this.sc.flags[flagI];
    if (f) f.flutter = 4;
  }

  private update(dt: number, t: number) {
    this.pause = Math.max(0, this.pause - dt);
    this.toot = Math.max(0, this.toot - dt);
    const st = this.runner.update(dt);
    if (st.stroke < 0) this.nextTop = 0;
    const top = this.runs[this.nextTop];
    if (st.stroke === 0 && top && st.local >= (top.s0 + top.s1) / 2) {
      this.pause = 0.8;
      this.blow(this.nextTop);
      this.nextTop++;
    }
    if (st.stroke === 0 && st.local > this.ctx.strokes[0].length - 1 && !this.partied) this.finale();
    const moving = this.pause <= 0 && st.stroke >= 0;
    const climbing = Math.abs(Math.cos(st.a)) < 0.3;
    this.knight.legs.forEach((l, i) => l.setAttribute('transform', moving ? `translate(0 ${Math.sin(t * 18 + i * Math.PI) * (climbing ? 0.8 : 0.5)})` : ''));
    this.knight.trumpet.setAttribute('opacity', this.toot > 0 ? '1' : '0');
    // walks on top of the line; on the tower sides he climbs along the wall
    const dir = Math.cos(st.a) < -0.3 ? -1 : 1;
    const off = climbing ? 0 : 6.8;
    this.pos = { x: st.x + (climbing ? (Math.sin(st.a) < 0 ? -2.6 : 2.6) : 0), y: st.y - off };
    place(this.knight.g, this.pos.x, this.pos.y, 0, Math.max(0.01, st.scale) * 1.6 * dir, Math.max(0.01, st.scale) * 1.6);
    for (const f of this.sc.flags) {
      f.flutter = Math.max(1, f.flutter - dt * 1.5);
      f.cloth.setAttribute('d', `M0.3 -11 Q3 ${-12 + Math.sin(t * 6 * f.flutter + f.x) * f.flutter * 0.4} 6 ${-10.4 + Math.sin(t * 5 * f.flutter) * f.flutter * 0.3} Q3 -9 0.3 -7.4 Z`);
    }
  }

  private light(w: Scene['windows'][number]) {
    w.lit = !w.lit;
    w.el.setAttribute('fill', w.lit ? '#ffe066' : '#495057');
    if (w.lit) starBurst(this.ctx.stage.particles, w.x, w.y, [P.yellowLight, P.white], 6, 12);
  }

  private finale() {
    this.partied = true;
    const ctx = this.ctx;
    this.sc.windows.forEach((w, i) => ctx.scope.later(0.15 + i * 0.12, () => {
      if (!w.lit) this.light(w);
      sfx.ding(1 + i * 0.05);
    }));
    const gate = this.sc.gate;
    if (gate) void ctx.scope.tween(1, (k) => gate.setAttribute('transform', `translate(0 ${-k * 8})`)).then(() => gate.setAttribute('opacity', '0.9'));
    ctx.scope.later(0.5, () => sfx.trumpet());
    ctx.scope.later(0.8, () => celebrate(ctx, { colors: ['#e03131', '#1971c2', '#f08c00', '#ffd43b', P.white], fireworks: 10 }));
  }

  tap(q: Pt): boolean {
    if (Math.hypot(q.x - this.pos.x, q.y - this.pos.y) < 5) {
      this.blow(Math.floor(Math.random() * this.sc.flags.length));
      return true;
    }
    for (const f of this.sc.flags) {
      if (Math.abs(q.x - (f.x + 3)) < 5 && q.y < f.y && q.y > f.y - 13) {
        f.flutter = 4;
        sfx.whoosh();
        return true;
      }
    }
    for (const w of this.sc.windows) {
      if (Math.abs(q.x - w.x) < 3 && Math.abs(q.y - w.y) < 3.5) {
        this.light(w);
        sfx.ding(1.3);
        return true;
      }
    }
    return false;
  }
}
