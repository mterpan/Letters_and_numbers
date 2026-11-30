import type { CollectionId } from './collections';

export type Route =
  | { name: 'home' }
  | { name: 'grid'; collection: CollectionId }
  | { name: 'trace'; id: string; demo?: boolean } | { name: 'word'; id: string } | { name: 'parents' } | { name: 'record'; id?: string }
  | { name: 'shape'; id: string }
  | { name: 'number'; id: string };
export interface GoOptions {
  /** play the full-screen wave transition while switching */
  transition?: boolean;
}

type Handler = (r: Route, o: GoOptions) => void;
let handler: Handler = () => {};

export function setRouter(h: Handler) {
  handler = h;
}

export function go(r: Route, o: GoOptions = {}) {
  handler(r, o);
}
