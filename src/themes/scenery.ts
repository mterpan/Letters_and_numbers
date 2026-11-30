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
import { sfx } from '../audio';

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
  // no trees on the site itself, only rocks
  for (const p of scatter(ctx, per(V, 0.3), 1.4, 2.6, 9, taken, V)) rock(ctx, p.x, p.y, p.r);
  clouds(ctx, Math.max(3, density(0.03)));
  birds(ctx);
}


// ---------------------------------------------------------------------------------------------
// AIRFIELD (Avion)
// ---------------------------------------------------------------------------------------------

export function airfieldScenery(ctx: ThemeCtx, parkedPlane?: (color: string) => SVGGElement) {
  meadow(ctx, '#9cd585', '#b1e09b', '#7cc06c');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx);
  // mown stripes on the grass
  for (let y = AREA.y0; y < AREA.y1; y += 16) g.appendChild(s('rect', { x: AREA.x0, y, width: AREA.x1 - AREA.x0, height: 8, fill: P.grassLight, opacity: 0.35 }));
  // hangars (curved roofs: stripes) with apron and parked planes
  for (const h of placeRects(ctx, per(V, 0.05), 16, 20, 11, 13, 10, taken)) {
    const hg = block(o, h.x, h.y, h.w, h.d, h.rot, P.steelLight, 3, 1.5);
    for (let x = -h.w / 2 + 1.5; x < h.w / 2; x += 2.2) hg.appendChild(s('rect', { x, y: -h.d / 2, width: 0.5, height: h.d, fill: P.steel, opacity: 0.5 }));
    hg.appendChild(s('rect', { x: -h.w / 2, y: -h.d / 2, width: h.w, height: h.d * 0.25, rx: 1.5, fill: P.white, opacity: 0.4 }));
  }
  for (const a of placeRects(ctx, per(V, 0.05), 16, 18, 14, 16, 9, taken)) {
    const ag = s('g', { transform: `translate(${a.x} ${a.y}) rotate(${a.rot})` });
    ag.appendChild(s('rect', { x: -a.w / 2, y: -a.d / 2, width: a.w, height: a.d, rx: 1.5, fill: P.pavementDark }));
    ag.appendChild(s('circle', { r: Math.min(a.w, a.d) * 0.36, fill: 'none', stroke: P.yellow, 'stroke-width': 0.5, 'stroke-dasharray': '1.5 1' }));
    if (parkedPlane) ag.appendChild(s('g', { transform: `rotate(${ctx.rand.range(0, 360)}) scale(0.85)` }, [parkedPlane(ctx.rand.pick([P.blue, P.teal, P.purple, P.orange]))]));
    g.appendChild(ag);
  }
  // control tower
  for (const t of scatter(ctx, 1, 4, 4, 12, taken, V)) {
    o.appendChild(s('circle', { cx: t.x + 3, cy: t.y + 4, r: 4, fill: P.shadow }));
    o.appendChild(s('circle', { cx: t.x, cy: t.y, r: 4, fill: P.white }));
    o.appendChild(s('circle', { cx: t.x, cy: t.y, r: 3, fill: '#bfe9fb' }));
    o.appendChild(s('circle', { cx: t.x, cy: t.y, r: 1.6, fill: P.steelLight }));
    o.appendChild(s('circle', { cx: t.x, cy: t.y, r: 0.7, fill: P.red, class: 'beacon' }));
  }
  // windsocks (they swing in the wind)
  for (const w of scatter(ctx, 2, 1, 1, 9, taken, V)) {
    g.appendChild(s('circle', { cx: w.x, cy: w.y, r: 0.6, fill: P.ink }));
    const sock = s('g', { transform: `translate(${w.x} ${w.y})` });
    const inner = s('g', { class: 'sway', style: 'animation-duration:1.4s' });
    for (let k = 0; k < 4; k++) inner.appendChild(s('rect', { x: 0.4 + k * 1.3, y: -0.7 + k * 0.08, width: 1.3, height: 1.4 - k * 0.16, fill: k % 2 ? P.white : P.orange }));
    sock.appendChild(inner);
    o.appendChild(sock);
  }
  for (const p of scatter(ctx, per(V, 0.12), 4, 6, 12, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.1), 4, 6, 12, taken)) tree(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(0.4), taken);
  clouds(ctx, Math.max(4, density(0.05)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// SPACE (Fusée)
// ---------------------------------------------------------------------------------------------

export function spaceScenery(ctx: ThemeCtx): { astronaut?: { x: number; y: number; el: SVGGElement } } {
  meadow(ctx, P.night, P.nightMid, P.nightDeep, { tufts: false });
  const g = ctx.stage.layers.ground;
  const taken: Placed[] = [];
  const V = view(ctx);
  // nebula clouds
  for (let i = 0; i < 5; i++) {
    const x = ctx.rand.range(V.x0, V.x1);
    const y = ctx.rand.range(V.y0, V.y1);
    g.appendChild(s('ellipse', { cx: x, cy: y, rx: ctx.rand.range(20, 40), ry: ctx.rand.range(12, 24), fill: ctx.rand.pick([P.purple, P.pink, P.blue]), opacity: 0.12 }));
  }
  // star field: tiny dots + twinkling stars
  for (let i = 0; i < density(2); i++) {
    g.appendChild(s('circle', { cx: ctx.rand.range(AREA.x0, AREA.x1), cy: ctx.rand.range(AREA.y0, AREA.y1), r: ctx.rand.range(0.15, 0.4), fill: P.white, opacity: ctx.rand.range(0.4, 0.9) }));
  }
  for (let i = 0; i < per(V, 0.6); i++) {
    const x = ctx.rand.range(V.x0, V.x1);
    const y = ctx.rand.range(V.y0, V.y1);
    const r = ctx.rand.range(0.6, 1.2);
    g.appendChild(s('path', { d: `M${x} ${y - r * 2} L${x + r * 0.4} ${y - r * 0.4} L${x + r * 2} ${y} L${x + r * 0.4} ${y + r * 0.4} L${x} ${y + r * 2} L${x - r * 0.4} ${y + r * 0.4} L${x - r * 2} ${y} L${x - r * 0.4} ${y - r * 0.4} Z`, fill: P.yellowLight, class: 'shimmer', style: `animation-delay:${(-ctx.rand() * 3).toFixed(2)}s;animation-duration:${(1.8 + ctx.rand() * 2).toFixed(2)}s` }));
  }
  // planets (some with rings / moons) that slowly turn
  const planetCols = [
    [P.orange, '#ffc58a'],
    [P.teal, '#8ff0d2'],
    [P.pink, '#ffc3d9'],
    [P.blue, '#a8d8ff'],
    [P.purple, '#d3c4ff'],
  ];
  for (const p of scatter(ctx, Math.max(3, per(V, 0.08)), 5, 11, 10, taken, V)) {
    const [c1, c2] = ctx.rand.pick(planetCols);
    const pg = s('g', { transform: `translate(${p.x} ${p.y})` });
    const spin = s('g', { class: 'spin', style: `animation-duration:${(20 + ctx.rand() * 30).toFixed(0)}s` });
    spin.appendChild(s('circle', { r: p.r, fill: c1 }));
    for (let k = -2; k <= 2; k++) spin.appendChild(s('rect', { x: -p.r, y: k * p.r * 0.32 - p.r * 0.08, width: p.r * 2, height: p.r * 0.16, fill: c2, opacity: 0.6, 'clip-path': 'none' }));
    spin.appendChild(s('circle', { cx: p.r * 0.35, cy: -p.r * 0.2, r: p.r * 0.22, fill: c2, opacity: 0.7 }));
    pg.appendChild(s('circle', { r: p.r, fill: 'none', stroke: c2, 'stroke-width': 0 }));
    pg.appendChild(spin);
    // shade for volume
    pg.appendChild(s('path', { d: `M${p.r * 0.2} ${-p.r * 0.98} A${p.r} ${p.r} 0 0 1 ${p.r * 0.2} ${p.r * 0.98} A${p.r * 0.75} ${p.r} 0 0 0 ${p.r * 0.2} ${-p.r * 0.98} Z`, fill: P.nightDeep, opacity: 0.25 }));
    if (ctx.rand() < 0.4) pg.appendChild(s('ellipse', { rx: p.r * 1.7, ry: p.r * 0.45, fill: 'none', stroke: c2, 'stroke-width': 0.9, opacity: 0.85, transform: `rotate(${ctx.rand.range(-30, 30)})` }));
    else {
      const moon = s('g', { class: 'spin', style: `animation-duration:${(6 + ctx.rand() * 6).toFixed(1)}s` });
      moon.appendChild(s('circle', { cx: p.r * 1.6, r: p.r * 0.22, fill: P.rockLight }));
      pg.appendChild(moon);
    }
    ctx.stage.layers.ground.appendChild(pg);
    ctx.stage.tappables.push({ x: p.x, y: p.y, r: p.r + 1, tap: () => pg.animate([{ transform: `translate(${p.x}px, ${p.y}px) scale(1)` }, { transform: `translate(${p.x}px, ${p.y}px) scale(1.25)` }, { transform: `translate(${p.x}px, ${p.y}px) scale(1)` }], { duration: 450 }) });
  }
  // asteroids
  for (const p of scatter(ctx, per(V, 0.15), 1, 2.4, 9, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 6), transform: `translate(${p.x} ${p.y})`, fill: P.mountainDark }));
    g.appendChild(s('circle', { cx: p.x - p.r * 0.2, cy: p.y - p.r * 0.2, r: p.r * 0.3, fill: P.mountain }));
  }
  // shooting stars from time to time
  const shoot = () => {
    if (ctx.scope.dead) return;
    const vb = ctx.stage.vb;
    const x0 = vb.x + Math.random() * vb.w;
    const y0 = vb.y + Math.random() * vb.h * 0.5;
    void ctx.scope.tween(0.7, (k) => {
      ctx.stage.particles.emit({ x: x0 + k * 40, y: y0 + k * 20, maxLife: 0.5, size: 0.8, sizeEnd: 0.1, color: P.white, shape: 'circle', front: false });
    }, (k) => k);
    ctx.scope.later(3 + Math.random() * 4, shoot);
  };
  ctx.scope.later(2, shoot);
  // a little astronaut floating around
  const [a] = scatter(ctx, 1, 4, 4, 12, taken, V);
  if (!a) return {};
  const el = astronaut();
  ctx.stage.layers.sky.appendChild(el);
  ctx.scope.add((_dt, t) => place(el, a.x + Math.sin(t * 0.4) * 3, a.y + Math.cos(t * 0.3) * 2, Math.sin(t * 0.5) * 25));
  return { astronaut: { x: a.x, y: a.y, el } };
}

function astronaut(): SVGGElement {
  const g = s('g');
  const b = s('g');
  b.appendChild(s('rect', { x: -2.2, y: -2.6, width: 4.4, height: 3, rx: 1, fill: P.steelLight })); // backpack
  b.appendChild(s('ellipse', { cy: 0.6, rx: 2.4, ry: 2.6, fill: P.white }));
  for (const x of [-2.6, 2.6]) b.appendChild(s('ellipse', { cx: x, cy: 0.8, rx: 0.9, ry: 1.6, fill: P.white }));
  for (const x of [-1.2, 1.2]) b.appendChild(s('ellipse', { cx: x, cy: 3.4, rx: 0.9, ry: 1.2, fill: P.white }));
  b.appendChild(s('circle', { cy: -1.2, r: 2.2, fill: P.white }));
  b.appendChild(s('ellipse', { cy: -1.1, rx: 1.5, ry: 1.2, fill: P.blueDark }));
  b.appendChild(s('ellipse', { cx: -0.5, cy: -1.5, rx: 0.5, ry: 0.3, fill: P.white, opacity: 0.7 }));
  b.appendChild(s('rect', { x: -0.8, y: 0.8, width: 1.6, height: 1, rx: 0.2, fill: P.orange }));
  g.appendChild(b);
  return g;
}

// ---------------------------------------------------------------------------------------------
// FLOWER GARDEN (Papillon)
// ---------------------------------------------------------------------------------------------

