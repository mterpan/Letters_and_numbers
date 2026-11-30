/**
 * Top-view train drawings, built from the shared palette. Every vehicle points toward +x and is
 * centred on (0, 0). No outlines, rounded shapes, one highlight and one shade per surface.
 */
import { P } from '../../theme';
import { s } from '../../fx/svg';

export interface CarParts {
  g: SVGGElement;
  /** group that receives squash & stretch */
  body: SVGGElement;
  /** wheel highlight marks, moved every frame to fake rotation */
  wheelMarks: SVGRectElement[];
  wheelLen: number;
  /** passenger heads (bounce on taps) */
  heads: SVGGElement[];
  /** local position of the chimney (loco only) */
  chimney?: { x: number; y: number };
  /** headlamp glow element (loco only) */
  lamp?: SVGElement;
  length: number;
  width: number;
  /** distance from centre to each bogie, used to orient the car on curves */
  bogie: number;
}

function wheels(g: SVGGElement, xs: number[], halfW: number, marks: SVGRectElement[], wl = 2.4) {
  for (const x of xs) {
    for (const side of [-1, 1]) {
      const wg = s('g', { transform: `translate(${x} ${side * halfW})` });
      wg.appendChild(s('rect', { x: -wl / 2, y: -0.65, width: wl, height: 1.3, rx: 0.55, fill: P.ink }));
      const clip = s('rect', { x: -wl / 2, y: -0.65, width: 0.35, height: 1.3, fill: P.steel, opacity: 0.9 });
      marks.push(clip);
      wg.appendChild(clip);
      g.appendChild(wg);
    }
  }
}

export function drawLoco(main = P.red, roof = P.blue): CarParts {
  const g = s('g');
  const body = s('g');
  const marks: SVGRectElement[] = [];
  wheels(body, [-3.6, 0.2, 3.6], 3.75, marks, 2.6);
  // chassis
  body.appendChild(s('rect', { x: -6.6, y: -3.3, width: 13.2, height: 6.6, rx: 1.4, fill: P.ink }));
  // cow-catcher wedge
  body.appendChild(s('path', { d: 'M6.2 -3 L8.3 0 L6.2 3 Z', fill: P.yellow, 'stroke-linejoin': 'round' }));
  body.appendChild(s('path', { d: 'M6.6 -1.6 L7.6 0 L6.6 1.6', fill: 'none', stroke: P.orange, 'stroke-width': 0.4 }));
  // boiler (cylinder seen from above: base colour, darker sides, light highlight strip)
  body.appendChild(s('rect', { x: -1.6, y: -2.7, width: 8, height: 5.4, rx: 2.4, fill: main }));
  body.appendChild(s('rect', { x: -1.6, y: 0.9, width: 8, height: 1.8, rx: 0.9, fill: P.redDark, opacity: 0.85 }));
  body.appendChild(s('rect', { x: -1.2, y: -1.7, width: 7.2, height: 1.1, rx: 0.55, fill: P.white, opacity: 0.45 }));
  // brass bands
  for (const x of [1.2, 4.0]) body.appendChild(s('rect', { x, y: -2.75, width: 0.55, height: 5.5, rx: 0.2, fill: P.yellow }));
  // dome + chimney
  body.appendChild(s('circle', { cx: 2.6, r: 1.15, fill: P.yellow }));
  body.appendChild(s('circle', { cx: 2.35, cy: -0.3, r: 0.45, fill: P.white, opacity: 0.6 }));
  body.appendChild(s('circle', { cx: 5.3, r: 1.45, fill: P.ink }));
  body.appendChild(s('circle', { cx: 5.3, r: 0.85, fill: '#26243d' }));
  // cab with roof overhang
  body.appendChild(s('rect', { x: -6.9, y: -3.8, width: 5.6, height: 7.6, rx: 1.2, fill: roof }));
  body.appendChild(s('rect', { x: -6.9, y: 0.6, width: 5.6, height: 3.2, rx: 1.2, fill: P.blueDark, opacity: 0.7 }));
  body.appendChild(s('rect', { x: -6.4, y: -3.0, width: 4.6, height: 1.0, rx: 0.5, fill: P.white, opacity: 0.4 }));
  // headlamp
  const lamp = s('circle', { cx: 7.4, cy: 0, r: 0.75, fill: P.yellowLight, style: 'transform-box: fill-box; transform-origin: center' });
  body.appendChild(lamp);
  g.appendChild(body);
  return { g, body, wheelMarks: marks, wheelLen: 2.6, heads: [], chimney: { x: 5.3, y: 0 }, lamp, length: 14, width: 7.6, bogie: 3.8 };
}

