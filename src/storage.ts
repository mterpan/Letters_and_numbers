const PREFIX = 'lettres:';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* private mode / quota: progress just isn't kept */
  }
}

export function resetAll() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX) && k !== PREFIX + 'muted') localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

// --- progress: the stars, kept per collection ---
// (before collections existed, letters were saved under "done": read it as the letters' progress)
export const getDone = (collection: string): string[] =>
  load<string[]>(`done:${collection}`, collection === 'lettres' ? load<string[]>('done', []) : []);
export function markDone(collection: string, id: string) {
  const d = new Set(getDone(collection));
  d.add(id);
  save(`done:${collection}`, [...d]);
}

// --- parent settings ---
export interface Settings {
  /** tracing tolerance as a fraction of the letter size */
  tolerance: number;
}
export const getSettings = (): Settings => ({ tolerance: 0.09, ...load<Partial<Settings>>('settings', {}) });
export const saveSettings = (s: Settings) => save('settings', s);