export function gardenScenery(ctx: ThemeCtx) {
  meadow(ctx, '#9ad986', '#b4e5a0', '#7cc56e');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx);
  // gravel garden paths
  for (let i = 0; i < 2; i++) {
    const y = ctx.rand.range(V.y0, V.y1);
    const d = `M${AREA.x0} ${y} Q${(V.x0 + V.x1) / 2} ${y + ctx.rand.range(-30, 30)} ${AREA.x1} ${y + ctx.rand.range(-20, 20)}`;
    g.appendChild(s('path', { d, fill: 'none', stroke: P.sandDark, 'stroke-width': 6.5 }));
    g.appendChild(s('path', { d, fill: 'none', stroke: P.sand, 'stroke-width': 5.5 }));
  }
  // round flower beds bursting with colour
  for (const p of scatter(ctx, per(V, 0.12), 5, 9, 10, taken, V)) {
    g.appendChild(s('circle', { cx: p.x + 0.6, cy: p.y + 0.8, r: p.r, fill: P.shadow }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r, fill: P.leafDark }));
    const cols = [P.pink, P.yellow, P.white, P.purple, P.red, P.orange];
    const main = ctx.rand.pick(cols);
    for (let k = 0; k < p.r * 3; k++) {
      const a = ctx.rand() * Math.PI * 2;
      const rr = Math.sqrt(ctx.rand()) * p.r * 0.85;
      const fx = p.x + Math.cos(a) * rr;
      const fy = p.y + Math.sin(a) * rr;
      const col = ctx.rand() < 0.7 ? main : ctx.rand.pick(cols);
      for (let q = 0; q < 5; q++) {
        const b = (q / 5) * Math.PI * 2;
        g.appendChild(s('circle', { cx: fx + Math.cos(b) * 0.55, cy: fy + Math.sin(b) * 0.55, r: 0.45, fill: col }));
      }
      g.appendChild(s('circle', { cx: fx, cy: fy, r: 0.35, fill: col === P.yellow ? P.orange : P.yellow }));
    }
  }
  // trimmed hedges
  for (const h of placeRects(ctx, per(V, 0.04), 14, 22, 3.5, 4, 9, taken)) {
    const hg = block(o, h.x, h.y, h.w, h.d, h.rot, P.leafDark, 1.5, 1.8);
    hg.appendChild(s('rect', { x: -h.w / 2 + 0.6, y: -h.d / 2 + 0.5, width: h.w - 1.2, height: h.d * 0.45, rx: 1.2, fill: P.leaf }));
  }
  // beehive
  for (const b of scatter(ctx, 1, 2.5, 2.5, 10, taken, V)) {
    o.appendChild(s('circle', { cx: b.x + 0.8, cy: b.y + 1, r: 2.5, fill: P.shadow }));
    for (const [r, c] of [
      [2.5, '#f2b33d'],
      [1.8, P.yellow],
      [1, '#f2b33d'],
    ] as const)
      o.appendChild(s('circle', { cx: b.x, cy: b.y, r, fill: c }));
    o.appendChild(s('circle', { cx: b.x + 1.6, cy: b.y + 0.6, r: 0.5, fill: P.ink }));
  }
  // watering can + a bench
  for (const p of scatter(ctx, per(V, 0.15), 3.5, 5.5, 11, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.2), 2, 3, 10, taken, V)) bush(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(2.2), taken);
  clouds(ctx, Math.max(3, density(0.03)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// MOUNTAINS (Hélicoptère)
// ---------------------------------------------------------------------------------------------

export function mountainScenery(ctx: ThemeCtx) {
  meadow(ctx, '#8fcf7c', '#a6db92', '#6fb862');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 10);
  // mountain peaks seen from above: rocky cones with snow caps and a sunny side
  for (const m of scatter(ctx, Math.max(3, per(V, 0.07)), 9, 16, 9, taken, V)) {
    const at = `translate(${m.x} ${m.y})`;
    o.appendChild(s('path', { d: blobPath(ctx, m.r * 1.05, 8), transform: `${at} translate(${m.r * 0.25} ${m.r * 0.3})`, fill: P.shadow }));
    o.appendChild(s('path', { d: blobPath(ctx, m.r, 8), transform: at, fill: P.mountainDark }));
    o.appendChild(s('path', { d: blobPath(ctx, m.r * 0.78, 8), transform: `${at} translate(${-m.r * 0.12} ${-m.r * 0.12})`, fill: P.mountain }));
    o.appendChild(s('path', { d: blobPath(ctx, m.r * 0.42, 7), transform: `${at} translate(${-m.r * 0.1} ${-m.r * 0.1})`, fill: P.snow }));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      o.appendChild(s('path', { d: `M${m.x + Math.cos(a) * m.r * 0.4} ${m.y + Math.sin(a) * m.r * 0.4} L${m.x + Math.cos(a) * m.r * 0.85} ${m.y + Math.sin(a) * m.r * 0.85}`, stroke: P.mountainDark, 'stroke-width': 0.6, opacity: 0.6 }));
    }
  }
  // a mountain lake
  for (const l of scatter(ctx, 1, 8, 11, 10, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, l.r * 1.1, 9), transform: `translate(${l.x} ${l.y})`, fill: P.rockLight }));
    g.appendChild(s('path', { d: blobPath(ctx, l.r, 9), transform: `translate(${l.x} ${l.y})`, fill: P.water }));
    g.appendChild(s('ellipse', { cx: l.x, cy: l.y, rx: l.r * 0.3, ry: 0.5, fill: P.white, class: 'shimmer' }));
  }
  // pine forest
  for (const p of scatter(ctx, per(V, 0.45), 3, 5, 10, taken, V)) tree(ctx, p.x, p.y, p.r, 'pine');
  for (const p of scatter(ctx, density(0.2), 3, 5, 10, taken)) tree(ctx, p.x, p.y, p.r, 'pine');
  for (const p of scatter(ctx, per(V, 0.25), 1.4, 2.6, 9, taken, V)) rock(ctx, p.x, p.y, p.r);
  clouds(ctx, Math.max(4, density(0.05)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// PREHISTORIC (Dinosaure)
// ---------------------------------------------------------------------------------------------

/** Top-view palm / fern: fronds radiating from the centre. */
export function palm(ctx: ThemeCtx, x: number, y: number, r: number, col = P.leaf) {
  ctx.stage.layers.ground.appendChild(s('ellipse', { cx: x + r * 0.35, cy: y + r * 0.45, rx: r, ry: r * 0.9, fill: P.shadow }));
  const g = s('g', { transform: `translate(${x} ${y})` });
  const sway = s('g', { class: 'sway', style: `animation-delay:${(-ctx.rand() * 4).toFixed(2)}s` });
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360 + ctx.rand.range(-10, 10);
    const f = s('g', { transform: `rotate(${a})` });
    f.appendChild(s('path', { d: `M0 0 Q${r * 0.5} ${-r * 0.32} ${r} 0 Q${r * 0.5} ${r * 0.32} 0 0 Z`, fill: col }));
    f.appendChild(s('path', { d: `M0 0 L${r * 0.95} 0`, stroke: P.leafDark, 'stroke-width': 0.35 }));
    sway.appendChild(f);
  }
  sway.appendChild(s('circle', { r: r * 0.16, fill: P.trunk }));
  g.appendChild(sway);
  ctx.stage.layers.overhead.appendChild(g);
}

export function prehistoricScenery(ctx: ThemeCtx): { volcano?: { x: number; y: number; erupt: () => void } } {
  meadow(ctx, '#a6cf7c', '#bcdc93', '#86b866');
  const g = ctx.stage.layers.ground;
  const taken: Placed[] = [];
  const V = view(ctx, 8);
  // dry earth patches
  for (let i = 0; i < per(V, 0.1); i++) g.appendChild(s('ellipse', { cx: ctx.rand.range(V.x0, V.x1), cy: ctx.rand.range(V.y0, V.y1), rx: ctx.rand.range(8, 18), ry: ctx.rand.range(5, 12), fill: P.earth, opacity: 0.7 }));
  // a lake
  for (const l of scatter(ctx, 1, 9, 13, 10, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, l.r * 1.1, 9), transform: `translate(${l.x} ${l.y})`, fill: P.earthDark }));
    g.appendChild(s('path', { d: blobPath(ctx, l.r, 9), transform: `translate(${l.x} ${l.y})`, fill: P.water }));
    g.appendChild(s('ellipse', { cx: l.x, cy: l.y, rx: l.r * 0.3, ry: 0.5, fill: P.white, class: 'shimmer' }));
  }
  // volcano with a glowing crater and smoke
  let volcano: { x: number; y: number; erupt: () => void } | undefined;
  for (const v of scatter(ctx, 1, 12, 12, 10, taken, V)) {
    const o = ctx.stage.layers.overhead;
    const at = `translate(${v.x} ${v.y})`;
    o.appendChild(s('path', { d: blobPath(ctx, 12.5, 9), transform: `${at} translate(3 3.5)`, fill: P.shadow }));
    o.appendChild(s('path', { d: blobPath(ctx, 12, 9), transform: at, fill: '#8a6f5c' }));
    o.appendChild(s('path', { d: blobPath(ctx, 8.5, 8), transform: `${at} translate(-1 -1)`, fill: '#a3836b' }));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      o.appendChild(s('path', { d: `M${v.x + Math.cos(a) * 3.5} ${v.y + Math.sin(a) * 3.5} L${v.x + Math.cos(a) * 10} ${v.y + Math.sin(a) * 10}`, stroke: '#7a604f', 'stroke-width': 0.7 }));
    }
    o.appendChild(s('circle', { cx: v.x, cy: v.y, r: 3.6, fill: '#5e4a3f' }));
    o.appendChild(s('circle', { cx: v.x, cy: v.y, r: 2.4, fill: P.lava, class: 'shimmer-soft' }));
    o.appendChild(s('circle', { cx: v.x, cy: v.y, r: 1.2, fill: P.yellow }));
    ctx.scope.add((dt) => {
      if (Math.random() < dt * 3) ctx.stage.particles.emit({ x: v.x, y: v.y, vx: 3 + Math.random() * 2, vy: -2, drag: 1, size: 1.4, sizeEnd: 5, maxLife: 2.6, color: '#bdb3c4', alpha: 0.55, shape: 'puff', front: true });
    });
    const erupt = () => {
      sfx.rumble();
      ctx.stage.particles.burst(30, () => {
        const a = Math.random() * Math.PI * 2;
        const sp = 15 + Math.random() * 25;
        return { x: v.x, y: v.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 10, gravity: 30, drag: 1, size: 0.8 + Math.random(), sizeEnd: 0.3, maxLife: 1.2, color: Math.random() < 0.5 ? P.lava : P.yellow, shape: 'circle' };
      });
    };
    ctx.stage.tappables.push({ x: v.x, y: v.y, r: 10, tap: erupt });
    volcano = { x: v.x, y: v.y, erupt };
  }
  // a nest of eggs
  for (const n of scatter(ctx, 1, 3.5, 3.5, 9, taken, V)) {
    g.appendChild(s('circle', { cx: n.x, cy: n.y, r: 3.5, fill: P.wood }));
    g.appendChild(s('circle', { cx: n.x, cy: n.y, r: 2.6, fill: P.woodDark }));
    for (const [dx, dy, c] of [
      [-0.9, -0.5, P.cream],
      [0.9, -0.3, '#d6f0c8'],
      [0, 0.9, P.cream],
    ] as const) {
      g.appendChild(s('ellipse', { cx: n.x + dx, cy: n.y + dy, rx: 1, ry: 1.25, fill: c }));
      g.appendChild(s('circle', { cx: n.x + dx + 0.3, cy: n.y + dy - 0.3, r: 0.2, fill: P.leaf }));
    }
  }
  for (const p of scatter(ctx, per(V, 0.3), 4.5, 7.5, 11, taken, V)) palm(ctx, p.x, p.y, p.r, ctx.rand() < 0.5 ? P.leaf : '#5aa864');
  for (const p of scatter(ctx, density(0.15), 4.5, 7.5, 11, taken)) palm(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.3), 1.6, 3.2, 9, taken, V)) rock(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.2), 2, 3, 9, taken, V)) bush(ctx, p.x, p.y, p.r);
  clouds(ctx, Math.max(3, density(0.03)));
  birds(ctx);
  return { volcano };
}

// ---------------------------------------------------------------------------------------------
// UNDERGROWTH AFTER THE RAIN (Escargot)
// ---------------------------------------------------------------------------------------------

