/**
 * Theme-specific backgrounds (top view, shared palette). Each theme gets its own world:
 *   farmScenery    → Train   : fields, farm, hay bales, grazing sheep
 *   townScenery    → Voiture : buildings, parking lots, parks, street lamps
 *   lakeScenery    → Bateau  : lakes with ducks, pier, rowboats, willows, reeds
 *   siteScenery    → Camion  : bare earth, containers, site office, bricks, excavator, puddles
 * Everything keeps clear of the letter (scatter + clearance) so the tracing stays readable.
 */
import { P } from '../theme';
import { s, place } from '../fx/svg';
import type { ThemeCtx } from './types';
import { meadow, scatter, tree, bush, rock, flowersBed, clouds, birds, blobPath, density, clearOfLetter, AREA, type Placed } from './decor';
import { dist } from '../engine/geometry';

// ---------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------

type Area = { x0: number; y0: number; x1: number; y1: number };
/** The visible area (plus a small margin): the main scenery goes here so it is actually seen. */
function view(ctx: ThemeCtx, m = 6): Area {
  const { x, y, w, h } = ctx.stage.vb;
  return { x0: x - m, y0: y - m, x1: x + w + m, y1: y + h + m };
}
/** Item count for a density (items per 1000 square units) over an area. */
const per = (a: Area, per1000: number) => Math.round((((a.x1 - a.x0) * (a.y1 - a.y0)) / 1000) * per1000);

/** Rotated rectangle with a drop shadow; `h` above the ground drives the shadow length. */
function block(parent: SVGGElement, x: number, y: number, w: number, d: number, rot: number, fill: string, h = 1, rx = 0.8) {
  const g = s('g', { transform: `translate(${x} ${y}) rotate(${rot})` });
  const sh = s('rect', { x: -w / 2 + h * 0.5, y: -d / 2 + h * 0.7, width: w, height: d, rx, fill: P.shadow });
  parent.appendChild(s('g', { transform: `translate(${x} ${y}) rotate(${rot})` }, [sh]));
  g.appendChild(s('rect', { x: -w / 2, y: -d / 2, width: w, height: d, rx, fill }));
  parent.appendChild(g);
  return g;
}

/** Does a rotated w×d rectangle centred at (x, y) stay clear of the letter? */
function rectClear(ctx: ThemeCtx, x: number, y: number, w: number, d: number, rot: number, margin: number) {
  const a = (rot * Math.PI) / 180;
  for (let i = -1; i <= 1; i += 0.5)
    for (let j = -1; j <= 1; j += 0.5) {
      const lx = (i * w) / 2;
      const ly = (j * d) / 2;
      if (!clearOfLetter(ctx, { x: x + Math.cos(a) * lx - Math.sin(a) * ly, y: y + Math.sin(a) * lx + Math.cos(a) * ly }, margin)) return false;
    }
  return true;
}

