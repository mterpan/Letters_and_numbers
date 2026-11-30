/**
 * All sounds are synthesised with the Web Audio API: no audio files to download, works offline,
 * nothing to license. iOS requires the context to be created/resumed inside a user gesture, so
 * `unlock()` is called on the first pointerdown anywhere.
 */
import { load, save } from './storage';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = load('muted', false);

export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      // gentle compressor keeps overlapping sounds pleasant
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* audio unavailable: stay silent */
  }
}

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  save('muted', m);
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.05);
}

function ready() {
  return ctx && master && !muted && ctx.state === 'running' ? ctx : null;
}

/** One enveloped oscillator note. */
function tone(
  freq: number,
  at: number,
  dur: number,
  opts: { type?: OscillatorType; vol?: number; slideTo?: number; attack?: number; vibrato?: number } = {},
) {
  const c = ready();
  if (!c || !master) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
  if (opts.vibrato) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 6;
    lg.gain.value = opts.vibrato;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.05);
  }
  const vol = opts.vol ?? 0.25;
  const atk = opts.attack ?? 0.01;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/** Filtered noise burst (steam, splash, whoosh, gravel). */
function noise(at: number, dur: number, opts: { freq?: number; q?: number; vol?: number; type?: BiquadFilterType; sweepTo?: number; attack?: number } = {}) {
  const c = ready();
  if (!c || !master || !noiseBuf) return;
  const t0 = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = opts.type ?? 'bandpass';
  f.frequency.setValueAtTime(opts.freq ?? 1000, t0);
  if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t0 + dur);
  f.Q.value = opts.q ?? 1;
  const g = c.createGain();
  const vol = opts.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + (opts.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + dur + 0.05);
}

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export const sfx = {
  /** soft tick while the stroke fills (pitch rises with progress) */
  tick(progress: number) {
    tone(NOTE(72 + Math.round(progress * 12)), 0, 0.08, { type: 'triangle', vol: 0.05 });
  },
  /** stroke finished: little ascending chime */
  chime() {
    [76, 79, 84].forEach((n, i) => tone(NOTE(n), i * 0.07, 0.35, { type: 'triangle', vol: 0.18 }));
    [88].forEach((n) => tone(NOTE(n), 0.21, 0.6, { type: 'sine', vol: 0.1 }));
  },
  /** letter finished */
  fanfare() {
    const seq = [72, 76, 79, 84, 79, 84];
    const dur = [0.12, 0.12, 0.12, 0.3, 0.12, 0.6];
    let t = 0;
    seq.forEach((n, i) => {
      tone(NOTE(n), t, dur[i] + 0.15, { type: 'square', vol: 0.06 });
      tone(NOTE(n), t, dur[i] + 0.2, { type: 'triangle', vol: 0.16 });
      t += dur[i];
    });
  },
  sparkle() {
    for (let i = 0; i < 6; i++) tone(NOTE(88 + Math.floor(Math.random() * 10)), i * 0.05, 0.25, { vol: 0.06 });
  },
  pop(pitch = 1) {
    tone(500 * pitch, 0, 0.12, { slideTo: 900 * pitch, vol: 0.18 });
  },
  click(pitch = 1) {
    noise(0, 0.04, { freq: 2400 * pitch, q: 4, vol: 0.18 });
    tone(220 * pitch, 0, 0.05, { type: 'triangle', vol: 0.08 });
  },
  shing() {
    tone(NOTE(96), 0, 0.5, { type: 'sine', vol: 0.05 });
    noise(0, 0.35, { freq: 6000, q: 6, vol: 0.06, sweepTo: 9000 });
  },
  /** steam train whistle: two detuned voices with a gentle pitch bend */
  whistle(long = false) {
    const dur = long ? 1.0 : 0.55;
    const base = 740;
    for (const [mul, vol] of [
      [1, 0.12],
      [1.26, 0.09],
      [1.5, 0.06],
    ] as const) {
      tone(base * mul, 0, dur, { type: 'sine', vol, attack: 0.06, vibrato: 4 });
      tone(base * mul * 1.004, 0, dur, { type: 'triangle', vol: vol * 0.4, attack: 0.08 });
    }
    noise(0, dur, { freq: 3000, q: 2, vol: 0.05, attack: 0.05 });
  },
  /** "tchou" puff of steam */
  chuff(intensity = 1) {
    noise(0, 0.16, { freq: 700, q: 0.8, vol: 0.12 * intensity, type: 'bandpass', sweepTo: 300 });
  },
  /** rail joint clack */
  clack() {
    noise(0, 0.03, { freq: 1800, q: 3, vol: 0.07 });
  },
  boing() {
    tone(220, 0, 0.35, { type: 'sine', slideTo: 520, vol: 0.18 });
  },
  whoosh() {
    noise(0, 0.6, { freq: 400, q: 1, vol: 0.2, sweepTo: 2400, attack: 0.2 });
  },
  rumble() {
    noise(0, 0.5, { freq: 160, q: 0.7, vol: 0.18, type: 'lowpass' });
  },
};
