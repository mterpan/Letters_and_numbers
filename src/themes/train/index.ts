/**
 * TRAIN theme.
 *  transform : ballast unrolls along each stroke, sleepers drop in one by one, rails slide on top.
 *  reward    : a steam train (loco + tender + 3 articulated wagons) runs the whole letter, slowing in
 *              tight turns, puffing smoke in rhythm; tunnels at open ends, a station, a shunter on
 *              the leftover strokes. Finale: fireworks + confetti, then a slower ambient loop.
 *  taps      : train whistles and speeds up; shunter honks and hops; tunnels puff; trees shake.
 */
import { P, FESTIVE } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD, dist } from '../../engine/geometry';
import { easeInOutCubic, easeInOutSine, easeOutBack, easeOutCubic, damp } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import type { Route } from '../../engine/routes';
import { countrysideDecor, clearOfLetter, popIn } from '../decor';
import { drawLoco, drawWagon, drawShunter, drawTunnel, drawBuffer, drawPerson, carShadow, type CarParts } from './drawings';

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
// Vehicles running on a route
// ---------------------------------------------------------------------------------------------

interface Car {
  parts: CarParts;
  shadow: SVGGElement;
  /** distance from the loco front to this car's centre */
  offset: number;
  x: number;
  y: number;
  visible: boolean;
}

/** Position along a route, extrapolated straight beyond the ends (inside the tunnels). */
function routePoint(route: Route, x: number): Pt {
  const p = route.path;
  if (route.closed) {
    const L = p.length;
    return pointAt(p, ((x % L) + L) % L);
  }
  if (x < 0) {
    const a = angleAt(p, 0, 1.5);
    const o = pointAt(p, 0);
    return { x: o.x + Math.cos(a) * x, y: o.y + Math.sin(a) * x };
  }
  if (x > p.length) {
    const a = angleAt(p, p.length, 1.5);
    const o = pointAt(p, p.length);
    return { x: o.x + Math.cos(a) * (x - p.length), y: o.y + Math.sin(a) * (x - p.length) };
  }
  return pointAt(p, x);
}

/** Precomputed slow-down factor for each sample (tight turns → slower). */
function curvatureProfile(route: Route): Float32Array {
  const p = route.path;
  const out = new Float32Array(p.pts.length);
  for (let i = 0; i < p.pts.length; i++) {
    const sPos = i * p.step;
    const a1 = route.closed ? angleAt(p, (sPos - 5 + p.length) % p.length, 1) : angleAt(p, Math.max(0, sPos - 5), 1);
    const a2 = route.closed ? angleAt(p, (sPos + 5) % p.length, 1) : angleAt(p, Math.min(p.length, sPos + 5), 1);
    let d = Math.abs(a2 - a1);
    if (d > Math.PI) d = 2 * Math.PI - d;
    out[i] = Math.max(0.32, 1 - d * 0.42);
  }
  return out;
}

class TrainReward implements RewardRun {
  private cars: Car[] = [];
  private main: Route;
  private curv: Float32Array;
  private odo = 0; // distance travelled by the loco front
  private v = 0;
  private vmax = 40;
  private boost = 0;
  private stopTimer = 0;
  private nextStop: number | null = null;
  private stationS: number | null = null;
  private trainLen = 0;
  private startS: number; // loco front arc length at odo = 0
  private lapLen: number;
  private finaleDone = false;
  private chuffAcc = 0;
  private started = false;
  private tunnels: Array<{ x: number; y: number }> = [];
  private people: SVGGElement[] = [];
  private shunters: Shunter[] = [];

