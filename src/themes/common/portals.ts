/**
 * The tracing cues, reused during the reward: a red dot where a stroke starts and a star where it
 * ends, shown only around the moment a vehicle comes out / dives in. Also the sparkle effect.
 */
import { s } from '../../fx/svg';
import { P } from '../../theme';
import { pointAt } from '../../engine/geometry';
import { starBurst } from '../../fx/particles';
import { segmentIndexAt } from '../../engine/routes';
import { sfx } from '../../audio';
import type { ThemeCtx } from '../types';
import type { Convoy, ConvoyCar } from './convoy';

export function starPath(r: number) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`;
  }
  return d + 'Z';
}

const wrap = (x: number, L: number) => ((x % L) + L) % L;

export class Portals {
  private items: Array<{ el: SVGGElement; seg: number; kind: 'start' | 'end'; shown: boolean }> = [];

  constructor(
    private ctx: ThemeCtx,
    private convoy: Convoy,
  ) {
    const loop = convoy.loop;
    const segs = loop.segments;
    segs.forEach((g, i) => {
      if (g.kind !== 'stroke') return;
      const path = loop.strokes[g.stroke];
      const prev = segs[(i - 1 + segs.length) % segs.length];
      const next = segs[(i + 1) % segs.length];
      if (prev.kind === 'gap') {
        const p = pointAt(path, 0);
        const dot = s('g', { opacity: 0, transform: `translate(${p.x} ${p.y})` });
        const inner = s('g', { class: 'start-dot' });
        inner.appendChild(s('circle', { r: 6.5, fill: '#ff5a5f', opacity: 0.35, class: 'pulse' }));
        inner.appendChild(s('circle', { r: 4.6, fill: '#ff5a5f', stroke: '#ffffff', 'stroke-width': 1.3 }));
        inner.appendChild(s('circle', { cx: -1.3, cy: -1.4, r: 1.1, fill: '#ffffff', opacity: 0.7 }));
        dot.appendChild(inner);
        ctx.stage.layers.track.appendChild(dot);
        this.items.push({ el: dot, seg: i, kind: 'start', shown: false });
      }
      if (next.kind === 'gap') {
        const p = pointAt(path, path.length);
        const star = s('g', { opacity: 0, transform: `translate(${p.x} ${p.y})` });
        star.appendChild(s('path', { d: starPath(4.4), fill: P.yellow, stroke: P.orange, 'stroke-width': 0.7, 'stroke-linejoin': 'round' }));
        star.appendChild(s('path', { d: starPath(1.6), fill: '#fff6c2', transform: 'translate(-0.8 -0.9)' }));
        ctx.stage.layers.track.appendChild(star);
        this.items.push({ el: star, seg: i, kind: 'end', shown: false });
      }
    });
  }

  update() {
    const cv = this.convoy;
    const L = cv.L;
    const lead = cv.cars[0];
    const leadCenter = cv.odo - lead.offset;
    const leadSeg = segmentIndexAt(cv.loop, leadCenter);
    const n = cv.loop.segments.length;
    for (const p of this.items) {
      const seg = cv.loop.segments[p.seg];
      let show: boolean;
      if (p.kind === 'start') {
        const local = wrap(leadCenter - seg.s0, L);
        show = leadSeg === (p.seg - 1 + n) % n || local < lead.v.length / 2 + 1;
      } else {
        const onIt = (c: number) => {
          const x = wrap(c, L);
          return x >= seg.s0 && x < seg.s1 + cv.length;
        };
        show = cv.cars.some((c) => c.scale > 0 && onIt(cv.odo - c.offset));
      }
      if (show !== p.shown) {
        p.shown = show;
        const el = p.el;
        const from = Number(el.getAttribute('opacity'));
        void this.ctx.scope.tween(0.25, (k) => el.setAttribute('opacity', String(from + ((show ? 1 : 0) - from) * k)));
      }
    }
  }
}

/** Default sparkle + pop when a vehicle pops out of a start dot or dives into an end star. */
export function portalSparkle(ctx: ThemeCtx, c: ConvoyCar, i: number, appearing: boolean) {
  const ps = ctx.stage.particles;
  if (appearing) {
    starBurst(ps, c.x, c.y, [P.white, P.yellowLight, '#ff8a8f'], i === 0 ? 10 : 5, 20);
    if (i === 0) sfx.pop(1.2);
  } else {
    starBurst(ps, c.x, c.y, [P.yellow, P.orange, P.white], i === 0 ? 12 : 7, 26);
    sfx.pop(0.8 + i * 0.08);
  }
}
