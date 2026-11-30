/**
 * Shared top-view decor: meadow, trees, bushes, rocks, flowers, houses, pond, drifting clouds and
 * birds. Every theme uses these with its own mix so all screens feel like the same world.
 */
import { P } from '../theme';
import { s, place } from '../fx/svg';
import type { ThemeCtx } from './types';
import type { Pt } from '../engine/geometry';
import { dist } from '../engine/geometry';
import { easeOutBack } from '../fx/anim';

/**
 * Area covered by decor: the visible viewBox plus a margin (so rotating the device still shows
 * grass and a few trees). Updated by meadow(), which every theme calls first.
 */
export const AREA = { x0: -160, y0: -170, x1: 260, y1: 270 };
function setArea(ctx: ThemeCtx) {
  const { x, y, w, h } = ctx.stage.vb;
  const m = Math.max(w, h) * 0.25;
  Object.assign(AREA, { x0: x - m, y0: y - m, x1: x + w + m, y1: y + h + m });
}
/** Number of items for a given density (items per 1000 square units). */
export const density = (per1000: number) => Math.round((((AREA.x1 - AREA.x0) * (AREA.y1 - AREA.y0)) / 1000) * per1000);

export function clearOfLetter(ctx: ThemeCtx, p: Pt, r: number): boolean {
  for (const path of ctx.strokes) {
    for (let i = 0; i < path.pts.length; i += 4) if (dist(path.pts[i], p) < r) return false;
  }
  return true;
}

export interface Placed {
  x: number;
  y: number;
  r: number;
}

/** Poisson-ish random placement avoiding the letter and previously placed items. */
export function scatter(ctx: ThemeCtx, n: number, rMin: number, rMax: number, clearance: number, taken: Placed[], area = AREA): Placed[] {
  const out: Placed[] = [];
  let tries = 0;
  while (out.length < n && tries < n * 40) {
    tries++;
    const r = ctx.rand.range(rMin, rMax);
    const p = { x: ctx.rand.range(area.x0, area.x1), y: ctx.rand.range(area.y0, area.y1), r };
    if (!clearOfLetter(ctx, p, clearance + r)) continue;
    if (taken.some((t) => dist(t, p) < t.r + r + 1.5)) continue;
    taken.push(p);
    out.push(p);
  }
  return out;
}

/** Big ground rectangle + soft patches of lighter/darker grass for depth. */
export function meadow(ctx: ThemeCtx, base = P.grass, light = P.grassLight, dark = P.grassDark, opts: { tufts?: boolean } = {}) {
  setArea(ctx);
  const g = ctx.stage.layers.ground;
  g.appendChild(s('rect', { x: -600, y: -600, width: 1300, height: 1300, fill: base }));
  for (let i = 0; i < density(0.35); i++) {
    const x = ctx.rand.range(AREA.x0, AREA.x1);
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    g.appendChild(
      s('ellipse', {
        cx: x,
        cy: y,
        rx: ctx.rand.range(14, 40),
        ry: ctx.rand.range(10, 28),
        fill: ctx.rand() < 0.6 ? light : dark,
        opacity: 0.45,
      }),
    );
  }
  // grass tufts: tiny strokes
  for (let i = 0; i < (opts.tufts === false ? 0 : density(2.2)); i++) {
    const x = ctx.rand.range(AREA.x0, AREA.x1);
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    g.appendChild(
      s('path', {
        d: `M${x} ${y} l-0.8 -1.6 M${x} ${y} l0 -2 M${x} ${y} l0.8 -1.6`,
        stroke: dark,
        'stroke-width': 0.45,
        'stroke-linecap': 'round',
        opacity: 0.55,
      }),
    );
  }
}

