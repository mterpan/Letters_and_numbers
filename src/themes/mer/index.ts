/**
 * MER theme (shape: waves). Side view, unlike the letters' top views: the traced line is the sea
 * surface.
 *  decor     : seaside sky (sun, drifting clouds, gulls), a calm sea low on the horizon with a
 *              distant island and sailboat, seaweed and shells on the sand under the water.
 *  transform : the sea swells up from the horizon to the waves the child drew, left to right in
 *              tracing direction, with spray at the front; a foam crest rides on top.
 *  reward    : a little sailboat starts at the red dot and rides the waves exactly as traced,
 *              rocking with the slope; a dolphin follows it, fish leap out of the troughs; when the
 *              boat reaches the end, a whale surfaces and blows a fountain, then the finale.
 *  taps      : boat hoots and hops; whale blows; tapping the water makes a fish jump; the sun spins.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, samplePath, pointAt, angleAt } from '../../engine/geometry';
import { easeOutBack, easeOutCubic, easeInOutSine } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';

const SEA = { top: '#4fb8ee', mid: '#2f8fd8', deep: '#1c5fa8', crest: '#ffffff', calm: '#5aaee6' };
/** level of the calm sea before the waves are drawn, and of the flat sea on each side after */
const HORIZON = 76;
const LEVEL = 50;

// ---------------------------------------------------------------------------------------------
// drawings (side view, +x = forward, y up is negative, waterline at y = 0)
// ---------------------------------------------------------------------------------------------

interface Boat {
  g: SVGGElement;
  sail: SVGElement;
  flag: SVGElement;
}

function drawBoat(): Boat {
  const g = s('g');
  // hull
  g.appendChild(s('path', { d: 'M-6.4 -0.6 L6.8 -0.6 Q5.6 3.4 2.6 3.6 L-4.4 3.6 Q-6 3.2 -6.4 -0.6 Z', fill: P.red }));
  g.appendChild(s('path', { d: 'M-6.4 -0.6 L6.8 -0.6 L6.5 0.5 L-6.2 0.5 Z', fill: P.white }));
  g.appendChild(s('path', { d: 'M-4.8 2.4 L3.6 2.4', stroke: '#c92a2a', 'stroke-width': 0.4, opacity: 0.6 }));
  for (const x of [-2.6, 0.2, 3]) g.appendChild(s('circle', { cx: x, cy: 1.5, r: 0.55, fill: '#fff4d6', stroke: '#c92a2a', 'stroke-width': 0.25 }));
  // mast, sails, flag
  g.appendChild(s('rect', { x: -0.35, y: -13.2, width: 0.7, height: 12.8, rx: 0.3, fill: P.woodDark }));
  const sail = s('g');
  sail.appendChild(s('path', { d: 'M0.6 -12.4 Q5.6 -6 6 -1.6 L0.6 -1.6 Z', fill: P.white }));
  sail.appendChild(s('path', { d: 'M0.6 -9 Q3.6 -5.4 4.2 -1.6', fill: 'none', stroke: P.blue, 'stroke-width': 0.5 }));
  sail.appendChild(s('path', { d: 'M-0.6 -11.4 Q-4.4 -6 -5.4 -1.8 L-0.6 -1.8 Z', fill: '#fff4d6' }));
  g.appendChild(sail);
  const flag = s('path', { d: 'M0.3 -13.2 L3.6 -12.4 L0.3 -11.4 Z', fill: P.yellow });
  g.appendChild(flag);
  return { g, sail, flag };
}

