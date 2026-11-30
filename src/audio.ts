/**
 * All sounds are synthesised with the Web Audio API: no audio files to download, works offline,
 * nothing to license.
 *
 * iOS is strict, especially for web apps installed on the home screen: the AudioContext must be
 * created and resumed inside a user gesture (touchend / click count, touchstart may not), it can be
 * left "interrupted" (a non-standard state) after the app goes to the background. `unlock()`
 * therefore runs on every kind of tap, resumes the context whatever its state, and plays a silent
 * buffer inside the gesture, which is what really opens the audio output on iOS.
 */
import { load, save } from './storage';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = load('muted', false);

/**
 * Self-repair. On iOS the context can silently die: after speech synthesis, a notification, an app
 * switch… it may stay "interrupted", or even report "running" while its clock is frozen and nothing
 * comes out. A watchdog notices a frozen clock, speech marks the context as suspect, and the next
 * tap rebuilds a fresh context inside that gesture (the only moment iOS allows it).
 */
let needsRebuild = false;
/** true while the device voice is speaking: sound effects pause and the repair waits */
let speaking = false;
let speakingTimer = 0;
let lastTime = -1;
let frozenTicks = 0;

function build() {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  try {
    void ctx?.close().catch(() => {});
  } catch {
    /* ignore */
  }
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
  needsRebuild = false;
  frozenTicks = 0;
  lastTime = -1;
}

/** A tiny silent buffer played inside a gesture: what really (re)opens the audio output on iOS. */
function poke() {
  if (!ctx) return;
  const b = ctx.createBuffer(1, 1, 22050);
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.connect(ctx.destination);
  src.start(0);
}

export function unlock() {
  // never touch the audio engine while the voice speaks: on iOS it would cut the voice
  if (speaking) return;
  try {
    // note: navigator.audioSession is deliberately left alone — changing it disturbed the voice
    if (!ctx || needsRebuild || (ctx.state as string) === 'closed') build();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => (needsRebuild = true));
      poke();
    }
  } catch {
    /* audio unavailable: stay silent */
  }
}

/**
 * The voice and the sound effects share the audio output on iOS and cut each other when they
 * overlap, so they take turns: effects pause while the voice speaks…
 */
export function pauseForSpeech(expectedSeconds: number) {
  speaking = true;
  clearTimeout(speakingTimer);
  // generous safety net (iOS sometimes never fires the end event, or starts speaking late):
  // releasing too early would let the sound effects cut the voice mid-word
  speakingTimer = window.setTimeout(audioSuspect, (expectedSeconds + 12) * 1000);
}

/** The voice really started: restart the safety net from now. */
export function speechStarted(expectedSeconds: number) {
  clearTimeout(speakingTimer);
  speakingTimer = window.setTimeout(audioSuspect, (expectedSeconds + 3) * 1000);
}

/** …and come back when it is done (the next tap rebuilds the engine if iOS took the output away). */
export function audioSuspect() {
  speaking = false;
  clearTimeout(speakingTimer);
  if (!ctx) return;
  if (ctx.state !== 'running') {
    void ctx.resume().catch(() => {});
    needsRebuild = true;
  }
  // otherwise the watchdog checks the clock and asks for a rebuild only if it is really frozen
  frozenTicks = 0;
  lastTime = -1;
}

/** Install the unlock on every kind of user gesture, a watchdog, and background handling. */
export function installAudioUnlock() {
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') {
      void ctx.suspend().catch(() => {});
    } else {
      // coming back: try right away, and rebuild on the next tap if that did not work
      void ctx.resume().catch(() => {});
      needsRebuild = true;
    }
  });
  window.addEventListener('pageshow', () => (needsRebuild = true));
  setInterval(() => {
    if (!ctx || speaking || document.visibilityState !== 'visible') return;
    if (ctx.state === 'running') {
      // a running context whose clock does not move is dead
      frozenTicks = ctx.currentTime === lastTime ? frozenTicks + 1 : 0;
      lastTime = ctx.currentTime;
      if (frozenTicks >= 2) needsRebuild = true;
    } else {
      void ctx.resume().catch(() => {});
      needsRebuild = true;
    }
  }, 500);
}

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  save('muted', m);
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.05);
}

/** After the microphone was used: iOS may have moved the output, rebuild on the next tap. */
export function micReleased() {
  needsRebuild = true;
}

export interface Playing {
  duration: number;
  done: Promise<void>;
  stop(): void;
}

/**
 * Play a recorded clip through the same engine as the sound effects (one audio output, no
 * fight with an <audio> element on iOS). `force` plays even when the app is muted: used in the
 * parents' recording screen, where hearing the take matters.
 */