export function undergrowthScenery(ctx: ThemeCtx) {
  meadow(ctx, '#86c470', '#9dd286', '#6aad5c');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 8);
  // big leaves on the ground (lettuce / hosta), with veins
  for (const p of scatter(ctx, per(V, 0.15), 5, 9, 10, taken, V)) {
    const rot = ctx.rand.range(0, 360);
    const lg = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${rot})` });
    const col = ctx.rand.pick([P.leafLight, P.leaf, '#a6dc7e']);
    lg.appendChild(s('path', { d: `M${-p.r} 0 Q0 ${-p.r * 0.9} ${p.r} 0 Q0 ${p.r * 0.9} ${-p.r} 0 Z`, fill: P.shadow, transform: 'translate(0.6 0.8)' }));
    lg.appendChild(s('path', { d: `M${-p.r} 0 Q0 ${-p.r * 0.9} ${p.r} 0 Q0 ${p.r * 0.9} ${-p.r} 0 Z`, fill: col }));
    lg.appendChild(s('path', { d: `M${-p.r} 0 L${p.r * 0.95} 0`, stroke: P.leafDark, 'stroke-width': 0.4, opacity: 0.6 }));
    for (let k = -2; k <= 2; k++) lg.appendChild(s('path', { d: `M${k * p.r * 0.3} 0 l${p.r * 0.2} ${-p.r * 0.35} M${k * p.r * 0.3} 0 l${p.r * 0.2} ${p.r * 0.35}`, stroke: P.leafDark, 'stroke-width': 0.3, opacity: 0.5 }));
    // dew drop
    lg.appendChild(s('circle', { cx: p.r * 0.2, cy: -p.r * 0.2, r: 0.6, fill: P.waterLight, opacity: 0.9 }));
    lg.appendChild(s('circle', { cx: p.r * 0.1, cy: -p.r * 0.28, r: 0.2, fill: P.white }));
    g.appendChild(lg);
  }
  // mushrooms (red caps with white dots)
  for (const p of scatter(ctx, per(V, 0.25), 1.6, 3, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 0.6, cy: p.y + 0.8, r: p.r, fill: P.shadow }));
    const cap = s('g', { transform: `translate(${p.x} ${p.y})` });
    cap.appendChild(s('circle', { r: p.r, fill: ctx.rand() < 0.7 ? P.red : P.orange }));
    for (let k = 0; k < 4; k++) {
      const a = ctx.rand() * 6.28;
      cap.appendChild(s('circle', { cx: Math.cos(a) * p.r * 0.55, cy: Math.sin(a) * p.r * 0.55, r: p.r * 0.17, fill: P.white }));
    }
    o.appendChild(cap);
    ctx.stage.tappables.push({ x: p.x, y: p.y, r: p.r + 1, tap: () => { sfx.boing(); cap.animate([{ transform: `translate(${p.x}px,${p.y}px) scale(1)` }, { transform: `translate(${p.x}px,${p.y}px) scale(1.35)` }, { transform: `translate(${p.x}px,${p.y}px) scale(1)` }], { duration: 400 }); } });
  }
  // strawberries
  for (const p of scatter(ctx, per(V, 0.12), 1.2, 1.2, 9, taken, V)) {
    g.appendChild(s('path', { d: `M${p.x} ${p.y - 1.4} Q${p.x + 1.4} ${p.y - 0.6} ${p.x} ${p.y + 1.6} Q${p.x - 1.4} ${p.y - 0.6} ${p.x} ${p.y - 1.4} Z`, fill: P.red }));
    g.appendChild(s('path', { d: `M${p.x - 0.8} ${p.y - 1.4} L${p.x} ${p.y - 1} L${p.x + 0.8} ${p.y - 1.4}`, stroke: P.leafDark, 'stroke-width': 0.4, fill: 'none' }));
  }
  // puddles reflecting the sky
  for (const p of scatter(ctx, per(V, 0.08), 3, 5, 9, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 7), transform: `translate(${p.x} ${p.y})`, fill: P.waterLight, opacity: 0.85 }));
    g.appendChild(s('ellipse', { cx: p.x - p.r * 0.2, cy: p.y - p.r * 0.2, rx: p.r * 0.4, ry: 0.35, fill: P.white, class: 'shimmer' }));
  }
  for (const p of scatter(ctx, per(V, 0.3), 1.2, 2.4, 9, taken, V)) rock(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.15), 4, 6.5, 12, taken, V)) tree(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(0.6), taken);
  clouds(ctx, Math.max(3, density(0.04)));
}

// ---------------------------------------------------------------------------------------------
// POND (Grenouille)
// ---------------------------------------------------------------------------------------------

export function pondScenery(ctx: ThemeCtx) {
  meadow(ctx, '#5fbde6', '#7fcdf0', '#45a8d8', { tufts: false });
  const g = ctx.stage.layers.ground;
  const taken: Placed[] = [];
  const V = view(ctx, 8);
  // grassy banks and islands
  for (const p of scatter(ctx, per(V, 0.05), 10, 18, 11, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.08, 9), transform: `translate(${p.x} ${p.y})`, fill: P.sand }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 9), transform: `translate(${p.x} ${p.y})`, fill: P.grass }));
    for (let k = 0; k < 5; k++) {
      const a = ctx.rand() * 6.28;
      const rx = p.x + Math.cos(a) * p.r * 0.95;
      const ry = p.y + Math.sin(a) * p.r * 0.85;
      g.appendChild(s('g', { transform: `translate(${rx} ${ry})`, class: 'sway' }, [s('path', { d: 'M-0.6 0 l-0.3 -2.4 M0 0 l0 -2.8 M0.6 0 l0.3 -2.4', stroke: P.leafDark, 'stroke-width': 0.4, 'stroke-linecap': 'round' }), s('ellipse', { cy: -2.7, rx: 0.35, ry: 0.8, fill: P.trunk })]));
    }
    if (p.r > 13) tree(ctx, p.x, p.y, p.r * 0.45);
  }
  // ripples drifting on the water
  for (let i = 0; i < per(V, 0.5); i++) {
    const x = ctx.rand.range(V.x0, V.x1);
    const y = ctx.rand.range(V.y0, V.y1);
    g.appendChild(s('path', { d: `M${x - 2} ${y} q1 -0.6 2 0 t2 0`, fill: 'none', stroke: P.waterLight, 'stroke-width': 0.4, 'stroke-linecap': 'round', class: 'shimmer', style: `animation-delay:${(-ctx.rand() * 2.6).toFixed(2)}s` }));
  }
  // floating lily pads and water lilies
  for (const p of scatter(ctx, per(V, 0.35), 1.6, 3, 8, taken, V)) {
    const rot = ctx.rand.range(0, 360);
    g.appendChild(s('path', { d: `M0 0 m${p.r} 0 a${p.r} ${p.r} 0 1 1 ${-p.r * 0.3} ${-p.r * 0.75} z`, transform: `translate(${p.x} ${p.y}) rotate(${rot})`, fill: ctx.rand() < 0.5 ? P.leaf : P.leafLight }));
    if (ctx.rand() < 0.25) g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.35, fill: P.pink }));
  }
  // a floating log
  for (const l of placeRects(ctx, 1, 14, 14, 3, 3, 9, taken, [0, 30, 60, 120])) {
    const lg = block(g, l.x, l.y, l.w, l.d, l.rot, P.trunk, 1, 1.5);
    lg.appendChild(s('ellipse', { cx: l.w / 2 - 0.3, rx: 0.8, ry: 1.4, fill: '#c08a62' }));
    lg.appendChild(s('rect', { x: -l.w / 2 + 1, y: -0.5, width: l.w - 3, height: 0.4, fill: P.woodDark, opacity: 0.5 }));
  }
  // dragonflies darting around
  for (let i = 0; i < 2; i++) dragonfly(ctx, V);
  clouds(ctx, Math.max(3, density(0.03)), 0.8);
}

function dragonfly(ctx: ThemeCtx, V: Area) {
  const d = s('g');
  for (const [x, w] of [
    [0.6, 2.4],
    [-0.4, 2],
  ])
    for (const side of [-1, 1]) d.appendChild(s('ellipse', { cx: x, cy: side * w * 0.6, rx: 0.6, ry: w * 0.6, fill: P.white, opacity: 0.7, class: 'buzz' }));
  d.appendChild(s('rect', { x: -3, y: -0.25, width: 4.4, height: 0.5, rx: 0.25, fill: P.teal }));
  d.appendChild(s('circle', { cx: 1.6, r: 0.6, fill: P.blueDark }));
  ctx.stage.layers.sky.appendChild(d);
  let x = ctx.rand.range(V.x0, V.x1);
  let y = ctx.rand.range(V.y0, V.y1);
  let tx = x;
  let ty = y;
  let pause = 0;
  ctx.scope.add((dt) => {
    if (pause > 0) {
      pause -= dt;
      return;
    }
    const dd = Math.hypot(tx - x, ty - y);
    if (dd < 1) {
      tx = ctx.rand.range(V.x0 + 10, V.x1 - 10);
      ty = ctx.rand.range(V.y0 + 10, V.y1 - 10);
      pause = ctx.rand.range(0.4, 1.4);
      return;
    }
    const sp = Math.min(dd, dt * 40);
    x += ((tx - x) / dd) * sp;
    y += ((ty - y) / dd) * sp;
    place(d, x, y, (Math.atan2(ty - y, tx - x) * 180) / Math.PI);
  });
}

// ---------------------------------------------------------------------------------------------
// ICE FLOE (Igloo)
// ---------------------------------------------------------------------------------------------

export function iceScenery(ctx: ThemeCtx): { penguins: Array<{ x: number; y: number; el: SVGGElement }> } {
  meadow(ctx, P.ice, P.snow, P.iceDark, { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 8);
  // open water channels between the floes
  for (const p of scatter(ctx, per(V, 0.05), 8, 15, 11, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.1, 8), transform: `translate(${p.x} ${p.y})`, fill: P.iceBlue }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 8), transform: `translate(${p.x} ${p.y})`, fill: P.waterDark }));
    g.appendChild(s('ellipse', { cx: p.x, cy: p.y, rx: p.r * 0.3, ry: 0.5, fill: P.white, class: 'shimmer' }));
  }
  // cracks in the ice
  for (let i = 0; i < per(V, 0.12); i++) {
    let x = ctx.rand.range(V.x0, V.x1);
    let y = ctx.rand.range(V.y0, V.y1);
    let d = `M${x} ${y}`;
    for (let k = 0; k < 4; k++) {
      x += ctx.rand.range(-5, 5);
      y += ctx.rand.range(-5, 5);
      d += ` L${x} ${y}`;
    }
    g.appendChild(s('path', { d, fill: 'none', stroke: P.iceBlue, 'stroke-width': 0.35, opacity: 0.8 }));
  }
  // snow drifts
  for (let i = 0; i < per(V, 0.2); i++) g.appendChild(s('ellipse', { cx: ctx.rand.range(V.x0, V.x1), cy: ctx.rand.range(V.y0, V.y1), rx: ctx.rand.range(4, 10), ry: ctx.rand.range(2, 5), fill: P.white, opacity: 0.85 }));
  // igloos: dome of snow blocks with an entrance tunnel
  for (const p of scatter(ctx, Math.max(3, per(V, 0.1)), 5.5, 7.5, 11, taken, V)) {
    const rot = ctx.rand.range(0, 360);
    const ig = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${rot})` });
    ig.appendChild(s('circle', { cx: 1.2, cy: 1.5, r: p.r, fill: P.shadow }));
    ig.appendChild(s('rect', { x: p.r * 0.6, y: -1.8, width: p.r * 0.7, height: 3.6, rx: 1.6, fill: P.iceDark }));
    ig.appendChild(s('circle', { r: p.r, fill: P.white }));
    for (let k = 1; k <= 3; k++) ig.appendChild(s('circle', { r: (p.r * k) / 3.4, fill: 'none', stroke: P.iceDark, 'stroke-width': 0.35 }));
    for (let k = 0; k < 8; k++) ig.appendChild(s('path', { d: `M${Math.cos((k / 8) * 6.28) * p.r * 0.3} ${Math.sin((k / 8) * 6.28) * p.r * 0.3} L${Math.cos((k / 8) * 6.28 + 0.3) * p.r} ${Math.sin((k / 8) * 6.28 + 0.3) * p.r}`, stroke: P.iceDark, 'stroke-width': 0.3 }));
    ig.appendChild(s('ellipse', { cx: p.r * 1.3, rx: 0.6, ry: 1.2, fill: P.ink, opacity: 0.6 }));
    ig.appendChild(s('circle', { cx: -p.r * 0.3, cy: -p.r * 0.3, r: p.r * 0.3, fill: P.white, opacity: 0.8 }));
    o.appendChild(ig);
  }
  // penguins standing around (they wobble), seals resting
  const penguins: Array<{ x: number; y: number; el: SVGGElement }> = [];
  for (const p of scatter(ctx, Math.max(4, per(V, 0.35)), 2.8, 2.8, 9, taken, V)) {
    const el = standingPenguin();
    const wrap = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${ctx.rand.range(0, 360)}) scale(1.7)` });
    const wob = s('g', { class: 'sway', style: `animation-duration:${(0.9 + ctx.rand() * 0.6).toFixed(2)}s;animation-delay:${(-ctx.rand()).toFixed(2)}s` });
    wob.appendChild(el);
    wrap.appendChild(wob);
    o.appendChild(wrap);
    penguins.push({ x: p.x, y: p.y, el: wob });
  }
  for (const p of scatter(ctx, Math.max(2, per(V, 0.08)), 4, 4, 9, taken, V)) {
    const sg = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${ctx.rand.range(0, 360)}) scale(1.3)` });
    sg.appendChild(s('ellipse', { cx: 0.5, cy: 0.6, rx: 3.6, ry: 1.7, fill: P.shadow }));
    sg.appendChild(s('ellipse', { rx: 3.6, ry: 1.6, fill: '#9aa4b8' }));
    sg.appendChild(s('circle', { cx: 3, r: 1.3, fill: '#9aa4b8' }));
    sg.appendChild(s('path', { d: 'M-3.4 0 L-4.8 -1 L-4.8 1 Z', fill: '#838da3' }));
    sg.appendChild(s('circle', { cx: 3.6, cy: -0.5, r: 0.25, fill: P.ink }));
    sg.appendChild(s('circle', { cx: 3.6, cy: 0.5, r: 0.25, fill: P.ink }));
    g.appendChild(sg);
  }
  // gentle snowfall
  ctx.scope.add((dt) => {
    if (Math.random() > dt * 8) return;
    const vb = ctx.stage.vb;
    ctx.stage.particles.emit({ x: vb.x + Math.random() * vb.w, y: vb.y - 2, vx: (Math.random() - 0.5) * 3, vy: 6 + Math.random() * 4, wobble: 4, maxLife: (vb.h + 10) / 8, size: 0.4 + Math.random() * 0.4, sizeEnd: 0.4, color: P.white, alpha: 0.9, shape: 'circle' });
  });
  clouds(ctx, Math.max(3, density(0.03)), 0.7);
  return { penguins };
}

export function standingPenguin(): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { cx: 0.4, cy: 0.5, rx: 1.8, ry: 1.5, fill: P.shadow }));
  g.appendChild(s('ellipse', { rx: 1.7, ry: 1.4, fill: P.ink }));
  g.appendChild(s('ellipse', { cx: 0.5, rx: 1.1, ry: 1, fill: P.white }));
  g.appendChild(s('path', { d: 'M1.4 -0.3 L2.3 0 L1.4 0.3 Z', fill: P.orange }));
  g.appendChild(s('circle', { cx: 0.9, cy: -0.45, r: 0.2, fill: P.ink }));
  g.appendChild(s('circle', { cx: 0.9, cy: 0.45, r: 0.2, fill: P.ink }));
  return g;
}

// ---------------------------------------------------------------------------------------------
// JUNGLE (Jungle)
// ---------------------------------------------------------------------------------------------