export type WagonKind = 'logs' | 'balls' | 'animals' | 'tender';

export function drawWagon(kind: WagonKind, color: string): CarParts {
  const g = s('g');
  const body = s('g');
  const marks: SVGRectElement[] = [];
  const heads: SVGGElement[] = [];
  const L = kind === 'tender' ? 7 : 10;
  wheels(body, kind === 'tender' ? [-1.8, 1.8] : [-3, 3], 3.5, marks);
  // coupling bar
  body.appendChild(s('rect', { x: L / 2 - 0.4, y: -0.4, width: 1.6, height: 0.8, rx: 0.3, fill: P.ink }));
  body.appendChild(s('rect', { x: -L / 2, y: -3.2, width: L, height: 6.4, rx: 1.3, fill: P.ink }));

  if (kind === 'tender') {
    body.appendChild(s('rect', { x: -L / 2 + 0.3, y: -3, width: L - 0.6, height: 6, rx: 1.1, fill: color }));
    body.appendChild(s('rect', { x: -L / 2 + 1, y: -2.2, width: L - 2, height: 4.4, rx: 0.8, fill: '#4a4466' }));
    for (let i = 0; i < 7; i++) body.appendChild(s('circle', { cx: -2 + (i % 4) * 1.3, cy: -1 + Math.floor(i / 4) * 1.6, r: 0.75, fill: '#5d5780' }));
  } else if (kind === 'logs') {
    body.appendChild(s('rect', { x: -L / 2 + 0.2, y: -3, width: L - 0.4, height: 6, rx: 0.8, fill: P.wood }));
    for (const x of [-4.2, 3.6]) body.appendChild(s('rect', { x, y: -3.3, width: 0.6, height: 6.6, rx: 0.3, fill: P.woodDark }));
    for (const [y, l] of [
      [-1.75, 8.2],
      [0, 8.8],
      [1.75, 8],
    ]) {
      body.appendChild(s('rect', { x: -l / 2, y: y - 0.85, width: l, height: 1.7, rx: 0.85, fill: P.trunk }));
      body.appendChild(s('rect', { x: -l / 2 + 0.4, y: y - 0.55, width: l - 0.8, height: 0.45, rx: 0.2, fill: '#c08a62' }));
      body.appendChild(s('circle', { cx: l / 2 - 0.5, cy: y, r: 0.7, fill: '#e6c193' }));
    }
  } else if (kind === 'balls') {
    body.appendChild(s('rect', { x: -L / 2 + 0.2, y: -3, width: L - 0.4, height: 6, rx: 1.2, fill: color }));
    body.appendChild(s('rect', { x: -L / 2 + 0.9, y: -2.3, width: L - 1.8, height: 4.6, rx: 0.9, fill: P.ink, opacity: 0.25 }));
    const cols = [P.red, P.blue, P.yellow, P.teal, P.pink, P.purple, P.orange];
    let k = 0;
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 4; i++) {
        const cx = -3 + i * 2 + (row ? 1 : 0);
        const cy = row ? 1 : -1;
        body.appendChild(s('circle', { cx, cy, r: 1.05, fill: cols[k++ % cols.length] }));
        body.appendChild(s('circle', { cx: cx - 0.35, cy: cy - 0.35, r: 0.35, fill: P.white, opacity: 0.7 }));
      }
  } else {
    // open passenger car with three animal friends
    body.appendChild(s('rect', { x: -L / 2 + 0.2, y: -3, width: L - 0.4, height: 6, rx: 1.3, fill: color }));
    body.appendChild(s('rect', { x: -L / 2 + 0.9, y: -2.3, width: L - 1.8, height: 4.6, rx: 0.9, fill: P.cream }));
    for (const x of [-2.9, 0, 2.9]) body.appendChild(s('rect', { x: x - 1.2, y: -2, width: 2.4, height: 4, rx: 0.6, fill: P.orange, opacity: 0.5 }));
    const animals: Array<(h: SVGGElement) => void> = [
      (h) => {
        // bear
        h.appendChild(s('circle', { cx: -0.2, cy: -1.15, r: 0.55, fill: '#9a6a4a' }));
        h.appendChild(s('circle', { cx: -0.2, cy: 1.15, r: 0.55, fill: '#9a6a4a' }));
        h.appendChild(s('circle', { r: 1.3, fill: '#b98159' }));
        h.appendChild(s('ellipse', { cx: 0.75, rx: 0.55, ry: 0.5, fill: '#e6c193' }));
        h.appendChild(s('circle', { cx: 1.15, r: 0.22, fill: P.ink }));
      },
      (h) => {
        // rabbit
        h.appendChild(s('ellipse', { cx: -1.4, cy: -0.55, rx: 1.4, ry: 0.42, fill: P.white }));
        h.appendChild(s('ellipse', { cx: -1.4, cy: 0.55, rx: 1.4, ry: 0.42, fill: P.white }));
        h.appendChild(s('ellipse', { cx: -1.4, cy: -0.55, rx: 0.9, ry: 0.2, fill: P.pink }));
        h.appendChild(s('ellipse', { cx: -1.4, cy: 0.55, rx: 0.9, ry: 0.2, fill: P.pink }));
        h.appendChild(s('circle', { r: 1.15, fill: P.white }));
        h.appendChild(s('circle', { cx: 1.0, r: 0.22, fill: P.pink }));
      },
      (h) => {
        // fox
        h.appendChild(s('path', { d: 'M-0.6 -1.5 L0.3 -0.6 L-0.8 -0.3 Z', fill: P.orange }));
        h.appendChild(s('path', { d: 'M-0.6 1.5 L0.3 0.6 L-0.8 0.3 Z', fill: P.orange }));
        h.appendChild(s('circle', { r: 1.15, fill: P.orange }));
        h.appendChild(s('path', { d: 'M0.2 -0.7 L1.6 0 L0.2 0.7 Z', fill: P.white, 'stroke-linejoin': 'round' }));
        h.appendChild(s('circle', { cx: 1.6, r: 0.22, fill: P.ink }));
      },
    ];
    [-2.9, 0, 2.9].forEach((x, i) => {
      const wrap = s('g', { transform: `translate(${x} 0)` });
      const h = s('g', { class: 'head' });
      animals[i](h);
      wrap.appendChild(h);
      body.appendChild(wrap);
      heads.push(h);
    });
  }
  g.appendChild(body);
  return { g, body, wheelMarks: marks, wheelLen: 2.4, heads, length: L + 1.2, width: 7, bogie: kind === 'tender' ? 1.8 : 3 };
}