export function playPcm(pcm: Float32Array, sampleRate: number, opts: { force?: boolean } = {}): Playing | null {
  const c = ctx;
  if (!c || !master || speaking || (muted && !opts.force) || pcm.length === 0) return null;
  try {
    if (c.state !== 'running') void c.resume().catch(() => {});
    const buf = c.createBuffer(1, pcm.length, sampleRate);
    buf.getChannelData(0).set(pcm);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = 1.1;
    if (muted) src.connect(g).connect(c.destination);
    else src.connect(g).connect(master);
    const duration = buf.duration;
    let finish = () => {};
    const done = new Promise<void>((r) => (finish = r));
    src.onended = () => finish();
    // safety net: onended is sometimes never fired when iOS takes the output away
    const t = window.setTimeout(() => finish(), (duration + 0.4) * 1000);
    void done.then(() => clearTimeout(t));
    src.start();
    return {
      duration,
      done,
      stop() {
        try {
          src.stop();
        } catch {
          /* already stopped */
        }
        finish();
      },
    };
  } catch {
    return null;
  }
}

function ready() {
  // no sound effects while the voice speaks: they would cut each other on iOS
  return ctx && master && !muted && !speaking && ctx.state === 'running' ? ctx : null;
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
  /** car horn: two quick bright beeps */
  honk(pitch = 1) {
    for (const [at, f] of [
      [0, 520],
      [0.16, 620],
    ]) {
      tone(f * pitch, at, 0.13, { type: 'square', vol: 0.07 });
      tone(f * pitch * 1.5, at, 0.13, { type: 'triangle', vol: 0.05 });
    }
  },
  /** boat horn: low and round */
  horn() {
    tone(147, 0, 0.9, { type: 'sawtooth', vol: 0.06, attack: 0.08 });
    tone(220, 0, 0.9, { type: 'triangle', vol: 0.12, attack: 0.08 });
  },
  quack() {
    tone(620, 0, 0.12, { type: 'square', slideTo: 380, vol: 0.06 });
    tone(600, 0.15, 0.1, { type: 'square', slideTo: 360, vol: 0.05 });
  },
  splash(size = 1) {
    noise(0, 0.35 * size, { freq: 1800, q: 0.8, vol: 0.16 * size, sweepTo: 500 });
    tone(900, 0, 0.08, { slideTo: 300, vol: 0.06 });
  },
  /** water flowing (transformation) */
  gurgle() {
    for (let i = 0; i < 3; i++) tone(300 + Math.random() * 400, i * 0.07, 0.09, { slideTo: 700 + Math.random() * 300, vol: 0.05 });
  },
  /** reversing truck */
  beep() {
    for (let i = 0; i < 3; i++) tone(1050, i * 0.3, 0.16, { type: 'square', vol: 0.05 });
  },
  /** engine starting */
  vroom() {
    tone(70, 0, 0.8, { type: 'sawtooth', slideTo: 160, vol: 0.06, attack: 0.05 });
    noise(0, 0.7, { freq: 300, q: 1, vol: 0.08, sweepTo: 700 });
  },
  rocks() {
    for (let i = 0; i < 6; i++) noise(i * 0.05, 0.08, { freq: 900 + Math.random() * 1500, q: 2, vol: 0.1 });
  },
  /** helicopter rotor beat */
  thump() {
    noise(0, 0.07, { freq: 140, q: 0.8, vol: 0.08, type: 'lowpass' });
  },
  /** propeller plane passing */
  buzz() {
    tone(110, 0, 0.9, { type: 'sawtooth', vol: 0.035, vibrato: 18, attack: 0.1 });
    tone(220, 0, 0.9, { type: 'triangle', vol: 0.03, vibrato: 30, attack: 0.1 });
  },
  /** magical rising notes (stars, flowers) */
  twinkle(step: number) {
    tone(NOTE(79 + (step % 12)), 0, 0.18, { type: 'sine', vol: 0.06 });
  },
  /** friendly dinosaur roar */
  roar() {
    tone(180, 0, 0.7, { type: 'sawtooth', slideTo: 90, vol: 0.09, attack: 0.05, vibrato: 12 });
    noise(0, 0.6, { freq: 500, q: 1, vol: 0.12, sweepTo: 200, attack: 0.05 });
  },
  /** heavy footstep */
  stomp() {
    tone(70, 0, 0.18, { type: 'sine', slideTo: 40, vol: 0.25 });
    noise(0, 0.12, { freq: 200, q: 0.7, vol: 0.08, type: 'lowpass' });
  },
  croak() {
    tone(160, 0, 0.12, { type: 'square', slideTo: 120, vol: 0.06 });
    tone(150, 0.16, 0.16, { type: 'square', slideTo: 100, vol: 0.06 });
  },
  squeak(pitch = 1) {
    tone(1100 * pitch, 0, 0.12, { type: 'sine', slideTo: 1500 * pitch, vol: 0.08 });
  },
  /** soft wet sound (snail, slime) */
  squish() {
    noise(0, 0.15, { freq: 700, q: 3, vol: 0.08, sweepTo: 300 });
  },
  /** monkey "hou hou ha ha" */
  hoot() {
    [0, 0.14, 0.3, 0.42].forEach((at, i) => tone(i < 2 ? 520 : 760, at, 0.11, { type: 'triangle', slideTo: i < 2 ? 700 : 980, vol: 0.1 }));
  },
  /** carrot crunch */
  munch() {
    for (let i = 0; i < 3; i++) noise(i * 0.09, 0.05, { freq: 2600, q: 2, vol: 0.12 });
  },
  /** motorbike engine rev */
  rev(pitch = 1) {
    tone(90 * pitch, 0, 0.6, { type: 'sawtooth', slideTo: 260 * pitch, vol: 0.05, attack: 0.03 });
    tone(180 * pitch, 0, 0.6, { type: 'square', slideTo: 520 * pitch, vol: 0.025, attack: 0.03 });
  },
  chirp() {
    [0, 0.1, 0.2].forEach((at, i) => tone(2200 + i * 300, at, 0.07, { slideTo: 3200 + i * 200, vol: 0.06 }));
  },
  /** bowling strike: crash of pins */
  strike() {
    noise(0, 0.25, { freq: 1500, q: 1.2, vol: 0.2, sweepTo: 600 });
    for (let i = 0; i < 6; i++) tone(700 + Math.random() * 900, 0.02 + i * 0.03, 0.08, { type: 'triangle', vol: 0.06 });
  },
  /** robot beep-boop */
  beepBoop() {
    [880, 660, 990, 740].forEach((f, i) => tone(f, i * 0.09, 0.08, { type: 'square', vol: 0.045 }));
  },
  hiss() {
    noise(0, 0.6, { freq: 5000, q: 1.5, vol: 0.09, attack: 0.08 });
  },
  /** candy / gem "ding" */
  ding(pitch = 1) {
    tone(1320 * pitch, 0, 0.35, { type: 'sine', vol: 0.09 });
    tone(2640 * pitch, 0, 0.2, { type: 'sine', vol: 0.03 });
  },
  /** xylophone bar n (C major scale, wraps to the next octave) */
  xylo(n: number) {
    const scale = [0, 2, 4, 5, 7, 9, 11];
    const midi = 72 + scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7) % 24;
    tone(NOTE(midi), 0, 0.5, { type: 'sine', vol: 0.14, attack: 0.003 });
    tone(NOTE(midi) * 4, 0, 0.12, { type: 'sine', vol: 0.03, attack: 0.003 });
  },
  clipclop() {
    noise(0, 0.04, { freq: 1200, q: 3, vol: 0.12 });
    noise(0.12, 0.04, { freq: 900, q: 3, vol: 0.1 });
  },
  neigh() {
    tone(600, 0, 0.6, { type: 'sawtooth', slideTo: 900, vol: 0.04, vibrato: 40 });
    tone(800, 0.25, 0.5, { type: 'triangle', slideTo: 400, vol: 0.05, vibrato: 30 });
  },
  /** sea lion bark "ouah ouah" */
  bark() {
    for (const at of [0, 0.22]) {
      tone(330, at, 0.16, { type: 'sawtooth', slideTo: 210, vol: 0.06, attack: 0.01 });
      noise(at, 0.12, { freq: 700, q: 1.5, vol: 0.06 });
    }
  },
  rumble() {
    noise(0, 0.5, { freq: 160, q: 0.7, vol: 0.18, type: 'lowpass' });
  },
  /** goat "bêê" */
  bleat() {
    tone(560, 0, 0.5, { type: 'sawtooth', slideTo: 470, vol: 0.05, vibrato: 45, attack: 0.03 });
    tone(1120, 0, 0.45, { type: 'triangle', slideTo: 940, vol: 0.025, vibrato: 60, attack: 0.03 });
  },
  /** door "toc toc" */
  knock() {
    for (const at of [0, 0.18]) {
      noise(at, 0.06, { freq: 420, q: 4, vol: 0.22 });
      tone(180, at, 0.08, { type: 'triangle', vol: 0.12 });
    }
  },
  /** snail "slurp" */
  slurp() {
    noise(0, 0.3, { freq: 500, q: 5, vol: 0.09, sweepTo: 1800 });
    tone(300, 0.05, 0.25, { type: 'sine', slideTo: 900, vol: 0.05 });
  },
  /** castle trumpet "ta-ta-taaa" */
  trumpet() {
    [0, 0.16, 0.32].forEach((at, i) => {
      const f = NOTE([67, 67, 72][i]);
      tone(f, at, i === 2 ? 0.6 : 0.13, { type: 'sawtooth', vol: 0.05, attack: 0.02, vibrato: i === 2 ? 6 : 0 });
      tone(f * 2, at, i === 2 ? 0.5 : 0.12, { type: 'square', vol: 0.015, attack: 0.02 });
    });
  },
  /** small plane engine "vrrr" (pitch follows speed) */
  propeller(pitch = 1) {
    tone(110 * pitch, 0, 0.5, { type: 'sawtooth', vol: 0.035, vibrato: 18 * pitch, attack: 0.05 });
  },
};
