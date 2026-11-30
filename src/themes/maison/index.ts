/**
 * MAISON theme (shape: square). Front view of a house in a garden.
 *  decor     : sky, hills, a garden path, trees, a fence, a mailbox.
 *  transform : the square becomes the walls of a house, then the roof drops on top with a bounce
 *              and the chimney pops up.
 *  reward    : a ladybug walks around the walls exactly as traced (from the top-left corner,
 *              down first, round and back to the start), and each wall it walks along comes alive:
 *              a window, the door, a flower box, the chimney smoke. When it is back at the start,
 *              the windows light up, someone knocks, the door opens and a cat peeks out, then the
 *              finale.
 *  taps      : the door opens ("toc toc") and the cat meows; windows light up; chimney puffs.
 */
import { P } from '../../theme';
import { s, place, deg } from '../../fx/svg';
import type { Pt } from '../../engine/geometry';
import { easeOutBack } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { sky, sun, clouds, hills, ground, flowers, Runner } from '../side/kit';

const GROUND = 86;
const SQ = { x0: 22, y0: 22, x1: 78, y1: 78 };

export function drawLadybug(): SVGGElement {
  const g = s('g');
  g.appendChild(s('ellipse', { cx: 0, cy: 0, rx: 2.6, ry: 2.1, fill: '#fa5252' }));
  g.appendChild(s('path', { d: 'M-2.6 0 H2.6', stroke: P.ink, 'stroke-width': 0.25 }));
  for (const [x, y] of [[-1.2, -1], [0.8, -1.1], [-0.6, 1], [1.2, 0.9]]) g.appendChild(s('circle', { cx: x, cy: y, r: 0.42, fill: P.ink }));
  g.appendChild(s('circle', { cx: 2.7, cy: 0, r: 1.1, fill: P.ink }));
  g.appendChild(s('circle', { cx: 3, cy: -0.5, r: 0.28, fill: P.white }));
  g.appendChild(s('circle', { cx: 3, cy: 0.5, r: 0.28, fill: P.white }));
  return g;
}

interface Scene {
  door?: SVGGElement;
  doorOpen: number;
  windows: Array<{ el: SVGElement; x: number; y: number; lit: boolean }>;
  extras: SVGGElement[];
  chimney: Pt;
  smoking: boolean;
  cat?: SVGGElement;
}
const scenes = new WeakMap<ThemeCtx, Scene>();