function drawDolphin(scale = 1): SVGGElement {
  const g = s('g', { transform: `scale(${scale})` });
  g.appendChild(s('path', { d: 'M-5.6 0.4 Q-2 -2.6 3 -1.6 Q5.2 -1.1 6.4 -0.2 L7.6 0.2 L6 0.7 Q3 2 -1.4 1.6 Q-4 1.4 -5.6 0.4 Z', fill: '#5c7cfa' }));
  g.appendChild(s('path', { d: 'M-1.4 1.6 Q2 1.9 5.6 0.8 Q2.6 0.6 -1.4 1.6 Z', fill: '#dbe4ff' }));
  g.appendChild(s('path', { d: 'M-0.6 -2 L0.8 -4.2 L1.6 -1.9 Z', fill: '#4c6ef5' })); // dorsal fin
  g.appendChild(s('path', { d: 'M-5.4 0.4 L-7.4 -1.4 L-6.8 0.5 L-7.4 2 Z', fill: '#4c6ef5' })); // tail
  g.appendChild(s('circle', { cx: 4.1, cy: -0.5, r: 0.38, fill: P.ink }));
  g.appendChild(s('path', { d: 'M5.2 0.6 Q5.9 0.9 6.5 0.6', fill: 'none', stroke: P.ink, 'stroke-width': 0.25, 'stroke-linecap': 'round' }));
  return g;
}

function drawFish(color: string): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { rx: 2.4, ry: 1.2, fill: color }));
  g.appendChild(s('path', { d: 'M-2 0 L-3.8 -1.3 L-3.4 0 L-3.8 1.3 Z', fill: color }));
  g.appendChild(s('path', { d: 'M-0.4 -1.1 L0.6 -1.9 L1 -1 Z', fill: color }));
  g.appendChild(s('ellipse', { cx: 0.3, cy: -0.4, rx: 1.2, ry: 0.32, fill: P.white, opacity: 0.5 }));
  g.appendChild(s('circle', { cx: 1.4, cy: -0.2, r: 0.3, fill: P.ink }));
  return g;
}

function drawWhale(): SVGGElement {
  const g = s('g');
  g.appendChild(s('path', { d: 'M-14 -1 Q-12 -9 0 -9.6 Q10 -10 13 -3 Q14 1 12 4 L-10 4 Q-14 2 -14 -1 Z', fill: '#4263eb' }));
  g.appendChild(s('path', { d: 'M-8 2 Q0 4.6 11.4 2.6 Q12 4 10 5 L-8 5Z', fill: '#bac8ff' }));
  g.appendChild(s('path', { d: 'M-13.4 -2.4 Q-17 -7 -19 -6 Q-17.4 -3.6 -16.8 -1.6 Q-18.6 0 -18.6 2 Q-16 0.4 -13.4 0.4 Z', fill: '#364fc7' }));
  g.appendChild(s('circle', { cx: 7.4, cy: -3.4, r: 0.8, fill: P.ink }));
  g.appendChild(s('circle', { cx: 7.65, cy: -3.65, r: 0.25, fill: P.white }));
  g.appendChild(s('path', { d: 'M8.6 -0.6 Q10.4 0.4 12 -0.8', fill: 'none', stroke: P.ink, 'stroke-width': 0.5, 'stroke-linecap': 'round' }));
  g.appendChild(s('ellipse', { cx: 9.6, cy: -1.4, rx: 1, ry: 0.6, fill: P.pink, opacity: 0.6 }));
  return g;
}

// ---------------------------------------------------------------------------------------------
// decor
// ---------------------------------------------------------------------------------------------

