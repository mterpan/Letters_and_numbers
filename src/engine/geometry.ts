import { svgPathProperties } from 'svg-path-properties';

export interface Pt {
  x: number;
  y: number;
}

/** A path sampled at regular arc-length intervals: the basis for tracing and for moving actors. */
export interface SampledPath {
  d: string;
  length: number;
  /** distance between consecutive samples (in letter units) */
  step: number;
  pts: Pt[];
}

export function samplePath(d: string, step = 0.5): SampledPath {
  const props = new svgPathProperties(d);
  const length = props.getTotalLength();
  const n = Math.max(2, Math.ceil(length / step) + 1);
  const realStep = length / (n - 1);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = props.getPointAtLength(Math.min(length, i * realStep));
    pts.push({ x: p.x, y: p.y });
  }
  return { d, length, step: realStep, pts };
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Point at arc length s (linear interpolation between samples). */
export function pointAt(p: SampledPath, s: number): Pt {
  const f = clamp(s, 0, p.length) / p.step;
  const i = Math.min(p.pts.length - 2, Math.floor(f));
  const t = f - i;
  const a = p.pts[i];
  const b = p.pts[i + 1];
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** Heading (radians) around arc length s, smoothed over a window so sharp corners turn gradually. */
export function angleAt(p: SampledPath, s: number, window = 1): number {
  const a = pointAt(p, s - window);
  const b = pointAt(p, s + window);
  if (dist(a, b) < 1e-6) return 0;
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** Concatenate several sampled paths (each possibly reversed) into a single route. */
export function concatPaths(parts: { path: SampledPath; reverse?: boolean }[], step = 0.5): SampledPath {
  const raw: Pt[] = [];
  for (const { path, reverse } of parts) {
    const pts = reverse ? [...path.pts].reverse() : path.pts;
    for (const p of pts) {
      const last = raw[raw.length - 1];
      if (!last || dist(last, p) > 1e-6) raw.push(p);
    }
  }
  return resample(raw, step, parts.map((p) => p.path.d).join(' '));
}

/** Resample a polyline at regular arc-length intervals. */
export function resample(raw: Pt[], step: number, d = ''): SampledPath {
  const cum = [0];
  for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + dist(raw[i - 1], raw[i]));
  const length = cum[cum.length - 1];
  const n = Math.max(2, Math.ceil(length / step) + 1);
  const realStep = length / (n - 1);
  const pts: Pt[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(length, i * realStep);
    while (j < raw.length - 2 && cum[j + 1] < s) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const t = (s - cum[j]) / seg;
    pts.push({ x: lerp(raw[j].x, raw[j + 1].x, t), y: lerp(raw[j].y, raw[j + 1].y, t) });
  }
  return { d, length, step: realStep, pts };
}

/** Polyline offset to the left (+) or right (-) of the path direction; used for rails, road edges, banks. */
export function offsetPolyline(p: SampledPath, offset: number, from = 0, to = p.length, window = 1.2): Pt[] {
  const out: Pt[] = [];
  const n = Math.max(2, Math.ceil((to - from) / p.step));
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n;
    const c = pointAt(p, s);
    const a = angleAt(p, s, window);
    out.push({ x: c.x - Math.sin(a) * offset, y: c.y + Math.cos(a) * offset });
  }
  return out;
}

export function polyToD(pts: Pt[]): string {
  if (!pts.length) return '';
  let d = `M${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) d += `L${pts[i].x.toFixed(2)} ${pts[i].y.toFixed(2)}`;
  return d;
}

/** Shortest distance from a point to a sampled path. */
export function distanceToPath(p: SampledPath, q: Pt): number {
  let best = Infinity;
  for (const s of p.pts) best = Math.min(best, dist(s, q));
  return best;
}