export const maisonTheme: ThemeModule = {
  id: 'maison',
  ghost: { fill: 'rgba(255,255,255,0.65)', edge: 'rgba(201,42,42,0.3)' },
  ink: '#c92a2a',

  decor(ctx) {
    // leave room for the roof that will drop on top
    ctx.stage.setFit([...ctx.strokes.flatMap((p) => p.pts), { x: SQ.x0 - 6, y: SQ.y0 - 26 }, { x: SQ.x1 + 6, y: GROUND + 4 }]);
    const b = sky(ctx, [[0, '#74c0fc'], [0.6, '#d0ebff'], [1, '#fff9db']]);
    sun(ctx, b.L + 36, Math.max(b.T + 34, -14), 6.5, true);
    clouds(ctx, b.T + 20, 8);
    hills(ctx, GROUND - 8, '#b2f2bb', 6, 80);
    ground(ctx, GROUND, '#8ce99a', '#69db7c');
    const g = ctx.stage.layers.ground;
    // garden path to the door
    g.appendChild(s('path', { d: `M44 ${GROUND} L56 ${GROUND} L64 ${b.B} L36 ${b.B} Z`, fill: '#e9c98b' }));
    // trees and a fence on both sides
    for (const x of [b.L + 8, 8, 92, b.R - 8]) {
      if (x > SQ.x0 - 4 && x < SQ.x1 + 4) continue;
      g.appendChild(s('rect', { x: x - 0.9, y: GROUND - 10, width: 1.8, height: 10, fill: P.trunk }));
      g.appendChild(s('circle', { cx: x, cy: GROUND - 14, r: 6, fill: '#51cf66' }));
      g.appendChild(s('circle', { cx: x - 2, cy: GROUND - 16, r: 3, fill: '#69db7c' }));
    }
    for (let x = b.L; x < b.R; x += 3) if (x < SQ.x0 - 3 || x > SQ.x1 + 3) g.appendChild(s('rect', { x, y: GROUND - 4, width: 1.6, height: 4.4, rx: 0.5, fill: P.white }));
    // mailbox
    g.appendChild(s('rect', { x: SQ.x1 + 8, y: GROUND - 7, width: 0.8, height: 7, fill: '#868e96' }));
    g.appendChild(s('rect', { x: SQ.x1 + 6, y: GROUND - 10, width: 5, height: 3.4, rx: 1.4, fill: '#4dabf7' }));
    flowers(ctx, GROUND, Math.round((b.R - b.L) / 10));
    scenes.set(ctx, { doorOpen: 0, windows: [], extras: [], chimney: { x: SQ.x1 - 14, y: SQ.y0 - 22 }, smoking: false });
  },

  demoActor() {
    const g = s('g');
    g.appendChild(drawLadybug());
    g.setAttribute('transform', 'scale(1.4)');
    return g;
  },

  async transform(ctx) {
    const sc = scenes.get(ctx)!;
    fadeGhost(ctx);
    const p = ctx.strokes[0];
    const house = s('g');
    const walls = s('rect', { x: SQ.x0, y: SQ.y0, width: SQ.x1 - SQ.x0, height: SQ.y1 - SQ.y0, fill: '#fff4e6', opacity: 0 });
    house.appendChild(walls);
    // wooden siding lines
    const siding = s('g', { opacity: 0 });
    for (let y = SQ.y0 + 5; y < SQ.y1; y += 5) siding.appendChild(s('path', { d: `M${SQ.x0} ${y} H${SQ.x1}`, stroke: '#ffe8cc', 'stroke-width': 0.5 }));
    house.appendChild(siding);
    // the base under the walls down to the ground
    house.appendChild(s('rect', { x: SQ.x0 - 1, y: SQ.y1, width: SQ.x1 - SQ.x0 + 2, height: GROUND - SQ.y1, fill: '#ced4da' }));
    const edge = s('path', { d: p.d, fill: 'none', stroke: '#e8590c', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    house.appendChild(edge);
    ctx.stage.layers.track.appendChild(house);
    const rev = prepReveal(edge, p.length);
    await sweepStrokes(ctx, 1.4, (i, front, k) => {
      rev(front);
      fadeInk(ctx, i, k);
      walls.setAttribute('opacity', String(k));
      siding.setAttribute('opacity', String(k));
    });
    // the roof drops on top and bounces, the chimney pops up
    const roof = s('g');
    const cx = sc.chimney.x;
    roof.appendChild(s('rect', { x: cx - 3, y: SQ.y0 - 22, width: 6, height: 14, fill: '#a61e4d' }));
    roof.appendChild(s('rect', { x: cx - 3.6, y: SQ.y0 - 23, width: 7.2, height: 2, fill: '#862e9c' }));
    roof.appendChild(s('path', { d: `M${SQ.x0 - 6} ${SQ.y0 + 1} L50 ${SQ.y0 - 24} L${SQ.x1 + 6} ${SQ.y0 + 1} Z`, fill: '#e03131' }));
    for (let k = 1; k < 5; k++) roof.appendChild(s('path', { d: `M${50 - (k * (28 + 6)) / 5} ${SQ.y0 - 24 + (k * 25) / 5} H${50 + (k * (28 + 6)) / 5}`, stroke: '#c92a2a', 'stroke-width': 0.6 }));
    roof.appendChild(s('circle', { cx: 50, cy: SQ.y0 - 10, r: 3.4, fill: '#fff4e6', stroke: '#c92a2a', 'stroke-width': 0.6 }));
    ctx.stage.layers.track.appendChild(roof);
    sfx.whoosh();
    await ctx.scope.tween(0.6, (k) => roof.setAttribute('transform', `translate(0 ${(1 - k) * -60})`), easeOutBack);
    sfx.thump();
    ctx.stage.particles.burst(16, () => ({ x: SQ.x0 + Math.random() * (SQ.x1 - SQ.x0), y: SQ.y0, vx: (Math.random() - 0.5) * 20, vy: -8 - Math.random() * 8, gravity: 30, size: 0.7, sizeEnd: 0.2, maxLife: 0.6, color: '#ffe8cc', shape: 'circle' }));
  },

  reward(ctx) {
    return new MaisonReward(ctx, scenes.get(ctx)!);
  },
};

class MaisonReward implements RewardRun {
  private runner: Runner;
  private bug = drawLadybug();
  private bugPos: Pt = { x: 0, y: 0 };
  private side = -1;
  private partied = false;
  private smokeT = 0;
  private catPeek = 0;

  constructor(
    private ctx: ThemeCtx,
    private sc: Scene,
  ) {
    ctx.stage.layers.actors.appendChild(this.bug);
    this.runner = new Runner(ctx, 34, 3, 60);
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  /** what comes alive when the ladybug walks along each wall (in tracing order) */
  private sideDone(i: number) {
    const ctx = this.ctx;
    const sc = this.sc;
    const pop = (g: SVGGElement, x: number, y: number) => {
      ctx.stage.layers.track.appendChild(g);
      sc.extras.push(g);
      void ctx.scope.tween(0.45, (k) => place(g, x, y, 0, Math.max(0.01, k)), easeOutBack);
      sfx.pop(1 + i * 0.12);
      starBurst(ctx.stage.particles, x, y, [P.yellow, P.white], 8, 16);
    };
    const windowAt = (x: number, y: number) => {
      const g = s('g');
      g.appendChild(s('rect', { x: -6, y: -6, width: 12, height: 12, rx: 1, fill: '#fff' }));
      const glass = s('rect', { x: -5, y: -5, width: 10, height: 10, fill: '#a5d8ff' });
      g.appendChild(glass);
      g.appendChild(s('path', { d: 'M0 -5 V5 M-5 0 H5', stroke: '#fff', 'stroke-width': 0.8 }));
      g.appendChild(s('rect', { x: -7, y: 6, width: 14, height: 1.4, rx: 0.5, fill: '#c08552' }));
      sc.windows.push({ el: glass, x, y, lit: false });
      pop(g, x, y);
    };
    if (i === 0) windowAt(SQ.x0 + 13, SQ.y0 + 15); // left wall: a window
    if (i === 1) {
      // bottom: the door
      const g = s('g');
      g.appendChild(s('rect', { x: -6, y: -18, width: 12, height: 18, rx: 1, fill: '#5c3d2e' }));
      const door = s('g');
      door.appendChild(s('rect', { x: -6, y: -18, width: 12, height: 18, rx: 1, fill: '#e8590c' }));
      door.appendChild(s('rect', { x: -4, y: -16, width: 8, height: 6, rx: 0.6, fill: '#d9480f' }));
      door.appendChild(s('circle', { cx: 3.6, cy: -8, r: 0.8, fill: '#ffd43b' }));
      g.appendChild(door);
      sc.door = door;
      pop(g, 50, SQ.y1);
    }
    if (i === 2) {
      windowAt(SQ.x1 - 13, SQ.y0 + 15); // right wall: a window with a flower box
      const box = s('g');
      box.appendChild(s('rect', { x: -7, y: 0, width: 14, height: 3, rx: 0.6, fill: '#a0522d' }));
      for (let k = -5; k <= 5; k += 2.5) box.appendChild(s('circle', { cx: k, cy: -0.6, r: 1.2, fill: [P.pink, P.yellow, '#ff8787', '#b197fc', P.white][Math.round((k + 5) / 2.5)] }));
      ctx.scope.later(0.2, () => pop(box, SQ.x1 - 13, SQ.y0 + 22.4));
    }
    if (i === 3) {
      sc.smoking = true; // top: the chimney starts smoking
      sfx.whoosh();
    }
  }

  private update(dt: number, t: number) {
    const st = this.runner.update(dt);
    const p = this.ctx.strokes[0];
    // which wall is the ladybug on? (4 equal sides)
    if (st.stroke === 0) {
      const side = Math.floor((st.local / p.length) * 4 - 0.02);
      if (side > this.side && side <= 4) {
        if (this.side >= 0 && !this.partied) this.sideDone(this.side);
        this.side = side;
      }
      if (st.local > p.length - 1.5 && !this.partied) {
        this.sideDone(3);
        this.finale();
      }
    }
    this.bugPos = { x: st.x, y: st.y };
    place(this.bug, st.x, st.y, deg(st.a), Math.max(0.01, st.scale) * 1.6);
    // chimney smoke
    if (this.sc.smoking) {
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.25;
        const c = this.sc.chimney;
        this.ctx.stage.particles.emit({ x: c.x, y: c.y - 1, vx: 2 + Math.random() * 2, vy: -6, drag: 0.5, size: 1.4, sizeEnd: 4, maxLife: 2.2, color: '#f1f3f5', alpha: 0.8, shape: 'circle', front: false });
      }
    }
    // door swing and the cat
    const d = this.sc.door;
    if (d) d.setAttribute('transform', `translate(-6 0) scale(${1 - this.sc.doorOpen * 0.85} 1) translate(6 0)`);
    if (this.sc.cat) {
      this.catPeek = Math.max(0, this.catPeek - dt);
      this.sc.cat.setAttribute('opacity', this.sc.doorOpen > 0.5 ? '1' : '0');
      this.sc.cat.setAttribute('transform', `translate(${48 + Math.sin(t * 2) * 0.5} ${SQ.y1 - 4 - (this.catPeek > 0 ? Math.sin((this.catPeek / 0.4) * Math.PI) * 1.5 : 0)})`);
    }
  }

  private openDoor() {
    const ctx = this.ctx;
    if (!this.sc.cat) {
      const cat = s('g', { opacity: 0 });
      cat.append(s('ellipse', { cx: 0, cy: 0, rx: 3.4, ry: 3, fill: '#ffa94d' }), s('path', { d: 'M-3 -1.6 L-2.4 -4.6 L-0.8 -2.6 Z M3 -1.6 L2.4 -4.6 L0.8 -2.6 Z', fill: '#ffa94d' }), s('circle', { cx: -1.2, cy: -0.6, r: 0.5, fill: P.ink }), s('circle', { cx: 1.2, cy: -0.6, r: 0.5, fill: P.ink }), s('path', { d: 'M-0.4 0.6 L0.4 0.6 L0 1.1 Z', fill: P.pink }), s('path', { d: 'M-1 1.6 Q0 2.4 1 1.6', fill: 'none', stroke: P.ink, 'stroke-width': 0.3 }));
      this.sc.door!.parentNode!.insertBefore(cat, this.sc.door!);
      this.sc.cat = cat;
    }
    sfx.knock();
    ctx.scope.later(0.45, () => {
      void ctx.scope.tween(0.5, (k) => (this.sc.doorOpen = k), easeOutBack);
      ctx.scope.later(0.4, () => {
        this.catPeek = 0.4;
        sfx.squeak(0.8);
      });
    });
    ctx.scope.later(3.5, () => void ctx.scope.tween(0.4, (k) => (this.sc.doorOpen = 1 - k)));
  }

  private light(w: Scene['windows'][number]) {
    w.lit = !w.lit;
    w.el.setAttribute('fill', w.lit ? '#ffe066' : '#a5d8ff');
  }

  private finale() {
    this.partied = true;
    const ctx = this.ctx;
    this.sc.windows.forEach((w, i) => ctx.scope.later(0.2 + i * 0.2, () => {
      if (!w.lit) this.light(w);
      sfx.ding(1.1 + i * 0.1);
    }));
    ctx.scope.later(0.5, () => this.openDoor());
    ctx.scope.later(1, () => celebrate(ctx, { colors: ['#e03131', '#ffd43b', '#4dabf7', '#69db7c', P.white] }));
  }

  tap(q: Pt): boolean {
    const ctx = this.ctx;
    if (this.sc.door && Math.abs(q.x - 50) < 7 && q.y > SQ.y1 - 18 && q.y < SQ.y1 + 1) {
      if (this.sc.doorOpen < 0.1) this.openDoor();
      else {
        this.catPeek = 0.4;
        sfx.squeak(0.8);
      }
      return true;
    }
    for (const w of this.sc.windows) {
      if (Math.abs(q.x - w.x) < 7 && Math.abs(q.y - w.y) < 7) {
        this.light(w);
        sfx.ding(1.3);
        return true;
      }
    }
    const c = this.sc.chimney;
    if (Math.abs(q.x - c.x) < 5 && q.y > c.y - 8 && q.y < c.y + 14) {
      sfx.whoosh();
      ctx.stage.particles.burst(10, () => ({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 8, vy: -10 - Math.random() * 6, drag: 0.6, size: 1.6, sizeEnd: 4, maxLife: 1.6, color: '#f1f3f5', alpha: 0.9, shape: 'circle' }));
      return true;
    }
    if (Math.hypot(q.x - this.bugPos.x, q.y - this.bugPos.y) < 5) {
      sfx.squeak(1.5);
      starBurst(ctx.stage.particles, this.bugPos.x, this.bugPos.y, ['#fa5252', P.white], 6, 14);
      return true;
    }
    return false;
  }
}
