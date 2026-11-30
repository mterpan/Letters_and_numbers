const NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | number | undefined>;

/** Create an SVG element with attributes and optional children. */
export function s<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: (SVGElement | null | undefined)[] = [],
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v));
  for (const c of children) if (c) el.appendChild(c);
  return el;
}

export function setAttrs(el: Element, attrs: Attrs) {
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v));
}

/** Fast transform setter (translate + rotate in degrees + scale). */
export function place(el: SVGElement, x: number, y: number, rotDeg = 0, sx = 1, sy = sx) {
  el.setAttribute(
    'transform',
    `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rotDeg.toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`,
  );
}

export const deg = (rad: number) => (rad * 180) / Math.PI;

let uid = 0;
export const nextId = (prefix: string) => `${prefix}${++uid}`;
