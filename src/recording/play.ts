/** Play a parent's recording by key ("M-son"). Resolves to null when there is no such clip. */
import { playPcm, type Playing } from '../audio';
import { fromInt16 } from './process';
import { getClip } from './store';

const decoded = new Map<string, { pcm: Float32Array; rate: number; updated: number }>();

export async function hasClip(key: string) {
  return (await getClip(key)) !== null;
}

export async function playClip(key: string, opts: { force?: boolean } = {}): Promise<Playing | null> {
  const clip = await getClip(key);
  if (!clip) return null;
  let d = decoded.get(key);
  if (!d || d.updated !== clip.updated) {
    d = { pcm: fromInt16(new Int16Array(clip.pcm)), rate: clip.sampleRate, updated: clip.updated };
    decoded.set(key, d);
  }
  return playPcm(d.pcm, d.rate, opts);
}

export function playSamples(pcm: Int16Array, rate: number, opts: { force?: boolean } = {}) {
  return playPcm(fromInt16(pcm), rate, opts);
}