export function jungleScenery(ctx: ThemeCtx) {
  meadow(ctx, '#5fae5c', '#6fbd68', '#4a964d');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 8);
  // a muddy jungle stream
  for (const p of scatter(ctx, 1, 10, 12, 11, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.12, 9), transform: `translate(${p.x} ${p.y})`, fill: '#8a6f4e' }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 9), transform: `translate(${p.x} ${p.y})`, fill: '#4fb3c9' }));
    g.appendChild(s('ellipse', { cx: p.x, cy: p.y, rx: p.r * 0.3, ry: 0.5, fill: P.white, class: 'shimmer' }));
  }
  // giant monstera leaves on the ground
  for (const p of scatter(ctx, per(V, 0.25), 4, 7, 10, taken, V)) {
    const rot = ctx.rand.range(0, 360);
    const lg = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${rot})` });
    lg.appendChild(s('path', { d: `M0 0 C${p.r * 0.3} ${-p.r} ${p.r * 1.6} ${-p.r * 0.8} ${p.r * 1.8} 0 C${p.r * 1.6} ${p.r * 0.8} ${p.r * 0.3} ${p.r} 0 0 Z`, fill: P.shadow, transform: 'translate(0.8 1)' }));
    lg.appendChild(s('path', { d: `M0 0 C${p.r * 0.3} ${-p.r} ${p.r * 1.6} ${-p.r * 0.8} ${p.r * 1.8} 0 C${p.r * 1.6} ${p.r * 0.8} ${p.r * 0.3} ${p.r} 0 0 Z`, fill: ctx.rand() < 0.5 ? '#2f8a4c' : '#3fa05a' }));
    lg.appendChild(s('path', { d: `M0 0 L${p.r * 1.7} 0`, stroke: '#7ccf8a', 'stroke-width': 0.35 }));
    for (let k = 1; k <= 3; k++) {
      lg.appendChild(s('ellipse', { cx: p.r * 0.45 * k, cy: -p.r * 0.45, rx: p.r * 0.12, ry: p.r * 0.2, fill: '#5fae5c' }));
      lg.appendChild(s('ellipse', { cx: p.r * 0.45 * k, cy: p.r * 0.45, rx: p.r * 0.12, ry: p.r * 0.2, fill: '#5fae5c' }));
    }
    o.appendChild(lg);
  }
  // hibiscus flowers
  for (const p of scatter(ctx, per(V, 0.3), 1.3, 1.6, 9, taken, V)) {
    const col = ctx.rand.pick([P.red, P.pink, P.orange, P.yellow]);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      g.appendChild(s('circle', { cx: p.x + Math.cos(a) * p.r * 0.7, cy: p.y + Math.sin(a) * p.r * 0.7, r: p.r * 0.6, fill: col }));
    }
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.35, fill: P.yellowLight }));
  }
  // tall palms and dense trees
  for (const p of scatter(ctx, per(V, 0.25), 5, 8, 11, taken, V)) palm(ctx, p.x, p.y, p.r, ctx.rand() < 0.5 ? '#3fa05a' : '#2f8a4c');
  for (const p of scatter(ctx, per(V, 0.15), 4.5, 7, 11, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.25), 5, 8, 11, taken)) palm(ctx, p.x, p.y, p.r, '#3fa05a');
  // parrots flying across now and then
  const parrot = () => {
    if (ctx.scope.dead) return;
    const vb = ctx.stage.vb;
    const b = s('g');
    const col = ctx.rand.pick([P.red, P.blue, P.yellow]);
    const wings = s('g', { class: 'buzz', style: 'animation-duration:0.15s' });
    wings.appendChild(s('ellipse', { cy: -1.8, rx: 1.2, ry: 2, fill: col === P.red ? P.blue : P.yellow }));
    wings.appendChild(s('ellipse', { cy: 1.8, rx: 1.2, ry: 2, fill: col === P.red ? P.blue : P.yellow }));
    b.appendChild(wings);
    b.appendChild(s('ellipse', { rx: 2.6, ry: 0.9, fill: col }));
    b.appendChild(s('path', { d: 'M-2.4 0 L-4.6 -0.6 L-4.6 0.6 Z', fill: col }));
    b.appendChild(s('circle', { cx: 2.3, r: 0.8, fill: col }));
    b.appendChild(s('path', { d: 'M2.9 -0.3 L3.7 0 L2.9 0.3 Z', fill: P.ink }));
    ctx.stage.layers.sky.appendChild(b);
    const y0 = vb.y + vb.h * (0.1 + Math.random() * 0.8);
    const left = Math.random() < 0.5;
    let x = left ? vb.x - 8 : vb.x + vb.w + 8;
    ctx.scope.add((dt, t) => {
      x += (left ? 1 : -1) * dt * 26;
      place(b, x, y0 + Math.sin(t * 2) * 3, left ? 0 : 180);
      if (left ? x > vb.x + vb.w + 10 : x < vb.x - 10) {
        b.remove();
        ctx.scope.later(3 + Math.random() * 4, parrot);
        return false;
      }
    });
  };
  ctx.scope.later(1.5, parrot);
}

// ---------------------------------------------------------------------------------------------
// CANYON RIVER (Kayak)
// ---------------------------------------------------------------------------------------------

export function canyonScenery(ctx: ThemeCtx) {
  meadow(ctx, '#86c470', '#9dd286', '#6aad5c');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 8);
  // big boulders and cliffs
  for (const p of scatter(ctx, per(V, 0.12), 5, 11, 10, taken, V)) {
    const at = `translate(${p.x} ${p.y})`;
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 1.05, 7), transform: `${at} translate(${p.r * 0.25} ${p.r * 0.3})`, fill: P.shadow }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r, 7), transform: at, fill: '#b49a86' }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 0.7, 7), transform: `${at} translate(${-p.r * 0.15} ${-p.r * 0.15})`, fill: '#cdb7a3' }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 0.3, 6), transform: `${at} translate(${-p.r * 0.3} ${-p.r * 0.3})`, fill: '#e2d2c2' }));
  }
  // side streams with foam
  for (const p of scatter(ctx, 2, 6, 9, 10, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.1, 8), transform: `translate(${p.x} ${p.y})`, fill: P.sand }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 8), transform: `translate(${p.x} ${p.y})`, fill: P.water }));
    for (let k = 0; k < 3; k++) g.appendChild(s('ellipse', { cx: p.x + ctx.rand.range(-p.r, p.r) * 0.5, cy: p.y + ctx.rand.range(-p.r, p.r) * 0.4, rx: p.r * 0.25, ry: 0.4, fill: P.white, class: 'shimmer', style: `animation-delay:${-k * 0.6}s` }));
  }
  // campsite: a tent and a fire
  for (const t of scatter(ctx, 1, 5, 5, 11, taken, V)) {
    const rot = ctx.rand.range(0, 360);
    const tg = s('g', { transform: `translate(${t.x} ${t.y}) rotate(${rot})` });
    tg.appendChild(s('path', { d: 'M-4 -3.4 L4 -3.4 L4 3.4 L-4 3.4 Z', fill: P.shadow, transform: 'translate(0.8 1)' }));
    tg.appendChild(s('path', { d: 'M-4 -3.4 L4 -3.4 L4 0 L-4 0 Z', fill: P.orange }));
    tg.appendChild(s('path', { d: 'M-4 0 L4 0 L4 3.4 L-4 3.4 Z', fill: '#e8913c' }));
    tg.appendChild(s('path', { d: 'M4 -1 L5.4 0 L4 1 Z', fill: P.ink, opacity: 0.6 }));
    o.appendChild(tg);
    const fx = t.x + 9;
    const fy = t.y + 2;
    g.appendChild(s('circle', { cx: fx, cy: fy, r: 1.8, fill: P.rock }));
    g.appendChild(s('circle', { cx: fx, cy: fy, r: 1.1, fill: P.orange, class: 'shimmer-soft' }));
    ctx.scope.add((dt) => {
      if (Math.random() < dt * 4) ctx.stage.particles.emit({ x: fx, y: fy, vx: 2, vy: -3, drag: 1, size: 0.5, sizeEnd: 2, maxLife: 1.4, color: '#d8d4e6', alpha: 0.6, shape: 'puff', front: true });
    });
  }
  for (const p of scatter(ctx, per(V, 0.4), 3, 5.5, 10, taken, V)) tree(ctx, p.x, p.y, p.r, 'pine');
  for (const p of scatter(ctx, density(0.2), 3, 5.5, 10, taken)) tree(ctx, p.x, p.y, p.r, 'pine');
  for (const p of scatter(ctx, per(V, 0.3), 1.2, 2.4, 9, taken, V)) rock(ctx, p.x, p.y, p.r);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// VEGETABLE PATCH (Lapin)
// ---------------------------------------------------------------------------------------------

export function veggieScenery(ctx: ThemeCtx): { burrows: Pt2[] } {
  meadow(ctx);
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // vegetable beds: rows of carrots, cabbages or lettuces in brown soil
  for (const b of placeRects(ctx, per(V, 0.22), 12, 22, 8, 13, 9, taken)) {
    const bg = s('g', { transform: `translate(${b.x} ${b.y}) rotate(${b.rot})` });
    bg.appendChild(s('rect', { x: -b.w / 2 - 0.8, y: -b.d / 2 - 0.8, width: b.w + 1.6, height: b.d + 1.6, rx: 1.4, fill: P.wood }));
    bg.appendChild(s('rect', { x: -b.w / 2, y: -b.d / 2, width: b.w, height: b.d, rx: 1, fill: P.plowed }));
    const kind = ctx.rand.pick(['carrot', 'cabbage', 'lettuce']);
    for (let y = -b.d / 2 + 2; y < b.d / 2 - 1; y += 3.4) {
      for (let x = -b.w / 2 + 2; x < b.w / 2 - 1; x += 3) {
        if (kind === 'carrot') {
          bg.appendChild(s('circle', { cx: x, cy: y + 0.6, r: 0.55, fill: P.orange }));
          for (const a of [-30, 0, 30]) bg.appendChild(s('ellipse', { cx: x, cy: y - 0.6, rx: 0.3, ry: 1, fill: P.leaf, transform: `rotate(${a} ${x} ${y})` }));
        } else if (kind === 'cabbage') {
          bg.appendChild(s('circle', { cx: x, cy: y, r: 1.3, fill: '#a6dc7e' }));
          bg.appendChild(s('circle', { cx: x, cy: y, r: 0.7, fill: '#c9efa8' }));
        } else {
          for (let k = 0; k < 5; k++) bg.appendChild(s('ellipse', { cx: x + Math.cos(k) * 0.6, cy: y + Math.sin(k) * 0.6, rx: 0.8, ry: 0.5, fill: k % 2 ? P.leafLight : '#8fd27a' }));
        }
      }
    }
    g.appendChild(bg);
  }
  // wooden fence posts
  for (const f of placeRects(ctx, per(V, 0.03), 20, 26, 1.2, 1.2, 9, taken)) {
    const fg = block(o, f.x, f.y, f.w, 0.6, f.rot, P.wood, 1, 0.3);
    for (let x = -f.w / 2; x <= f.w / 2; x += 4) fg.appendChild(s('rect', { x: x - 0.6, y: -0.6, width: 1.2, height: 1.2, rx: 0.2, fill: P.woodDark }));
  }
  // sunflowers
  for (const p of scatter(ctx, per(V, 0.15), 2.2, 2.6, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 0.8, cy: p.y + 1, r: p.r, fill: P.shadow }));
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      o.appendChild(s('ellipse', { cx: p.x + Math.cos(a) * p.r * 0.75, cy: p.y + Math.sin(a) * p.r * 0.75, rx: p.r * 0.38, ry: p.r * 0.18, fill: P.yellow, transform: `rotate(${(a * 180) / Math.PI} ${p.x + Math.cos(a) * p.r * 0.75} ${p.y + Math.sin(a) * p.r * 0.75})` }));
    }
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.45, fill: P.trunk }));
  }
  // burrows
  const burrows: Pt2[] = [];
  for (const p of scatter(ctx, Math.max(2, per(V, 0.06)), 2.6, 2.6, 9, taken, V)) {
    g.appendChild(s('ellipse', { cx: p.x, cy: p.y, rx: 3.6, ry: 2.8, fill: P.earthDark }));
    g.appendChild(s('ellipse', { cx: p.x, cy: p.y, rx: 2.2, ry: 1.7, fill: '#5a4636' }));
    burrows.push({ x: p.x, y: p.y });
  }
  for (const p of scatter(ctx, per(V, 0.15), 4, 6.5, 12, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.12), 4, 6.5, 12, taken)) tree(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(0.6), taken);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
  return { burrows };
}
type Pt2 = { x: number; y: number };

// ---------------------------------------------------------------------------------------------
// RACE CIRCUIT (Moto)
// ---------------------------------------------------------------------------------------------

export function circuitScenery(ctx: ThemeCtx) {
  meadow(ctx, '#8fd17a', '#a3dc8e', '#77c066');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // mown stripes
  for (let x = AREA.x0; x < AREA.x1; x += 14) g.appendChild(s('rect', { x, y: AREA.y0, width: 7, height: AREA.y1 - AREA.y0, fill: P.grassLight, opacity: 0.4 }));
  // grandstands full of colourful spectators
  for (const st of placeRects(ctx, per(V, 0.05), 20, 26, 7, 8, 10, taken)) {
    const sg = block(o, st.x, st.y, st.w, st.d, st.rot, P.steelLight, 3, 0.8);
    for (let r = 0; r < 3; r++)
      for (let x = -st.w / 2 + 1.2; x < st.w / 2 - 0.8; x += 1.6) sg.appendChild(s('circle', { cx: x, cy: -st.d / 2 + 1.6 + r * 2.1, r: 0.6, fill: ctx.rand.pick([P.red, P.blue, P.yellow, P.teal, P.pink, P.orange, P.white]), class: ctx.rand() < 0.3 ? 'shimmer-soft' : undefined }));
    sg.appendChild(s('rect', { x: -st.w / 2, y: st.d / 2 - 1, width: st.w, height: 1, fill: P.red }));
  }
  // tyre stacks
  for (const p of scatter(ctx, per(V, 0.2), 1.6, 1.6, 9, taken, V)) {
    for (const [dx, dy] of [
      [0, 0],
      [2.4, 0],
      [1.2, 2],
    ]) {
      o.appendChild(s('circle', { cx: p.x + dx + 0.5, cy: p.y + dy + 0.6, r: 1.3, fill: P.shadow }));
      o.appendChild(s('circle', { cx: p.x + dx, cy: p.y + dy, r: 1.3, fill: P.ink }));
      o.appendChild(s('circle', { cx: p.x + dx, cy: p.y + dy, r: 0.6, fill: ctx.rand() < 0.5 ? P.red : P.white }));
    }
  }
  // checkered flags waving
  for (const p of scatter(ctx, Math.max(2, per(V, 0.08)), 1, 1, 9, taken, V)) {
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.5, fill: P.ink }));
    const fg = s('g', { transform: `translate(${p.x} ${p.y})` });
    const inner = s('g', { class: 'sway', style: 'animation-duration:0.8s' });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) inner.appendChild(s('rect', { x: 0.4 + i, y: -1.5 + j, width: 1, height: 1, fill: (i + j) % 2 ? P.ink : P.white }));
    fg.appendChild(inner);
    o.appendChild(fg);
  }
  // pit garages
  for (const pg of placeRects(ctx, 1, 22, 22, 6, 6, 10, taken)) {
    const bg = block(o, pg.x, pg.y, pg.w, pg.d, pg.rot, P.white, 2.5, 0.6);
    for (let k = 0; k < 4; k++) bg.appendChild(s('rect', { x: -pg.w / 2 + 1 + k * 5.2, y: -pg.d / 2 + 1, width: 4.4, height: pg.d - 2, rx: 0.4, fill: [P.red, P.blue, P.yellow, P.teal][k] }));
  }
  for (const p of scatter(ctx, per(V, 0.1), 4, 6, 12, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.1), 4, 6, 12, taken)) tree(ctx, p.x, p.y, p.r);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// SNOWY VILLAGE (Neige)
// ---------------------------------------------------------------------------------------------

function snowyPine(ctx: ThemeCtx, x: number, y: number, r: number) {
  ctx.stage.layers.ground.appendChild(s('ellipse', { cx: x + r * 0.4, cy: y + r * 0.5, rx: r, ry: r * 0.9, fill: 'rgba(60,90,140,0.15)' }));
  const g = s('g', { transform: `translate(${x} ${y})` });
  for (const [k, col] of [
    [1, P.leafDark],
    [0.7, P.white],
    [0.55, P.leafDark],
    [0.3, P.white],
  ] as const) {
    let d = '';
    for (let i = 0; i < 16; i++) {
      const rr = (i % 2 ? 0.7 : 1) * r * k;
      const a = (i / 16) * Math.PI * 2;
      d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`;
    }
    g.appendChild(s('path', { d: d + 'Z', fill: col }));
  }
  ctx.stage.layers.overhead.appendChild(g);
}