/** Place rotated rectangles at random, clear of the letter and of each other. */
function placeRects(ctx: ThemeCtx, n: number, wMin: number, wMax: number, dMin: number, dMax: number, margin: number, taken: Placed[], rots = [0, 90], area: Area = view(ctx)) {
  const out: Array<{ x: number; y: number; w: number; d: number; rot: number }> = [];
  let tries = 0;
  while (out.length < n && tries < n * 60) {
    tries++;
    const w = ctx.rand.range(wMin, wMax);
    const d = ctx.rand.range(dMin, dMax);
    const rot = ctx.rand.pick(rots) + ctx.rand.range(-6, 6);
    const x = ctx.rand.range(area.x0, area.x1);
    const y = ctx.rand.range(area.y0, area.y1);
    const r = Math.hypot(w, d) / 2;
    if (taken.some((t) => dist(t, { x, y }) < t.r + r + 1)) continue;
    if (!rectClear(ctx, x, y, w, d, rot, margin)) continue;
    taken.push({ x, y, r });
    out.push({ x, y, w, d, rot });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// FARM (Train)
// ---------------------------------------------------------------------------------------------

export function farmScenery(ctx: ThemeCtx) {
  meadow(ctx);
  const g = ctx.stage.layers.ground;
  const taken: Placed[] = [];
  // crop fields with rows and a hedge border
  const crops = [
    { fill: P.wheat, row: '#e8c24f' },
    { fill: P.lavender, row: '#9f86e0' },
    { fill: P.plowed, row: '#b07d55' },
    { fill: '#7cc46a', row: '#5fae55' },
  ];
  const V = view(ctx);
  for (const f of placeRects(ctx, per(V, 0.12), 20, 32, 14, 24, 11, taken)) {
    const c = ctx.rand.pick(crops);
    const fg = s('g', { transform: `translate(${f.x} ${f.y}) rotate(${f.rot})` });
    fg.appendChild(s('rect', { x: -f.w / 2 - 1, y: -f.d / 2 - 1, width: f.w + 2, height: f.d + 2, rx: 2.4, fill: P.leafDark, opacity: 0.55 }));
    fg.appendChild(s('rect', { x: -f.w / 2, y: -f.d / 2, width: f.w, height: f.d, rx: 1.8, fill: c.fill }));
    for (let y = -f.d / 2 + 1.6; y < f.d / 2 - 0.8; y += 2.2) fg.appendChild(s('rect', { x: -f.w / 2 + 1, y, width: f.w - 2, height: 0.6, rx: 0.3, fill: c.row }));
    g.appendChild(fg);
  }
  // the farm: red barn + silo
  const [farm] = placeRects(ctx, 1, 13, 13, 9, 9, 12, taken);
  if (farm) {
    const o = ctx.stage.layers.overhead;
    const barn = block(o, farm.x, farm.y, farm.w, farm.d, farm.rot, P.red, 3, 1);
    barn.appendChild(s('rect', { x: -farm.w / 2, y: 0, width: farm.w, height: farm.d / 2, rx: 1, fill: P.redDark }));
    barn.appendChild(s('rect', { x: -farm.w / 2, y: -0.3, width: farm.w, height: 0.6, fill: P.white, opacity: 0.7 }));
    const a = (farm.rot * Math.PI) / 180;
    const sx = farm.x + Math.cos(a) * (farm.w / 2 + 4);
    const sy = farm.y + Math.sin(a) * (farm.w / 2 + 4);
    o.appendChild(s('circle', { cx: sx + 2, cy: sy + 2.6, r: 3.6, fill: P.shadow }));
    o.appendChild(s('circle', { cx: sx, cy: sy, r: 3.6, fill: P.steelLight }));
    o.appendChild(s('circle', { cx: sx, cy: sy, r: 2.4, fill: P.steel }));
    o.appendChild(s('circle', { cx: sx - 0.8, cy: sy - 0.9, r: 1, fill: P.white, opacity: 0.7 }));
  }
  // hay bales
  for (const p of scatter(ctx, per(V, 0.25), 1.8, 2.2, 8, taken, V)) {
    g.appendChild(s('circle', { cx: p.x + 0.7, cy: p.y + 0.9, r: p.r, fill: P.shadow }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r, fill: P.wheat }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.62, fill: 'none', stroke: '#e0b94a', 'stroke-width': 0.35 }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.28, fill: 'none', stroke: '#e0b94a', 'stroke-width': 0.35 }));
  }
  // sheep grazing (slow random walk)
  for (const p of scatter(ctx, per(V, 0.2), 2, 2, 9, taken, V)) sheep(ctx, p.x, p.y);
  for (const p of scatter(ctx, per(V, 0.3), 4.5, 7.5, 12, taken, V)) tree(ctx, p.x, p.y, p.r, ctx.rand() < 0.2 ? 'pine' : 'round');
  for (const p of scatter(ctx, density(0.15), 4.5, 7.5, 12, taken)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.2), 2.2, 3.2, 10, taken)) bush(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(0.6), taken);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
}

