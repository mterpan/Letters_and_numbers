/**
 * Clean-up of a parent's recording, pure functions on PCM samples (testable without a browser):
 * remove the DC offset, cut the silence before and after the sound, bring every clip to the same
 * loudness, add tiny fades so nothing clicks, and convert to 16-bit for storage.
 */

export interface TrimOptions {
  /** analysis frame, seconds */
  frame?: number;
  /** kept before the first loud frame, seconds (soft attacks: "fff", breath) */
  pre?: number;
  /** kept after the last loud frame, seconds (fading tails: "sss", "mmm") */
  post?: number;
  /** a frame is "sound" when within this many dB of the loudest frame */
  rangeDb?: number;
}

function frameRms(x: Float32Array, sr: number, frame: number): number[] {
  const n = Math.max(1, Math.round(sr * frame));
  const out: number[] = [];
  for (let i = 0; i < x.length; i += n) {
    let s = 0;
    const end = Math.min(x.length, i + n);
    for (let j = i; j < end; j++) s += x[j] * x[j];
    out.push(Math.sqrt(s / Math.max(1, end - i)));
  }
  return out;
}

export function removeDc(x: Float32Array): Float32Array {
  let m = 0;
  for (let i = 0; i < x.length; i++) m += x[i];
  m /= Math.max(1, x.length);
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] - m;
  return y;
}

/** Keep only the part that holds the sound. Returns an empty array when there is nothing audible. */
export function trimSilence(x: Float32Array, sr: number, o: TrimOptions = {}): Float32Array {
  const frame = o.frame ?? 0.01;
  const rms = frameRms(x, sr, frame);
  if (!rms.length) return new Float32Array(0);
  const peak = Math.max(...rms);
  // background noise: the quietest tenth of the frames
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)];
  // nothing louder than the room: the microphone heard nothing
  if (peak < 0.003 || peak < floor * 2.5) return new Float32Array(0);
  const thr = Math.max(peak * Math.pow(10, -(o.rangeDb ?? 30) / 20), floor * 2.5);
  let a = rms.findIndex((v) => v >= thr);
  let b = rms.length - 1 - [...rms].reverse().findIndex((v) => v >= thr);
  const n = Math.round(sr * frame);
  const start = Math.max(0, a * n - Math.round(sr * (o.pre ?? 0.04)));
  const end = Math.min(x.length, (b + 1) * n + Math.round(sr * (o.post ?? 0.1)));
  a = start;
  b = end;
  return x.slice(a, b);
}

/** Same loudness for every clip: aim at an RMS level, never clip, never over-amplify the noise. */
export function normalize(x: Float32Array, targetRms = 0.16, peakMax = 0.92, maxGain = 30): Float32Array {
  let peak = 0;
  let s = 0;
  for (let i = 0; i < x.length; i++) {
    const v = Math.abs(x[i]);
    if (v > peak) peak = v;
    s += x[i] * x[i];
  }
  if (peak === 0) return x.slice();
  const rms = Math.sqrt(s / x.length);
  const g = Math.min(targetRms / Math.max(rms, 1e-6), peakMax / peak, maxGain);
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * g;
  return y;
}

export function fade(x: Float32Array, sr: number, fadeIn = 0.008, fadeOut = 0.04): Float32Array {
  const y = x.slice();
  const ni = Math.min(y.length, Math.round(sr * fadeIn));
  const no = Math.min(y.length, Math.round(sr * fadeOut));
  for (let i = 0; i < ni; i++) y[i] *= i / ni;
  for (let i = 0; i < no; i++) y[y.length - 1 - i] *= i / no;
  return y;
}

/** The whole clean-up. Empty result = nothing was heard. */
export function cleanUp(x: Float32Array, sr: number): Float32Array {
  const t = trimSilence(removeDc(x), sr);
  if (t.length < sr * 0.05) return new Float32Array(0);
  return fade(normalize(t), sr);
}

export function toInt16(x: Float32Array): Int16Array {
  const y = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = Math.max(-1, Math.min(1, x[i]));
    y[i] = Math.round(v < 0 ? v * 0x8000 : v * 0x7fff);
  }
  return y;
}

export function fromInt16(x: Int16Array): Float32Array {
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] / (x[i] < 0 ? 0x8000 : 0x7fff);
  return y;
}

// base64 for the export file (chunked: String.fromCharCode cannot take millions of arguments)
export function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