export function drawShunter(color = P.teal): CarParts {
  const g = s('g');
  const body = s('g');
  const marks: SVGRectElement[] = [];
  wheels(body, [-2.2, 2.2], 3.2, marks, 2.2);
  body.appendChild(s('rect', { x: -4.6, y: -2.9, width: 9.2, height: 5.8, rx: 1.4, fill: P.ink }));
  body.appendChild(s('rect', { x: -1, y: -2.2, width: 5.2, height: 4.4, rx: 1.2, fill: color }));
  body.appendChild(s('rect', { x: -0.6, y: -1.5, width: 4.4, height: 0.8, rx: 0.4, fill: P.white, opacity: 0.4 }));
  for (const x of [0.6, 1.8, 3.0]) body.appendChild(s('rect', { x, y: 0.4, width: 0.5, height: 1.4, rx: 0.2, fill: P.ink, opacity: 0.35 }));
  body.appendChild(s('rect', { x: -4.6, y: -3.1, width: 4.0, height: 6.2, rx: 1.1, fill: P.yellow }));
  body.appendChild(s('rect', { x: -4.2, y: -2.5, width: 3.2, height: 0.9, rx: 0.4, fill: P.white, opacity: 0.5 }));
  // striped buffer beams
  for (const x of [-5.1, 4.5]) {
    body.appendChild(s('rect', { x, y: -2.9, width: 0.7, height: 5.8, rx: 0.3, fill: P.red }));
    body.appendChild(s('rect', { x, y: -0.6, width: 0.7, height: 1.2, fill: P.white }));
  }
  g.appendChild(body);
  return { g, body, wheelMarks: marks, wheelLen: 2.2, heads: [], length: 10, width: 6.6, bogie: 2.2 };
}