export function winterScenery(ctx: ThemeCtx): { snowmen: Array<{ x: number; y: number; hat: SVGGElement }> } {
  meadow(ctx, P.snow, P.white, P.iceDark, { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // frozen pond
  for (const p of scatter(ctx, 1, 9, 12, 11, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.08, 9), transform: `translate(${p.x} ${p.y})`, fill: P.iceDark }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 9), transform: `translate(${p.x} ${p.y})`, fill: '#bfe3f5' }));
    for (let k = 0; k < 3; k++) g.appendChild(s('path', { d: `M${p.x - p.r * 0.5 + k * 3} ${p.y - 2} q2 2 4 0`, fill: 'none', stroke: P.white, 'stroke-width': 0.4, opacity: 0.8 }));
  }
  // chalets with snowy roofs and smoking chimneys
  for (const c of placeRects(ctx, per(V, 0.08), 9, 12, 7, 9, 10, taken)) {
    const cg = block(o, c.x, c.y, c.w, c.d, c.rot, P.white, 2.5, 1);
    cg.appendChild(s('rect', { x: -c.w / 2, y: 0, width: c.w, height: c.d / 2, rx: 1, fill: P.iceDark }));
    cg.appendChild(s('rect', { x: -c.w / 2 - 0.4, y: -c.d / 2 - 0.4, width: c.w + 0.8, height: 0.9, rx: 0.4, fill: P.woodDark }));
    cg.appendChild(s('rect', { x: -c.w / 2 - 0.4, y: c.d / 2 - 0.5, width: c.w + 0.8, height: 0.9, rx: 0.4, fill: P.woodDark }));
    const a = (c.rot * Math.PI) / 180;
    const chx = c.x + Math.cos(a) * c.w * 0.25 - Math.sin(a) * -c.d * 0.25;
    const chy = c.y + Math.sin(a) * c.w * 0.25 + Math.cos(a) * -c.d * 0.25;
    o.appendChild(s('rect', { x: chx - 0.9, y: chy - 0.9, width: 1.8, height: 1.8, fill: P.redDark }));
    ctx.scope.add((dt) => {
      if (Math.random() < dt * 2) ctx.stage.particles.emit({ x: chx, y: chy, vx: 3, vy: -2, drag: 1, size: 0.6, sizeEnd: 2.6, maxLife: 2, color: '#e7e4ef', alpha: 0.7, shape: 'puff', front: true });
    });
  }
  // snowmen (their hat hops on tap)
  const snowmen: Array<{ x: number; y: number; hat: SVGGElement }> = [];
  for (const p of scatter(ctx, Math.max(2, per(V, 0.06)), 3, 3, 10, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 1, cy: p.y + 1.2, r: 3, fill: 'rgba(60,90,140,0.15)' }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 3, fill: P.white }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 3, fill: 'none', stroke: P.iceDark, 'stroke-width': 0.3 }));
    o.appendChild(s('circle', { cx: p.x + 0.4, cy: p.y - 0.3, r: 1.9, fill: P.white, stroke: P.iceDark, 'stroke-width': 0.25 }));
    o.appendChild(s('path', { d: `M${p.x - 1.6} ${p.y + 1.2} L${p.x + 2.2} ${p.y + 1.2}`, stroke: P.red, 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
    o.appendChild(s('path', { d: `M${p.x + 1.4} ${p.y - 0.3} L${p.x + 3} ${p.y - 0.1} L${p.x + 1.4} ${p.y + 0.2} Z`, fill: P.orange }));
    const hat = s('g', { transform: `translate(${p.x + 0.4} ${p.y - 0.3})` });
    hat.appendChild(s('circle', { r: 1.3, fill: P.ink }));
    hat.appendChild(s('circle', { r: 0.8, fill: '#26243d' }));
    o.appendChild(hat);
    snowmen.push({ x: p.x, y: p.y, hat });
  }
  // street lamps and footprints
  for (const p of scatter(ctx, per(V, 0.15), 0.8, 0.8, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.9, fill: P.ink }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.5, fill: P.yellowLight }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: 4, fill: P.yellowLight, opacity: 0.25 }));
  }
  for (let i = 0; i < per(V, 0.1); i++) {
    let x = ctx.rand.range(V.x0, V.x1);
    let y = ctx.rand.range(V.y0, V.y1);
    const a = ctx.rand() * 6.28;
    for (let k = 0; k < 6; k++) {
      x += Math.cos(a) * 2;
      y += Math.sin(a) * 2;
      if (clearOfLetter(ctx, { x, y }, 8)) g.appendChild(s('ellipse', { cx: x + (k % 2 ? 0.6 : -0.6) * Math.sin(a), cy: y - (k % 2 ? 0.6 : -0.6) * Math.cos(a), rx: 0.5, ry: 0.35, fill: P.iceDark }));
    }
  }
  for (const p of scatter(ctx, per(V, 0.35), 3, 5.5, 10, taken, V)) snowyPine(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.2), 3, 5.5, 10, taken)) snowyPine(ctx, p.x, p.y, p.r);
  ctx.scope.add((dt) => {
    if (Math.random() > dt * 10) return;
    const vb = ctx.stage.vb;
    ctx.stage.particles.emit({ x: vb.x + Math.random() * vb.w, y: vb.y - 2, vx: (Math.random() - 0.5) * 3, vy: 6 + Math.random() * 4, wobble: 4, maxLife: (vb.h + 10) / 8, size: 0.4 + Math.random() * 0.5, sizeEnd: 0.4, color: P.white, alpha: 0.95, shape: 'circle' });
  });
  return { snowmen };
}

// ---------------------------------------------------------------------------------------------
// BIRD PARK (Oiseau)
// ---------------------------------------------------------------------------------------------

export function birdParkScenery(ctx: ThemeCtx) {
  meadow(ctx, '#95d47f', '#aee09a', '#74bd66');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // birdbath fountain
  for (const p of scatter(ctx, 1, 4, 4, 11, taken, V)) {
    g.appendChild(s('circle', { cx: p.x + 1, cy: p.y + 1.2, r: 4.2, fill: P.shadow }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: 4.2, fill: P.rockLight }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: 3.2, fill: P.water }));
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.8, fill: P.rock }));
    ctx.scope.add((dt) => {
      if (Math.random() < dt * 8) ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 6, vy: -6, gravity: 14, size: 0.3, sizeEnd: 0.2, maxLife: 0.6, color: P.white, shape: 'drop', front: false });
    });
  }
  // birdhouses on poles and bird feeders
  for (const p of scatter(ctx, per(V, 0.1), 2.6, 2.6, 10, taken, V)) {
    const rot = ctx.rand.range(0, 360);
    const hg = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${rot})` });
    hg.appendChild(s('rect', { x: -2.4, y: -2.4, width: 4.8, height: 4.8, rx: 0.5, fill: P.shadow, transform: 'translate(1 1.4)' }));
    const col = ctx.rand.pick([P.red, P.blue, P.yellow, P.teal]);
    hg.appendChild(s('rect', { x: -2.4, y: -2.4, width: 4.8, height: 2.4, rx: 0.4, fill: col }));
    hg.appendChild(s('rect', { x: -2.4, y: 0, width: 4.8, height: 2.4, rx: 0.4, fill: col, opacity: 0.75 }));
    hg.appendChild(s('rect', { x: -2.4, y: -0.2, width: 4.8, height: 0.4, fill: P.white, opacity: 0.6 }));
    o.appendChild(hg);
  }
  // seeds scattered on the ground
  for (let i = 0; i < per(V, 1); i++) {
    const x = ctx.rand.range(V.x0, V.x1);
    const y = ctx.rand.range(V.y0, V.y1);
    g.appendChild(s('ellipse', { cx: x, cy: y, rx: 0.35, ry: 0.22, fill: P.sandDark, transform: `rotate(${ctx.rand.range(0, 180)} ${x} ${y})` }));
  }
  // little birds pecking on the ground
  for (const p of scatter(ctx, per(V, 0.15), 1.4, 1.4, 9, taken, V)) {
    const b = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${ctx.rand.range(0, 360)})` });
    const peck = s('g', { class: 'peck', style: `animation-delay:${(-ctx.rand() * 2).toFixed(2)}s` });
    const col = ctx.rand.pick([P.blue, P.orange, P.trunk, P.yellow]);
    peck.appendChild(s('ellipse', { rx: 1.4, ry: 0.9, fill: col }));
    peck.appendChild(s('path', { d: 'M-1.2 0 L-2.2 -0.5 L-2.2 0.5 Z', fill: col }));
    peck.appendChild(s('circle', { cx: 1.2, r: 0.6, fill: col }));
    peck.appendChild(s('path', { d: 'M1.7 -0.2 L2.3 0 L1.7 0.2 Z', fill: P.orange }));
    b.appendChild(peck);
    g.appendChild(b);
  }
  for (const p of scatter(ctx, per(V, 0.3), 4, 7, 11, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.15), 4, 7, 11, taken)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.15), 2, 3, 9, taken, V)) bush(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(1), taken);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// GARDEN PARTY (Quilles)
// ---------------------------------------------------------------------------------------------

