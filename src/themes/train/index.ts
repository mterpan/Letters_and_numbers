/**
 * TRAIN theme.
 *  transform : ballast unrolls along each stroke, sleepers drop in one by one, rails slide on top.
 *  reward    : a steam train (loco + tender + 3 articulated wagons) replays the child's tracing:
 *              it lands on the first start dot, runs each stroke in order and direction, and jumps
 *              through the air from the end of one stroke to the start of the next. Slows in tight
 *              turns, puffs smoke in rhythm. Finale (end of the last stroke): fireworks + confetti,
 *              then a slower ambient loop with a station stop.
 *  taps      : train whistles and speeds up; travellers hop; trees shake.
 */
import { P, FESTIVE } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD, dist } from '../../engine/geometry';
import { easeInOutCubic, easeInOutSine, easeOutBack, easeOutCubic, damp } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { type TraceLoop, altitudeAt } from '../../engine/routes';
import { countrysideDecor, clearOfLetter, popIn } from '../decor';
import { drawLoco, drawWagon, drawPerson, carShadow, type CarParts } from './drawings';

const GAUGE = 2.7; // half distance between rails
const SLEEPER_GAP = 3.1;

export const trainTheme: ThemeModule = {
  id: 'train',
  ghost: { fill: 'rgba(255,255,255,0.55)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    countrysideDecor(ctx, { pond: true });
  },

  demoActor() {
    const c = drawLoco();
    const g = s('g');
    g.appendChild(c.g);
    c.g.setAttribute('transform', 'scale(0.75)');
    return g;
  },

  async transform(ctx) {
    const { stage, strokes, scope } = ctx;
    const trackG = stage.layers.track;
    // Phase 1: everything in stroke order, each stroke's time proportional to its length
    const total = strokes.reduce((a, p) => a + p.length, 0);
    const T = 1.1;
    // fade the ghost out underneath
    void scope.tween(0.6, (k) => stage.layers.ghost.setAttribute('opacity', String(1 - k)));
    let lastClick = 0;
    for (let i = 0; i < strokes.length; i++) {
      const path = strokes[i];
      const dur = Math.max(0.3, (T * path.length) / total);
      const parts = buildTrackFor(trackG, path);
      const ink = stage.layers.ink.children[i] as SVGElement | undefined;
      let placed = 0;
      await scope.tween(
        dur,
        (k) => {
          const L = path.length;
          const front = k * L;
          parts.ballastEdge.style.strokeDashoffset = String(L - front);
          parts.ballast.style.strokeDashoffset = String(L - front);
          // sleepers drop in with an overshoot slightly behind the front
          while (placed < parts.sleepers.length && parts.sleepers[placed].s <= front) {
            const sl = parts.sleepers[placed++];
            dropSleeper(ctx, sl);
            if (performance.now() - lastClick > 45) {
              lastClick = performance.now();
              sfx.click(0.8 + Math.random() * 0.4);
            }
          }
          // rails follow a little behind
          const railFront = Math.max(0, front - 5);
          for (const r of parts.rails) {
            const rl = Number(r.dataset.len);
            r.style.strokeDashoffset = String(rl - (railFront / L) * rl);
          }
          if (ink) ink.setAttribute('opacity', String(1 - k));
          // dust at the front
          if (Math.random() < 0.5) {
            const p = pointAt(path, front);
            stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, drag: 3, size: 0.8, sizeEnd: 2.2, maxLife: 0.6, color: P.sand, alpha: 0.6, shape: 'puff', front: false });
          }
        },
        easeInOutSine,
      );
      for (const r of parts.rails) r.style.strokeDashoffset = '0';
      while (placed < parts.sleepers.length) dropSleeper(ctx, parts.sleepers[placed++]);
      sfx.shing();
      // rails shine once laid
      const end = pointAt(path, path.length);
      starBurst(stage.particles, end.x, end.y, [P.white, P.yellowLight], 6, 18);
    }
    stage.layers.ghost.setAttribute('opacity', '0');
  },

  reward(ctx) {
    return new TrainReward(ctx);
  },
};

// ---------------------------------------------------------------------------------------------
// Track construction
// ---------------------------------------------------------------------------------------------