/** Shadow silhouette matching a car's footprint. */
export function carShadow(c: CarParts): SVGGElement {
  const g = s('g');
  g.appendChild(s('rect', { x: -c.length / 2, y: -c.width / 2, width: c.length, height: c.width, rx: 1.6, fill: P.shadow }));
  return g;
}

/** Top-view hill with a tunnel portal facing -x (toward the track when rotated). */
export function drawTunnel(): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { cx: 2.5, cy: 2.5, rx: 13, ry: 12, fill: P.shadow }));
  g.appendChild(s('ellipse', { rx: 12.5, ry: 11.5, fill: P.leafDark }));
  g.appendChild(s('ellipse', { cx: 0.6, rx: 11.2, ry: 10.2, fill: P.leaf }));
  g.appendChild(s('ellipse', { cx: -0.8, cy: -1.5, rx: 8, ry: 6.8, fill: P.leafLight }));
  g.appendChild(s('ellipse', { cx: -2, cy: -3, rx: 3.8, ry: 2.6, fill: '#a3dd8e' }));
  // little flowers & a bush on top
  for (const [x, y, c] of [
    [3, 3, P.yellow],
    [5, -2, P.white],
    [-1, 5, P.pink],
    [6.5, 2, P.white],
  ] as const) g.appendChild(s('circle', { cx: x, cy: y, r: 0.6, fill: c }));
  g.appendChild(s('circle', { cx: 5, cy: 5, r: 2.2, fill: P.leafDark }));
  g.appendChild(s('circle', { cx: 4.5, cy: 4.4, r: 1.5, fill: P.leaf }));
  // darker slope around the portal, then a stone arch with a deep opening
  g.appendChild(s('ellipse', { cx: -9, rx: 5, ry: 8, fill: P.leafDark, opacity: 0.6 }));
  g.appendChild(s('rect', { x: -14.6, y: -6.4, width: 6.6, height: 12.8, rx: 3, fill: P.rock }));
  g.appendChild(s('rect', { x: -14.6, y: -6.4, width: 2.2, height: 12.8, rx: 1.1, fill: P.rockLight }));
  for (const y of [-4.6, -1.6, 1.6, 4.6]) g.appendChild(s('rect', { x: -10.2, y: y - 0.9, width: 1.8, height: 1.8, rx: 0.5, fill: P.rockLight }));
  g.appendChild(s('rect', { x: -15, y: -4.3, width: 4.8, height: 8.6, rx: 2.2, fill: '#2f2c4a' }));
  g.appendChild(s('rect', { x: -15, y: -4.3, width: 1.6, height: 8.6, rx: 0.8, fill: '#46426a' }));
  return g;
}

/** Buffer stop (heurtoir) seen from above, pointing toward +x. */
export function drawBuffer(): SVGGElement {
  const g = s('g');
  g.appendChild(s('rect', { x: -0.6, y: -4.6, width: 2.4, height: 9.2, rx: 0.6, fill: P.shadow }));
  g.appendChild(s('rect', { x: -1.2, y: -4.4, width: 2.2, height: 8.8, rx: 0.6, fill: P.red }));
  for (const y of [-2.6, 0.4]) g.appendChild(s('rect', { x: -1.2, y, width: 2.2, height: 1.6, fill: P.white }));
  for (const y of [-2.6, 2.6]) g.appendChild(s('circle', { cx: -1.5, cy: y, r: 0.9, fill: P.ink }));
  return g;
}

/** A person on the platform (top view: shoulders + head + hair). */
export function drawPerson(shirt: string, hair: string): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { cx: 0.4, cy: 0.5, rx: 2, ry: 1.4, fill: P.shadow }));
  g.appendChild(s('ellipse', { rx: 2, ry: 1.25, fill: shirt }));
  g.appendChild(s('circle', { r: 1.05, fill: '#f2c9a0' }));
  g.appendChild(s('path', { d: 'M-1.05 0 A1.05 1.05 0 0 1 1.05 0 Q0 -0.3 -1.05 0 Z', fill: hair }));
  return g;
}
