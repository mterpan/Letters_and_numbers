/**
 * Collections of things to trace. They all share the item format (items.ts), the tracing engine,
 * the themes and the reward system; a collection only adds its order, its menu placeholders and
 * a few tracing settings.
 */
import type { TraceItem } from './items';
import { LETTERS } from './letters';
import { NUMBERS } from './numbers';
import { SHAPES } from './shapes';

export type CollectionId = 'formes' | 'lettres' | 'chiffres';

export interface Collection {
  id: CollectionId;
  label: string;
  items: TraceItem[];
  /** what the grid shows, in order: items not written yet appear as locked tiles */
  slots: string[];
  /** multiplies the parents' tracing tolerance (shapes are a bit more forgiving) */
  toleranceScale: number;
}

export const COLLECTIONS: Record<CollectionId, Collection> = {
  formes: { id: 'formes', label: 'Formes', items: SHAPES, slots: SHAPES.map((s) => s.id), toleranceScale: 1.3 },
  lettres: { id: 'lettres', label: 'Lettres', items: LETTERS, slots: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), toleranceScale: 1 },
  chiffres: { id: 'chiffres', label: 'Chiffres', items: NUMBERS, slots: '0123456789'.split(''), toleranceScale: 1 },
};

/** Home screen order: shapes first (in maternelle, pre-writing comes before writing). */
export const COLLECTION_ORDER: CollectionId[] = ['formes', 'lettres', 'chiffres'];

const byId = new Map<string, { item: TraceItem; col: Collection }>();
for (const col of Object.values(COLLECTIONS)) {
  for (const item of col.items) {
    if (byId.has(item.id)) throw new Error(`duplicate item id ${item.id}`);
    byId.set(item.id, { item, col });
  }
}

export const itemById = (id: string): TraceItem | undefined => byId.get(id)?.item;
export const collectionOf = (id: string): Collection => byId.get(id)?.col ?? COLLECTIONS.lettres;

/** The next / previous item in the same collection (wraps around). */
export function neighbour(id: string, d: number): TraceItem {
  const col = collectionOf(id);
  const i = Math.max(0, col.items.findIndex((it) => it.id === id));
  return col.items[(i + d + col.items.length) % col.items.length];
}

/** Position in its collection's grid (tile colour). */
export const slotIndex = (id: string) => Math.max(0, collectionOf(id).slots.indexOf(id));