function sheep(ctx: ThemeCtx, x0: number, y0: number) {
  const g = s('g');
  const body = s('g');
  body.appendChild(s('ellipse', { cx: 0.5, cy: 0.7, rx: 2.6, ry: 1.9, fill: P.shadow }));
  for (const [cx, cy] of [
    [-1, -0.6],
    [0.2, -0.9],
    [-1.1, 0.7],
    [0.3, 0.8],
    [-0.4, 0],
  ])
    body.appendChild(s('circle', { cx, cy, r: 1.2, fill: P.white }));
  body.appendChild(s('ellipse', { cx: 1.8, rx: 0.9, ry: 0.75, fill: P.ink }));
  body.appendChild(s('ellipse', { cx: 1.6, cy: -0.85, rx: 0.5, ry: 0.25, fill: P.ink }));
  body.appendChild(s('ellipse', { cx: 1.6, cy: 0.85, rx: 0.5, ry: 0.25, fill: P.ink }));
  g.appendChild(body);
  ctx.stage.layers.actors.appendChild(g);
  let x = x0;
  let y = y0;
  let a = ctx.rand.range(0, Math.PI * 2);
  let walk = 0;
  const hit = {
    x,
    y,
    r: 3,
    tap: () => body.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 400 }),
  };
  ctx.stage.tappables.push(hit);
  ctx.scope.add((dt, t) => {
    if (walk <= 0 && Math.random() < dt * 0.3) walk = ctx.rand.range(0.8, 2);
    if (walk > 0) {
      walk -= dt;
      a += (Math.random() - 0.5) * dt * 2;
      const nx = x + Math.cos(a) * dt * 2.2;
      const ny = y + Math.sin(a) * dt * 2.2;
      if (clearOfLetter(ctx, { x: nx, y: ny }, 9) && dist({ x: nx, y: ny }, { x: x0, y: y0 }) < 10) {
        x = nx;
        y = ny;
      } else a += Math.PI * 0.6;
    }
    hit.x = x;
    hit.y = y;
    // grazing nod
    place(g, x, y, (a * 180) / Math.PI, 1, 1 + (walk > 0 ? 0 : Math.sin(t * 3 + x0) * 0.03));
  });
}

// ---------------------------------------------------------------------------------------------
// TOWN (Voiture)
// ---------------------------------------------------------------------------------------------

const ROOFS = ['#f2a7a0', '#ffd08a', '#a9d6f5', '#c7b8f5', '#9fdcc4', '#f5c2d9', '#e6e0d0'];

