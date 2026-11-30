/**
 * The parent's recordings, kept on the device in IndexedDB (they work offline and survive app
 * updates). One clip per key: "M-son" (the sound), "M-mot" (the word), "M-phrase" (big kids'
 * sentence). Clips are stored cleaned up, as 16-bit mono PCM, so playing one needs no decoding.
 */
import { base64ToBytes, bytesToBase64 } from './process';

export type ClipKind = 'son' | 'mot' | 'phrase';
export const clipKey = (letter: string, kind: ClipKind) => `${letter}-${kind}`;

export interface Clip {
  pcm: ArrayBuffer; // Int16 mono
  sampleRate: number;
  updated: number;
}

const DB = 'lettres-sons';
const STORE = 'clips';
let dbp: Promise<IDBDatabase> | null = null;
const cache = new Map<string, Clip | null>();
let keysCache: Set<string> | null = null;
const listeners = new Set<() => void>();

function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbp.catch(() => (dbp = null));
  }
  return dbp;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(
    (d) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = d.transaction(STORE, mode);
        const r = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(r ? r.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export function onClipsChanged(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const changed = () => listeners.forEach((f) => f());

export async function getClip(key: string): Promise<Clip | null> {
  if (cache.has(key)) return cache.get(key)!;
  try {
    const c = ((await run<Clip>('readonly', (s) => s.get(key))) as Clip | undefined) ?? null;
    cache.set(key, c);
    return c;
  } catch {
    return null;
  }
}

export async function putClip(key: string, pcm: Int16Array, sampleRate: number) {
  const clip: Clip = { pcm: pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength) as ArrayBuffer, sampleRate, updated: Date.now() };
  await run('readwrite', (s) => s.put(clip, key));
  cache.set(key, clip);
  keysCache?.add(key);
  changed();
}

export async function deleteClip(key: string) {
  await run('readwrite', (s) => s.delete(key));
  cache.set(key, null);
  keysCache?.delete(key);
  changed();
}

export async function listKeys(): Promise<Set<string>> {
  if (keysCache) return new Set(keysCache);
  try {
    const keys = ((await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) ?? []) as string[];
    keysCache = new Set(keys);
  } catch {
    keysCache = new Set();
  }
  return new Set(keysCache);
}

export async function clearAll() {
  await run('readwrite', (s) => s.clear());
  cache.clear();
  keysCache = new Set();
  changed();
}

// --- export / import: one JSON file, to move the recordings to another phone or tablet ---

interface ExportFile {
  app: 'lettres';
  kind: 'sons';
  version: 1;
  clips: Record<string, { sampleRate: number; updated: number; pcm16: string }>;
}

export async function exportAll(): Promise<Blob> {
  const out: ExportFile = { app: 'lettres', kind: 'sons', version: 1, clips: {} };
  for (const key of await listKeys()) {
    const c = await getClip(key);
    if (c) out.clips[key] = { sampleRate: c.sampleRate, updated: c.updated, pcm16: bytesToBase64(new Uint8Array(c.pcm)) };
  }
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}

/** Returns how many clips were imported; existing clips with the same key are replaced. */
export async function importAll(file: Blob): Promise<number> {
  const data = JSON.parse(await file.text()) as Partial<ExportFile>;
  if (data.app !== 'lettres' || data.kind !== 'sons' || !data.clips) throw new Error('format');
  let n = 0;
  for (const [key, c] of Object.entries(data.clips)) {
    if (!/^[A-Za-z0-9]+-(son|mot|phrase)$/.test(key) || !c?.pcm16 || !(c.sampleRate > 0)) continue;
    const bytes = base64ToBytes(c.pcm16);
    await putClip(key, new Int16Array(bytes.buffer, 0, bytes.byteLength >> 1), c.sampleRate);
    n++;
  }
  return n;
}
