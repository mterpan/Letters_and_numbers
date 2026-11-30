/**
 * A convoy = one or more vehicles that replay the child's tracing (see engine/routes.ts):
 * they come out of the red start dot, run each stroke in order and direction, dive into the end
 * star and reappear at the next start dot. Used by every "something travels on the letter" theme
 * (train, cars, boat, trucks…). Themes provide the drawings and react to events.
 */
import { place, deg } from '../../fx/svg';
import { type Pt, dist } from '../../engine/geometry';
import { damp, easeOutBack } from '../../fx/anim';
import { type TraceLoop, buildTraceLoop, loopPoint, loopAngle, portalScale, segmentIndexAt } from '../../engine/routes';
import type { ThemeCtx } from '../types';

export interface Vehicle {
  /** root group, positioned by the convoy (points toward +x, centred on 0,0) */
  g: SVGGElement;
  /** inner group for squash & stretch (CSS transforms) */
  body: SVGGElement;
  /** ground shadow, positioned by the convoy */
  shadow: SVGGElement;
  length: number;
  /** distance from centre to front/rear axle: orients the vehicle on curves */
  bogie: number;
  /** extra space in front of this vehicle (cars in traffic keep their distance) */
  gapBefore?: number;
  wheelMarks?: SVGRectElement[];
  wheelLen?: number;
}

export interface ConvoyCar {
  v: Vehicle;
  offset: number;
  x: number;
  y: number;
  /** heading in degrees */
  a: number;
  /** 0 = hidden (inside a portal), 1 = fully out */
  scale: number;
  /** extra height (0…1) for jumps: lifts the vehicle and moves its shadow away */
  hop: number;
}

export interface ConvoyOpts {
  vmax: number;
  /** speed factor in tight turns: 1 - turn * turnSlow (default 0.42) */
  turnSlow?: number;
  /** wobble in degrees while moving */
  sway?: number;
  /** extra hidden distance between strokes (pause), default 28 */
  pause?: number;
}

const wrap = (x: number, L: number) => ((x % L) + L) % L;

export class Convoy {
  readonly cars: ConvoyCar[] = [];
  readonly loop: TraceLoop;
  readonly L: number;
  readonly length: number;
  private prof: Float32Array;
  odo = 0;
  v = 0;
  vmax: number;
  started = false;
  boost = 0;
  boostFactor = 1.8;
  stopTimer = 0;
  nextStop: number | null = null;
  accel = 0;
  /** called when a vehicle pops out of a start dot (appearing) or dives into an end star */
  onPortal?: (car: ConvoyCar, index: number, appearing: boolean) => void;
  onArrive?: () => void;
  onDepart?: () => void;

  constructor(
    private ctx: ThemeCtx,
    vehicles: Vehicle[],
    private opts: ConvoyOpts,
  ) {
    let off = 0;
    vehicles.forEach((v, i) => {
      if (i === 0) off = v.length / 2;
      else off += vehicles[i - 1].length / 2 + v.length / 2 + (v.gapBefore ?? 0.6);
      ctx.stage.layers.shadows.appendChild(v.shadow);
      ctx.stage.layers.actors.appendChild(v.g);
      this.cars.push({ v, offset: off, x: 0, y: 0, a: 0, scale: 0, hop: 0 });
    });
    this.length = off + vehicles[vehicles.length - 1].length / 2;
    this.loop = buildTraceLoop(ctx.strokes, this.length + (opts.pause ?? 28));
    this.L = this.loop.length;
    this.vmax = opts.vmax;
    this.prof = speedProfile(this.loop, opts.turnSlow ?? 0.42);
    this.layout(0);
  }

  /** speed factor at loop position s (1 on straights, lower in turns, high in hidden gaps) */
  profileAt(s: number) {
    return this.prof[Math.min(this.prof.length - 1, Math.round(wrap(s, this.L) / 0.5))];
  }

  /** loop position (of the lead vehicle's front) where the last stroke has been completed */
  get lastStrokeEnd(): number {
    const last = [...this.loop.segments].reverse().find((g) => g.kind === 'stroke')!;
    return last.s1;
  }

  update(dt: number, t: number) {
    let target = this.started ? this.vmax : 0;
    target *= this.profileAt(this.odo + 6);
    if (this.boost > 0) {
      this.boost -= dt;
      target *= this.boostFactor;
    }
    if (this.stopTimer > 0) {
      this.stopTimer -= dt;
      this.v = 0;
      if (this.stopTimer <= 0) this.onDepart?.();
    } else if (this.nextStop !== null) {
      const d = this.nextStop - this.odo;
      if (this.boost <= 0) target = Math.min(target, Math.max(2.5, Math.sqrt(2 * 26 * Math.max(0, d))));
      if (d <= 0.05 + this.v * dt) {
        this.odo = this.nextStop;
        this.v = 0;
        this.nextStop = null;
        this.stopTimer = 1.6;
        this.onArrive?.();
      }
    }
    const prev = this.v;
    if (this.stopTimer <= 0) this.v = damp(this.v, target, target > this.v ? 2.4 : 4, dt);
    this.accel = (this.v - prev) / Math.max(dt, 1e-3);
    this.odo += this.v * dt;
    this.layout(t);
  }