interface Sleeper {
  s: number;
  el: SVGRectElement;
  x: number;
  y: number;
  a: number;
}

function buildTrackFor(parent: SVGGElement, path: SampledPath) {
  const g = s('g');
  parent.appendChild(g);
  const L = path.length;
  const ballastEdge = s('path', { d: path.d, fill: 'none', stroke: P.ballastDark, 'stroke-width': 11.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const ballast = s('path', { d: path.d, fill: 'none', stroke: P.ballast, 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  for (const el of [ballastEdge, ballast]) {
    el.setAttribute('pathLength', String(L));
    el.style.strokeDasharray = `${L} ${L + 1}`;
    el.style.strokeDashoffset = String(L);
    g.appendChild(el);
  }
  // gravel speckles inside the ballast (static texture, revealed with it via a mask-free trick: drawn under sleepers)
  const sleepersG = s('g');
  g.appendChild(sleepersG);
  const sleepers: Sleeper[] = [];
  const n = Math.floor(L / SLEEPER_GAP);
  const pad = (L - n * SLEEPER_GAP) / 2;
  for (let i = 0; i <= n; i++) {
    const sPos = pad + i * SLEEPER_GAP;
    const p = pointAt(path, sPos);
    const a = deg(angleAt(path, sPos, 1));
    const el = s('rect', { x: -0.8, y: -4.3, width: 1.6, height: 8.6, rx: 0.5, fill: P.wood, opacity: 0 });
    sleepersG.appendChild(el);
    sleepers.push({ s: sPos, el, x: p.x, y: p.y, a });
  }
  const rails: SVGPathElement[] = [];
  for (const side of [-1, 1]) {
    const pts = offsetPolyline(path, side * GAUGE);
    const d = polyToD(pts);
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    const shadow = s('path', { d, fill: 'none', stroke: P.ink, 'stroke-opacity': 0.25, 'stroke-width': 1.3, 'stroke-linecap': 'round', transform: 'translate(0.35 0.45)' });
    const rail = s('path', { d, fill: 'none', stroke: P.steel, 'stroke-width': 1.1, 'stroke-linecap': 'round' });
    const shine = s('path', { d, fill: 'none', stroke: P.steelLight, 'stroke-width': 0.42, 'stroke-linecap': 'round' });
    for (const el of [shadow, rail, shine]) {
      el.dataset.len = String(len);
      el.style.strokeDasharray = `${len} ${len + 1}`;
      el.style.strokeDashoffset = String(len);
      g.appendChild(el);
      rails.push(el);
    }
  }
  return { g, ballast, ballastEdge, sleepers, rails };
}

function dropSleeper(ctx: ThemeCtx, sl: Sleeper) {
  sl.el.setAttribute('opacity', '1');
  void ctx.scope.tween(
    0.28,
    (k) => sl.el.setAttribute('transform', `translate(${sl.x} ${sl.y}) rotate(${sl.a}) scale(${0.2 + 0.8 * k} ${0.2 + 0.8 * k})`),
    easeOutBack,
  );
}

// ---------------------------------------------------------------------------------------------
// The train replays the tracing: every stroke in order and direction, jumping between strokes
// ---------------------------------------------------------------------------------------------

interface Car {
  parts: CarParts;
  shadow: SVGGElement;
  /** distance from the loco front to this car's centre */
  offset: number;
  x: number;
  y: number;
  airborne: boolean;
  /** still waiting above the start dot (first lap only) */
  hidden: boolean;
  /** 1 → 0 while the car drops onto the start dot */
  dropT: number;
}

const wrap = (x: number, L: number) => ((x % L) + L) % L;

/** Slow-down factor per sample: tight turns on the ground → slower; jumps → faster. */
function speedProfile(loop: TraceLoop): Float32Array {
  const p = loop.path;
  const L = p.length;
  const out = new Float32Array(p.pts.length);
  for (let i = 0; i < p.pts.length; i++) {
    const sPos = i * p.step;
    if (altitudeAt(loop, sPos) > 0) {
      out[i] = 1.7;
      continue;
    }
    const a1 = angleAt(p, wrap(sPos - 5, L), 1);
    const a2 = angleAt(p, wrap(sPos + 5, L), 1);
    let d = Math.abs(a2 - a1);
    if (d > Math.PI) d = 2 * Math.PI - d;
    out[i] = Math.max(0.32, 1 - d * 0.42);
  }
  return out;
}

class TrainReward implements RewardRun {
  private cars: Car[] = [];
  private loop: TraceLoop;
  private L: number;
  private prof: Float32Array;
  private odo = 0; // distance travelled by the loco front since the start dot
  private v = 0;
  private vmax: number;
  private boost = 0;
  private stopTimer = 0;
  private nextStop: number | null = null;
  private stationS: number | null = null;
  private trainLen = 0;
  /** odometer value at which the loco reaches the end of the last stroke (first lap) */
  private finaleAt: number;
  private finaleDone = false;
  private chuffAcc = 0;
  private started = false;
  private people: SVGGElement[] = [];

  constructor(private ctx: ThemeCtx) {
    this.loop = ctx.loop;
    this.L = this.loop.path.length;
    this.prof = speedProfile(this.loop);
    const strokeLen = this.loop.segments.filter((g) => g.kind === 'stroke').reduce((a, g) => a + g.s1 - g.s0, 0);
    // longer letters get a faster train so the first lap stays lively
    this.vmax = Math.max(54, Math.min(80, strokeLen / 3.5));
    const lastStroke = [...this.loop.segments].reverse().find((g) => g.kind === 'stroke')!;
    this.finaleAt = lastStroke.s1;
    this.buildTrain();
    this.findStation();
    this.layout();
    void this.intro();
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  // --- setup -------------------------------------------------------------------------------

  private buildTrain() {
    const { layers } = this.ctx.stage;
    const parts: CarParts[] = [drawLoco(), drawWagon('tender', P.red), drawWagon('logs', P.wood), drawWagon('balls', P.yellow), drawWagon('animals', P.teal)];
    let off = 0;
    parts.forEach((c, i) => {
      if (i === 0) off = c.length / 2;
      else off += parts[i - 1].length / 2 + c.length / 2 + 0.6;
      const shadow = carShadow(c);
      layers.shadows.appendChild(shadow);
      layers.actors.appendChild(c.g);
      c.g.style.opacity = '0';
      shadow.style.opacity = '0';
      this.cars.push({ parts: c, shadow, offset: off, x: 0, y: 0, airborne: false, hidden: i > 0, dropT: 0 });
    });
    this.trainLen = off + parts[parts.length - 1].length / 2;
  }

  /** Station on the calmest stretch of the longest stroke the whole train fits on. */
  private findStation() {
    const p = this.loop.path;
    const need = this.trainLen + 2;
    let best: { sPos: number; score: number } | null = null;
    for (const seg of this.loop.segments) {
      if (seg.kind !== 'stroke' || seg.s1 - seg.s0 < need + 6) continue;
      for (let sPos = seg.s0 + need; sPos <= seg.s1 - 4; sPos += 2) {
        let worst = 1;
        for (let k = sPos - need; k <= sPos; k += 2) worst = Math.min(worst, this.prof[Math.round(k / p.step)]);
        const score = worst + (seg.s1 - seg.s0) * 0.001;
        if (!best || score > best.score) best = { sPos, score };
      }
    }
    if (best) this.buildStation(best.sPos - need, best.sPos);
  }

  private buildStation(s0: number, s1: number) {
    const ctx = this.ctx;
    const p = this.loop.path;
    for (const side of [1, -1]) {
      const pts = offsetPolyline(p, side * 8.6, s0, s1);
      if (!pts.every((q, i) => i % 3 || clearOfLetter(ctx, q, 6.5))) continue;
      this.stationS = s1;
      const edge = offsetPolyline(p, side * 6.2, s0, s1);
      const g = s('g', { opacity: 0 });
      g.appendChild(s('path', { d: polyToD(pts), fill: 'none', stroke: P.shadow, 'stroke-width': 5.8, 'stroke-linecap': 'round', transform: 'translate(0.6 0.8)' }));
      g.appendChild(s('path', { d: polyToD(pts), fill: 'none', stroke: '#efe4d2', 'stroke-width': 5.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      g.appendChild(s('path', { d: polyToD(edge), fill: 'none', stroke: P.yellow, 'stroke-width': 0.6, 'stroke-dasharray': '1.6 1', 'stroke-linecap': 'round' }));
      ctx.stage.layers.track.appendChild(g);
      void ctx.scope.tween(0.4, (k) => g.setAttribute('opacity', String(k)));
      const mid = (s0 + s1) / 2;
      const c = pointAt(p, mid);
      const a = angleAt(p, mid, 3);
      const roof = s('g');
      roof.appendChild(s('rect', { x: -7, y: -2.6, width: 14, height: 5.2, rx: 1, fill: P.shadow, transform: 'translate(0.8 1)' }));
      roof.appendChild(s('rect', { x: -7, y: -2.6, width: 14, height: 2.6, rx: 0.8, fill: P.orange }));
      roof.appendChild(s('rect', { x: -7, y: 0, width: 14, height: 2.6, rx: 0.8, fill: '#e8913c' }));
      roof.appendChild(s('rect', { x: -7, y: -0.2, width: 14, height: 0.4, fill: P.white, opacity: 0.6 }));
      roof.appendChild(s('circle', { cx: 0, cy: -1.2, r: 0.9, fill: P.white }));
      roof.appendChild(s('path', { d: 'M0 -1.2 L0 -1.8 M0 -1.2 L0.45 -1.2', stroke: P.ink, 'stroke-width': 0.18, 'stroke-linecap': 'round' }));
      ctx.stage.layers.overhead.appendChild(roof);
      void popIn(ctx, roof, c.x - Math.sin(a) * side * 9.4, c.y + Math.cos(a) * side * 9.4, deg(a), 0.15);
      [s0 + 4, s1 - 6].forEach((sp, i) => {
        const q = pointAt(p, sp);
        const qa = angleAt(p, sp, 3);
        const person = drawPerson(i ? P.purple : P.blue, i ? P.trunk : P.ink);
        const holder = s('g');
        holder.appendChild(person);
        ctx.stage.layers.actors.appendChild(holder);
        const px = q.x - Math.sin(qa) * side * 8.2;
        const py = q.y + Math.cos(qa) * side * 8.2;
        void popIn(ctx, holder, px, py, deg(qa) - side * 90, 0.3 + i * 0.12);
        this.people.push(person);
        ctx.stage.tappables.push({ x: px, y: py, r: 4, tap: () => this.hop(person, 0.4) });
      });
      return;
    }
  }

  /** The train drops onto the start dot of the first stroke, like the child's finger. */
  private async intro() {
    const ctx = this.ctx;
    await ctx.scope.wait(0.15);
    sfx.whoosh();
    await ctx.scope.tween(0.55, (k) => {
      for (const c of this.cars) {
        c.parts.g.style.opacity = '1';
        c.shadow.style.opacity = String(k);
      }
      this.drop = 1 - k;
      this.layout();
    }, easeOutBack);
    this.drop = 0;
    // landing dust + whistle
    for (let i = 0; i < 4; i++) this.dust(this.cars[0].x, this.cars[0].y);
    sfx.rumble();
    await ctx.scope.wait(0.2);
    sfx.whistle(true);
    this.started = true;
  }

  private drop = 1;

  // --- per-frame -----------------------------------------------------------------------------

  private update(dt: number, t: number) {
    const p = this.loop.path;
    let target = this.started ? this.vmax : 0;
    const ahead = wrap(this.odo + 6, this.L);
    target *= this.prof[Math.min(this.prof.length - 1, Math.round(ahead / p.step))];
    if (this.boost > 0) {
      this.boost -= dt;
      target *= 1.8;
    }
    if (this.stopTimer > 0) {
      this.stopTimer -= dt;
      this.v = 0;
      if (this.stopTimer <= 0) this.depart();
    } else if (this.nextStop !== null) {
      const d = this.nextStop - this.odo;
      if (this.boost <= 0) target = Math.min(target, Math.max(2.5, Math.sqrt(2 * 26 * Math.max(0, d))));
      if (d <= 0.05 + this.v * dt) this.arrive();
    }
    const prevV = this.v;
    if (this.stopTimer <= 0) this.v = damp(this.v, target, target > this.v ? 2.2 : 4, dt);
    const accel = (this.v - prevV) / Math.max(dt, 1e-3);
    this.odo += this.v * dt;

    if (!this.finaleDone && this.odo >= this.finaleAt) this.finale();
    // after the finale, stop at the station once per lap
    if (this.finaleDone && this.stationS !== null && this.nextStop === null && this.stopTimer <= 0) {
      const lap = Math.floor((this.odo - this.stationS) / this.L) + 1;
      const at = lap * this.L + this.stationS;
      if (at - this.odo > 20) this.nextStop = at;
    }

    const loco = this.cars[0];
    // smoke & "tchou" in rhythm with distance (on the ground); stars trail while flying
    this.chuffAcc += this.v * dt;
    if (this.chuffAcc >= 7) {
      this.chuffAcc -= 7;
      if (!loco.airborne) {
        sfx.chuff(this.finaleDone ? 0.55 : 0.9);
        loco.parts.body.animate([{ transform: 'scale(1.06, 0.96)' }, { transform: 'scale(1,1)' }], { duration: 160, easing: 'ease-out' });
      }
      this.chimneyPuff(loco.airborne ? 0.6 : 1);
    } else if (this.v < 1 && Math.random() < dt * 2.5) {
      this.chimneyPuff(0.5);
    }
    if (loco.airborne && Math.random() < 0.6) {
      const tail = this.cars[this.cars.length - 1];
      this.ctx.stage.particles.emit({ x: tail.x, y: tail.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, maxLife: 0.9, size: 1.3, sizeEnd: 0.2, color: Math.random() < 0.5 ? P.yellow : '#ffffff', shape: 'star', vrot: 5 });
    }

    this.layout(accel, t);
  }

  private layout(accel = 0, t = 0) {
    const stretch = Math.max(-0.08, Math.min(0.08, accel * 0.0025));
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      const center = this.odo - c.offset;
      const b = c.parts.bogie;
      const f = pointAt(this.loop.path, wrap(center + b, this.L));
      const r = pointAt(this.loop.path, wrap(center - b, this.L));
      const x = (f.x + r.x) / 2;
      const y = (f.y + r.y) / 2;
      const a = deg(Math.atan2(f.y - r.y, f.x - r.x));
      // the very first lap starts at the start dot: cars behind the loco wait in the air, hidden
      const notYet = center < -c.parts.length / 2 - 1;
      if (c.hidden && !notYet) {
        // each wagon drops from the sky onto the start dot as the train pulls forward
        c.hidden = false;
        c.dropT = 1;
      }
      if (c.dropT > 0) c.dropT = Math.max(0, c.dropT - 0.03);
      const dropH = c.dropT > 0 ? 1.3 * (1 - easeOutBack(1 - c.dropT)) : 0;
      // altitude: on the ground on strokes, a hump over each jump; plus the intro drop
      const h = Math.max(0, (notYet ? 0 : altitudeAt(this.loop, center)) + (i === 0 ? this.drop * 1.4 : 0) + dropH);
      const airborne = h > 0.04;
      if (c.dropT > 0 && c.dropT < 0.04) this.land(c, i);
      if (airborne !== c.airborne && this.started && !notYet && c.dropT === 0) {
        if (!airborne) this.land(c, i);
        else if (i === 0) this.takeOff();
      }
      c.airborne = airborne;
      c.x = x;
      c.y = y;
      c.parts.g.style.visibility = notYet ? 'hidden' : '';
      c.shadow.style.visibility = notYet ? 'hidden' : '';
      const sway = this.v > 2 && !airborne ? Math.sin(this.odo * 0.35 + i * 1.3) * 1.2 : 0;
      const tilt = airborne ? Math.sin(t * 6 + i) * 3 : 0;
      const sx = (1 + stretch * (1 + i * 0.15)) * (1 + h * 0.45);
      const sy = (1 - stretch * 0.5) * (1 + h * 0.45);
      place(c.parts.g, x, y, a + sway + tilt, sx, sy);
      place(c.shadow, x + 0.9 + h * 9, y + 1.3 + h * 11, a + sway, 1 - h * 0.2, 1 - h * 0.2);
      c.shadow.style.opacity = String(Math.max(0.35, 1 - h * 0.5) * (this.drop > 0 ? 1 - this.drop : 1));
      const ph = ((this.odo * 1.6) % c.parts.wheelLen) - c.parts.wheelLen / 2;
      for (const m of c.parts.wheelMarks) m.setAttribute('x', ph.toFixed(2));
      c.parts.heads.forEach((hd, k) => hd.setAttribute('transform', `rotate(${(Math.sin(t * 0.9 + k * 2.1 + i) * 35).toFixed(1)})`));
    }
  }

  // --- events --------------------------------------------------------------------------------

  private takeOff() {
    sfx.whoosh();
    sfx.whistle(false);
    this.cars.forEach((c, i) => c.parts.heads.forEach((h, k) => this.ctx.scope.later(0.1 + i * 0.08 + k * 0.05, () => this.hop(h.parentNode as SVGGElement, 0.5))));
  }

  private land(c: Car, i: number) {
    for (let k = 0; k < 2; k++) this.dust(c.x, c.y);
    c.parts.body.animate([{ transform: 'scale(1.1, 0.85)' }, { transform: 'scale(0.97, 1.04)' }, { transform: 'scale(1,1)' }], { duration: 300, easing: 'ease-out' });
    if (i === 0) sfx.rumble();
    else sfx.clack();
  }

  private dust(x: number, y: number) {
    this.ctx.stage.particles.emit({ x: x + (Math.random() - 0.5) * 4, y: y + (Math.random() - 0.5) * 4, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 18, drag: 3.5, size: 0.9, sizeEnd: 3, maxLife: 0.7, color: P.sand, alpha: 0.7, shape: 'puff', front: false });
  }

  private arrive() {
    this.odo = this.nextStop!;
    this.v = 0;
    this.stopTimer = 1.6;
    this.nextStop = null;
    sfx.chuff(1.2);
    this.people.forEach((p, i) => this.ctx.scope.later(0.15 * i, () => this.hop(p, 0.5)));
  }

  private depart() {
    sfx.whistle(false);
    this.chimneyPuff(2);
  }

  private finale() {
    this.finaleDone = true;
    this.vmax *= 0.62; // ambient loop
    const ctx = this.ctx;
    const ps = ctx.stage.particles;
    sfx.fanfare();
    ctx.scope.later(0.5, () => sfx.whistle(true));
    const spots: Pt[] = [];
    ctx.strokes.forEach((p) => [0.15, 0.5, 0.85].forEach((k) => spots.push(pointAt(p, p.length * k))));
    spots.sort(() => Math.random() - 0.5);
    spots.slice(0, 8).forEach((sp, i) =>
      ctx.scope.later(0.1 + i * 0.22, () => {
        const top = { x: sp.x + (Math.random() - 0.5) * 10, y: sp.y - 18 - Math.random() * 10 };
        void ctx.scope
          .tween(0.35, (k) => {
            const x = sp.x + (top.x - sp.x) * k;
            const y = sp.y + (top.y - sp.y) * k;
            ps.emit({ x, y, vx: (Math.random() - 0.5) * 4, vy: 8, maxLife: 0.4, size: 0.7, sizeEnd: 0.1, color: P.yellowLight, shape: 'circle' });
          }, easeOutCubic)
          .then(() => {
            sfx.pop(1 + Math.random() * 0.5);
            const cols = [FESTIVE[i % FESTIVE.length], FESTIVE[(i + 2) % FESTIVE.length], P.white];
            starBurst(ps, top.x, top.y, cols, 34, 52);
            ps.emit({ x: top.x, y: top.y, size: 2, sizeEnd: 9, maxLife: 0.35, color: '#fffbe6', alpha: 0.9, shape: 'circle' });
            ps.burst(18, (k) => {
              const a = (k / 18) * Math.PI * 2;
              return { x: top.x, y: top.y, vx: Math.cos(a) * 42, vy: Math.sin(a) * 42, drag: 2.5, gravity: 14, maxLife: 0.9, size: 0.6, sizeEnd: 0.2, color: cols[0], shape: 'spark' };
            });
          });
      }),
    );
    ctx.scope.later(0.9, () => sfx.sparkle());
    const vb = ctx.stage.vb;
    ps.burst(110, () => ({
      x: vb.x + Math.random() * vb.w,
      y: vb.y - 5 - Math.random() * 40,
      vx: (Math.random() - 0.5) * 10,
      vy: 18 + Math.random() * 16,
      drag: 0.6,
      gravity: 6,
      wobble: 14,
      maxLife: 4 + Math.random() * 2,
      size: 1 + Math.random() * 0.9,
      sizeEnd: 1,
      rot: Math.random() * 6,
      vrot: (Math.random() - 0.5) * 8,
      color: FESTIVE[Math.floor(Math.random() * FESTIVE.length)],
      shape: 'confetti',
    }));
    this.cars.forEach((c, i) => c.parts.heads.forEach((h, k) => ctx.scope.later(0.2 + i * 0.1 + k * 0.08, () => this.hop(h.parentNode as SVGGElement, 0.6))));
    // sparkles racing along each stroke, in tracing order
    ctx.strokes.forEach((path, i) =>
      ctx.scope.later(i * 0.35, () => {
        void ctx.scope.tween(0.9, (k) => {
          const q = pointAt(path, path.length * k);
          ps.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 6, maxLife: 0.8, size: 1.3, sizeEnd: 0.2, color: Math.random() < 0.5 ? P.yellow : P.white, shape: 'star', vrot: 4 });
        }, easeInOutCubic);
      }),
    );
  }

  tap(q: Pt): boolean {
    for (const c of this.cars) {
      if (dist(c, q) < 8) {
        this.toot();
        return true;
      }
    }
    return false;
  }

  private toot() {
    sfx.whistle(Math.random() < 0.5);
    this.boost = 2.2;
    if (this.stopTimer > 0) {
      this.stopTimer = 0;
      this.depart();
    }
    this.started = true;
    this.chimneyPuff(3);
    this.cars.forEach((c, i) => c.parts.heads.forEach((h, k) => this.ctx.scope.later(i * 0.06 + k * 0.05, () => this.hop(h.parentNode as SVGGElement, 0.5))));
    this.cars[0].parts.lamp?.animate([{ transform: 'scale(1)' }, { transform: 'scale(2.2)' }, { transform: 'scale(1)' }], { duration: 400 });
  }

  private hop(el: SVGGElement, strength: number) {
    const base = el.getAttribute('transform') ?? '';
    void this.ctx.scope
      .tween(0.45, (k) => el.setAttribute('transform', `${base} scale(${(1 + Math.sin(k * Math.PI) * strength).toFixed(3)})`), (k) => k)
      .then(() => el.setAttribute('transform', base));
  }

  // --- smoke ---------------------------------------------------------------------------------

  private chimneyWorld(): Pt {
    const c = this.cars[0];
    const ch = c.parts.chimney!;
    const tr = c.parts.g.transform.baseVal.consolidate();
    if (!tr) return { x: c.x, y: c.y };
    const m = tr.matrix;
    return { x: m.a * ch.x + m.c * ch.y + m.e, y: m.b * ch.x + m.d * ch.y + m.f };
  }

  private chimneyPuff(strength: number) {
    const w = this.chimneyWorld();
    for (let i = 0; i < Math.ceil(strength * 2); i++) {
      this.ctx.stage.particles.emit({
        x: w.x + (Math.random() - 0.5),
        y: w.y + (Math.random() - 0.5),
        vx: 4 + (Math.random() - 0.5) * 5,
        vy: -3 + (Math.random() - 0.5) * 5,
        drag: 1.4,
        size: 1.1 + Math.random() * 0.4,
        sizeEnd: 3.2 + strength * 1.2 + Math.random() * 1.5,
        maxLife: 1.3 + Math.random() * 0.7,
        color: Math.random() < 0.8 ? '#ffffff' : '#ece8f4',
        alpha: 0.6,
        shape: 'puff',
        front: this.cars[0].airborne,
      });
    }
  }
}