function gradient(ctx: ThemeCtx, id: string, stops: Array<[number, string]>) {
  const lg = s('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 });
  for (const [o, c] of stops) lg.appendChild(s('stop', { offset: o, 'stop-color': c }));
  ctx.stage.defs.appendChild(lg);
  return `url(#${id})`;
}

function sideCloud(scale: number): SVGGElement {
  const g = s('g', { fill: P.white });
  g.appendChild(s('ellipse', { cx: 0, cy: 0, rx: 9 * scale, ry: 3.4 * scale }));
  g.appendChild(s('circle', { cx: -3.4 * scale, cy: -2.4 * scale, r: 3.6 * scale }));
  g.appendChild(s('circle', { cx: 2 * scale, cy: -3.6 * scale, r: 4.4 * scale }));
  g.appendChild(s('ellipse', { cx: 0, cy: 1.6 * scale, rx: 8 * scale, ry: 1.4 * scale, fill: '#e3f2fd' }));
  return g;
}

/** things on the far horizon, hidden once the sea swells up */
const horizonThings = new WeakMap<ThemeCtx, SVGElement[]>();

function seaScenery(ctx: ThemeCtx) {
  const { x, y, w, h } = ctx.stage.vb;
  const L = x - 20;
  const R = x + w + 20;
  const T = y - 20;
  const B = y + h + 20;
  const g = ctx.stage.layers.ground;
  g.appendChild(s('rect', { x: L, y: T, width: R - L, height: B - T, fill: gradient(ctx, 'mer-sky', [[0, '#8fd3ff'], [0.55, '#cdeefe'], [1, '#fff4dc']]) }));
  // the sun, with slowly turning rays (tap: it spins and sparkles)
  const sun = { x: Math.min(R - 30, 86), y: Math.max(T + 34, 12) };
  const rays = s('g', { class: 'spin' });
  for (let i = 0; i < 12; i++) rays.appendChild(s('path', { d: 'M0 -9.6 L1.1 -12.6 L-1.1 -12.6 Z', fill: '#ffd43b', transform: `rotate(${i * 30})` }));
  const sunG = s('g', { transform: `translate(${sun.x} ${sun.y})` });
  sunG.append(rays, s('circle', { r: 8, fill: '#ffe066' }), s('circle', { r: 6.2, fill: '#fff3bf' }));
  g.appendChild(sunG);
  ctx.stage.tappables.push({
    x: sun.x,
    y: sun.y,
    r: 11,
    tap: () => {
      sfx.sparkle();
      starBurst(ctx.stage.particles, sun.x, sun.y, ['#ffd43b', '#fff3bf', P.white], 14, 30);
      rays.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 900, easing: 'ease-out' });
    },
  });
  // clouds drifting in the sky band above the waves
  const clouds: Array<{ g: SVGGElement; x: number; y: number; v: number }> = [];
  for (let i = 0; i < Math.max(4, Math.round((w * (LEVEL - 26 - T)) / 2200)); i++) {
    const c = sideCloud(ctx.rand.range(0.7, 1.3));
    c.setAttribute('opacity', '0.95');
    g.appendChild(c);
    clouds.push({ g: c, x: ctx.rand.range(L, R), y: ctx.rand.range(T + 24, LEVEL - 26), v: ctx.rand.range(1, 2.6) });
  }
  ctx.scope.add((dt) => {
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x > R + 20) c.x = L - 20;
      place(c.g, c.x, c.y);
    }
  });
  // distant island with a palm tree and a lighthouse, far on the horizon
  const isl = s('g', { transform: `translate(${x + w * 0.16} ${HORIZON})`, opacity: 0.85 });
  isl.appendChild(s('path', { d: 'M-12 0 Q-6 -5 0 -5 Q7 -5 12 0 Z', fill: '#e9c98b' }));
  isl.appendChild(s('path', { d: 'M-2 -4.6 Q-1.4 -9 -0.6 -12', fill: 'none', stroke: P.trunk, 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
  for (const a of [-50, -10, 30, 150, 200]) isl.appendChild(s('ellipse', { cx: -0.6, cy: -12, rx: 3.2, ry: 0.9, fill: P.leaf, transform: `rotate(${a} -0.6 -12) translate(2.6 0)` }));
  isl.appendChild(s('rect', { x: 5, y: -11, width: 2.4, height: 7, fill: P.white }));
  isl.appendChild(s('rect', { x: 5, y: -8.6, width: 2.4, height: 1.4, fill: P.red }));
  isl.appendChild(s('path', { d: 'M4.6 -11 L6.2 -13 L7.8 -11 Z', fill: P.red }));
  g.appendChild(isl);
  horizonThings.set(ctx, [isl]);
  // the calm sea, low on the horizon
  g.appendChild(s('rect', { x: L, y: HORIZON, width: R - L, height: B - HORIZON, fill: gradient(ctx, 'mer-calm', [[0, SEA.calm], [0.35, SEA.mid], [1, SEA.deep]]) }));
  g.appendChild(s('rect', { x: L, y: HORIZON - 0.4, width: R - L, height: 0.9, fill: P.white, opacity: 0.6 }));
  for (let i = 0; i < Math.round(w / 10); i++) {
    g.appendChild(s('ellipse', { cx: ctx.rand.range(L, R), cy: ctx.rand.range(HORIZON + 2, HORIZON + 14), rx: ctx.rand.range(1.5, 4), ry: 0.35, fill: P.white, class: 'shimmer', style: `animation-delay:${(-ctx.rand() * 3).toFixed(2)}s` }));
  }
  // a tiny sailboat far away, crossing slowly
  const far = s('g', { opacity: 0.7 });
  far.append(s('path', { d: 'M-2.6 0 L2.6 0 L1.8 1.2 L-1.8 1.2 Z', fill: P.ink }), s('path', { d: 'M0 -0.2 L0 -4.6 L2.4 -0.4 Z', fill: P.white }));
  g.appendChild(far);
  horizonThings.get(ctx)!.push(far);
  let fx = ctx.rand.range(L, R);
  ctx.scope.add((dt) => {
    fx += dt * 1.2;
    if (fx > R) fx = L;
    place(far, fx, HORIZON + 1);
  });
  // under water: sand, seaweed swaying, shells and a starfish (seen through the water)
  const floor = Math.max(HORIZON + 30, y + h - 6);
  // the sea bed sits above the water layers so it stays visible once the sea has risen
  const bed = s('g');
  ctx.stage.layers.shadows.appendChild(bed);
  bed.appendChild(s('path', { d: `M${L} ${floor} Q${x + w * 0.3} ${floor - 3} ${x + w * 0.55} ${floor - 1} T${R} ${floor - 2} V${B} H${L} Z`, fill: '#e2c48c', opacity: 0.9 }));
  for (let i = 0; i < Math.round(w / 12); i++) {
    const sx = ctx.rand.range(L + 10, R - 10);
    // (the CSS sway animation owns `transform`, so the position goes on a wrapper)
    const at = s('g', { transform: `translate(${sx} ${floor})` });
    const weed = s('g', { class: 'sway', style: `animation-delay:${(-ctx.rand() * 3).toFixed(2)}s` });
    const hgt = ctx.rand.range(6, 13);
    weed.appendChild(s('path', { d: `M0 0 Q-2 ${-hgt * 0.35} 0 ${-hgt * 0.6} T0 ${-hgt}`, fill: 'none', stroke: ctx.rand() < 0.5 ? '#2f9e44' : '#40c057', 'stroke-width': 1.1, 'stroke-linecap': 'round' }));
    at.appendChild(weed);
    bed.appendChild(at);
  }
  for (let i = 0; i < Math.round(w / 25); i++) {
    const sx = ctx.rand.range(L + 10, R - 10);
    if (ctx.rand() < 0.5) {
      let d = '';
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 0.8 : 2;
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        d += `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
      }
      bed.appendChild(s('path', { d: d + 'Z', fill: '#ff922b', transform: `translate(${sx} ${floor - 1.2}) rotate(${ctx.rand.range(-20, 20)})` }));
    } else {
      bed.appendChild(s('path', { d: 'M-1.6 0 Q0 -2.6 1.6 0 Z', fill: '#ffc9c9', transform: `translate(${sx} ${floor - 0.3})` }));
    }
  }
  gulls(ctx, T + 16, LEVEL - 30);
}

/** Seagulls gliding across the sky band only (never in front of the sea). */
function gulls(ctx: ThemeCtx, y0: number, y1: number) {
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
      for (const b of flock) {
        const flap = Math.sin(t * 7 + b.ph) * 1.3;
        b.wing.setAttribute('d', `M-2.4 ${flap} Q-1.2 0 0 0.6 Q1.2 0 2.4 ${flap}`);
        place(b.g, gx + b.dx * Math.sign(v), yy + b.dy + Math.sin(t * 1.1 + b.ph), 0, 1.1);
      }
      if (fromLeft ? gx > vb.x + vb.w + 30 : gx < vb.x - 30) {
        flock.forEach((b) => b.g.remove());
        ctx.scope.later(3 + Math.random() * 5, spawn);
        return false;
      }
    });
  };
  ctx.scope.later(1 + Math.random() * 2, spawn);
}

// ---------------------------------------------------------------------------------------------
// the swelling sea
// ---------------------------------------------------------------------------------------------

interface Sea {
  /** the whole surface, flat sea on each side + the traced waves: what the boat rides */
  surface: SampledPath;
  /** arc length on `surface` where the traced waves start and end */
  s0: number;
  s1: number;
  /** water height at x */
  levelAt: (x: number) => number;
  group: SVGGElement;
  back: SVGGElement;
}

function buildSea(ctx: ThemeCtx): { sea: Sea; reveal: (front: number, k: number) => void; settle: () => void } {
  const wave = ctx.strokes[0];
  const { x, w, y, h } = ctx.stage.vb;
  const L = x - 30;
  const R = x + w + 30;
  const B = y + h + 30;
  const start = wave.pts[0];
  const end = wave.pts[wave.pts.length - 1];
  const curve = wave.d.replace(/^M[^A-Za-z]*/, '');
  const surfD = `M${L} ${LEVEL} L${start.x} ${start.y} ${curve} L${R} ${LEVEL}`;
  const surface = samplePath(surfD);
  const s0 = start.x - L;
  const s1 = s0 + wave.length;

  // water height lookup by x (for fish and taps)
  const xs = surface.pts;
  const levelAt = (qx: number) => {
    let best = xs[0];
    for (const p of xs) if (Math.abs(p.x - qx) < Math.abs(best.x - qx)) best = p;
    return best.y;
  };

  const back = s('g'); // behind the water: the whale
  const group = s('g');
  ctx.stage.layers.track.append(back, group);
  const water = s('g');
  const rise = s('g');
  group.appendChild(rise);
  water.appendChild(s('path', { d: `${surfD} L${R} ${B} L${L} ${B} Z`, fill: gradient(ctx, 'mer-water', [[0, SEA.top], [0.25, SEA.mid], [1, SEA.deep]]) }));
  // swells inside the water, drifting with the waves
  for (const [dy, op] of [
    [6, 0.45],
    [13, 0.3],
    [21, 0.2],
  ] as const) {
    water.appendChild(s('path', { d: surfD, transform: `translate(0 ${dy})`, fill: 'none', stroke: P.white, 'stroke-width': 0.7, 'stroke-linecap': 'round', 'stroke-dasharray': '5 6', class: 'flow', opacity: op }));
  }
  rise.appendChild(water);
  // foam crest along the traced waves (revealed in tracing direction) and on the flat sea
  rise.appendChild(s('path', { d: surfD, fill: 'none', stroke: P.white, 'stroke-width': 1.1, 'stroke-linecap': 'round', opacity: 0.8 }));
  const crest = s('path', { d: wave.d, fill: 'none', stroke: SEA.crest, 'stroke-width': 2.2, 'stroke-linecap': 'round' });
  rise.appendChild(crest);
  const revealCrest = prepReveal(crest, wave.length);
  // foam bubbles on the crest tops
  const foam = s('g', { opacity: 0 });
  for (let sp = 2; sp < wave.length; sp += 2.2) {
    const q = pointAt(wave, sp);
    foam.appendChild(s('circle', { cx: q.x + (Math.random() - 0.5), cy: q.y - 0.6 + Math.random() * 0.6, r: 0.35 + Math.random() * 0.45, fill: P.white, opacity: 0.85 }));
  }
  rise.appendChild(foam);
  const depth = HORIZON - LEVEL + 22;
  rise.setAttribute('transform', `translate(0 ${depth})`);
  const sunk = horizonThings.get(ctx) ?? [];

  return {
    sea: { surface, s0, s1, levelAt, group, back },
    // k: 0 → 1 over the sweep. The sea swells up from below the horizon, the foam crest follows
    // the tracing, the far island sinks behind the swell.
    reveal: (front: number, k: number) => {
      const e = 1 - Math.pow(1 - k, 2.2);
      rise.setAttribute('transform', `translate(0 ${(depth * (1 - e)).toFixed(2)})`);
      revealCrest(front);
      for (const el of sunk) el.setAttribute('opacity', String(Math.max(0, 0.85 * (1 - k * 1.6))));
    },
    settle: () => {
      rise.setAttribute('transform', '');
      void ctx.scope.tween(0.5, (k) => foam.setAttribute('opacity', String(k)));
      void end;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// theme
// ---------------------------------------------------------------------------------------------

let current: Sea | null = null;

export const merTheme: ThemeModule = {
  id: 'mer',
  ghost: { fill: 'rgba(255,255,255,0.6)', edge: 'rgba(28,95,168,0.3)' },
  ink: '#1c7ed6',

  decor(ctx) {
    seaScenery(ctx);
  },

  // the gesture is shown by a dolphin swimming along the waves
  demoActor() {
    const g = s('g');
    g.appendChild(drawDolphin(0.9));
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const { sea, reveal, settle } = buildSea(ctx);
    current = sea;
    let gurgle = 0;
    await sweepStrokes(
      ctx,
      1.6,
      (i, front, k) => {
        reveal(front, k);
        fadeInk(ctx, i, k);
        const p = ctx.strokes[i];
        const q = pointAt(p, front);
        // spray at the front of the rising sea
        for (let n = 0; n < 3; n++) {
          ctx.stage.particles.emit({ x: q.x, y: q.y, vx: 6 + Math.random() * 10, vy: -8 - Math.random() * 14, gravity: 40, drag: 1, size: 0.6 + Math.random() * 0.5, sizeEnd: 0.2, maxLife: 0.6, color: Math.random() < 0.6 ? P.white : P.waterLight, shape: 'drop', front: false });
        }
        if (performance.now() - gurgle > 200) {
          gurgle = performance.now();
          sfx.gurgle();
        }
      },
      () => {
        settle();
        sfx.splash(1);
      },
    );
  },

  reward(ctx) {
    return new MerReward(ctx, current!);
  },
};

class MerReward implements RewardRun {
  private boat = drawBoat();
  private dolphin = drawDolphin();
  private whale = drawWhale();
  private sOdo: number;
  private v = 0;
  private vmax = 30;
  private hop = 0;
  /** after the last wave the boat stops a moment to watch the finale */
  private rest = 0;
  private finaleDone = false;
  private nextFish = 1.2;
  private whaleUp = 0; // 0 hidden … 1 surfaced
  private whaleX: number;
  private whaleY: number;
  private dolphinJump = -1;
  private boatPos: Pt = { x: 0, y: 0 };

  constructor(
    private ctx: ThemeCtx,
    private sea: Sea,
  ) {
    this.sOdo = sea.s0;
    ctx.stage.layers.actors.append(this.dolphin, this.boat.g);
    // the whale waits under the last trough
    const wave = ctx.strokes[0];
    const trough = pointAt(wave, wave.length * (5.5 / 6)); // bottom of the last trough
    this.whaleX = trough.x + 1.5;
    this.whaleY = Math.max(trough.y, LEVEL) + 12;
    sea.back.appendChild(this.whale);
    place(this.whale, this.whaleX, this.whaleY + 20);
    // the boat pops up at the start dot with a splash
    const st = pointAt(sea.surface, sea.s0);
    this.splash(st, 1);
    void ctx.scope.tween(0.45, (k) => this.boat.g.setAttribute('opacity', String(k)), easeOutCubic);
    ctx.scope.later(0.3, () => sfx.horn());
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private surfaceAt(sp: number) {
    const L = this.sea.surface.length;
    const c = Math.max(0, Math.min(L, sp));
    return { p: pointAt(this.sea.surface, c), a: angleAt(this.sea.surface, c, 3) };
  }

  private update(dt: number, t: number) {
    const sea = this.sea;
    // gentle swell of the whole sea
    const swell = Math.sin(t * 1.6) * 0.35;
    sea.group.setAttribute('transform', `translate(0 ${swell.toFixed(3)})`);

    // boat: accelerates from the start dot, rides the waves as traced, slows on the troughs a bit
    if (this.rest > 0) {
      // brake smoothly to stop just past the end of the last wave, watch the finale, then go on
      const left = sea.s1 + 3 - this.sOdo;
      this.v = Math.min(this.v + dt * 22, Math.sqrt(2 * 40 * Math.max(0, left)));
      if (left < 1) this.rest -= dt;
    } else this.v = Math.min(this.vmax, this.v + dt * 22);
    const { a: a0 } = this.surfaceAt(this.sOdo);
    const slope = Math.sin(a0); // climbing (negative) is slower than going down
    this.sOdo += this.v * (1 + slope * 0.25) * dt;
    if (!this.finaleDone && this.sOdo >= sea.s1) this.finale();
    // past the right edge: come back from the left
    if (this.sOdo > sea.surface.length + 10) {
      this.sOdo = -10;
      this.v = this.vmax * 0.6;
    }
    const { p, a } = this.surfaceAt(this.sOdo);
    const tilt = Math.max(-32, Math.min(32, deg(a) * 0.75));
    this.hop = Math.max(0, this.hop - dt);
    const hopY = this.hop > 0 ? -Math.sin((1 - this.hop / 0.6) * Math.PI) * 5 : 0;
    const bob = Math.sin(t * 3.2) * 0.35;
    this.boatPos = { x: p.x, y: p.y + swell + bob + hopY };
    place(this.boat.g, this.boatPos.x, this.boatPos.y, tilt + Math.sin(t * 2.4) * 2);
    this.boat.sail.setAttribute('transform', `scale(${(1 + Math.sin(t * 6) * 0.05).toFixed(3)} 1)`);
    this.boat.flag.setAttribute('transform', `translate(0.3 -12.3) scale(${(1 + Math.sin(t * 13) * 0.25).toFixed(3)} 1) translate(-0.3 12.3)`);
    // wake: foam behind the hull
    if (Math.random() < dt * 24) {
      const ar = (tilt * Math.PI) / 180;
      const bx = p.x - Math.cos(ar) * 6;
      const by = p.y + swell - Math.sin(ar) * 6 + 0.8;
      this.ctx.stage.particles.emit({ x: bx, y: by, vx: -6 - Math.random() * 6, vy: -2 - Math.random() * 3, gravity: 14, drag: 2, size: 0.5 + Math.random() * 0.4, sizeEnd: 0.15, maxLife: 0.7, color: P.white, alpha: 0.9, shape: 'circle', front: false });
    }

    // dolphin follows, leaping now and then
    const ds = this.sOdo - 15;
    const d = this.surfaceAt(ds);
    let dy = 2.4;
    let da = deg(d.a);
    if (this.dolphinJump >= 0) {
      this.dolphinJump += dt / 0.9;
      const k = this.dolphinJump;
      dy = 2.4 - Math.sin(k * Math.PI) * 9;
      da = deg(d.a) - 50 + k * 100;
      if (k >= 1) {
        this.dolphinJump = -1;
        this.splash({ x: d.p.x, y: d.p.y }, 0.6);
      }
    } else if (Math.random() < dt * 0.35 && ds > sea.s0) {
      this.dolphinJump = 0;
      this.splash({ x: d.p.x, y: d.p.y }, 0.5);
    }
    this.dolphin.setAttribute('opacity', ds < sea.s0 - 4 ? '0' : '1');
    place(this.dolphin, d.p.x, d.p.y + swell + dy, da, 0.8);

    // fish leap out of the troughs
    this.nextFish -= dt;
    if (this.nextFish <= 0) {
      this.nextFish = 1.1 + Math.random() * 1.6;
      const wave = this.ctx.strokes[0];
      const q = pointAt(wave, Math.random() * wave.length);
      this.fishJump(q.x);
    }

    // whale
    place(this.whale, this.whaleX, this.whaleY + 14 - this.whaleUp * 35 + swell + Math.sin(t * 1.2) * 0.5, 0, 0.8);
    this.whale.setAttribute('opacity', this.whaleUp > 0.02 ? '1' : '0');
  }

  private fishJump(x: number, big = false) {
    const ctx = this.ctx;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const from = { x: x - dir * 4, y: this.sea.levelAt(x - dir * 4) + 1 };
    const to = { x: x + dir * 4, y: this.sea.levelAt(x + dir * 4) + 1 };
    const top = Math.min(from.y, to.y) - (big ? 13 : 9);
    const fish = drawFish(ctx.rand.pick([P.orange, P.yellow, P.pink, '#ff8787']));
    ctx.stage.layers.overhead.appendChild(fish);
    this.splash(from, 0.5);
    void ctx.scope
      .tween(
        big ? 0.95 : 0.75,
        (k) => {
          const px = from.x + (to.x - from.x) * k;
          const base = from.y + (to.y - from.y) * k;
          const py = base + (top - base) * Math.sin(k * Math.PI);
          const sz = big ? 1.3 : 1;
          place(fish, px, py, dir > 0 ? -60 + k * 120 : 60 - k * 120, dir * sz, sz);
        },
        (k) => k,
      )
      .then(() => {
        fish.remove();
        this.splash(to, 0.7);
      });
  }

  private splash(p: Pt, size: number) {
    sfx.splash(size * 0.5);
    const ps = this.ctx.stage.particles;
    ps.burst(Math.round(10 * size + 4), () => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const v = 12 + Math.random() * 16;
      return { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 50, drag: 0.8, size: 0.5 + Math.random() * 0.5, sizeEnd: 0.2, maxLife: 0.7, color: Math.random() < 0.6 ? P.white : P.waterLight, shape: 'drop' };
    });
  }

  private blow() {
    const ctx = this.ctx;
    const head = { x: this.whaleX + 2.4, y: this.whaleY + 14 - 35 - 7.7 };
    sfx.whoosh();
    ctx.scope.later(0.15, () => sfx.splash(1));
    const ps = ctx.stage.particles;
    void ctx.scope.tween(1, (k) => {
      for (let n = 0; n < 4; n++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
        const v = 34 + Math.random() * 14 * (1 - k);
        ps.emit({ x: head.x, y: head.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 45, drag: 0.6, size: 0.7 + Math.random() * 0.5, sizeEnd: 0.3, maxLife: 1.1, color: Math.random() < 0.7 ? P.white : P.waterLight, alpha: 0.9, shape: 'drop' });
      }
    });
  }

  private surfaceWhale() {
    if (this.whaleUp > 0.5) {
      this.blow();
      return;
    }
    void this.ctx.scope.tween(0.9, (k) => (this.whaleUp = k), easeOutBack).then(() => this.blow());
    this.ctx.scope.later(6, () => void this.ctx.scope.tween(1.2, (k) => (this.whaleUp = 1 - k), easeInOutSine));
  }

  private finale() {
    this.finaleDone = true;
    this.vmax = 20;
    this.rest = 3.4;
    sfx.horn();
    this.hop = 0.6;
    this.surfaceWhale();
    this.ctx.scope.later(0.6, () => celebrate(this.ctx, { colors: [P.blue, P.teal, P.yellow, P.orange, P.pink, P.white] }));
    const wave = this.ctx.strokes[0];
    for (let k = 1; k <= 5; k++) this.ctx.scope.later(0.5 + k * 0.22, () => this.fishJump(pointAt(wave, (wave.length * k) / 6).x, true));
  }

  tap(q: Pt): boolean {
    const b = this.boatPos;
    if (Math.hypot(q.x - b.x, q.y - (b.y - 5)) < 9) {
      sfx.horn();
      this.hop = 0.6;
      this.v = this.vmax * 1.4;
      this.splash({ x: b.x, y: b.y }, 0.8);
      starBurst(this.ctx.stage.particles, b.x, b.y - 8, [P.yellow, P.white], 6, 16);
      return true;
    }
    if (this.whaleUp > 0.4 && Math.hypot(q.x - this.whaleX, q.y - (this.whaleY - 21 - 4)) < 13) {
      this.blow();
      return true;
    }
    // under the surface: a fish jumps right there (and the whale comes back if far down)
    if (q.y > this.sea.levelAt(q.x) - 1) {
      if (Math.abs(q.x - this.whaleX) < 12 && this.whaleUp < 0.2) this.surfaceWhale();
      else this.fishJump(q.x, true);
      return true;
    }
    return false;
  }
}
