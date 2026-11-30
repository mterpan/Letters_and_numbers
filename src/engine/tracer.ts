import { type Pt, type SampledPath, dist, pointAt } from './geometry';

export interface TracerOptions {
  /** Max distance (letter units) between finger and path. ~8-10 % of a 100-unit letter. */
  tolerance: number;
  /** How far ahead of the current progress the finger may "grab" the path, in units. Prevents shortcuts. */
  lookAhead: number;
  /** How close to the end the progress must reach to count as finished. */
  endSlack: number;
  /** Radius around the current progress point that accepts a new touch. */
  grabRadius: number;
}

export const defaultTracerOptions = (letterSize = 100, toleranceRatio = 0.09): TracerOptions => ({
  tolerance: letterSize * toleranceRatio,
  lookAhead: letterSize * 0.12,
  endSlack: letterSize * 0.04,
  grabRadius: letterSize * toleranceRatio * 1.6,
});

export type TraceEvent = 'advance' | 'hold' | 'complete' | 'ignored';

/**
 * Validates a finger tracing one stroke.
 * Progress is an arc length along the path; it only ever moves forward, and only while the
 * finger stays within `tolerance` of the path. Backtracking or straying simply stops progress.
 */
export class StrokeTracer {
  progress = 0;
  done = false;
  private active = false;
  private last: Pt | null = null;

  constructor(
    readonly path: SampledPath,
    public opts: TracerOptions,
  ) {}

  get ratio() {
    return this.path.length ? this.progress / this.path.length : 1;
  }

  get head(): Pt {
    return pointAt(this.path, this.progress);
  }

  /** Finger down. Accepted only near the current progress point (the start, or where the child stopped). */
  down(p: Pt): TraceEvent {
    if (this.done) return 'ignored';
    if (dist(p, this.head) <= this.opts.grabRadius) {
      this.active = true;
      this.last = p;
      return this.move(p);
    }
    // a touch slightly further along the path is also fine (finger landed a bit ahead)
    const s = this.bestAhead(p);
    if (s !== null && s - this.progress <= this.opts.lookAhead * 0.5) {
      this.active = true;
      this.last = p;
      return this.move(p);
    }
    this.active = false;
    return 'ignored';
  }

  move(p: Pt): TraceEvent {
    if (!this.active || this.done) return 'ignored';
    // Interpolate between consecutive pointer samples so fast swipes don't skip validation.
    const from = this.last ?? p;
    const steps = Math.max(1, Math.ceil(dist(from, p) / (this.path.step * 2)));
    let advanced = false;
    for (let i = 1; i <= steps; i++) {
      const q = { x: from.x + ((p.x - from.x) * i) / steps, y: from.y + ((p.y - from.y) * i) / steps };
      const s = this.bestAhead(q);
      if (s !== null && s > this.progress) {
        this.progress = s;
        advanced = true;
      }
    }
    this.last = p;
    if (this.path.length - this.progress <= this.opts.endSlack) {
      this.progress = this.path.length;
      this.done = true;
      this.active = false;
      return 'complete';
    }
    return advanced ? 'advance' : 'hold';
  }

  up(): void {
    this.active = false;
    this.last = null;
  }

  reset(): void {
    this.progress = 0;
    this.done = false;
    this.active = false;
    this.last = null;
  }

  /**
   * Furthest arc length within [progress - small, progress + lookAhead] whose sample lies within
   * tolerance of q, preferring the sample nearest to q. Returns null if the finger is off-path.
   */
  private bestAhead(q: Pt): number | null {
    const { pts, step } = this.path;
    const i0 = Math.max(0, Math.floor((this.progress - this.opts.tolerance) / step));
    const i1 = Math.min(pts.length - 1, Math.ceil((this.progress + this.opts.lookAhead) / step));
    let bestI = -1;
    let bestD = Infinity;
    for (let i = i0; i <= i1; i++) {
      const d = dist(pts[i], q);
      if (d < bestD) {
        bestD = d;
        bestI = i;
      }
    }
    if (bestI < 0 || bestD > this.opts.tolerance) return null;
    return bestI * step;
  }
}
