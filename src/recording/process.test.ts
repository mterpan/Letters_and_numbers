import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64, cleanUp, fromInt16, normalize, toInt16, trimSilence } from './process';

const SR = 24000;

function signal(parts: { dur: number; amp: number; freq?: number; noise?: boolean }[]): Float32Array {
  const total = parts.reduce((a, p) => a + Math.round(p.dur * SR), 0);
  const x = new Float32Array(total);
  let k = 0;
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const p of parts) {
    const n = Math.round(p.dur * SR);
    for (let i = 0; i < n; i++, k++) x[k] = p.noise ? p.amp * rnd() : p.amp * Math.sin((2 * Math.PI * (p.freq ?? 200) * i) / SR);
  }
  return x;
}

const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);

describe('recording clean-up', () => {
  it('cuts the silence around a held sound and keeps short margins', () => {
    const x = signal([
      { dur: 0.8, amp: 0.002, noise: true },
      { dur: 1, amp: 0.3 },
      { dur: 1.2, amp: 0.002, noise: true },
    ]);
    const t = trimSilence(x, SR);
    expect(t.length / SR).toBeGreaterThan(1);
    expect(t.length / SR).toBeLessThan(1.25);
  });

  it('keeps a quiet breath ("hhh") recorded in a quiet room', () => {
    const x = signal([
      { dur: 0.5, amp: 0.001, noise: true },
      { dur: 0.6, amp: 0.03, noise: true },
      { dur: 0.5, amp: 0.001, noise: true },
    ]);
    const t = cleanUp(x, SR);
    expect(t.length / SR).toBeGreaterThan(0.55);
    expect(t.length / SR).toBeLessThan(0.85);
  });

  it('reports silence as empty', () => {
    expect(cleanUp(signal([{ dur: 1, amp: 0.001, noise: true }]), SR).length).toBe(0);
    expect(cleanUp(new Float32Array(SR), SR).length).toBe(0);
  });

  it('brings quiet and loud recordings to a similar level without clipping', () => {
    const quiet = normalize(signal([{ dur: 0.5, amp: 0.02 }]));
    const loud = normalize(signal([{ dur: 0.5, amp: 0.9 }]));
    expect(Math.abs(rms(quiet) - rms(loud))).toBeLessThan(0.02);
    expect(Math.max(...loud.map(Math.abs))).toBeLessThanOrEqual(0.921);
  });

  it('round-trips through 16-bit and base64', () => {
    const x = signal([{ dur: 0.1, amp: 0.5 }]);
    const i16 = toInt16(x);
    const back = fromInt16(new Int16Array(base64ToBytes(bytesToBase64(new Uint8Array(i16.buffer))).buffer));
    expect(back.length).toBe(x.length);
    for (let i = 0; i < x.length; i += 97) expect(back[i]).toBeCloseTo(x[i], 3);
  });
});