export function townScenery(ctx: ThemeCtx, parkedCar?: (color: string) => SVGGElement) {
  meadow(ctx, P.pavement, P.pavementLight, P.pavementDark, { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx);
  // paving pattern
  for (let i = 0; i < density(0.6); i++) {
    const x = ctx.rand.range(AREA.x0, AREA.x1);
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    g.appendChild(s('rect', { x, y, width: 3, height: 3, rx: 0.4, fill: P.pavementDark, opacity: 0.35 }));
  }
  // small parks (grass squares with trees)
  for (const pk of placeRects(ctx, per(V, 0.06), 16, 24, 14, 20, 10, taken)) {
    const pg = s('g', { transform: `translate(${pk.x} ${pk.y}) rotate(${pk.rot})` });
    pg.appendChild(s('rect', { x: -pk.w / 2 - 0.8, y: -pk.d / 2 - 0.8, width: pk.w + 1.6, height: pk.d + 1.6, rx: 2.4, fill: P.pavementDark }));
    pg.appendChild(s('rect', { x: -pk.w / 2, y: -pk.d / 2, width: pk.w, height: pk.d, rx: 2, fill: P.grass }));
    pg.appendChild(s('path', { d: `M${-pk.w / 2} 0 Q0 ${pk.d * 0.3} ${pk.w / 2} 0`, fill: 'none', stroke: P.sand, 'stroke-width': 1.6 }));
    g.appendChild(pg);
    const a = (pk.rot * Math.PI) / 180;
    for (const [lx, ly] of [
      [-pk.w * 0.28, -pk.d * 0.22],
      [pk.w * 0.25, -pk.d * 0.25],
      [pk.w * 0.05, pk.d * 0.28],
    ])
      tree(ctx, pk.x + Math.cos(a) * lx - Math.sin(a) * ly, pk.y + Math.sin(a) * lx + Math.cos(a) * ly, ctx.rand.range(3, 4.2));
  }
  // buildings seen from above: parapet, rooftop details, long shadow (they are tall)
  for (const b of placeRects(ctx, per(V, 0.5), 7, 15, 7, 13, 8.5, taken)) {
    const roof = ctx.rand.pick(ROOFS);
    const bg = block(o, b.x, b.y, b.w, b.d, b.rot, P.pavementDark, 4, 1);
    bg.appendChild(s('rect', { x: -b.w / 2 + 0.8, y: -b.d / 2 + 0.8, width: b.w - 1.6, height: b.d - 1.6, rx: 0.6, fill: roof }));
    const kind = ctx.rand();
    if (kind < 0.35) {
      // solar panels
      for (let i = 0; i < 3; i++) bg.appendChild(s('rect', { x: -b.w / 2 + 2 + i * 2.6, y: -b.d / 2 + 2, width: 2.2, height: 3.4, rx: 0.2, fill: P.blueDark }));
    } else if (kind < 0.7) {
      // water tank + AC units
      bg.appendChild(s('circle', { cx: b.w * 0.2, cy: -b.d * 0.15, r: 1.6, fill: P.steelLight }));
      bg.appendChild(s('circle', { cx: b.w * 0.2, cy: -b.d * 0.15, r: 1, fill: P.steel }));
      bg.appendChild(s('rect', { x: -b.w * 0.3, y: b.d * 0.05, width: 2.4, height: 2.4, rx: 0.3, fill: P.white }));
    } else {
      // roof garden
      bg.appendChild(s('rect', { x: -b.w / 2 + 2, y: -b.d / 2 + 2, width: b.w - 4, height: b.d - 4, rx: 1, fill: P.leafLight }));
      bg.appendChild(s('circle', { cx: 0, cy: 0, r: Math.min(b.w, b.d) * 0.18, fill: P.leaf }));
    }
  }
  // parking lots with white lines and parked cars
  for (const pl of placeRects(ctx, per(V, 0.05), 18, 22, 11, 12, 9, taken)) {
    const lg = s('g', { transform: `translate(${pl.x} ${pl.y}) rotate(${pl.rot})` });
    lg.appendChild(s('rect', { x: -pl.w / 2, y: -pl.d / 2, width: pl.w, height: pl.d, rx: 1, fill: P.asphalt }));
    const n = Math.floor(pl.w / 4.2);
    for (let i = 0; i <= n; i++) lg.appendChild(s('rect', { x: -pl.w / 2 + 0.6 + i * 4.2, y: -pl.d / 2 + 0.6, width: 0.3, height: pl.d * 0.45, fill: P.white }));
    g.appendChild(lg);
    if (parkedCar)
      for (let i = 0; i < n; i++) {
        if (ctx.rand() < 0.35) continue;
        const car = parkedCar(ctx.rand.pick([P.red, P.blue, P.yellow, P.teal, P.purple, P.white]));
        const holder = s('g', { transform: `translate(${pl.x} ${pl.y}) rotate(${pl.rot}) translate(${-pl.w / 2 + 2.7 + i * 4.2} ${-pl.d / 2 + 2.6}) rotate(90) scale(0.8)` });
        holder.appendChild(car);
        g.appendChild(holder);
      }
  }
  // street lamps
  for (const p of scatter(ctx, per(V, 0.3), 0.8, 0.8, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 1.4, cy: p.y + 1.8, r: 0.8, fill: P.shadow }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.9, fill: P.ink }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.45, fill: P.yellowLight }));
  }
  // a few street trees
  for (const p of scatter(ctx, per(V, 0.25), 3.2, 4.5, 11, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const b of placeRects(ctx, density(0.08), 9, 18, 8, 15, 9, taken, [0, 90], AREA)) block(o, b.x, b.y, b.w, b.d, b.rot, ctx.rand.pick(ROOFS), 4, 1);
  clouds(ctx, Math.max(3, density(0.03)), 0.85);
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// LAKESIDE (Bateau)
// ---------------------------------------------------------------------------------------------

export function lakeScenery(ctx: ThemeCtx) {
  meadow(ctx, '#95d47f', '#aee09a', '#74bd66');
  const g = ctx.stage.layers.ground;
  const taken: Placed[] = [];
  // a few lakes (sandy shore, deeper centre, shimmer) with ducks swimming in circles
  const V = view(ctx, 10);
  for (const lk of scatter(ctx, Math.max(2, per(V, 0.06)), 12, 22, 10, taken, V)) {
    const at = `translate(${lk.x} ${lk.y})`;
    g.appendChild(s('path', { d: blobPath(ctx, lk.r * 1.12, 10), transform: at, fill: P.sand }));
    const shape = blobPath(ctx, lk.r, 10);
    g.appendChild(s('path', { d: shape, transform: at, fill: P.water }));
    g.appendChild(s('path', { d: shape, transform: `${at} scale(0.65)`, fill: P.waterDark, opacity: 0.35 }));
    for (let i = 0; i < 4; i++) g.appendChild(s('ellipse', { cx: lk.x + ctx.rand.range(-lk.r, lk.r) * 0.5, cy: lk.y + ctx.rand.range(-lk.r, lk.r) * 0.4, rx: lk.r * 0.18, ry: 0.45, fill: P.white, class: 'shimmer', style: `animation-delay:${-i * 0.7}s` }));
    // lily pads
    for (let i = 0; i < 4; i++) {
      const a = ctx.rand() * 6.28;
      const px = lk.x + Math.cos(a) * lk.r * 0.6;
      const py = lk.y + Math.sin(a) * lk.r * 0.5;
      g.appendChild(s('path', { d: `M${px} ${py} m1.8 0 a1.8 1.8 0 1 1 -0.6 -1.3 z`, fill: P.leaf }));
      if (i % 2) g.appendChild(s('circle', { cx: px - 0.4, cy: py - 0.3, r: 0.6, fill: P.pink }));
    }
    // reeds around the shore
    for (let i = 0; i < 6; i++) {
      const a = ctx.rand() * 6.28;
      reeds(ctx, lk.x + Math.cos(a) * lk.r * 1.05, lk.y + Math.sin(a) * lk.r * 0.85);
    }
    // a pier with a rowboat on the biggest ones
    if (lk.r > 17) {
      const a = ctx.rand() * 6.28;
      const px = lk.x + Math.cos(a) * lk.r * 0.75;
      const py = lk.y + Math.sin(a) * lk.r * 0.6;
      const deg = (a * 180) / Math.PI + 180;
      const pier = s('g', { transform: `translate(${px} ${py}) rotate(${deg})` });
      pier.appendChild(s('rect', { x: -1, y: -1.2, width: 9, height: 2.4, fill: P.shadow, transform: 'translate(0.5 0.7)' }));
      for (let k = 0; k < 6; k++) pier.appendChild(s('rect', { x: k * 1.5, y: -1.2, width: 1.3, height: 2.4, rx: 0.2, fill: P.wood }));
      pier.appendChild(s('g', { transform: 'translate(3 3.4) rotate(8)' }, [rowboat()]));
      g.appendChild(pier);
    }
    duckOnLake(ctx, lk.x, lk.y, lk.r * 0.45);
  }
  // willows and other trees
  for (const p of scatter(ctx, per(V, 0.2), 5, 7.5, 12, taken, V)) willow(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.2), 4, 6.5, 12, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.12), 4, 6.5, 12, taken)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.2), 1.4, 2.4, 9, taken)) rock(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.4), 1, 1, 9, taken, V)) reeds(ctx, p.x, p.y);
  flowersBed(ctx, density(0.6), taken);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
}

