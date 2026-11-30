import { s } from './fx/svg';
import { Particles } from './fx/particles';
import type { Pt } from './engine/geometry';

/**
 * The drawing surface. Glyph coordinates are a 100×100 box; the viewBox is extended to fill the
 * screen so decor reaches the edges. Layers from bottom to top:
 *
 *   svgLow : ground · track · ghost · ink · guide · actorShadows · actors
 *   canvas : particles behind overhead things (smoke, dust, splashes)
 *   svgHigh: overhead (tree canopies, tunnel mounds, clouds, birds)
 *   canvas : particles in front of everything (stars, confetti)
 */
export class Stage {
  readonly el: HTMLDivElement;
  readonly low: SVGSVGElement;
  readonly high: SVGSVGElement;
  readonly defs: SVGDefsElement;
  readonly layers: {
    ground: SVGGElement;
    track: SVGGElement;
    ghost: SVGGElement;
    ink: SVGGElement;
    guide: SVGGElement;
    shadows: SVGGElement;
    actors: SVGGElement;
    overhead: SVGGElement;
    sky: SVGGElement;
  };
  readonly particles: Particles;
  /** current viewBox in glyph units */
  vb = { x: 0, y: 0, w: 100, h: 100 };
  /** glyph units per CSS pixel */
  u = 1;
  /** decor elements that react to taps during the reward (trees, clouds…) */
  tappables: Array<{ x: number; y: number; r: number; tap: () => void }> = [];
  private ro: ResizeObserver;
  private resizeCbs: Array<() => void> = [];

  /**
   * @param topInset returns the height (CSS px) covered by the top bar, so the letter is centred in
   *                 the free area below it and can be as large as possible.
   */
  constructor(parent: HTMLElement, private topInset: () => number = () => 0) {
    this.el = document.createElement('div');
    this.el.className = 'stage';
    this.low = s('svg', { class: 'stage-svg' });
    this.high = s('svg', { class: 'stage-svg stage-high' });
    this.defs = s('defs');
    this.low.appendChild(this.defs);
    const g = (name: string, parent: SVGElement) => parent.appendChild(s('g', { class: `layer-${name}` }));
    this.layers = {
      ground: g('ground', this.low),
      track: g('track', this.low),
      ghost: g('ghost', this.low),
      ink: g('ink', this.low),
      guide: g('guide', this.low),
      shadows: g('shadows', this.low),
      actors: g('actors', this.low),
      overhead: g('overhead', this.high),
      sky: g('sky', this.high),
    };
    const back = document.createElement('canvas');
    const front = document.createElement('canvas');
    back.className = front.className = 'stage-canvas';
    this.el.append(this.low, back, this.high, front);
    parent.appendChild(this.el);
    this.particles = new Particles(back, front);
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(this.el);
    this.layout();
  }

  onResize(cb: () => void) {
    this.resizeCbs.push(cb);
  }

  layout() {
    const r = this.el.getBoundingClientRect();
    const W = Math.max(1, r.width);
    const H = Math.max(1, r.height);
    // the 100-unit glyph box fills most of the free area under the top bar
    // (the ghost stroke is ~15 units wide, so ~8 % margin keeps it fully on screen)
    const top = Math.min(this.topInset(), H * 0.3);
    const free = H - top;
    const size = Math.min(W * 0.84, free * 0.84);
    this.u = 100 / size;
    const w = W * this.u;
    const h = H * this.u;
    this.vb = { x: 50 - w / 2, y: 50 - (top + free / 2) * this.u, w, h };
    const vbs = `${this.vb.x} ${this.vb.y} ${w} ${h}`;
    this.low.setAttribute('viewBox', vbs);
    this.high.setAttribute('viewBox', vbs);
    this.particles.resize(W, H, this.u, this.vb.x, this.vb.y);
    for (const cb of this.resizeCbs) cb();
  }

  /** Convert a pointer event to glyph coordinates. */
  toGlyph(e: { clientX: number; clientY: number }): Pt {
    const r = this.el.getBoundingClientRect();
    return { x: (e.clientX - r.left) * this.u + this.vb.x, y: (e.clientY - r.top) * this.u + this.vb.y };
  }

  clearLayers() {
    for (const l of Object.values(this.layers)) l.replaceChildren();
    this.defs.replaceChildren();
    this.particles.clear();
    this.tappables = [];
  }

  dispose() {
    this.ro.disconnect();
    this.particles.dispose();
    this.el.remove();
  }
}
