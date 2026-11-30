/**
 * Shared kit for the side-view scenes of the Shapes collection (the letters are seen from above;
 * the pre-writing patterns read better from the front: rain falls, a slide goes down, a castle
 * stands). Backdrop pieces, a tappable sun, drifting clouds, gulls, ground, and a runner that
 * follows the traced strokes in order and direction (vanishing at a stroke's end and coming back
 * out of the next start dot, like the letters' vehicles).
 */
import { P } from '../../theme';
import { s, place } from '../../fx/svg';
import { type Pt, pointAt, angleAt } from '../../engine/geometry';
import { loopPoint, loopAngle, portalScale, segmentIndexAt } from '../../engine/routes';
import { starBurst } from '../../fx/particles';
import { sfx } from '../../audio';
import type { ThemeCtx } from '../types';

export interface Bounds {
  L: number;
  R: number;
  T: number;
  B: number;
}

/** The visible area with a margin (decor must reach the screen edges). */
export function bounds(ctx: ThemeCtx, m = 20): Bounds {
  const { x, y, w, h } = ctx.stage.vb;
  return { L: x - m, R: x + w + m, T: y - m, B: y + h + m };
}

let gradSeq = 0;
/** A vertical gradient in the stage defs; returns the `url(#…)` paint. */
export function gradient(ctx: ThemeCtx, stops: Array<[number, string]>, horizontal = false): string {
  const id = `g${++gradSeq}`;
  const lg = s('linearGradient', { id, x1: 0, y1: 0, x2: horizontal ? 1 : 0, y2: horizontal ? 0 : 1 });
  for (const [o, c] of stops) lg.appendChild(s('stop', { offset: o, 'stop-color': c }));
  ctx.stage.defs.appendChild(lg);
  return `url(#${id})`;
}

/** Full-screen sky. */
export function sky(ctx: ThemeCtx, stops: Array<[number, string]> = [[0, '#8fd3ff'], [0.6, '#cdeefe'], [1, '#fff4dc']]) {
  const b = bounds(ctx);
  ctx.stage.layers.ground.appendChild(s('rect', { x: b.L, y: b.T, width: b.R - b.L, height: b.B - b.T, fill: gradient(ctx, stops) }));
  return b;
}

/** A sun with turning rays and an optional smiling face; tapping it makes it spin and sparkle. */
export function sun(ctx: ThemeCtx, x: number, y: number, r = 8, face = false) {
  const rays = s('g', { class: 'spin' });
  for (let i = 0; i < 12; i++) rays.appendChild(s('path', { d: `M0 ${-r * 1.2} L${r * 0.14} ${-r * 1.58} L${-r * 0.14} ${-r * 1.58} Z`, fill: '#ffd43b', transform: `rotate(${i * 30})` }));
  const g = s('g', { transform: `translate(${x} ${y})` });
  g.append(rays, s('circle', { r, fill: '#ffe066' }), s('circle', { r: r * 0.78, fill: '#fff3bf' }));
  if (face) {
    g.appendChild(s('circle', { cx: -r * 0.3, cy: -r * 0.12, r: r * 0.09, fill: P.ink }));
    g.appendChild(s('circle', { cx: r * 0.3, cy: -r * 0.12, r: r * 0.09, fill: P.ink }));
    g.appendChild(s('path', { d: `M${-r * 0.32} ${r * 0.22} Q0 ${r * 0.5} ${r * 0.32} ${r * 0.22}`, fill: 'none', stroke: P.ink, 'stroke-width': r * 0.07, 'stroke-linecap': 'round' }));
  }
  ctx.stage.layers.ground.appendChild(g);
  ctx.stage.tappables.push({
    x,
    y,
    r: r * 1.4,
    tap: () => {
      sfx.sparkle();
      starBurst(ctx.stage.particles, x, y, ['#ffd43b', '#fff3bf', P.white], 14, 30);
      rays.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 900, easing: 'ease-out' });
    },
  });
  return g;
}

export function sideCloud(scale: number, fill = P.white): SVGGElement {
  const g = s('g', { fill });
  g.appendChild(s('ellipse', { cx: 0, cy: 0, rx: 9 * scale, ry: 3.4 * scale }));
  g.appendChild(s('circle', { cx: -3.4 * scale, cy: -2.4 * scale, r: 3.6 * scale }));
  g.appendChild(s('circle', { cx: 2 * scale, cy: -3.6 * scale, r: 4.4 * scale }));
  g.appendChild(s('ellipse', { cx: 0, cy: 1.6 * scale, rx: 8 * scale, ry: 1.4 * scale, fill: '#e3f2fd' }));
  return g;
}