function reeds(ctx: ThemeCtx, x: number, y: number) {
  const g = s('g', { transform: `translate(${x} ${y})`, class: 'sway', style: `animation-delay:${(-ctx.rand() * 3).toFixed(2)}s` });
  for (let k = 0; k < 4; k++) {
    const dx = (k - 1.5) * 0.7;
    g.appendChild(s('path', { d: `M${dx} 0 l${dx * 0.5} -2.6`, stroke: P.leafDark, 'stroke-width': 0.4, 'stroke-linecap': 'round' }));
  }
  g.appendChild(s('ellipse', { cx: 0.2, cy: -2.5, rx: 0.35, ry: 0.85, fill: P.trunk }));
  ctx.stage.layers.ground.appendChild(g);
}

function rowboat(): SVGGElement {
  const b = s('g');
  b.appendChild(s('path', { d: 'M-3.6 -1.4 L2.2 -1.4 Q4 0 2.2 1.4 L-3.6 1.4 Z', fill: P.woodDark }));
  b.appendChild(s('path', { d: 'M-3 -0.9 L2 -0.9 Q3.2 0 2 0.9 L-3 0.9 Z', fill: P.wood }));
  b.appendChild(s('rect', { x: -0.6, y: -1.2, width: 0.6, height: 2.4, fill: P.woodDark }));
  return b;
}