/** Top-view tree: ground shadow + layered canopy with highlight. Canopy sways gently. */
export function tree(ctx: ThemeCtx, x: number, y: number, r: number, kind: 'round' | 'pine' = 'round') {
  const shadow = s('ellipse', { cx: x + r * 0.35, cy: y + r * 0.45, rx: r * 1.05, ry: r * 0.95, fill: P.shadow });
  ctx.stage.layers.ground.appendChild(shadow);
  const outer = s('g', { transform: `translate(${x} ${y})` });
  const sway = s('g', { class: 'sway', style: `animation-delay:${(-ctx.rand() * 4).toFixed(2)}s;animation-duration:${(3.2 + ctx.rand() * 1.6).toFixed(2)}s` });
  const canopy = s('g');
  if (kind === 'round') {
    const bumps = 6;
    canopy.appendChild(s('circle', { r: r, fill: P.leafDark }));
    for (let i = 0; i < bumps; i++) {
      const a = (i / bumps) * Math.PI * 2 + ctx.rand() * 0.4;
      canopy.appendChild(s('circle', { cx: Math.cos(a) * r * 0.45, cy: Math.sin(a) * r * 0.45, r: r * 0.62, fill: P.leaf }));
    }
    canopy.appendChild(s('circle', { cx: -r * 0.22, cy: -r * 0.25, r: r * 0.55, fill: P.leafLight }));
    canopy.appendChild(s('circle', { cx: -r * 0.35, cy: -r * 0.4, r: r * 0.2, fill: '#a3dd8e', opacity: 0.9 }));
    // a few fruits on some trees
    if (ctx.rand() < 0.35) {
      for (let i = 0; i < 3; i++) {
        const a = ctx.rand() * Math.PI * 2;
        canopy.appendChild(s('circle', { cx: Math.cos(a) * r * 0.55, cy: Math.sin(a) * r * 0.55, r: r * 0.11, fill: P.red }));
      }
    }
  } else {
    // pine seen from above: star of layered points
    for (const [k, col] of [
      [1, P.leafDark],
      [0.72, P.leaf],
      [0.42, P.leafLight],
    ] as const) {
      let d = '';
      for (let i = 0; i < 16; i++) {
        const rr = (i % 2 ? 0.7 : 1) * r * k;
        const a = (i / 16) * Math.PI * 2;
        d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`;
      }
      canopy.appendChild(s('path', { d: d + 'Z', fill: col, 'stroke-linejoin': 'round' }));
    }
  }
  sway.appendChild(canopy);
  outer.appendChild(sway);
  ctx.stage.layers.overhead.appendChild(outer);

  ctx.stage.tappables.push({
    x,
    y,
    r: r + 2,
    tap: () => {
      canopy.animate(
        [
          { transform: 'rotate(0deg) scale(1)' },
          { transform: 'rotate(10deg) scale(1.08)' },
          { transform: 'rotate(-8deg) scale(1.04)' },
          { transform: 'rotate(4deg) scale(1)' },
          { transform: 'rotate(0deg) scale(1)' },
        ],
        { duration: 600, easing: 'ease-out' },
      );
      ctx.stage.particles.burst(8, () => ({
        x: x + ctx.rand.range(-r, r) * 0.6,
        y: y + ctx.rand.range(-r, r) * 0.6,
        vx: ctx.rand.range(-12, 12),
        vy: ctx.rand.range(-6, 6),
        drag: 1.5,
        gravity: 6,
        wobble: 8,
        maxLife: 1.6,
        size: 1.1,
        sizeEnd: 0.8,
        color: ctx.rand() < 0.5 ? P.leafLight : P.leaf,
        shape: 'petal',
        vrot: ctx.rand.range(-4, 4),
      }));
    },
  });
  return outer;
}

export function bush(ctx: ThemeCtx, x: number, y: number, r: number) {
  const g = ctx.stage.layers.ground;
  g.appendChild(s('ellipse', { cx: x + r * 0.3, cy: y + r * 0.35, rx: r, ry: r * 0.8, fill: P.shadow }));
  const b = s('g', { transform: `translate(${x} ${y})` });
  b.appendChild(s('circle', { cx: -r * 0.4, r: r * 0.65, fill: P.leaf }));
  b.appendChild(s('circle', { cx: r * 0.4, cy: r * 0.1, r: r * 0.6, fill: P.leaf }));
  b.appendChild(s('circle', { cy: -r * 0.3, r: r * 0.6, fill: P.leafLight }));
  if (ctx.rand() < 0.5) {
    const col = ctx.rand.pick([P.pink, P.yellow, P.white]);
    for (let i = 0; i < 4; i++) b.appendChild(s('circle', { cx: ctx.rand.range(-r, r) * 0.7, cy: ctx.rand.range(-r, r) * 0.5, r: r * 0.13, fill: col }));
  }
  g.appendChild(b);
}

export function rock(ctx: ThemeCtx, x: number, y: number, r: number) {
  const g = ctx.stage.layers.ground;
  const rot = ctx.rand.range(0, 180);
  g.appendChild(s('ellipse', { cx: x + r * 0.25, cy: y + r * 0.3, rx: r, ry: r * 0.7, fill: P.shadow, transform: `rotate(${rot} ${x} ${y})` }));
  g.appendChild(s('ellipse', { cx: x, cy: y, rx: r, ry: r * 0.7, fill: P.rock, transform: `rotate(${rot} ${x} ${y})` }));
  g.appendChild(s('ellipse', { cx: x - r * 0.25, cy: y - r * 0.2, rx: r * 0.5, ry: r * 0.3, fill: P.rockLight, transform: `rotate(${rot} ${x} ${y})` }));
}

/** Tiny flowers sprinkled on the grass. */
export function flowersBed(ctx: ThemeCtx, n: number, taken: Placed[]) {
  const g = ctx.stage.layers.ground;
  for (const p of scatter(ctx, n, 0.8, 1.2, 9, taken)) {
    const col = ctx.rand.pick([P.white, P.yellow, P.pink, P.purple]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.appendChild(s('circle', { cx: p.x + Math.cos(a) * p.r * 0.7, cy: p.y + Math.sin(a) * p.r * 0.7, r: p.r * 0.55, fill: col }));
    }
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.45, fill: col === P.yellow ? P.orange : P.yellow }));
  }
}

/** House seen from above: two-sided roof, chimney, garden path. */
export function house(ctx: ThemeCtx, x: number, y: number, size: number) {
  const roof = ctx.rand.pick([P.red, P.orange, P.blue, P.purple]);
  const rot = ctx.rand.pick([0, 90, 180, 270]) + ctx.rand.range(-8, 8);
  const g = s('g', { transform: `translate(${x} ${y}) rotate(${rot})` });
  const w = size * 1.4;
  const h = size;
  ctx.stage.layers.ground.appendChild(
    s('rect', { x: x - w / 2 + size * 0.3, y: y - h / 2 + size * 0.35, width: w, height: h, rx: 1, fill: P.shadow, transform: `rotate(${rot} ${x} ${y})` }),
  );
  g.appendChild(s('rect', { x: -w / 2, y: -h / 2, width: w, height: h / 2, rx: 0.8, fill: roof }));
  g.appendChild(s('rect', { x: -w / 2, y: 0, width: w, height: h / 2, rx: 0.8, fill: roof, opacity: 1, filter: 'brightness(0.85)' }));
  g.appendChild(s('rect', { x: -w / 2, y: 0, width: w, height: h / 2, rx: 0.8, fill: P.ink, opacity: 0.12 }));
  g.appendChild(s('rect', { x: -w / 2, y: -0.25, width: w, height: 0.5, fill: P.white, opacity: 0.5 }));
  g.appendChild(s('rect', { x: w * 0.18, y: -h * 0.38, width: size * 0.22, height: size * 0.22, rx: 0.3, fill: P.cream }));
  ctx.stage.layers.overhead.appendChild(g);
  // chimney smoke, now and then
  ctx.scope.add((_dt, t) => {
    if (Math.random() < 0.02) {
      const a = (rot * Math.PI) / 180;
      const cx = x + Math.cos(a) * w * 0.29 - Math.sin(a) * -h * 0.27;
      const cy = y + Math.sin(a) * w * 0.29 + Math.cos(a) * -h * 0.27;
      ctx.stage.particles.emit({ x: cx, y: cy, vx: 3, vy: -1.5, size: 0.6, sizeEnd: 2.4, maxLife: 2.2, color: P.white, alpha: 0.7, shape: 'puff', front: true });
    }
    void t;
  });
}

/** Pond with rocks, lily pads and shimmering highlights. */
export function pond(ctx: ThemeCtx, x: number, y: number, r: number) {
  const g = ctx.stage.layers.ground;
  const blob = blobPath(ctx, r, 9);
  const at = `translate(${x} ${y})`;
  g.appendChild(s('path', { d: blobPath(ctx, r * 1.12, 9), transform: at, fill: P.sand }));
  g.appendChild(s('path', { d: blob, transform: at, fill: P.water }));
  g.appendChild(s('path', { d: blob, transform: `${at} scale(0.7)`, fill: P.waterDark, opacity: 0.35 }));
  for (let i = 0; i < 3; i++) {
    const hl = s('ellipse', { cx: x + ctx.rand.range(-r, r) * 0.5, cy: y + ctx.rand.range(-r, r) * 0.4, rx: r * 0.25, ry: 0.5, fill: P.white, class: 'shimmer', style: `animation-delay:${-i * 0.9}s` });
    g.appendChild(hl);
  }
  for (let i = 0; i < 2; i++) {
    const a = ctx.rand() * 6.28;
    const px = x + Math.cos(a) * r * 0.5;
    const py = y + Math.sin(a) * r * 0.45;
    g.appendChild(s('path', { d: `M${px} ${py} m2 0 a2 2 0 1 1 -0.6 -1.4 z`, fill: P.leaf }));
  }
}

export function blobPath(ctx: ThemeCtx, r: number, n: number) {
  const pts: Pt[] = [];
  const seed = ctx.rand();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.85 + 0.25 * Math.sin(i * 2.1 + seed * 10));
    pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.8 });
  }
  // smooth closed curve through points (Catmull-Rom → Bézier)
  let d = `M${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    d += `C${(p1.x + (p2.x - p0.x) / 6).toFixed(2)} ${(p1.y + (p2.y - p0.y) / 6).toFixed(2)} ${(p2.x - (p3.x - p1.x) / 6).toFixed(2)} ${(p2.y - (p3.y - p1.y) / 6).toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d + 'Z';
}

/** Clouds drifting across the sky, with their shadows on the ground (two speeds → parallax). */
export function clouds(ctx: ThemeCtx, n: number, opacity = 0.9) {
  const items: { g: SVGGElement; sh: SVGGElement; x: number; y: number; v: number; h: number }[] = [];
  for (let i = 0; i < n; i++) {
    const scale = ctx.rand.range(0.8, 1.5);
    const shape = () => {
      const g = s('g');
      const parts = 4 + Math.floor(ctx.rand() * 3);
      for (let k = 0; k < parts; k++) g.appendChild(s('circle', { cx: (k - parts / 2) * 5 * scale, cy: Math.sin(k * 1.7) * 2 * scale, r: (5 + (k % 2) * 2.2) * scale }));
      return g;
    };
    const cl = shape();
    cl.setAttribute('fill', P.white);
    cl.setAttribute('opacity', String(opacity));
    const sh = s('g', { fill: P.shadow, opacity: 0.6 });
    sh.innerHTML = cl.innerHTML;
    ctx.stage.layers.sky.appendChild(cl);
    ctx.stage.layers.ground.appendChild(sh);
    // clouds travel in lanes above or below the letter so they never hide what the child traces
    const above = i % 2 === 0;
    const y = above ? ctx.rand.range(AREA.y0, -14) : ctx.rand.range(114, AREA.y1);
    items.push({ g: cl, sh, x: ctx.rand.range(AREA.x0, AREA.x1), y, v: ctx.rand.range(1.5, 3.5) * scale, h: 10 + scale * 8 });
  }
  ctx.scope.add((dt) => {
    for (const c of items) {
      c.x += c.v * dt;
      if (c.x > AREA.x1 + 30) c.x = AREA.x0 - 30;
      place(c.g, c.x, c.y);
      place(c.sh, c.x + c.h, c.y + c.h * 1.2);
    }
  });
}

/** A small flock that crosses the screen from time to time. */
export function birds(ctx: ThemeCtx) {
  const spawn = () => {
    if (ctx.scope.dead) return;
    const vb = ctx.stage.vb;
    const fromLeft = Math.random() < 0.5;
    const y0 = vb.y + vb.h * (0.15 + Math.random() * 0.6);
    const count = 2 + Math.floor(Math.random() * 3);
    const flock: { g: SVGGElement; wing: SVGPathElement; dx: number; dy: number; ph: number }[] = [];
    for (let i = 0; i < count; i++) {
      const g = s('g');
      const wing = s('path', { fill: 'none', stroke: P.ink, 'stroke-width': 0.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.7 });
      g.appendChild(wing);
      ctx.stage.layers.sky.appendChild(g);
      flock.push({ g, wing, dx: -i * 5 - Math.random() * 2, dy: (i % 2 ? 1 : -1) * i * 3, ph: Math.random() * 6 });
    }
    let x = fromLeft ? vb.x - 10 : vb.x + vb.w + 10;
    const v = (fromLeft ? 1 : -1) * 14;
    ctx.scope.add((dt, t) => {
      x += v * dt;
      for (const b of flock) {
        const flap = Math.sin(t * 9 + b.ph) * 1.4;
        b.wing.setAttribute('d', `M-2 ${flap} Q-1 0 0 0.6 Q1 0 2 ${flap}`);
        place(b.g, x + b.dx * Math.sign(v), y0 + b.dy + Math.sin(t * 1.3 + b.ph) * 1.2, 0, 1.2);
      }
      const out = fromLeft ? x > vb.x + vb.w + 30 : x < vb.x - 30;
      if (out) {
        flock.forEach((b) => b.g.remove());
        ctx.scope.later(4 + Math.random() * 6, spawn);
        return false;
      }
    });
  };
  ctx.scope.later(1 + Math.random() * 3, spawn);
}

/** Pop an element in with an elastic scale (used for props appearing after the transformation). */
export function popIn(ctx: ThemeCtx, el: SVGGElement, x: number, y: number, rot = 0, delay = 0, dur = 0.5) {
  el.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(0.001)`);
  return ctx.scope.wait(delay).then(() =>
    ctx.scope.tween(dur, (k) => el.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${Math.max(0.001, k)})`), easeOutBack),
  );
}

/** Standard nature scene used by Train (and reused, re-mixed, by Road). */
export function countrysideDecor(ctx: ThemeCtx, opts: { trees?: number; houses?: number; pond?: boolean } = {}) {
  meadow(ctx);
  const taken: Placed[] = [];
  if (opts.pond !== false) {
    const [p] = scatter(ctx, 1, 13, 17, 16, taken, { x0: -20, y0: -30, x1: 120, y1: 130 });
    if (p) pond(ctx, p.x, p.y, p.r);
  }
  for (const p of scatter(ctx, opts.houses ?? density(0.04), 5, 6, 16, taken)) house(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, opts.trees ?? density(0.42), 4.5, 8.5, 12, taken)) tree(ctx, p.x, p.y, p.r, ctx.rand() < 0.25 ? 'pine' : 'round');
  for (const p of scatter(ctx, density(0.28), 2.2, 3.4, 10, taken)) bush(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.12), 1.4, 2.6, 9, taken)) rock(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(0.9), taken);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
  return taken;
}
