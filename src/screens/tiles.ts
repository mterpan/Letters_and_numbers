/** Shared look of an item in menus: tile colour and a small SVG of its strokes. */
import { itemById, slotIndex } from '../collections';
import { samplePath } from '../engine/geometry';

const TILE_COLORS = ['#ff8787', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac'];

/** Colour of an item's tile (also used for its word screen and transition). */
export const tileColor = (id: string) => TILE_COLORS[slotIndex(id) % TILE_COLORS.length];
export const slotColor = (i: number) => TILE_COLORS[i % TILE_COLORS.length];

const boxCache = new Map<string, string>();

/** Letters and digits use their 100 × 100 writing box; shapes are framed on their own outline. */
function viewBox(id: string): string {
  const item = itemById(id)!;
  if (item.set !== 'shape') return '-6 -6 112 112';
  let vb = boxCache.get(id);
  if (!vb) {
    const pts = item.strokes.flatMap((s) => samplePath(s.d).pts);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const size = Math.max(x1 - x0, y1 - y0) + 16;
    vb = `${((x0 + x1) / 2 - size / 2).toFixed(1)} ${((y0 + y1) / 2 - size / 2).toFixed(1)} ${size.toFixed(1)} ${size.toFixed(1)}`;
    boxCache.set(id, vb);
  }
  return vb;
}

/** Small SVG of an item's strokes, so menu tiles have exactly the traced shape. */
export function glyphIcon(id: string, color = '#ffffff', width = 13): string {
  const g = itemById(id);
  if (!g) return '';
  const paths = g.strokes.map((s) => `<path d="${s.d}"/>`).join('');
  return `<svg viewBox="${viewBox(id)}" aria-hidden="true"><g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
}