/** Clouds drifting slowly across a band of the sky. */
export function clouds(ctx: ThemeCtx, y0: number, y1: number, n?: number, parent: SVGGElement = ctx.stage.layers.ground) {
  const b = bounds(ctx);
  const count = n ?? Math.max(3, Math.round(((b.R - b.L) * Math.max(10, y1 - y0)) / 2400));
  const items = Array.from({ length: count }, () => {
    const g = sideCloud(ctx.rand.range(0.7, 1.3));
    g.setAttribute('opacity', '0.95');
    parent.appendChild(g);
    return { g, x: ctx.rand.range(b.L, b.R), y: ctx.rand.range(y0, Math.max(y0 + 1, y1)), v: ctx.rand.range(1, 2.6) };
  });
  ctx.scope.add((dt) => {
    for (const c of items) {
      c.x += c.v * dt;
      if (c.x > b.R + 20) c.x = b.L - 20;
      place(c.g, c.x, c.y);
    }
  });
  return items;
}

/** Birds gliding across a band of the sky only. */
export function gulls(ctx: ThemeCtx, y0: number, y1: number) {
  const spawn = () => {
    if (ctx.scope.dead) return;
    const vb = ctx.stage.vb;
    const fromLeft = Math.random() < 0.5;
    const yy = y0 + Math.random() * Math.max(1, y1 - y0);
    const flock = Array.from({ length: 2 + Math.floor(Math.random() * 2) }, (_, i) => {
      const g = s('g');
      const wing = s('path', { fill: 'none', stroke: P.ink, 'stroke-width': 0.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.7 });
      g.appendChild(wing);
      ctx.stage.layers.sky.appendChild(g);
      return { g, wing, dx: -i * 6, dy: (i % 2 ? 1 : -1) * i * 2.5, ph: Math.random() * 6 };
    });
    let gx = fromLeft ? vb.x - 10 : vb.x + vb.w + 10;
    const v = (fromLeft ? 1 : -1) * 11;
    ctx.scope.add((dt, t) => {
      gx += v * dt;
      for (const bd of flock) {
        const flap = Math.sin(t * 7 + bd.ph) * 1.3;
        bd.wing.setAttribute('d', `M-2.4 ${flap} Q-1.2 0 0 0.6 Q1.2 0 2.4 ${flap}`);
        place(bd.g, gx + bd.dx * Math.sign(v), yy + bd.dy + Math.sin(t * 1.1 + bd.ph), 0, 1.1);
      }
      if (fromLeft ? gx > vb.x + vb.w + 30 : gx < vb.x - 30) {
        flock.forEach((bd) => bd.g.remove());
        ctx.scope.later(3 + Math.random() * 5, spawn);
        return false;
      }
    });
  };
  ctx.scope.later(1 + Math.random() * 2, spawn);
}

/** Rolling hills silhouette from y downwards (far = paler). */
export function hills(ctx: ThemeCtx, y: number, color: string, amp = 6, period = 60, phase = 0) {
  const b = bounds(ctx);
  let d = `M${b.L} ${b.B} L${b.L} ${y}`;
  for (let x = b.L; x <= b.R + period; x += period / 2) {
    const up = Math.round((x - b.L) / (period / 2)) % 2 === 0 ? -1 : 1;
    d += ` Q${x + period / 4 + phase} ${y + up * amp} ${x + period / 2} ${y}`;
  }
  d += ` L${b.R + period} ${b.B} Z`;
  ctx.stage.layers.ground.appendChild(s('path', { d, fill: color }));
}

/** Flat ground from y down with a grass edge and tufts. */
export function ground(ctx: ThemeCtx, y: number, fill = '#8fd17a', edge = '#74bd66', tufts = true) {
  const b = bounds(ctx);
  const g = ctx.stage.layers.ground;
  g.appendChild(s('rect', { x: b.L, y, width: b.R - b.L, height: b.B - y, fill }));
  g.appendChild(s('rect', { x: b.L, y: y - 0.6, width: b.R - b.L, height: 1.6, fill: edge }));
  if (tufts) {
    for (let i = 0; i < (b.R - b.L) / 7; i++) {
      const x = ctx.rand.range(b.L, b.R);
      const yy = y + ctx.rand.range(1, Math.min(30, b.B - y));
      g.appendChild(s('path', { d: `M${x - 1} ${yy} l0.4 -1.6 M${x} ${yy} l0 -2.2 M${x + 1} ${yy} l-0.4 -1.6`, stroke: edge, 'stroke-width': 0.5, 'stroke-linecap': 'round' }));
    }
  }
}