  constructor(private ctx: ThemeCtx) {
    this.main = ctx.routes[0];
    this.curv = curvatureProfile(this.main);
    this.buildTrain();
    this.lapLen = this.main.closed ? this.main.path.length : this.main.path.length + this.trainLen + 20;
    // longer letters get a faster train so the first lap always lasts ~4-6 s
    this.vmax = Math.max(40, Math.min(62, this.lapLen / 5));
    this.findStation();
    // closed loops start parked at the station, open routes start inside the first tunnel
    this.startS = this.main.closed ? (this.stationS ?? 0) : -6;
    if (this.main.closed && this.stationS !== null) this.nextStop = this.lapLen;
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
      this.cars.push({ parts: c, shadow, offset: off, x: 0, y: 0, visible: true });
    });
    this.trainLen = off + parts[parts.length - 1].length / 2;
  }

  /** Find a gentle section for the station, with a clear side for the platform. */
  private findStation() {
    const r = this.main;
    const p = r.path;
    const need = this.trainLen + 2;
    if (p.length < need + 20) return;
    let best: { sPos: number; score: number } | null = null;
    const lo = r.closed ? need : need + 6;
    const hi = r.closed ? p.length : p.length - 8;
    for (let sPos = lo; sPos <= hi; sPos += 2) {
      let worst = 0;
      for (let k = sPos - need; k <= sPos; k += 2) worst = Math.min(worst, -(1 - this.curv[Math.round(Math.max(0, k) / p.step)]));
      const score = worst - Math.abs(sPos / p.length - 0.55) * 0.05;
      if (!best || score > best.score) best = { sPos, score };
    }
    if (!best) return;
    this.stationS = best.sPos;
    this.buildStation(best.sPos - need, best.sPos);
  }

  private buildStation(s0: number, s1: number) {
    const ctx = this.ctx;
    const p = this.main.path;
    for (const side of [1, -1]) {
      const pts = offsetPolyline(p, side * 8.6, Math.max(0, s0), s1);
      if (!pts.every((q, i) => i % 3 || clearOfLetter(ctx, q, 6.5))) continue;
      const edge = offsetPolyline(p, side * 6.2, Math.max(0, s0), s1);
      const g = s('g', { opacity: 0 });
      g.appendChild(s('path', { d: polyToD(pts), fill: 'none', stroke: P.shadow, 'stroke-width': 5.8, 'stroke-linecap': 'round', transform: 'translate(0.6 0.8)' }));
      g.appendChild(s('path', { d: polyToD(pts), fill: 'none', stroke: '#efe4d2', 'stroke-width': 5.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      g.appendChild(s('path', { d: polyToD(edge), fill: 'none', stroke: P.yellow, 'stroke-width': 0.6, 'stroke-dasharray': '1.6 1', 'stroke-linecap': 'round' }));
      ctx.stage.layers.track.appendChild(g);
      void ctx.scope.wait(0.2).then(() => ctx.scope.tween(0.4, (k) => g.setAttribute('opacity', String(k))));
      // shelter roof in the middle
      const mid = (s0 + s1) / 2;
      const c = pointAt(p, mid);
      const a = angleAt(p, mid, 3);
      const nx = -Math.sin(a) * side * 9.4;
      const ny = Math.cos(a) * side * 9.4;
      const roof = s('g');
      roof.appendChild(s('rect', { x: -7, y: -2.6, width: 14, height: 5.2, rx: 1, fill: P.shadow, transform: 'translate(0.8 1)' }));
      roof.appendChild(s('rect', { x: -7, y: -2.6, width: 14, height: 2.6, rx: 0.8, fill: P.orange }));
      roof.appendChild(s('rect', { x: -7, y: 0, width: 14, height: 2.6, rx: 0.8, fill: '#e8913c' }));
      roof.appendChild(s('rect', { x: -7, y: -0.2, width: 14, height: 0.4, fill: P.white, opacity: 0.6 }));
      roof.appendChild(s('circle', { cx: 0, cy: -1.2, r: 0.9, fill: P.white }));
      roof.appendChild(s('path', { d: 'M0 -1.2 L0 -1.8 M0 -1.2 L0.45 -1.2', stroke: P.ink, 'stroke-width': 0.18, 'stroke-linecap': 'round' }));
      ctx.stage.layers.overhead.appendChild(roof);
      void popIn(ctx, roof, c.x + nx, c.y + ny, deg(a), 0.35);
      // two travellers waiting
      [s0 + 4, s1 - 6].forEach((sp, i) => {
        const q = pointAt(p, sp);
        const qa = angleAt(p, sp, 3);
        const person = drawPerson(i ? P.purple : P.blue, i ? P.trunk : P.ink);
        const px = q.x - Math.sin(qa) * side * 8.2;
        const py = q.y + Math.cos(qa) * side * 8.2;
        const wrap = s('g');
        wrap.appendChild(person);
        ctx.stage.layers.actors.appendChild(wrap);
        void popIn(ctx, wrap, px, py, deg(qa) - side * 90, 0.5 + i * 0.12);
        this.people.push(person);
        ctx.stage.tappables.push({ x: px, y: py, r: 4, tap: () => this.hop(person, 0.4) });
      });
      return;
    }
    this.stationS = null; // no room
  }

  private async intro() {
    const ctx = this.ctx;
    // tunnels at open ends, buffers + shunters on secondary routes
    const props: Promise<void>[] = [];
    if (!this.main.closed) {
      for (const atEnd of [false, true]) {
        const p = this.main.path;
        const sPos = atEnd ? p.length : 0;
        const o = pointAt(p, sPos);
        let a = angleAt(p, sPos, 1.5);
        if (!atEnd) a += Math.PI; // outward direction
        const c = { x: o.x + Math.cos(a) * 9, y: o.y + Math.sin(a) * 9 };
        const t = drawTunnel();
        ctx.stage.layers.overhead.appendChild(t);
        props.push(popIn(ctx, t, c.x, c.y, deg(a), atEnd ? 0.08 : 0, 0.42));
        this.tunnels.push(c);
        ctx.stage.tappables.push({
          x: c.x,
          y: c.y,
          r: 12,
          tap: () => {
            sfx.chuff(1.4);
            for (let i = 0; i < 6; i++) this.puff(o.x, o.y, 1.4, Math.cos(a + Math.PI) * 10, Math.sin(a + Math.PI) * 10);
          },
        });
      }
    }
    for (const r of this.ctx.routes.slice(1)) this.shunters.push(new Shunter(ctx, r));
    sfx.pop(0.9);
    await Promise.all(props);
    sfx.whistle(true);
    this.started = true;
    // open routes: the train bursts out of the tunnel already rolling
    if (!this.main.closed) this.v = this.vmax * 0.6;
    for (const sh of this.shunters) sh.start();
  }

  // --- per-frame -----------------------------------------------------------------------------

  private update(dt: number, t: number) {
    const p = this.main.path;
    // speed control
    let target = this.started ? this.vmax : 0;
    const headS = this.headS();
    const ahead = this.main.closed ? ((headS + 6) % p.length + p.length) % p.length : Math.min(p.length, Math.max(0, headS + 6));
    target *= this.curv[Math.min(this.curv.length - 1, Math.round(ahead / p.step))];
    if (this.boost > 0) {
      this.boost -= dt;
      target *= 1.9;
    }
    if (this.stopTimer > 0) {
      this.stopTimer -= dt;
      target = 0;
      this.v = 0;
      if (this.stopTimer <= 0) this.depart();
    } else if (this.nextStop !== null) {
      const d = this.nextStop - this.odo;
      const brake = Math.sqrt(2 * 26 * Math.max(0, d));
      if (this.boost <= 0) target = Math.min(target, Math.max(2.5, brake));
      if (d <= 0.05 + this.v * dt) this.arrive();
    }
    const prevV = this.v;
    if (this.stopTimer <= 0) this.v = damp(this.v, target, target > this.v ? 2.2 : 4, dt);
    const accel = (this.v - prevV) / Math.max(dt, 1e-3);
    this.odo += this.v * dt;

    // open route: loop through the tunnels; finale when the loco enters the last tunnel the first time
    if (!this.main.closed) {
      if (!this.finaleDone && this.headS() > p.length + 2) this.finale();
      if (this.headS() > p.length + this.trainLen + 14) {
        this.odo -= this.lapLen;
        if (this.nextStop !== null) this.nextStop -= this.lapLen;
        if (this.finaleDone && this.stationS !== null && this.nextStop === null) this.nextStop = this.stationS - this.startS;
      }
    }

    // smoke & sound in rhythm with distance
    this.chuffAcc += this.v * dt;
    const chuffEvery = 7;
    const loco = this.cars[0];
    if (this.chuffAcc >= chuffEvery) {
      this.chuffAcc -= chuffEvery;
      if (loco.visible) {
        sfx.chuff(this.finaleDone ? 0.55 : 0.9);
        this.chimneyPuff(1);
        loco.parts.body.animate([{ transform: 'scale(1.06, 0.96)' }, { transform: 'scale(1,1)' }], { duration: 160, easing: 'ease-out' });
      }
    } else if (this.v < 1 && loco.visible && Math.random() < dt * 2.5) {
      this.chimneyPuff(0.5); // idle simmer
    }

    this.layout(accel, t);
    for (const sh of this.shunters) sh.update(dt, t);
  }

  private headS() {
    return this.startS + this.odo;
  }

  private layout(accel = 0, t = 0) {
    const route = this.main;
    const head = this.headS();
    const stretch = Math.max(-0.08, Math.min(0.08, accel * 0.0025));
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      const center = head - c.offset;
      const b = c.parts.bogie;
      const f = routePoint(route, center + b);
      const r = routePoint(route, center - b);
      const x = (f.x + r.x) / 2;
      const y = (f.y + r.y) / 2;
      const a = deg(Math.atan2(f.y - r.y, f.x - r.x));
      // hide cars deep inside tunnels
      const half = c.parts.length / 2;
      const hidden = !route.closed && (center + half < -3 || center - half > route.path.length + 3);
      if (hidden !== !c.visible) {
        c.visible = !hidden;
        c.parts.g.style.display = hidden ? 'none' : '';
        c.shadow.style.display = hidden ? 'none' : '';
      }
      c.x = x;
      c.y = y;
      // gentle sway of wagons + squash & stretch from acceleration (whip increases toward the tail)
      const sway = this.v > 2 ? Math.sin(this.odo * 0.35 + i * 1.3) * 1.2 : 0;
      const sx = 1 + stretch * (1 + i * 0.15);
      place(c.parts.g, x, y, a + sway, sx, 1 - stretch * 0.5);
      place(c.shadow, x + 0.9, y + 1.3, a + sway, sx, 1);
      // wheels
      const ph = ((this.odo * 1.6) % c.parts.wheelLen) - c.parts.wheelLen / 2;
      for (const m of c.parts.wheelMarks) m.setAttribute('x', ph.toFixed(2));
      // passengers look around
      c.parts.heads.forEach((h, k) => h.setAttribute('transform', `rotate(${(Math.sin(t * 0.9 + k * 2.1 + i) * 35).toFixed(1)})`));
    }
  }

  // --- events --------------------------------------------------------------------------------

  private arrive() {
    this.odo = this.nextStop!;
    this.v = 0;
    this.stopTimer = this.finaleDone ? 1.6 : 2.2;
    this.nextStop = null;
    sfx.chuff(1.2);
    for (let i = 0; i < 5; i++) this.steamAtWheels();
    // first lap of a closed loop ends here
    if (this.main.closed && !this.finaleDone) this.finale();
    this.people.forEach((p, i) => this.ctx.scope.later(0.15 * i, () => this.hop(p, 0.5)));
  }

  private depart() {
    sfx.whistle(false);
    this.chimneyPuff(2);
    if (this.main.closed && this.stationS !== null) this.nextStop = this.odo + this.lapLen;
  }

  private finale() {
    this.finaleDone = true;
    this.vmax = 26; // ambient loop
    const ctx = this.ctx;
    const ps = ctx.stage.particles;
    sfx.fanfare();
    ctx.scope.later(0.5, () => sfx.whistle(true));
    // fireworks from points spread over the letter
    const spots: Pt[] = [];
    ctx.strokes.forEach((p) => [0.15, 0.5, 0.85].forEach((k) => spots.push(pointAt(p, p.length * k))));
    spots.sort(() => Math.random() - 0.5);
    spots.slice(0, 8).forEach((sp, i) =>
      ctx.scope.later(0.1 + i * 0.22, () => {
        const top = { x: sp.x + (Math.random() - 0.5) * 10, y: sp.y - 18 - Math.random() * 10 };
        // rising spark trail
        void ctx.scope.tween(0.35, (k) => {
          const x = sp.x + (top.x - sp.x) * k;
          const y = sp.y + (top.y - sp.y) * k;
          ps.emit({ x, y, vx: (Math.random() - 0.5) * 4, vy: 8, maxLife: 0.4, size: 0.7, sizeEnd: 0.1, color: P.yellowLight, shape: 'circle' });
        }, easeOutCubic).then(() => {
          sfx.pop(1 + Math.random() * 0.5);
          const cols = [FESTIVE[i % FESTIVE.length], FESTIVE[(i + 2) % FESTIVE.length], P.white];
          starBurst(ps, top.x, top.y, cols, 34, 52);
          // bright flash at the heart of the burst
          ps.emit({ x: top.x, y: top.y, size: 2, sizeEnd: 9, maxLife: 0.35, color: '#fffbe6', alpha: 0.9, shape: 'circle' });
          ps.burst(18, (k) => {
            const a = (k / 18) * Math.PI * 2;
            return { x: top.x, y: top.y, vx: Math.cos(a) * 42, vy: Math.sin(a) * 42, drag: 2.5, gravity: 14, maxLife: 0.9, size: 0.6, sizeEnd: 0.2, color: cols[0], shape: 'spark' };
          });
        });
      }),
    );
    ctx.scope.later(0.9, () => sfx.sparkle());
    // confetti rain over the whole screen (tickets & paper in the palette)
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
    // passengers jump for joy, in a wave
    this.cars.forEach((c, i) => c.parts.heads.forEach((h, k) => ctx.scope.later(0.2 + i * 0.1 + k * 0.08, () => this.hop(h.parentNode as SVGGElement, 0.6))));
    // sparkles racing along the rails
    for (const path of ctx.strokes) {
      void ctx.scope.tween(1.4, (k) => {
        const q = pointAt(path, path.length * k);
        ps.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 6, maxLife: 0.8, size: 1.3, sizeEnd: 0.2, color: Math.random() < 0.5 ? P.yellow : P.white, shape: 'star', vrot: 4 });
      }, easeInOutCubic);
    }
    // from now on the open-route train also stops at the station each lap
    if (!this.main.closed && this.stationS !== null) this.nextStop = null;
  }

  tap(q: Pt): boolean {
    for (const c of this.cars) {
      if (c.visible && dist(c, q) < 8) {
        this.toot();
        return true;
      }
    }
    for (const sh of this.shunters) if (sh.tap(q)) return true;
    return false;
  }

  private toot() {
    sfx.whistle(Math.random() < 0.5);
    this.boost = 2.2;
    if (this.stopTimer > 0) {
      this.stopTimer = 0;
      this.depart();
    }
    if (!this.started) this.started = true;
    this.chimneyPuff(3);
    this.cars.forEach((c, i) => c.parts.heads.forEach((h, k) => this.ctx.scope.later(i * 0.06 + k * 0.05, () => this.hop(h.parentNode as SVGGElement, 0.5))));
    const lamp = this.cars[0].parts.lamp;
    lamp?.animate([{ transform: 'scale(1)' }, { transform: 'scale(2.2)' }, { transform: 'scale(1)' }], { duration: 400 });
  }

  /** Quick jump: scale up then bounce back. */
  private hop(el: SVGGElement, strength: number) {
    const base = el.getAttribute('transform') ?? '';
    void this.ctx.scope.tween(0.45, (k) => {
      const h = Math.sin(k * Math.PI) * strength;
      el.setAttribute('transform', `${base} scale(${(1 + h).toFixed(3)})`);
    }, (k) => k).then(() => el.setAttribute('transform', base));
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
    const n = Math.ceil(strength * 2);
    for (let i = 0; i < n; i++) this.puff(w.x, w.y, strength, 0, 0);
  }

  private puff(x: number, y: number, strength: number, vx: number, vy: number) {
    this.ctx.stage.particles.emit({
      x: x + (Math.random() - 0.5),
      y: y + (Math.random() - 0.5),
      vx: vx + 4 + (Math.random() - 0.5) * 5,
      vy: vy - 3 + (Math.random() - 0.5) * 5,
      drag: 1.4,
      size: 1.1 + Math.random() * 0.4,
      sizeEnd: 3.2 + strength * 1.2 + Math.random() * 1.5,
      maxLife: 1.3 + Math.random() * 0.7,
      color: Math.random() < 0.8 ? '#ffffff' : '#ece8f4',
      alpha: 0.6,
      shape: 'puff',
      front: false,
    });
  }

  private steamAtWheels() {
    const c = this.cars[0];
    for (const side of [-1, 1]) {
      this.ctx.stage.particles.emit({ x: c.x + side * 3, y: c.y + side * 2, vx: side * 12, vy: (Math.random() - 0.5) * 8, drag: 3, size: 0.8, sizeEnd: 3, maxLife: 0.8, color: '#ffffff', alpha: 0.7, shape: 'puff', front: false });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Shunter shuttling on secondary strokes (e.g. the bar of A)
// ---------------------------------------------------------------------------------------------

class Shunter {
  private parts: CarParts;
  private shadow: SVGGElement;
  private pos: number;
  private dir = 1;
  private running = false;
  private hopT = 0;
  private x = 0;
  private y = 0;
  private trip: { from: number; to: number; t: number; dur: number } | null = null;
  private pause = 0;

  constructor(
    private ctx: ThemeCtx,
    private route: Route,
  ) {
    this.parts = drawShunter();
    this.shadow = carShadow(this.parts);
    ctx.stage.layers.shadows.appendChild(this.shadow);
    ctx.stage.layers.actors.appendChild(this.parts.g);
    const L = route.path.length;
    this.pos = Math.min(L / 2, 6);
    // buffers at both ends
    for (const atEnd of [false, true]) {
      const sPos = atEnd ? L : 0;
      const o = pointAt(route.path, sPos);
      const a = angleAt(route.path, sPos, 1) + (atEnd ? Math.PI : 0);
      const b = drawBuffer();
      ctx.stage.layers.actors.appendChild(b);
      void popIn(ctx, b, o.x - Math.cos(a) * 0.5, o.y - Math.sin(a) * 0.5, deg(a), atEnd ? 0.25 : 0.15);
    }
    this.parts.g.style.opacity = '0';
    this.shadow.style.opacity = '0';
    this.layout();
    void ctx.scope.wait(0.3).then(() =>
      ctx.scope.tween(0.4, (k) => {
        this.parts.g.style.opacity = String(k);
        this.shadow.style.opacity = String(k);
      }),
    );
  }

  start() {
    this.running = true;
    this.pause = 0.6;
  }

  private nextTrip() {
    const L = this.route.path.length;
    const margin = this.parts.length / 2 + 1.6;
    const to = this.dir > 0 ? L - margin : margin;
    const dist = Math.abs(to - this.pos);
    this.trip = { from: this.pos, to, t: 0, dur: Math.max(1, dist / 16) };
  }

  update(dt: number, _t: number) {
    void _t;
    if (!this.running) return;
    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0) {
        this.nextTrip();
        sfx.boing();
      }
    } else if (this.trip) {
      const tr = this.trip;
      tr.t += dt;
      const k = Math.min(1, tr.t / tr.dur);
      const prev = this.pos;
      this.pos = tr.from + (tr.to - tr.from) * easeInOutSine(k);
      // puffs of exhaust while moving
      if (Math.random() < Math.abs(this.pos - prev) * 0.35) {
        const back = this.dir > 0 ? -1 : 1;
        const a = angleAt(this.route.path, this.pos, 1);
        this.ctx.stage.particles.emit({ x: this.x + Math.cos(a) * back * 3, y: this.y + Math.sin(a) * back * 3, vx: 2, vy: -2, drag: 1, size: 0.5, sizeEnd: 1.8, maxLife: 0.9, color: '#ecebf3', alpha: 0.7, shape: 'puff', front: false });
      }
      // wheels
      const ph = ((this.pos * 1.6) % this.parts.wheelLen) - this.parts.wheelLen / 2;
      for (const m of this.parts.wheelMarks) m.setAttribute('x', ph.toFixed(2));
      if (k >= 1) {
        this.trip = null;
        this.dir *= -1;
        this.pause = 0.9;
        // bump into the buffer: squash
        this.parts.body.animate([{ transform: 'scale(0.86, 1.08)' }, { transform: 'scale(1.04, 0.98)' }, { transform: 'scale(1,1)' }], { duration: 350, easing: 'ease-out' });
        sfx.click(0.6);
      }
    }
    if (this.hopT > 0) this.hopT = Math.max(0, this.hopT - dt);
    this.layout();
  }

  private layout() {
    const p = this.route.path;
    const c = pointAt(p, this.pos);
    const a = deg(angleAt(p, this.pos, 2));
    this.x = c.x;
    this.y = c.y;
    const h = Math.sin((1 - this.hopT / 0.5) * Math.PI) * (this.hopT > 0 ? 1 : 0);
    place(this.parts.g, c.x, c.y - h * 2.2, a, 1 + h * 0.25);
    place(this.shadow, c.x + 0.8 + h * 1.5, c.y + 1.2 + h * 2, a, 1 - h * 0.15);
  }

  tap(q: Pt): boolean {
    if (dist({ x: this.x, y: this.y }, q) > 7) return false;
    sfx.boing();
    this.hopT = 0.5;
    starBurst(this.ctx.stage.particles, this.x, this.y, [P.teal, P.yellow, P.white], 8, 22);
    return true;
  }
}