export function partyScenery(ctx: ThemeCtx) {
  meadow(ctx);
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // picnic blankets (gingham) with plates
  for (const b of placeRects(ctx, per(V, 0.06), 10, 12, 8, 9, 9, taken, [0, 20, 70, 110])) {
    const bg = s('g', { transform: `translate(${b.x} ${b.y}) rotate(${b.rot})` });
    const col = ctx.rand.pick([P.red, P.blue, P.teal]);
    bg.appendChild(s('rect', { x: -b.w / 2, y: -b.d / 2, width: b.w, height: b.d, fill: P.white }));
    for (let x = -b.w / 2; x < b.w / 2; x += 2) bg.appendChild(s('rect', { x, y: -b.d / 2, width: 1, height: b.d, fill: col, opacity: 0.5 }));
    for (let y = -b.d / 2; y < b.d / 2; y += 2) bg.appendChild(s('rect', { x: -b.w / 2, y, width: b.w, height: 1, fill: col, opacity: 0.5 }));
    for (const [x, y] of [
      [-2, -1.5],
      [2, 1.5],
    ]) {
      bg.appendChild(s('circle', { cx: x, cy: y, r: 1.4, fill: P.white }));
      bg.appendChild(s('circle', { cx: x, cy: y, r: 0.7, fill: ctx.rand.pick([P.red, P.yellow, P.pink]) }));
    }
    g.appendChild(bg);
  }
  // bunting garlands between poles
  for (const b of placeRects(ctx, per(V, 0.04), 22, 30, 1, 1, 9, taken, [0, 15, 165])) {
    const bg = s('g', { transform: `translate(${b.x} ${b.y}) rotate(${b.rot})` });
    bg.appendChild(s('path', { d: `M${-b.w / 2} 0 Q0 2 ${b.w / 2} 0`, fill: 'none', stroke: P.ink, 'stroke-width': 0.2 }));
    const n = Math.floor(b.w / 2.4);
    for (let k = 0; k <= n; k++) {
      const x = -b.w / 2 + k * 2.4;
      const y = 2 * (1 - Math.pow((2 * x) / b.w, 2)) * 0.5;
      bg.appendChild(s('path', { d: `M${x - 0.8} ${y} L${x + 0.8} ${y} L${x} ${y + 1.6} Z`, fill: [P.red, P.yellow, P.blue, P.teal, P.pink][k % 5] }));
    }
    o.appendChild(bg);
  }
  // balloons tied on stakes, bobbing
  for (const p of scatter(ctx, per(V, 0.1), 2, 2, 9, taken, V)) {
    const col = ctx.rand.pick([P.red, P.pink, P.yellow, P.blue, P.purple, P.teal]);
    const bg = s('g', { transform: `translate(${p.x} ${p.y})` });
    const bob = s('g', { class: 'sway', style: `animation-duration:${(1.8 + ctx.rand()).toFixed(2)}s` });
    bob.appendChild(s('ellipse', { cx: 2, cy: 2.6, rx: 1.8, ry: 2, fill: P.shadow }));
    bob.appendChild(s('ellipse', { rx: 1.8, ry: 2, fill: col }));
    bob.appendChild(s('ellipse', { cx: -0.6, cy: -0.7, rx: 0.5, ry: 0.7, fill: P.white, opacity: 0.6 }));
    bg.appendChild(bob);
    o.appendChild(bg);
    ctx.stage.tappables.push({ x: p.x, y: p.y, r: 2.4, tap: () => { sfx.pop(1.6); bob.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 300 }); } });
  }
  for (const p of scatter(ctx, per(V, 0.15), 4, 6.5, 11, taken, V)) tree(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.15), 4, 6.5, 11, taken)) tree(ctx, p.x, p.y, p.r);
  flowersBed(ctx, density(0.7), taken);
  clouds(ctx, Math.max(3, density(0.04)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// ROBOT LAB (Robot)
// ---------------------------------------------------------------------------------------------

export function labScenery(ctx: ThemeCtx) {
  meadow(ctx, '#cfd6e6', '#dce2ef', '#b9c2d6', { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // floor tiles
  for (let x = Math.floor(AREA.x0 / 10) * 10; x < AREA.x1; x += 10) g.appendChild(s('rect', { x, y: AREA.y0, width: 0.25, height: AREA.y1 - AREA.y0, fill: '#b3bcd2' }));
  for (let y = Math.floor(AREA.y0 / 10) * 10; y < AREA.y1; y += 10) g.appendChild(s('rect', { x: AREA.x0, y, width: AREA.x1 - AREA.x0, height: 0.25, fill: '#b3bcd2' }));
  // glowing circuit traces on the floor
  for (let i = 0; i < per(V, 0.15); i++) {
    let x = Math.round(ctx.rand.range(V.x0, V.x1) / 5) * 5;
    let y = Math.round(ctx.rand.range(V.y0, V.y1) / 5) * 5;
    let d = `M${x} ${y}`;
    for (let k = 0; k < 4; k++) {
      if (k % 2) x += ctx.rand.pick([-10, -5, 5, 10]);
      else y += ctx.rand.pick([-10, -5, 5, 10]);
      d += ` L${x} ${y}`;
    }
    g.appendChild(s('path', { d, fill: 'none', stroke: P.teal, 'stroke-width': 0.5, opacity: 0.6 }));
    g.appendChild(s('circle', { cx: x, cy: y, r: 0.8, fill: P.teal, class: 'shimmer-soft' }));
  }
  // consoles with blinking lights
  for (const c of placeRects(ctx, per(V, 0.08), 10, 14, 5, 6, 9, taken)) {
    const cg = block(o, c.x, c.y, c.w, c.d, c.rot, P.steel, 2, 0.8);
    cg.appendChild(s('rect', { x: -c.w / 2 + 0.8, y: -c.d / 2 + 0.8, width: c.w * 0.45, height: c.d - 1.6, rx: 0.4, fill: P.nightDeep }));
    cg.appendChild(s('path', { d: `M${-c.w / 2 + 1.2} 0 l1 -1 l1 1.5 l1 -2 l1 1.5`, fill: 'none', stroke: P.teal, 'stroke-width': 0.3 }));
    for (let k = 0; k < 4; k++) cg.appendChild(s('circle', { cx: c.w * 0.1 + k * 1.3, cy: -c.d * 0.2, r: 0.45, fill: [P.red, P.yellow, P.teal, P.blue][k], class: 'beacon', style: `animation-delay:${(k * 0.15).toFixed(2)}s` }));
    cg.appendChild(s('rect', { x: c.w * 0.05, y: c.d * 0.05, width: c.w * 0.38, height: 1, rx: 0.4, fill: P.steelLight }));
  }
  // big turning gears
  for (const p of scatter(ctx, per(V, 0.08), 3, 5, 10, taken, V)) {
    const gg = s('g', { transform: `translate(${p.x} ${p.y})` });
    const spin = s('g', { class: 'spin', style: `animation-duration:${(4 + ctx.rand() * 4).toFixed(1)}s` });
    for (let k = 0; k < 8; k++) spin.appendChild(s('rect', { x: -0.7, y: -p.r - 0.8, width: 1.4, height: 1.8, rx: 0.3, fill: P.steel, transform: `rotate(${k * 45})` }));
    spin.appendChild(s('circle', { r: p.r, fill: P.steel }));
    spin.appendChild(s('circle', { r: p.r * 0.45, fill: P.steelLight }));
    spin.appendChild(s('circle', { r: p.r * 0.15, fill: P.ink }));
    gg.appendChild(spin);
    g.appendChild(gg);
  }
  // little drones zipping around
  for (let i = 0; i < 2; i++) {
    const d = s('g');
    for (const [x, y] of [
      [-1.6, -1.6],
      [1.6, -1.6],
      [-1.6, 1.6],
      [1.6, 1.6],
    ]) {
      d.appendChild(s('circle', { cx: x, cy: y, r: 1.1, fill: P.white, opacity: 0.4 }));
      d.appendChild(s('circle', { cx: x, cy: y, r: 0.3, fill: P.ink }));
    }
    d.appendChild(s('rect', { x: -1.2, y: -1.2, width: 2.4, height: 2.4, rx: 0.6, fill: P.orange }));
    d.appendChild(s('circle', { r: 0.5, fill: P.teal, class: 'beacon' }));
    ctx.stage.layers.sky.appendChild(d);
    let x = ctx.rand.range(V.x0, V.x1);
    let y = ctx.rand.range(V.y0, V.y1);
    let tx = x;
    let ty = y;
    ctx.scope.add((dt, t) => {
      const dd = Math.hypot(tx - x, ty - y);
      if (dd < 1) {
        tx = ctx.rand.range(V.x0 + 8, V.x1 - 8);
        ty = ctx.rand.range(V.y0 + 8, V.y1 - 8);
      } else {
        x += ((tx - x) / dd) * Math.min(dd, dt * 18);
        y += ((ty - y) / dd) * Math.min(dd, dt * 18);
      }
      place(d, x, y + Math.sin(t * 3 + i) * 0.6, Math.sin(t + i) * 15);
    });
  }
}

// ---------------------------------------------------------------------------------------------
// DESERT (Serpent)
// ---------------------------------------------------------------------------------------------

function cactus(ctx: ThemeCtx, x: number, y: number, r: number) {
  ctx.stage.layers.ground.appendChild(s('ellipse', { cx: x + r * 0.4, cy: y + r * 0.5, rx: r, ry: r * 0.8, fill: P.shadow }));
  const g = s('g', { transform: `translate(${x} ${y})` });
  g.appendChild(s('circle', { r, fill: '#5aa864' }));
  for (let k = 0; k < 8; k++) g.appendChild(s('path', { d: `M0 0 L${Math.cos((k / 8) * 6.28) * r} ${Math.sin((k / 8) * 6.28) * r}`, stroke: '#3f8f50', 'stroke-width': 0.35 }));
  g.appendChild(s('circle', { r: r * 0.4, fill: '#7cc883' }));
  if (ctx.rand() < 0.5) g.appendChild(s('circle', { cx: r * 0.3, cy: -r * 0.3, r: r * 0.25, fill: P.pink }));
  // arms
  for (const a of [ctx.rand.range(0, 6.28), ctx.rand.range(0, 6.28)]) g.appendChild(s('circle', { cx: Math.cos(a) * r * 1.2, cy: Math.sin(a) * r * 1.2, r: r * 0.45, fill: '#5aa864' }));
  ctx.stage.layers.overhead.appendChild(g);
}

export function desertScenery(ctx: ThemeCtx) {
  meadow(ctx, '#f2d391', '#f7e0aa', '#e3bd72', { tufts: false });
  const g = ctx.stage.layers.ground;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // dune ripples
  for (let i = 0; i < per(V, 0.5); i++) {
    const x = ctx.rand.range(V.x0, V.x1);
    const y = ctx.rand.range(V.y0, V.y1);
    const w = ctx.rand.range(6, 14);
    if (!clearOfLetter(ctx, { x, y }, 9)) continue;
    g.appendChild(s('path', { d: `M${x - w / 2} ${y} q${w / 4} -1.6 ${w / 2} 0 t${w / 2} 0`, fill: 'none', stroke: '#dcb267', 'stroke-width': 0.5, opacity: 0.8 }));
  }
  // oasis with palms
  for (const p of scatter(ctx, 1, 8, 10, 12, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.25, 9), transform: `translate(${p.x} ${p.y})`, fill: P.grass }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 9), transform: `translate(${p.x} ${p.y})`, fill: P.water }));
    g.appendChild(s('ellipse', { cx: p.x, cy: p.y, rx: p.r * 0.3, ry: 0.5, fill: P.white, class: 'shimmer' }));
    for (let k = 0; k < 3; k++) {
      const a = ctx.rand() * 6.28;
      palm(ctx, p.x + Math.cos(a) * p.r * 1.2, p.y + Math.sin(a) * p.r * 1.1, 5);
    }
  }
  // red rocks
  for (const p of scatter(ctx, per(V, 0.15), 2, 5, 9, taken, V)) {
    const at = `translate(${p.x} ${p.y})`;
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.05, 7), transform: `${at} translate(${p.r * 0.3} ${p.r * 0.35})`, fill: P.shadow }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 7), transform: at, fill: '#d98c5f' }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 0.55, 6), transform: `${at} translate(${-p.r * 0.2} ${-p.r * 0.2})`, fill: '#eaa77c' }));
  }
  for (const p of scatter(ctx, per(V, 0.25), 2, 3.4, 9, taken, V)) cactus(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.15), 2, 3.4, 9, taken)) cactus(ctx, p.x, p.y, p.r);
  // a lizard darting around now and then; tumbleweeds rolling
  ctx.scope.add((dt) => {
    if (Math.random() > dt * 0.25) return;
    const vb = ctx.stage.vb;
    const y = vb.y + Math.random() * vb.h;
    const tw = s('g');
    tw.appendChild(s('circle', { r: 2, fill: 'none', stroke: '#b08a5a', 'stroke-width': 0.4 }));
    tw.appendChild(s('circle', { r: 1.2, fill: 'none', stroke: '#b08a5a', 'stroke-width': 0.35 }));
    tw.appendChild(s('path', { d: 'M-2 0 L2 0 M0 -2 L0 2', stroke: '#b08a5a', 'stroke-width': 0.3 }));
    ctx.stage.layers.overhead.appendChild(tw);
    let x = vb.x - 4;
    ctx.scope.add((d2, t) => {
      x += d2 * 16;
      place(tw, x, y + Math.abs(Math.sin(t * 5)) * -1.2, x * 20);
      if (x > vb.x + vb.w + 4) {
        tw.remove();
        return false;
      }
    });
  });
  clouds(ctx, 2, 0.8);
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// BOWLING ALLEY (Quilles)
// ---------------------------------------------------------------------------------------------

export function bowlingScenery(ctx: ThemeCtx) {
  meadow(ctx, '#34386f', '#3d4280', '#2a2d5c', { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // the classic bowling-alley carpet: confetti squiggles, triangles and dots
  const cols = [P.teal, P.pink, P.yellow, P.purple, P.blue];
  for (let i = 0; i < density(1.6); i++) {
    const x = ctx.rand.range(AREA.x0, AREA.x1);
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    const col = ctx.rand.pick(cols);
    const k = ctx.rand();
    if (k < 0.35) g.appendChild(s('path', { d: `M${x} ${y} q1 -1.2 2 0 t2 0`, fill: 'none', stroke: col, 'stroke-width': 0.45, 'stroke-linecap': 'round', opacity: 0.55 }));
    else if (k < 0.65) g.appendChild(s('path', { d: `M${x} ${y - 1} L${x + 1} ${y + 0.7} L${x - 1} ${y + 0.7} Z`, fill: col, opacity: 0.45, transform: `rotate(${ctx.rand.range(0, 360)} ${x} ${y})` }));
    else g.appendChild(s('circle', { cx: x, cy: y, r: 0.55, fill: col, opacity: 0.5 }));
  }
  // neighbouring lanes (light wood, gutters, arrows, pins at the far end)
  for (const l of placeRects(ctx, per(V, 0.05), 50, 70, 11, 11, 8, taken, [90])) {
    const lg = s('g', { transform: `translate(${l.x} ${l.y}) rotate(${l.rot})` });
    lg.appendChild(s('rect', { x: -l.w / 2, y: -7.4, width: l.w, height: 14.8, fill: P.steel }));
    lg.appendChild(s('rect', { x: -l.w / 2, y: -5.6, width: l.w, height: 11.2, fill: '#e9c48a' }));
    for (let y = -5; y < 5.6; y += 1.4) lg.appendChild(s('rect', { x: -l.w / 2, y, width: l.w, height: 0.15, fill: '#d6ab6c', opacity: 0.7 }));
    for (let k = -2; k <= 2; k++) lg.appendChild(s('path', { d: `M${-l.w * 0.1 + Math.abs(k) * 1.6} ${k * 1.8 - 0.6} l1.2 0.6 l-1.2 0.6 z`, fill: P.redDark, opacity: 0.7 }));
    // pins at one end, foul line at the other
    for (const [px, py] of [
      [0, 0],
      [1.6, -1],
      [1.6, 1],
      [3.2, -2],
      [3.2, 0],
      [3.2, 2],
    ])
      lg.appendChild(s('circle', { cx: l.w / 2 - 6 + px, cy: py, r: 0.7, fill: P.white, stroke: P.red, 'stroke-width': 0.2 }));
    lg.appendChild(s('rect', { x: -l.w / 2 + 3, y: -5.6, width: 0.4, height: 11.2, fill: P.red }));
    g.appendChild(lg);
  }
  // ball racks
  for (const r of placeRects(ctx, per(V, 0.08), 12, 12, 3.6, 3.6, 8, taken, [0, 90])) {
    const rg = block(o, r.x, r.y, r.w, r.d, r.rot, P.steel, 1.4, 1.6);
    for (let k = 0; k < 5; k++) {
      rg.appendChild(s('circle', { cx: -4.6 + k * 2.3, r: 1.05, fill: [P.red, P.blue, P.teal, P.purple, P.orange][k] }));
      rg.appendChild(s('circle', { cx: -4.9 + k * 2.3, cy: -0.35, r: 0.3, fill: P.white, opacity: 0.6 }));
    }
  }
  // score screens glowing
  for (const sc of placeRects(ctx, per(V, 0.05), 9, 9, 4, 4, 8, taken, [0, 90])) {
    const sg = block(o, sc.x, sc.y, sc.w, sc.d, sc.rot, P.ink, 1.6, 0.6);
    sg.appendChild(s('rect', { x: -4, y: -1.5, width: 8, height: 3, rx: 0.4, fill: P.nightDeep }));
    for (let k = 0; k < 4; k++) sg.appendChild(s('rect', { x: -3.6 + k * 1.9, y: -1, width: 1.6, height: 2, rx: 0.2, fill: k === 1 ? P.yellow : P.teal, opacity: 0.85, class: k === 1 ? 'shimmer-soft' : undefined }));
  }
  // snack tables with stools
  for (const p of scatter(ctx, per(V, 0.08), 4, 4, 9, taken, V)) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      o.appendChild(s('circle', { cx: p.x + Math.cos(a) * 3.4, cy: p.y + Math.sin(a) * 3.4, r: 1.1, fill: ctx.rand.pick([P.red, P.teal, P.yellow]) }));
    }
    o.appendChild(s('circle', { cx: p.x + 0.6, cy: p.y + 0.8, r: 2.4, fill: 'rgba(0,0,0,0.25)' }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 2.4, fill: P.white }));
    o.appendChild(s('circle', { cx: p.x - 0.6, cy: p.y - 0.4, r: 0.7, fill: P.orange }));
    o.appendChild(s('circle', { cx: p.x + 0.8, cy: p.y + 0.5, r: 0.5, fill: P.red }));
  }
  // disco spots sweeping over the carpet
  for (let i = 0; i < 3; i++) {
    const spot = s('circle', { r: 10, fill: [P.pink, P.teal, P.yellow][i], opacity: 0.08 });
    g.appendChild(spot);
    const ph = ctx.rand() * 6.28;
    ctx.scope.add((_dt, t) => place(spot, (V.x0 + V.x1) / 2 + Math.cos(t * 0.3 + ph + i * 2) * (V.x1 - V.x0) * 0.35, (V.y0 + V.y1) / 2 + Math.sin(t * 0.4 + ph) * (V.y1 - V.y0) * 0.35));
  }
}

