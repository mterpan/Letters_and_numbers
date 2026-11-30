/** Shared finale: fireworks over the letter, confetti rain, sparkles running along the strokes. */
import { P, FESTIVE } from '../../theme';
import { type Pt, pointAt } from '../../engine/geometry';
import { easeInOutCubic, easeOutCubic } from '../../fx/anim';
import { starBurst } from '../../fx/particles';
import { sfx } from '../../audio';
import type { ThemeCtx } from '../types';

export function celebrate(ctx: ThemeCtx, opts: { colors?: string[]; confetti?: 'confetti' | 'petal' | 'drop' | 'star'; fireworks?: number } = {}) {
  const ps = ctx.stage.particles;
  const colors = opts.colors ?? FESTIVE;
  sfx.fanfare();
  const spots: Pt[] = [];
  ctx.strokes.forEach((p) => [0.15, 0.5, 0.85].forEach((k) => spots.push(pointAt(p, p.length * k))));
  spots.sort(() => Math.random() - 0.5);
  spots.slice(0, opts.fireworks ?? 8).forEach((sp, i) =>
    ctx.scope.later(0.1 + i * 0.22, () => {
      const top = { x: sp.x + (Math.random() - 0.5) * 10, y: sp.y - 18 - Math.random() * 10 };
      void ctx.scope
        .tween(0.35, (k) => {
          ps.emit({ x: sp.x + (top.x - sp.x) * k, y: sp.y + (top.y - sp.y) * k, vx: (Math.random() - 0.5) * 4, vy: 8, maxLife: 0.4, size: 0.7, sizeEnd: 0.1, color: P.yellowLight, shape: 'circle' });
        }, easeOutCubic)
        .then(() => {
          sfx.pop(1 + Math.random() * 0.5);
          const cols = [colors[i % colors.length], colors[(i + 2) % colors.length], P.white];
          starBurst(ps, top.x, top.y, cols, 34, 52);
          ps.emit({ x: top.x, y: top.y, size: 2, sizeEnd: 9, maxLife: 0.35, color: '#fffbe6', alpha: 0.9, shape: 'circle' });
          ps.burst(18, (k) => {
            const a = (k / 18) * Math.PI * 2;
            return { x: top.x, y: top.y, vx: Math.cos(a) * 42, vy: Math.sin(a) * 42, drag: 2.5, gravity: 14, maxLife: 0.9, size: 0.6, sizeEnd: 0.2, color: cols[0], shape: 'spark' };
          });
        });
    }),
  );
  ctx.scope.later(0.9, () => sfx.sparkle());
  const vb = ctx.stage.vb;
  const shape = opts.confetti ?? 'confetti';
  ps.burst(110, () => ({
    x: vb.x + Math.random() * vb.w,
    y: vb.y - 5 - Math.random() * 40,
    vx: (Math.random() - 0.5) * 10,
    vy: 18 + Math.random() * 16,
    drag: 0.6,
    gravity: 6,
    wobble: 14,
    maxLife: 4 + Math.random() * 2,
    size: 1 + Math.random() * 0.9,
    sizeEnd: 1,
    rot: Math.random() * 6,
    vrot: (Math.random() - 0.5) * 8,
    color: colors[Math.floor(Math.random() * colors.length)],
    shape,
  }));
  ctx.strokes.forEach((path, i) =>
    ctx.scope.later(i * 0.35, () => {
      void ctx.scope.tween(0.9, (k) => {
        const q = pointAt(path, path.length * k);
        ps.emit({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 6, maxLife: 0.8, size: 1.3, sizeEnd: 0.2, color: Math.random() < 0.5 ? P.yellow : P.white, shape: 'star', vrot: 4 });
      }, easeInOutCubic);
    }),
  );
}

/** Reveal a stroke-shaped element progressively in tracing direction (stroke-dashoffset). */
export function prepReveal(el: SVGGeometryElement, length: number) {
  el.setAttribute('pathLength', String(length));
  el.style.strokeDasharray = `${length} ${length + 1}`;
  el.style.strokeDashoffset = String(length);
  return (front: number) => (el.style.strokeDashoffset = String(Math.max(0, length - front)));
}

/** Run `step(path, i, front, k)` over each stroke in order, time proportional to length. */
export async function sweepStrokes(ctx: ThemeCtx, total: number, step: (i: number, front: number, k: number) => void, after?: (i: number) => void) {
  const sum = ctx.strokes.reduce((a, p) => a + p.length, 0);
  for (let i = 0; i < ctx.strokes.length; i++) {
    const L = ctx.strokes[i].length;
    await ctx.scope.tween(Math.max(0.3, (total * L) / sum), (k) => step(i, k * L, k), (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2));
    after?.(i);
  }
}

/** Fade out the ghost letter and the child's ink for stroke i as the theme covers it. */
export function fadeGhost(ctx: ThemeCtx) {
  void ctx.scope.tween(0.6, (k) => ctx.stage.layers.ghost.setAttribute('opacity', String(1 - k)));
}
export function fadeInk(ctx: ThemeCtx, i: number, k: number) {
  const ink = ctx.stage.layers.ink.children[i] as SVGElement | undefined;
  ink?.setAttribute('opacity', String(1 - k));
}
