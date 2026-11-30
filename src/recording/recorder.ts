/**
 * Microphone recording with MediaRecorder. Safari (iOS) records audio/mp4 (AAC), Chrome and
 * Android audio/webm (Opus): the first supported format is used, then the browser decodes it and
 * the clip is cleaned up and stored as plain PCM, so the stored format no longer depends on the
 * device. The microphone is opened for each take and released right after: on iOS an open
 * microphone switches the audio output to a quieter "call" mode.
 */
import { cleanUp, toInt16 } from './process';

export const STORE_RATE = 24000;

export function recordingSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

function pickMime(): string | undefined {
  const list = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
  try {
    return list.find((m) => MediaRecorder.isTypeSupported(m));
  } catch {
    return undefined;
  }
}

export interface Take {
  /** resolves when the microphone is really recording ("speak now") */
  started: Promise<void>;
  /** stop now (also stops by itself after maxSeconds) */
  stop(): void;
  /** the cleaned-up clip at STORE_RATE, or empty if nothing was heard */
  result: Promise<Int16Array>;
}

export function startTake(maxSeconds: number): Take {
  let stopFn = () => {};
  let startedResolve = () => {};
  const started = new Promise<void>((r) => (startedResolve = r));
  const result = (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      // raw voice: noise suppression would erase "sss", "fff" and the H breath
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    const release = () => {
      stream.getTracks().forEach((t) => t.stop());
      restoreAudioSession();
    };
    try {
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((r) => (rec.onstop = () => r()));
      let stopped = false;
      stopFn = () => {
        if (stopped) return;
        stopped = true;
        clearTimeout(timer);
        // a short tail so the end of the sound is not cut by the tap
        setTimeout(() => rec.state !== 'inactive' && rec.stop(), 150);
      };
      const timer = window.setTimeout(stopFn, maxSeconds * 1000);
      rec.onstart = () => startedResolve();
      rec.start();
      await done;
      release();
      const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/mp4' });
      return await decodeAndClean(await blob.arrayBuffer());
    } finally {
      release();
      startedResolve();
    }
  })();
  return { started, stop: () => stopFn(), result };
}

/**
 * iOS: using the microphone switches the page's audio to "call" mode (quiet, voice-processed,
 * with the green phone indicator) and Safari does not switch back when the microphone is closed.
 * Asking for the normal mode helps on recent iOS versions; leaving the recording screen also
 * reloads the page, which always restores it (see screens/record.ts).
 */
export function restoreAudioSession() {
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'auto';
  } catch {
    /* not supported */
  }
}

type ACtor = typeof OfflineAudioContext;

function offline(rate: number, length: number): OfflineAudioContext {
  const OAC = (window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: ACtor }).webkitOfflineAudioContext) as ACtor;
  return new OAC(1, Math.max(1, length), rate);
}

function decode(c: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  // callback form: older Safari has no promise version
  return new Promise((resolve, reject) => {
    const p = c.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
    p?.then(resolve, reject);
  });
}

async function decodeAndClean(data: ArrayBuffer): Promise<Int16Array> {
  const decoded = await decode(offline(44100, 1), data);
  // mono, resampled to STORE_RATE by an offline render
  const len = Math.ceil(decoded.duration * STORE_RATE);
  const oc = offline(STORE_RATE, len);
  const src = oc.createBufferSource();
  src.buffer = decoded;
  src.connect(oc.destination);
  src.start(0);
  const rendered = await new Promise<AudioBuffer>((resolve, reject) => {
    oc.oncomplete = (e) => resolve(e.renderedBuffer);
    const p = oc.startRendering() as Promise<AudioBuffer> | undefined;
    p?.then(resolve, reject);
  });
  return toInt16(cleanUp(rendered.getChannelData(0), STORE_RATE));
}