// ---------------------------------------------------------------------------------------------
// CANDY FACTORY (Usine à bonbons)
// ---------------------------------------------------------------------------------------------

export function candyScenery(ctx: ThemeCtx): { machines: Array<{ x: number; y: number }> } {
  meadow(ctx, '#fbd6e3', '#fde4ee', '#f5bfd3', { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // checkerboard floor tiles
  for (let x = Math.floor(AREA.x0 / 8) * 8; x < AREA.x1; x += 8)
    for (let y = Math.floor(AREA.y0 / 8) * 8; y < AREA.y1; y += 8) if (((x + y) / 8) % 2 === 0) g.appendChild(s('rect', { x, y, width: 8, height: 8, fill: P.white, opacity: 0.35 }));
  // candy-cane pipes
  for (const p of placeRects(ctx, per(V, 0.04), 26, 34, 2.4, 2.4, 8, taken, [0, 90])) {
    const pg = block(o, p.x, p.y, p.w, p.d, p.rot, P.white, 1.6, 1.2);
    for (let x = -p.w / 2; x < p.w / 2; x += 2.2) pg.appendChild(s('path', { d: `M${x} ${-p.d / 2} l1.1 0 l-1.4 ${p.d} l-1.1 0 z`, fill: P.red }));
  }
  // gumball machines (glass domes full of colourful balls)
  const machines: Array<{ x: number; y: number }> = [];
  for (const p of scatter(ctx, Math.max(3, per(V, 0.12)), 3.6, 3.6, 10, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 1, cy: p.y + 1.3, r: 3.8, fill: P.shadow }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 3.8, fill: P.red }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 3.1, fill: '#e3f4fb' }));
    for (let k = 0; k < 9; k++) {
      const a = ctx.rand() * 6.28;
      const r = Math.sqrt(ctx.rand()) * 2.3;
      o.appendChild(s('circle', { cx: p.x + Math.cos(a) * r, cy: p.y + Math.sin(a) * r, r: 0.65, fill: ctx.rand.pick([P.yellow, P.teal, P.pink, P.blue, P.orange, P.purple]) }));
    }
    o.appendChild(s('ellipse', { cx: p.x - 1.2, cy: p.y - 1.3, rx: 1, ry: 0.6, fill: P.white, opacity: 0.7 }));
    machines.push({ x: p.x, y: p.y });
  }
  // lollipop "trees" (swirls on sticks)
  for (const p of scatter(ctx, per(V, 0.3), 2.6, 3.8, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 0.8, cy: p.y + 1, r: p.r, fill: P.shadow }));
    const lg = s('g', { transform: `translate(${p.x} ${p.y})` });
    const spin = s('g', { class: 'spin', style: `animation-duration:${(8 + ctx.rand() * 6).toFixed(1)}s` });
    const c1 = ctx.rand.pick([P.pink, P.teal, P.yellow, P.purple]);
    spin.appendChild(s('circle', { r: p.r, fill: P.white }));
    spin.appendChild(s('path', { d: `M0 0 m${p.r * 0.15} 0 a${p.r * 0.15} ${p.r * 0.15} 0 1 1 ${-p.r * 0.3} 0 a${p.r * 0.4} ${p.r * 0.4} 0 1 1 ${p.r * 0.8} 0 a${p.r * 0.65} ${p.r * 0.65} 0 1 1 ${-p.r * 1.3} 0 a${p.r * 0.9} ${p.r * 0.9} 0 1 1 ${p.r * 1.8} 0`, fill: 'none', stroke: c1, 'stroke-width': p.r * 0.22 }));
    lg.appendChild(spin);
    o.appendChild(lg);
  }
  // cupcakes and donuts on the floor
  for (const p of scatter(ctx, per(V, 0.3), 2, 2.6, 9, taken, V)) {
    if (ctx.rand() < 0.5) {
      g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r, fill: '#e8a76b' }));
      g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.85, fill: ctx.rand.pick([P.pink, P.white, '#b07a52']) }));
      g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.32, fill: '#fbd6e3' }));
      for (let k = 0; k < 5; k++) {
        const a = ctx.rand() * 6.28;
        g.appendChild(s('rect', { x: p.x + Math.cos(a) * p.r * 0.6, y: p.y + Math.sin(a) * p.r * 0.6, width: 0.7, height: 0.25, fill: ctx.rand.pick([P.yellow, P.teal, P.red]), transform: `rotate(${ctx.rand.range(0, 180)} ${p.x} ${p.y})` }));
      }
    } else {
      g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r, fill: '#e8a76b' }));
      g.appendChild(s('path', { d: blobPath(ctx, p.r * 0.9, 7), transform: `translate(${p.x} ${p.y})`, fill: ctx.rand.pick([P.pink, P.white, P.yellowLight]) }));
      g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.25, fill: P.red }));
    }
  }
  return { machines };
}

// ---------------------------------------------------------------------------------------------
// MINE (Wagonnet)
// ---------------------------------------------------------------------------------------------

export function mineScenery(ctx: ThemeCtx) {
  meadow(ctx, '#8a7563', '#9a8573', '#76624f', { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // rocky walls
  for (const p of scatter(ctx, per(V, 0.1), 6, 12, 10, taken, V)) {
    const at = `translate(${p.x} ${p.y})`;
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 1.05, 8), transform: `${at} translate(${p.r * 0.2} ${p.r * 0.25})`, fill: 'rgba(30,20,10,0.25)' }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r, 8), transform: at, fill: '#6b5a4c' }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 0.65, 7), transform: `${at} translate(${-p.r * 0.15} ${-p.r * 0.15})`, fill: '#7f6c5c' }));
  }
  // glowing crystal clusters
  for (const p of scatter(ctx, per(V, 0.25), 2, 3.2, 9, taken, V)) {
    const col = ctx.rand.pick([P.purple, P.teal, P.pink, P.blue]);
    g.appendChild(s('g', { opacity: 0.18 }, [s('circle', { cx: p.x, cy: p.y, r: p.r * 2.2, fill: col, class: 'shimmer-soft' })]));
    for (let k = 0; k < 4; k++) {
      const a = ctx.rand() * 6.28;
      const cg = s('g', { transform: `translate(${p.x + Math.cos(a) * p.r * 0.5} ${p.y + Math.sin(a) * p.r * 0.5}) rotate(${(a * 180) / Math.PI})` });
      cg.appendChild(s('path', { d: `M${-p.r * 0.3} 0 L0 ${-p.r * 0.35} L${p.r * 0.9} 0 L0 ${p.r * 0.35} Z`, fill: col }));
      cg.appendChild(s('path', { d: `M0 ${-p.r * 0.35} L${p.r * 0.9} 0 L0 0 Z`, fill: P.white, opacity: 0.45 }));
      o.appendChild(cg);
    }
  }
  // lanterns casting warm light
  for (const p of scatter(ctx, per(V, 0.12), 1, 1, 9, taken, V)) {
    g.appendChild(s('g', { opacity: 0.2 }, [s('circle', { cx: p.x, cy: p.y, r: 9, fill: P.yellowLight, class: 'shimmer-soft' })]));
    o.appendChild(s('rect', { x: p.x - 1, y: p.y - 1.2, width: 2, height: 2.4, rx: 0.4, fill: P.ink }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.7, fill: P.yellow }));
  }
  // piles of ore with gold nuggets
  for (const p of scatter(ctx, per(V, 0.1), 3, 4, 9, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 7), transform: `translate(${p.x} ${p.y})`, fill: '#5e4e42' }));
    for (let k = 0; k < 5; k++) {
      const a = ctx.rand() * 6.28;
      const r = ctx.rand() * p.r * 0.6;
      g.appendChild(s('circle', { cx: p.x + Math.cos(a) * r, cy: p.y + Math.sin(a) * r, r: 0.55, fill: P.yellow }));
    }
  }
  // wooden mine entrance with timber frame
  for (const m of placeRects(ctx, 1, 12, 12, 8, 8, 10, taken)) {
    const mg = block(o, m.x, m.y, m.w, m.d, m.rot, P.woodDark, 2, 0.6);
    mg.appendChild(s('rect', { x: -m.w / 2 + 1.4, y: -m.d / 2 + 1.4, width: m.w - 2.8, height: m.d - 2.8, rx: 0.6, fill: '#26201b' }));
    mg.appendChild(s('rect', { x: -m.w / 2, y: -m.d / 2, width: m.w, height: 1.4, fill: P.wood }));
  }
  // old rails scattered on the floor
  for (const r of placeRects(ctx, per(V, 0.03), 18, 22, 4, 4, 8, taken, [0, 90, 30])) {
    const rg = s('g', { transform: `translate(${r.x} ${r.y}) rotate(${r.rot})` });
    for (let x = -r.w / 2; x < r.w / 2; x += 2.6) rg.appendChild(s('rect', { x, y: -2, width: 1.2, height: 4, fill: '#7a5a3e' }));
    for (const y of [-1.2, 1.2]) rg.appendChild(s('rect', { x: -r.w / 2, y: y - 0.2, width: r.w, height: 0.4, fill: P.steel }));
    g.appendChild(rg);
  }
}

// ---------------------------------------------------------------------------------------------
// MUSIC ROOM (Xylophone)
// ---------------------------------------------------------------------------------------------

export function musicScenery(ctx: ThemeCtx) {
  meadow(ctx, '#fff1d6', '#fff7e6', '#f6e0b6', { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // wooden floor planks
  for (let y = Math.floor(AREA.y0 / 6) * 6; y < AREA.y1; y += 6) g.appendChild(s('rect', { x: AREA.x0, y, width: AREA.x1 - AREA.x0, height: 0.3, fill: '#ead2a4' }));
  // a round rug
  for (const p of scatter(ctx, 1, 14, 18, 10, taken, V)) {
    for (const [k, c] of [
      [1, P.teal],
      [0.8, P.yellow],
      [0.6, P.pink],
      [0.4, P.blue],
    ] as const)
      g.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * k, fill: c, opacity: 0.55 }));
  }
  // drums
  for (const p of scatter(ctx, per(V, 0.08), 3.4, 4.4, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 1, cy: p.y + 1.2, r: p.r, fill: P.shadow }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r, fill: P.red }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.82, fill: P.cream }));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      o.appendChild(s('circle', { cx: p.x + Math.cos(a) * p.r * 0.92, cy: p.y + Math.sin(a) * p.r * 0.92, r: 0.3, fill: P.yellow }));
    }
    ctx.stage.tappables.push({ x: p.x, y: p.y, r: p.r, tap: () => sfx.stomp() });
  }
  // tambourines
  for (const p of scatter(ctx, per(V, 0.06), 2.6, 2.6, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r, fill: P.wood }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r * 0.8, fill: P.cream }));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      o.appendChild(s('circle', { cx: p.x + Math.cos(a) * p.r, cy: p.y + Math.sin(a) * p.r, r: 0.5, fill: P.steelLight }));
    }
  }
  // a little piano keyboard
  for (const k of placeRects(ctx, 1, 18, 18, 6, 6, 9, taken, [0, 90])) {
    const kg = block(o, k.x, k.y, k.w, k.d, k.rot, P.ink, 2, 0.6);
    for (let i = 0; i < 8; i++) kg.appendChild(s('rect', { x: -k.w / 2 + 1 + i * 2, y: -k.d / 2 + 1, width: 1.8, height: k.d - 2, rx: 0.2, fill: P.white }));
    for (const i of [0, 1, 3, 4, 5]) kg.appendChild(s('rect', { x: -k.w / 2 + 2.4 + i * 2, y: -k.d / 2 + 1, width: 1, height: (k.d - 2) * 0.6, fill: P.ink }));
  }
  // maracas
  for (const p of scatter(ctx, per(V, 0.08), 1.4, 1.4, 9, taken, V)) {
    const rot = ctx.rand.range(0, 360);
    const mg = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${rot})` });
    mg.appendChild(s('rect', { x: 0, y: -0.3, width: 3, height: 0.6, rx: 0.3, fill: P.wood }));
    mg.appendChild(s('ellipse', { rx: 1.6, ry: 1.3, fill: ctx.rand.pick([P.orange, P.teal, P.pink]) }));
    mg.appendChild(s('path', { d: 'M-1 -0.6 L1 0.6 M-1 0.6 L1 -0.6', stroke: P.white, 'stroke-width': 0.3 }));
    g.appendChild(mg);
  }
  // musical notes floating up
  ctx.scope.add((dt) => {
    if (Math.random() > dt * 1.5) return;
    const vb = ctx.stage.vb;
    const n = s('g');
    const col = [P.pink, P.teal, P.purple, P.orange][Math.floor(Math.random() * 4)];
    n.appendChild(s('ellipse', { rx: 1, ry: 0.75, fill: col, transform: 'rotate(-20)' }));
    n.appendChild(s('rect', { x: 0.7, y: -3.4, width: 0.35, height: 3.4, fill: col }));
    n.appendChild(s('path', { d: 'M0.9 -3.4 q1.6 0.6 1.2 2', fill: 'none', stroke: col, 'stroke-width': 0.35 }));
    ctx.stage.layers.sky.appendChild(n);
    const x0 = vb.x + Math.random() * vb.w;
    const y0 = vb.y + vb.h * (0.3 + Math.random() * 0.7);
    void ctx.scope.tween(3, (k) => {
      place(n, x0 + Math.sin(k * 6) * 2, y0 - k * 18, Math.sin(k * 5) * 15, 1);
      n.setAttribute('opacity', String(Math.min(1, (1 - k) * 3, k * 6)));
    }, (k) => k).then(() => n.remove());
  });
}

// ---------------------------------------------------------------------------------------------
// PLAYROOM (Yoyo)
// ---------------------------------------------------------------------------------------------

export function playroomScenery(ctx: ThemeCtx) {
  meadow(ctx, '#d9b98f', '#e3c69f', '#c9a678', { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // parquet planks
  for (let x = Math.floor(AREA.x0 / 7) * 7; x < AREA.x1; x += 7) g.appendChild(s('rect', { x, y: AREA.y0, width: 0.3, height: AREA.y1 - AREA.y0, fill: '#c29c6c' }));
  for (let i = 0; i < density(0.4); i++) {
    const x = Math.floor(ctx.rand.range(AREA.x0, AREA.x1) / 7) * 7;
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    g.appendChild(s('rect', { x, y, width: 7, height: 0.3, fill: '#c29c6c' }));
  }
  // a playmat with a road
  for (const m of placeRects(ctx, 1, 26, 30, 18, 22, 9, taken)) {
    const mg = s('g', { transform: `translate(${m.x} ${m.y}) rotate(${m.rot})` });
    mg.appendChild(s('rect', { x: -m.w / 2, y: -m.d / 2, width: m.w, height: m.d, rx: 2, fill: P.grassLight }));
    mg.appendChild(s('path', { d: `M${-m.w / 2} 0 Q0 ${-m.d * 0.4} ${m.w / 2} 0`, fill: 'none', stroke: P.asphalt, 'stroke-width': 3 }));
    mg.appendChild(s('path', { d: `M${-m.w / 2} 0 Q0 ${-m.d * 0.4} ${m.w / 2} 0`, fill: 'none', stroke: P.white, 'stroke-width': 0.3, 'stroke-dasharray': '1 1' }));
    mg.appendChild(s('circle', { cx: m.w * 0.25, cy: m.d * 0.25, r: 3, fill: P.water }));
    g.appendChild(mg);
  }
  // building blocks with letters' colours
  for (const p of scatter(ctx, per(V, 0.3), 1.6, 1.6, 8, taken, V)) {
    const col = ctx.rand.pick([P.red, P.blue, P.yellow, P.teal, P.orange, P.purple]);
    const b = block(o, p.x, p.y, 3.2, 3.2, ctx.rand.range(0, 90), col, 1.2, 0.5);
    b.appendChild(s('rect', { x: -1, y: -1, width: 2, height: 2, rx: 0.3, fill: P.white, opacity: 0.35 }));
  }
  // a teddy bear
  for (const p of scatter(ctx, 1, 4, 4, 10, taken, V)) {
    const tb = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${ctx.rand.range(0, 360)})` });
    tb.appendChild(s('ellipse', { cx: 0.8, cy: 1, rx: 3.6, ry: 3, fill: P.shadow }));
    for (const [x, y] of [
      [-2.2, -2],
      [-2.2, 2],
      [1.6, -2.4],
      [1.6, 2.4],
    ])
      tb.appendChild(s('circle', { cx: x, cy: y, r: 1.1, fill: '#b98159' }));
    tb.appendChild(s('ellipse', { rx: 3, ry: 2.4, fill: '#b98159' }));
    tb.appendChild(s('ellipse', { rx: 1.8, ry: 1.4, fill: '#e6c193' }));
    tb.appendChild(s('circle', { cx: 3.4, r: 1.9, fill: '#b98159' }));
    for (const y of [-1.5, 1.5]) tb.appendChild(s('circle', { cx: 3.6, cy: y, r: 0.7, fill: '#9a6a4a' }));
    tb.appendChild(s('circle', { cx: 4.6, r: 0.5, fill: P.ink }));
    o.appendChild(tb);
  }
  // a beach ball and a spinning top
  for (const p of scatter(ctx, 2, 2.6, 2.6, 9, taken, V)) {
    const bg = s('g', { transform: `translate(${p.x} ${p.y})` });
    const spin = s('g', { class: 'spin', style: 'animation-duration:3s' });
    for (let k = 0; k < 6; k++) spin.appendChild(s('path', { d: `M0 0 L${Math.cos((k / 6) * 6.28) * 2.6} ${Math.sin((k / 6) * 6.28) * 2.6} A2.6 2.6 0 0 1 ${Math.cos(((k + 1) / 6) * 6.28) * 2.6} ${Math.sin(((k + 1) / 6) * 6.28) * 2.6} Z`, fill: [P.red, P.white, P.blue, P.white, P.yellow, P.white][k] }));
    bg.appendChild(spin);
    o.appendChild(bg);
  }
  // toy cars and books
  for (const b of placeRects(ctx, per(V, 0.05), 6, 7, 4.4, 5, 8, taken, [0, 30, 60, 90])) {
    const bg = block(o, b.x, b.y, b.w, b.d, b.rot, ctx.rand.pick([P.blue, P.red, P.teal]), 0.8, 0.4);
    bg.appendChild(s('rect', { x: b.w / 2 - 1, y: -b.d / 2, width: 1, height: b.d, fill: P.white }));
  }
}