function willow(ctx: ThemeCtx, x: number, y: number, r: number) {
  ctx.stage.layers.ground.appendChild(s('ellipse', { cx: x + r * 0.35, cy: y + r * 0.45, rx: r * 1.05, ry: r * 0.95, fill: P.shadow }));
  const g = s('g', { transform: `translate(${x} ${y})` });
  const sway = s('g', { class: 'sway', style: `animation-delay:${(-ctx.rand() * 4).toFixed(2)}s` });
  sway.appendChild(s('circle', { r, fill: '#5bb38a' }));
  // drooping strands radiating out
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    sway.appendChild(s('path', { d: `M${Math.cos(a) * r * 0.3} ${Math.sin(a) * r * 0.3} L${Math.cos(a) * r * 0.98} ${Math.sin(a) * r * 0.98}`, stroke: '#7fcfa0', 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
  }
  sway.appendChild(s('circle', { r: r * 0.35, fill: '#7fcfa0' }));
  g.appendChild(sway);
  ctx.stage.layers.overhead.appendChild(g);
}

function duckOnLake(ctx: ThemeCtx, cx: number, cy: number, r: number) {
  const d = s('g');
  d.appendChild(s('ellipse', { rx: 1.8, ry: 1.2, fill: P.white }));
  d.appendChild(s('circle', { cx: 1.3, r: 0.8, fill: P.leaf }));
  d.appendChild(s('path', { d: 'M1.9 -0.3 L2.7 0 L1.9 0.3 Z', fill: P.orange }));
  ctx.stage.layers.ground.appendChild(d);
  let a = ctx.rand() * 6.28;
  const dir = ctx.rand() < 0.5 ? 1 : -1;
  ctx.scope.add((dt) => {
    a += dir * dt * 0.35;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.8;
    place(d, x, y, (a * 180) / Math.PI + dir * 90);
    if (Math.random() < dt * 3) ctx.stage.particles.emit({ x, y, size: 0.4, sizeEnd: 1.6, maxLife: 0.8, color: P.white, alpha: 0.5, shape: 'circle', front: false });
  });
}

// ---------------------------------------------------------------------------------------------
// CONSTRUCTION SITE (Camion)
// ---------------------------------------------------------------------------------------------

export function siteScenery(ctx: ThemeCtx, extras: (taken: Placed[]) => void) {
  meadow(ctx, P.earth, '#f0dcae', P.earthDark, { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  // tyre tracks swirling on the earth
  for (let i = 0; i < density(0.06); i++) {
    const x = ctx.rand.range(AREA.x0, AREA.x1);
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    const r = ctx.rand.range(10, 22);
    for (const off of [-1.2, 1.2]) g.appendChild(s('path', { d: `M${x - r} ${y + off} Q${x} ${y - r * 0.6 + off} ${x + r} ${y + off}`, fill: 'none', stroke: P.earthDark, 'stroke-width': 0.9, 'stroke-dasharray': '0.8 0.6', opacity: 0.6 }));
  }
  // grass tufts around the edges of the site
  for (let i = 0; i < density(0.1); i++) {
    const x = ctx.rand.range(AREA.x0, AREA.x1);
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    if (!clearOfLetter(ctx, { x, y }, 14)) continue;
    g.appendChild(s('ellipse', { cx: x, cy: y, rx: ctx.rand.range(6, 14), ry: ctx.rand.range(4, 9), fill: P.grass, opacity: 0.9 }));
  }
  const V = view(ctx);
  // puddles
  for (const p of scatter(ctx, per(V, 0.12), 2.5, 4.5, 9, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 7), transform: `translate(${p.x} ${p.y})`, fill: P.waterDark, opacity: 0.55 }));
    g.appendChild(s('ellipse', { cx: p.x - p.r * 0.2, cy: p.y - p.r * 0.2, rx: p.r * 0.4, ry: 0.35, fill: P.white, class: 'shimmer' }));
  }
  // shipping containers
  for (const c of placeRects(ctx, per(V, 0.1), 12, 12, 5, 5, 9, taken)) {
    const col = ctx.rand.pick([P.blue, P.red, P.teal, P.orange]);
    const cg = block(o, c.x, c.y, c.w, c.d, c.rot, col, 2.2, 0.4);
    for (let k = -5; k <= 5; k += 1.2) cg.appendChild(s('rect', { x: k, y: -2.5, width: 0.4, height: 5, fill: P.ink, opacity: 0.15 }));
  }
  // site office cabin
  for (const c of placeRects(ctx, 1, 11, 11, 6, 6, 10, taken)) {
    const cg = block(o, c.x, c.y, c.w, c.d, c.rot, P.white, 2.4, 0.6);
    cg.appendChild(s('rect', { x: -c.w / 2, y: -c.d / 2, width: c.w, height: 1, fill: P.blue }));
    for (const x of [-3.5, 0, 3.5]) cg.appendChild(s('rect', { x: x - 1, y: 0, width: 2, height: 1.6, rx: 0.3, fill: '#bfe9fb' }));
  }
  // pallets of bricks
  for (const p of placeRects(ctx, per(V, 0.15), 5, 5, 4, 4, 8, taken)) {
    const pg = block(o, p.x, p.y, p.w, p.d, p.rot, P.wood, 1.2, 0.3);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) pg.appendChild(s('rect', { x: -2.2 + i * 1.5, y: -1.7 + j * 1.8, width: 1.3, height: 1.5, rx: 0.15, fill: i % 2 === j % 2 ? P.redDark : P.red }));
  }
  extras(taken);
  for (const p of scatter(ctx, per(V, 0.12), 4.5, 7, 12, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.3), 1.4, 2.6, 9, taken, V)) rock(ctx, p.x, p.y, p.r);
  clouds(ctx, Math.max(3, density(0.03)));
  birds(ctx);
}

