/**
 * TRAIN theme.
 *  transform : ballast unrolls along each stroke, sleepers drop in one by one, rails slide on top.
 *  reward    : a steam train (loco + tender + 3 articulated wagons) replays the child's tracing:
 *              it comes out of the red start dot of the first stroke, runs each stroke in order and
 *              direction, dives into the end star, and comes back out of the next red dot (like the
 *              finger being lifted and put down again). Slows in tight turns, puffs smoke in rhythm.
 *              Finale (end of the last stroke): fireworks + confetti, then a slower ambient loop
 *              with a station stop.
 *  taps      : train whistles and speeds up; travellers hop; trees shake.
 */
import { P } from '../../theme';
import { s, deg } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD, dist } from '../../engine/geometry';
import { easeInOutSine, easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import type { LoopSegment } from '../../engine/routes';
import { Convoy } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate } from '../common/celebrate';
import { clearOfLetter, popIn } from '../decor';
import { farmScenery } from '../scenery';
import { drawLoco, drawWagon, drawPerson, carShadow, type CarParts } from './drawings';

const GAUGE = 2.7; // half distance between rails
const SLEEPER_GAP = 3.1;

export const trainTheme: ThemeModule = {
  id: 'train',
  ghost: { fill: 'rgba(255,255,255,0.55)', edge: 'rgba(58,143,79,0.35)' },
  ink: '#ffffff',

  decor(ctx) {
    farmScenery(ctx);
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
// Reward: the train replays the tracing (shared Convoy engine) + station, smoke, finale
// ---------------------------------------------------------------------------------------------

class TrainReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private parts: CarParts[];
  private stationS: number | null = null;
  private finaleDone = false;
  private chuffAcc = 0;
  private people: SVGGElement[] = [];

  constructor(private ctx: ThemeCtx) {
    this.parts = [drawLoco(), drawWagon('tender', P.red), drawWagon('logs', P.wood), drawWagon('balls', P.yellow), drawWagon('animals', P.teal)];
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(
      ctx,
      this.parts.map((c) => ({ ...c, shadow: carShadow(c) })),
      { vmax: Math.max(50, Math.min(76, strokeLen / 3.6)) },
    );
    this.cv.onPortal = (c, i, appearing) => portalSparkle(ctx, c, i, appearing);
    this.cv.onArrive = () => {
      sfx.chuff(1.2);
      this.people.forEach((p, i) => ctx.scope.later(0.15 * i, () => hop(ctx, p, 0.5)));
    };
    this.cv.onDepart = () => {
      sfx.whistle(false);
      this.chimneyPuff(2);
    };
    this.portals = new Portals(ctx, this.cv);
    this.findStation();
    void this.intro();
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private async intro() {
    await this.ctx.scope.wait(0.35);
    sfx.whistle(true);
    await this.ctx.scope.wait(0.25);
    this.cv.started = true;
  }

  /** Station on the calmest stretch of the longest stroke the whole train fits on. */
  private findStation() {
    const need = this.cv.length + 2;
    let best: { seg: LoopSegment; local: number; score: number } | null = null;
    for (const seg of this.cv.loop.segments) {
      if (seg.kind !== 'stroke') continue;
      const len = seg.s1 - seg.s0;
      for (let local = need + 6; local <= len - 10; local += 2) {
        let worst = 1;
        for (let k = local - need; k <= local; k += 2) worst = Math.min(worst, this.cv.profileAt(seg.s0 + k));
        const score = worst + len * 0.001;
        if (!best || score > best.score) best = { seg, local, score };
      }
    }
    if (best) this.buildStation(best.seg, best.local - need, best.local);
  }

  private buildStation(seg: LoopSegment, l0: number, l1: number) {
    const ctx = this.ctx;
    const p = this.cv.loop.strokes[seg.stroke];
    const vb = ctx.stage.vb;
    const inView = (q: Pt) => q.x > vb.x + 4 && q.x < vb.x + vb.w - 4 && q.y > vb.y + 4 && q.y < vb.y + vb.h - 4;
    for (const side of [1, -1]) {
      const pts = offsetPolyline(p, side * 8.6, l0, l1);
      if (!pts.every((q, i) => i % 3 || (clearOfLetter(ctx, q, 6.5) && inView(q)))) continue;
      this.stationS = seg.s0 + l1;
      const edge = offsetPolyline(p, side * 6.2, l0, l1);
      const g = s('g', { opacity: 0 });
      g.appendChild(s('path', { d: polyToD(pts), fill: 'none', stroke: P.shadow, 'stroke-width': 5.8, 'stroke-linecap': 'round', transform: 'translate(0.6 0.8)' }));
      g.appendChild(s('path', { d: polyToD(pts), fill: 'none', stroke: '#efe4d2', 'stroke-width': 5.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      g.appendChild(s('path', { d: polyToD(edge), fill: 'none', stroke: P.yellow, 'stroke-width': 0.6, 'stroke-dasharray': '1.6 1', 'stroke-linecap': 'round' }));
      ctx.stage.layers.track.insertBefore(g, ctx.stage.layers.track.firstChild);
      void ctx.scope.tween(0.4, (k) => g.setAttribute('opacity', String(k)));
      const mid = (l0 + l1) / 2;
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
      [l0 + 4, l1 - 6].forEach((sp, i) => {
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
        ctx.stage.tappables.push({ x: px, y: py, r: 4, tap: () => hop(ctx, person, 0.4) });
      });
      return;
    }
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    if (this.finaleDone && this.stationS !== null) cv.scheduleStopEachLap(this.stationS);

    const loco = cv.cars[0];
    this.chuffAcc += cv.v * dt;
    if (this.chuffAcc >= 7) {
      this.chuffAcc -= 7;
      if (loco.scale > 0.5) {
        sfx.chuff(this.finaleDone ? 0.55 : 0.9);
        loco.v.body.animate([{ transform: 'scale(1.06, 0.96)' }, { transform: 'scale(1,1)' }], { duration: 160, easing: 'ease-out' });
        this.chimneyPuff(1);
      }
    } else if (cv.v < 1 && loco.scale > 0.5 && Math.random() < dt * 2.5) {
      this.chimneyPuff(0.5);
    }
    // passengers look around
    this.parts.forEach((p, i) => p.heads.forEach((hd, k) => hd.setAttribute('transform', `rotate(${(Math.sin(t * 0.9 + k * 2.1 + i) * 35).toFixed(1)})`)));
    this.portals.update();
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.62; // ambient loop
    celebrate(this.ctx);
    this.ctx.scope.later(0.5, () => sfx.whistle(true));
    this.bounceHeads(0.2);
  }

  private bounceHeads(delay: number) {
    this.parts.forEach((c, i) => c.heads.forEach((h, k) => this.ctx.scope.later(delay + i * 0.08 + k * 0.05, () => hop(this.ctx, h.parentNode as SVGGElement, 0.5))));
  }

  tap(q: Pt): boolean {
    if (this.cv.hit(q) < 0) return false;
    sfx.whistle(Math.random() < 0.5);
    this.cv.boost = 2.2;
    this.cv.release();
    this.cv.started = true;
    this.chimneyPuff(3);
    this.bounceHeads(0);
    this.parts[0].lamp?.animate([{ transform: 'scale(1)' }, { transform: 'scale(2.2)' }, { transform: 'scale(1)' }], { duration: 400 });
    return true;
  }

  private chimneyPuff(strength: number) {
    const ch = this.parts[0].chimney!;
    const w = this.cv.localToWorld(0, ch.x, ch.y);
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
        front: false,
      });
    }
  }
}

/** Quick jump of an element: scale up then bounce back. */
export function hop(ctx: ThemeCtx, el: SVGGElement, strength: number) {
  const base = el.getAttribute('transform') ?? '';
  void ctx.scope
    .tween(0.45, (k) => el.setAttribute('transform', `${base} scale(${(1 + Math.sin(k * Math.PI) * strength).toFixed(3)})`), (k) => k)
    .then(() => el.setAttribute('transform', base));
}