/** A few flowers on the ground line. */
export function flowers(ctx: ThemeCtx, y: number, n: number) {
  const b = bounds(ctx);
  for (let i = 0; i < n; i++) {
    const x = ctx.rand.range(b.L, b.R);
    const col = ctx.rand.pick([P.pink, P.yellow, '#ffffff', '#b197fc', '#ff8787']);
    const f = s('g', { transform: `translate(${x} ${y + ctx.rand.range(1, 12)})` });
    f.appendChild(s('path', { d: 'M0 0 V-2.6', stroke: '#2f9e44', 'stroke-width': 0.4 }));
    for (let k = 0; k < 5; k++) f.appendChild(s('circle', { cx: Math.cos((k * 2 * Math.PI) / 5) * 0.8, cy: -2.8 + Math.sin((k * 2 * Math.PI) / 5) * 0.8, r: 0.6, fill: col }));
    f.appendChild(s('circle', { cx: 0, cy: -2.8, r: 0.45, fill: '#ffd43b' }));
    ctx.stage.layers.ground.appendChild(f);
  }
}

/** Little splash of drops at p (upwards). */
export function splash(ctx: ThemeCtx, p: Pt, size = 1, colors = [P.white, P.waterLight]) {
  ctx.stage.particles.burst(Math.round(10 * size + 4), () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const v = 10 + Math.random() * 14 * size;
    return { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 50, drag: 0.8, size: 0.4 + Math.random() * 0.5, sizeEnd: 0.15, maxLife: 0.7, color: colors[Math.floor(Math.random() * colors.length)], shape: 'drop' };
  });
}

/** Reveal sweeping element `el` from left to right (a growing clip rect). */
export function wipe(ctx: ThemeCtx, el: SVGElement, x0: number, x1: number) {
  const b = bounds(ctx, 60);
  const id = `w${++gradSeq}`;
  const cp = s('clipPath', { id });
  const r = s('rect', { x: x0, y: b.T, width: 0, height: b.B - b.T });
  cp.appendChild(r);
  ctx.stage.defs.appendChild(cp);
  el.setAttribute('clip-path', `url(#${id})`);
  return (k: number) => r.setAttribute('width', String(Math.max(0, (x1 - x0) * k)));
}

// ---------------------------------------------------------------------------------------------
// runner: follows the traced strokes in order (the reward always replays the child's tracing)
// ---------------------------------------------------------------------------------------------

export interface RunnerState {
  x: number;
  y: number;
  /** heading in radians */
  a: number;
  /** 0 hidden (inside a portal) … 1 fully out */
  scale: number;
  /** current stroke (-1 inside a gap) and arc length along it */
  stroke: number;
  local: number;
}

export class Runner {
  odo = 0;
  v = 0;
  laps = 0;
  private lastSeg = -1;
  /** called when the runner starts a stroke / finishes one / completes the whole shape */
  onStrokeStart?: (i: number) => void;
  onStrokeEnd?: (i: number) => void;
  onLap?: (lap: number) => void;

  constructor(
    private ctx: ThemeCtx,
    public vmax: number,
    private half = 3,
    public accel = 30,
  ) {}

  /** speed factor depending on the stroke at that point (override for slopes etc.) */
  speedAt: (st: RunnerState) => number = () => 1;

  state(odo = this.odo): RunnerState {
    const loop = this.ctx.loop;
    const p = loopPoint(loop, odo);
    const seg = loop.segments[segmentIndexAt(loop, odo)];
    const wrap = ((odo % loop.length) + loop.length) % loop.length;
    return { x: p.x, y: p.y, a: loopAngle(loop, odo), scale: portalScale(loop, odo, this.half), stroke: seg.kind === 'stroke' ? seg.stroke : -1, local: seg.kind === 'stroke' ? wrap - seg.s0 : 0 };
  }

  update(dt: number): RunnerState {
    const loop = this.ctx.loop;
    const st0 = this.state();
    const target = this.vmax * this.speedAt(st0);
    this.v += Math.max(-this.accel * dt * 2, Math.min(this.accel * dt, target - this.v));
    // gaps (between strokes) are crossed quickly: the finger lifting is not a journey
    const inGap = st0.stroke < 0;
    this.odo += this.v * dt * (inGap ? 2.2 : 1);
    const segI = segmentIndexAt(loop, this.odo);
    if (segI !== this.lastSeg) {
      const prev = this.lastSeg >= 0 ? loop.segments[this.lastSeg] : null;
      const cur = loop.segments[segI];
      if (prev?.kind === 'stroke') this.onStrokeEnd?.(prev.stroke);
      if (cur.kind === 'stroke') this.onStrokeStart?.(cur.stroke);
      this.lastSeg = segI;
    }
    const lap = Math.floor(this.odo / loop.length);
    if (lap > this.laps) {
      this.laps = lap;
      this.onLap?.(lap);
    }
    return this.state();
  }
}

/** Point and heading on stroke i at arc length sp (helper for scenery placed along strokes). */
export function onStroke(ctx: ThemeCtx, i: number, sp: number) {
  const p = ctx.strokes[i];
  return { p: pointAt(p, sp), a: angleAt(p, sp, 1.5) };
}