  /** Stop at a loop position (absolute odometer value) on the next pass. */
  scheduleStopEachLap(stopS: number) {
    if (this.nextStop !== null || this.stopTimer > 0) return;
    const lap = Math.floor((this.odo - stopS) / this.L) + 1;
    const at = lap * this.L + stopS;
    if (at - this.odo > 20) this.nextStop = at;
  }

  release() {
    if (this.stopTimer > 0) {
      this.stopTimer = 0;
      this.onDepart?.();
    }
  }

  layout(t: number) {
    const stretch = Math.max(-0.08, Math.min(0.08, this.accel * 0.0025));
    const swayAmp = this.opts.sway ?? 1.2;
    this.cars.forEach((c, i) => {
      const center = this.odo - c.offset;
      const v = c.v;
      const scale = portalScale(this.loop, center, v.length / 2);
      const f = loopPoint(this.loop, center + v.bogie);
      const r = loopPoint(this.loop, center - v.bogie);
      const x = (f.x + r.x) / 2;
      const y = (f.y + r.y) / 2;
      const a = dist(f, r) > 0.5 ? deg(Math.atan2(f.y - r.y, f.x - r.x)) : deg(loopAngle(this.loop, center));
      if (this.started && (scale === 0) !== (c.scale === 0)) this.onPortal?.(c, i, scale > 0);
      c.scale = scale;
      c.x = x;
      c.y = y;
      c.a = a;
      const vis = scale > 0.001 ? '' : 'hidden';
      v.g.style.visibility = vis;
      v.shadow.style.visibility = vis;
      if (vis) return;
      const sway = this.v > 2 ? Math.sin(this.odo * 0.35 + i * 1.3) * swayAmp : 0;
      const k = easeOutBack(scale) * (1 + c.hop * 0.35);
      place(v.g, x, y - c.hop * 2, a + sway, (1 + stretch * (1 + i * 0.15)) * k, (1 - stretch * 0.5) * k);
      place(v.shadow, x + (0.9 + c.hop * 2) * scale, y + (1.3 + c.hop * 3) * scale, a + sway, scale * (1 - c.hop * 0.2), scale * (1 - c.hop * 0.2));
      if (v.wheelMarks && v.wheelLen) {
        const ph = ((this.odo * 1.6) % v.wheelLen) - v.wheelLen / 2;
        for (const m of v.wheelMarks) m.setAttribute('x', ph.toFixed(2));
      }
    });
    void t;
  }

  /** Index of the vehicle under point p, or -1. */
  hit(p: Pt, radius = 8): number {
    return this.cars.findIndex((c) => c.scale > 0.3 && dist(c, p) < radius);
  }

  /** Make one vehicle jump (tap reaction). */
  jump(i: number, height = 1) {
    const c = this.cars[i];
    void this.ctx.scope.tween(0.5, (k) => (c.hop = Math.sin(k * Math.PI) * height), (k) => k);
  }

  /** World position of a point given in a vehicle's local frame (e.g. chimney, exhaust). */
  localToWorld(i: number, lx: number, ly: number): Pt {
    const c = this.cars[i];
    const a = (c.a * Math.PI) / 180;
    return { x: c.x + Math.cos(a) * lx - Math.sin(a) * ly, y: c.y + Math.sin(a) * lx + Math.cos(a) * ly };
  }

  /** Signed turn rate around a vehicle (radians per unit, + = turning right on screen). */
  turnAt(i: number): number {
    const center = this.odo - this.cars[i].offset;
    let d = loopAngle(this.loop, center + 5) - loopAngle(this.loop, center - 5);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d / 10;
  }

  /** Progress (0…1) of vehicle i along the stroke it is on, or null while hidden between strokes. */
  strokeProgress(i: number): number | null {
    const x = wrap(this.odo - this.cars[i].offset, this.L);
    const seg = this.loop.segments[segmentIndexAt(this.loop, x)];
    if (seg.kind !== 'stroke') return null;
    return (x - seg.s0) / (seg.s1 - seg.s0);
  }

  /** Arc length of vehicle i along its current stroke (and that stroke's length), or null between strokes. */
  strokeLocal(i: number): { s: number; len: number; stroke: number } | null {
    const x = wrap(this.odo - this.cars[i].offset, this.L);
    const seg = this.loop.segments[segmentIndexAt(this.loop, x)];
    if (seg.kind !== 'stroke') return null;
    return { s: x - seg.s0, len: seg.s1 - seg.s0, stroke: seg.stroke };
  }

  /** Index of the loop segment under the lead vehicle. */
  get leadSegment() {
    return segmentIndexAt(this.loop, this.odo - this.cars[0].offset);
  }
}

function speedProfile(loop: TraceLoop, turnSlow: number, step = 0.5): Float32Array {
  const n = Math.ceil(loop.length / step) + 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const sPos = i * step;
    const seg = loop.segments[segmentIndexAt(loop, sPos)];
    if (seg.kind === 'gap') {
      out[i] = 2.2;
      continue;
    }
    const a1 = loopAngle(loop, Math.max(seg.s0, sPos - 5));
    const a2 = loopAngle(loop, Math.min(seg.s1 - 0.01, sPos + 5));
    let d = Math.abs(a2 - a1);
    if (d > Math.PI) d = 2 * Math.PI - d;
    out[i] = Math.max(0.32, 1 - d * turnSlow);
  }
  return out;
}
