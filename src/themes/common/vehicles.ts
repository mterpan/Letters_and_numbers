/** Small helpers shared by vehicle drawings (all top view, pointing toward +x). */
import { P } from '../../theme';
import { s } from '../../fx/svg';

export function rectShadow(length: number, width: number, rx = 1.6): SVGGElement {
  const g = s('g');
  g.appendChild(s('rect', { x: -length / 2, y: -width / 2, width: length, height: width, rx, fill: P.shadow }));
  return g;
}

/** Pairs of wheels poking out on both sides; returns the moving highlight marks (fake rotation). */
export function wheelPairs(parent: SVGGElement, xs: number[], halfW: number, wl = 2.2, ww = 1.2): SVGRectElement[] {
  const marks: SVGRectElement[] = [];
  for (const x of xs) {
    for (const side of [-1, 1]) {
      const wg = s('g', { transform: `translate(${x} ${side * halfW})` });
      wg.appendChild(s('rect', { x: -wl / 2, y: -ww / 2, width: wl, height: ww, rx: ww * 0.45, fill: P.ink }));
      const m = s('rect', { x: -wl / 2, y: -ww / 2, width: 0.35, height: ww, fill: P.steel, opacity: 0.9 });
      wg.appendChild(m);
      marks.push(m);
      parent.appendChild(wg);
    }
  }
  return marks;
}

/** Blink a set of lamps (opacity) while `on()` returns true. Returns a per-frame updater. */
export function blinker(lamps: SVGElement[], on: () => boolean, hz = 2.5) {
  return (t: number) => {
    const lit = on() && Math.sin(t * Math.PI * 2 * hz) > 0;
    for (const l of lamps) l.setAttribute('opacity', lit ? '1' : '0');
  };
}