// ---------------------------------------------------------------------------------------------
// SAVANNA (Zèbre)
// ---------------------------------------------------------------------------------------------

function acacia(ctx: ThemeCtx, x: number, y: number, r: number) {
  ctx.stage.layers.ground.appendChild(s('ellipse', { cx: x + r * 0.5, cy: y + r * 0.6, rx: r * 1.3, ry: r * 0.8, fill: P.shadow }));
  const g = s('g', { transform: `translate(${x} ${y})` });
  const sway = s('g', { class: 'sway', style: `animation-delay:${(-ctx.rand() * 4).toFixed(2)}s` });
  sway.appendChild(s('ellipse', { rx: r * 1.3, ry: r * 0.8, fill: '#6aa84f' }));
  for (let k = 0; k < 5; k++) sway.appendChild(s('ellipse', { cx: ctx.rand.range(-r, r) * 0.7, cy: ctx.rand.range(-r, r) * 0.35, rx: r * 0.5, ry: r * 0.35, fill: '#82bf62' }));
  g.appendChild(sway);
  ctx.stage.layers.overhead.appendChild(g);
}

export function savannaScenery(ctx: ThemeCtx) {
  meadow(ctx, '#e3c76b', '#ecd58a', '#d2b154');
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 6);
  // dry grass strokes
  for (let i = 0; i < density(2); i++) {
    const x = ctx.rand.range(AREA.x0, AREA.x1);
    const y = ctx.rand.range(AREA.y0, AREA.y1);
    g.appendChild(s('path', { d: `M${x} ${y} l-0.6 -1.8 M${x} ${y} l0.2 -2.2 M${x} ${y} l0.9 -1.6`, stroke: '#c49d3e', 'stroke-width': 0.4, 'stroke-linecap': 'round', opacity: 0.7 }));
  }
  // watering hole
  for (const p of scatter(ctx, 1, 8, 11, 11, taken, V)) {
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.15, 9), transform: `translate(${p.x} ${p.y})`, fill: '#b9935a' }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r, 9), transform: `translate(${p.x} ${p.y})`, fill: P.water }));
    g.appendChild(s('ellipse', { cx: p.x, cy: p.y, rx: p.r * 0.3, ry: 0.5, fill: P.white, class: 'shimmer' }));
  }
  // termite mounds and rocks
  for (const p of scatter(ctx, per(V, 0.08), 2, 3, 9, taken, V)) {
    o.appendChild(s('circle', { cx: p.x + 0.8, cy: p.y + 1, r: p.r, fill: P.shadow }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: p.r, fill: '#b9805a' }));
    o.appendChild(s('circle', { cx: p.x - p.r * 0.2, cy: p.y - p.r * 0.2, r: p.r * 0.5, fill: '#cf9a72' }));
  }
  // a giraffe seen from above: spotted body, long neck, little horns
  for (const p of scatter(ctx, Math.max(1, per(V, 0.04)), 7, 7, 11, taken, V)) {
    const gg = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${ctx.rand.range(0, 360)})` });
    gg.appendChild(s('ellipse', { cx: 1.5, cy: 1.5, rx: 6, ry: 2.6, fill: P.shadow }));
    gg.appendChild(s('ellipse', { rx: 3.4, ry: 2.2, fill: P.yellow }));
    gg.appendChild(s('rect', { x: 2, y: -0.6, width: 4.6, height: 1.2, rx: 0.6, fill: P.yellow }));
    gg.appendChild(s('ellipse', { cx: 7.2, rx: 1.3, ry: 0.9, fill: P.yellow }));
    for (const y of [-0.5, 0.5]) gg.appendChild(s('circle', { cx: 6.8, cy: y, r: 0.25, fill: P.trunk }));
    for (const [x, y] of [
      [-1.6, -0.8],
      [0, 0.8],
      [1.4, -0.9],
      [-0.4, -1.4],
      [-2, 0.9],
      [3.6, 0],
      [5.2, 0],
    ])
      gg.appendChild(s('circle', { cx: x, cy: y, r: 0.5, fill: '#c9864a' }));
    gg.appendChild(s('path', { d: 'M-3.2 0 L-4.6 0', stroke: P.yellow, 'stroke-width': 0.4, class: 'sway' }));
    o.appendChild(gg);
  }
  for (const p of scatter(ctx, per(V, 0.15), 5, 8, 11, taken, V)) acacia(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, density(0.12), 5, 8, 11, taken)) acacia(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.2), 1.4, 2.4, 9, taken, V)) rock(ctx, p.x, p.y, p.r);
  for (const p of scatter(ctx, per(V, 0.15), 2, 3, 9, taken, V)) bush(ctx, p.x, p.y, p.r);
  clouds(ctx, Math.max(2, density(0.03)));
  birds(ctx);
}

// ---------------------------------------------------------------------------------------------
// ROCKY COAST (Otarie)
// ---------------------------------------------------------------------------------------------

/** Small top-view sea lion lying on a rock (decor). */
function restingSeaLion(ctx: ThemeCtx, x: number, y: number, rot: number) {
  const g = s('g', { transform: `translate(${x} ${y}) rotate(${rot})` });
  g.appendChild(s('ellipse', { cx: 0.6, cy: 0.8, rx: 4.2, ry: 1.9, fill: 'rgba(0,0,0,0.18)' }));
  g.appendChild(s('path', { d: 'M-4.2 0 L-5.6 -1.2 L-5.6 1.2 Z', fill: '#7a5a46' }));
  g.appendChild(s('ellipse', { rx: 4, ry: 1.7, fill: '#8f6a52' }));
  for (const y2 of [-1, 1]) g.appendChild(s('ellipse', { cx: 1, cy: y2 * 1.9, rx: 1.2, ry: 0.5, fill: '#7a5a46' }));
  g.appendChild(s('circle', { cx: 3.8, r: 1.3, fill: '#8f6a52' }));
  g.appendChild(s('circle', { cx: 4.9, r: 0.35, fill: P.ink }));
  const breathe = s('g', { class: 'sway', style: 'animation-duration:2.6s' });
  breathe.appendChild(g);
  ctx.stage.layers.overhead.appendChild(breathe);
}

export function coastScenery(ctx: ThemeCtx) {
  meadow(ctx, '#4fb3e3', '#6cc5ee', '#3a9fd6', { tufts: false });
  const g = ctx.stage.layers.ground;
  const o = ctx.stage.layers.overhead;
  const taken: Placed[] = [];
  const V = view(ctx, 8);
  // waves glinting on the sea
  for (let i = 0; i < per(V, 0.7); i++) {
    const x = ctx.rand.range(V.x0, V.x1);
    const y = ctx.rand.range(V.y0, V.y1);
    g.appendChild(s('path', { d: `M${x - 2.4} ${y} q1.2 -0.9 2.4 0 t2.4 0`, fill: 'none', stroke: P.white, 'stroke-width': 0.45, 'stroke-linecap': 'round', class: 'shimmer', style: `animation-delay:${(-ctx.rand() * 2.6).toFixed(2)}s` }));
  }
  // rocky islets with sand, some with sea lions basking
  for (const p of scatter(ctx, Math.max(3, per(V, 0.08)), 7, 13, 10, taken, V)) {
    const at = `translate(${p.x} ${p.y})`;
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.25, 9), transform: at, fill: '#9ad8f2', opacity: 0.6 }));
    g.appendChild(s('path', { d: blobPath(ctx, p.r * 1.08, 9), transform: at, fill: P.sand }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 0.8, 7), transform: `${at} translate(1 1.3)`, fill: 'rgba(0,0,0,0.15)' }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 0.8, 7), transform: at, fill: '#8d8aa3' }));
    o.appendChild(s('path', { d: blobPath(ctx, p.r * 0.5, 6), transform: `${at} translate(${-p.r * 0.15} ${-p.r * 0.15})`, fill: '#a9a6bd' }));
    if (ctx.rand() < 0.7) restingSeaLion(ctx, p.x + ctx.rand.range(-2, 2), p.y + ctx.rand.range(-2, 2), ctx.rand.range(0, 360));
  }
  // a lighthouse on its own rock, outside the letter (its beam must not sweep over it)
  for (const p of scatter(ctx, 6, 5, 5, 14, [...taken], V).filter((q) => Math.hypot(q.x - 50, q.y - 50) > 58).slice(0, 1)) {
    taken.push(p);
    g.appendChild(s('circle', { cx: p.x, cy: p.y, r: 6.5, fill: '#8d8aa3' }));
    o.appendChild(s('circle', { cx: p.x + 1.6, cy: p.y + 2, r: 3.6, fill: 'rgba(0,0,0,0.18)' }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 3.6, fill: P.white }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 2.6, fill: P.red }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 1.5, fill: P.white }));
    o.appendChild(s('circle', { cx: p.x, cy: p.y, r: 0.8, fill: P.yellow, class: 'beacon' }));
    const beam = s('path', { d: `M${p.x} ${p.y} L${p.x + 14} ${p.y - 3.5} L${p.x + 14} ${p.y + 3.5} Z`, fill: P.yellowLight, opacity: 0.25 });
    o.appendChild(beam);
    let a = 0;
    ctx.scope.add((dt) => {
      a = (a + dt * 40) % 360;
      beam.setAttribute('transform', `rotate(${a.toFixed(1)} ${p.x} ${p.y})`);
    });
  }
  // buoys bobbing
  for (const p of scatter(ctx, per(V, 0.08), 1.4, 1.4, 9, taken, V)) {
    const b = s('g', { transform: `translate(${p.x} ${p.y})` });
    const bob = s('g', { class: 'sway', style: `animation-duration:${(1.6 + ctx.rand()).toFixed(2)}s` });
    bob.appendChild(s('circle', { r: 1.6, fill: P.red }));
    bob.appendChild(s('circle', { r: 0.9, fill: P.white }));
    bob.appendChild(s('circle', { r: 0.4, fill: P.red }));
    b.appendChild(bob);
    o.appendChild(b);
  }
  clouds(ctx, Math.max(3, density(0.03)), 0.85);
  birds(ctx);
}
