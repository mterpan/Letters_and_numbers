/**
 * CAMION theme (C) — a construction site.
 *  transform : a dirt track is graded along each stroke in tracing order (tyre marks follow),
 *              traffic cones pop up on both sides one after another.
 *  reward    : a yellow dump truck full of rocks and an orange cement mixer (drum turning, beacons
 *              flashing) replay the tracing. A tower crane swings over the site.
 *  taps      : dump truck beeps and tips its bed (rocks tumble out); mixer spins its drum fast;
 *              cones hop; the crane swings round; trees shake.
 */
import { P } from '../../theme';
import { s, nextId } from '../../fx/svg';
import { type Pt, type SampledPath, pointAt, angleAt, offsetPolyline, polyToD } from '../../engine/geometry';
import { easeOutBack, easeInOutSine } from '../../fx/anim';
import { sfx } from '../../audio';
import { starBurst } from '../../fx/particles';
import type { ThemeCtx, ThemeModule, RewardRun } from '../types';
import { scatter, clearOfLetter, density } from '../decor';
import { siteScenery } from '../scenery';
import { Convoy, type Vehicle } from '../common/convoy';
import { Portals, portalSparkle } from '../common/portals';
import { celebrate, prepReveal, sweepStrokes, fadeGhost, fadeInk } from '../common/celebrate';
import { rectShadow, wheelPairs } from '../common/vehicles';

interface TruckParts extends Vehicle {
  bed?: SVGGElement;
  drumStripes?: SVGGElement;
}

function cab(body: SVGGElement, x: number, color: string) {
  body.appendChild(s('rect', { x, y: -2.9, width: 4, height: 5.8, rx: 1.1, fill: color }));
  body.appendChild(s('rect', { x: x + 2.4, y: -2.4, width: 1.2, height: 4.8, rx: 0.5, fill: '#bfe9fb' }));
  body.appendChild(s('rect', { x: x + 0.3, y: -2.4, width: 2, height: 4.8, rx: 0.6, fill: P.white, opacity: 0.35 }));
  const beacon = s('circle', { cx: x + 1, cy: 0, r: 0.6, fill: P.orange, class: 'beacon' });
  body.appendChild(beacon);
  for (const y of [-2.3, 2.3]) body.appendChild(s('circle', { cx: x + 3.9, cy: y, r: 0.45, fill: P.yellowLight }));
}

function drawDumpTruck(): TruckParts {
  const g = s('g');
  const body = s('g');
  const wheelMarks = wheelPairs(body, [-4.2, -1.8, 3.6], 3.1, 2, 1.2);
  body.appendChild(s('rect', { x: -6.4, y: -2.7, width: 12.8, height: 5.4, rx: 1, fill: P.ink }));
  cab(body, 2.3, P.yellow);
  // bed (tips on tap: scaled from its rear edge)
  const bed = s('g', { style: 'transform-box: fill-box; transform-origin: 0% 50%' });
  bed.appendChild(s('rect', { x: -6.6, y: -3.1, width: 8.4, height: 6.2, rx: 0.8, fill: P.orange }));
  bed.appendChild(s('rect', { x: -6, y: -2.5, width: 7.2, height: 5, rx: 0.6, fill: '#e8913c' }));
  const rocks = [
    [-4.6, -1, 1.2],
    [-2.8, 0.9, 1.3],
    [-1, -0.8, 1.1],
    [-4.4, 1.3, 0.9],
    [-0.4, 1.2, 0.8],
    [-2.6, -1.4, 0.9],
  ];
  for (const [x, y, r] of rocks) {
    bed.appendChild(s('circle', { cx: x, cy: y, r, fill: P.rock }));
    bed.appendChild(s('circle', { cx: x - r * 0.3, cy: y - r * 0.3, r: r * 0.45, fill: P.rockLight }));
  }
  body.appendChild(bed);
  g.appendChild(body);
  return { g, body, shadow: rectShadow(13.6, 6.8, 1.4), length: 13.6, bogie: 4, wheelMarks, wheelLen: 2, bed };
}

function drawMixer(): TruckParts {
  const g = s('g');
  const body = s('g');
  const wheelMarks = wheelPairs(body, [-4, -1.6, 3.6], 3.1, 2, 1.2);
  body.appendChild(s('rect', { x: -6.4, y: -2.7, width: 12.8, height: 5.4, rx: 1, fill: P.ink }));
  cab(body, 2.3, P.teal);
  // drum: a cylinder seen from above, with stripes sliding across to show rotation
  const id = nextId('drum');
  const defs = s('defs');
  const clip = s('clipPath', { id });
  clip.appendChild(s('rect', { x: -6.6, y: -2.8, width: 8.4, height: 5.6, rx: 2.6 }));
  defs.appendChild(clip);
  body.appendChild(defs);
  body.appendChild(s('rect', { x: -6.6, y: -2.8, width: 8.4, height: 5.6, rx: 2.6, fill: P.orange }));
  const stripes = s('g');
  for (let k = -6; k <= 6; k++) stripes.appendChild(s('path', { d: `M${k * 2} -3 l2.2 6`, stroke: P.white, 'stroke-width': 0.8, opacity: 0.7 }));
  const sg = s('g', { 'clip-path': `url(#${id})` });
  sg.appendChild(stripes);
  body.appendChild(sg);
  body.appendChild(s('rect', { x: -6.2, y: -2.4, width: 7.6, height: 1.2, rx: 0.6, fill: P.white, opacity: 0.3 }));
  body.appendChild(s('rect', { x: -6.2, y: 1.2, width: 7.6, height: 1.2, rx: 0.6, fill: P.ink, opacity: 0.15 }));
  g.appendChild(body);
  return { g, body, shadow: rectShadow(13.6, 6.8, 1.4), length: 13.6, bogie: 4, wheelMarks, wheelLen: 2, gapBefore: 2.4, drumStripes: stripes };
}

function drawCone(): SVGGElement {
  const g = s('g');
  g.appendChild(s('rect', { x: -1.4, y: -1.4, width: 2.8, height: 2.8, rx: 0.5, fill: P.ink, opacity: 0.8 }));
  g.appendChild(s('circle', { r: 1.25, fill: P.orange }));
  g.appendChild(s('circle', { r: 0.8, fill: P.white }));
  g.appendChild(s('circle', { r: 0.45, fill: P.orange }));
  return g;
}

/** Tower crane seen from above; the jib slowly swings. */
function crane(ctx: ThemeCtx, x: number, y: number) {
  const base = s('g', { transform: `translate(${x} ${y})` });
  base.appendChild(s('rect', { x: -2.5, y: -2.5, width: 5, height: 5, fill: P.shadow, transform: 'translate(1 1.2)' }));
  base.appendChild(s('rect', { x: -2.5, y: -2.5, width: 5, height: 5, fill: P.yellow }));
  base.appendChild(s('path', { d: 'M-2.5 -2.5 L2.5 2.5 M2.5 -2.5 L-2.5 2.5', stroke: P.orange, 'stroke-width': 0.4 }));
  const jib = s('g');
  jib.appendChild(s('rect', { x: -7, y: -1.1, width: 27, height: 2.2, fill: P.shadow, transform: 'translate(3 4)', opacity: 0.7 }));
  jib.appendChild(s('rect', { x: -7, y: -1.1, width: 27, height: 2.2, rx: 0.3, fill: P.yellow }));
  for (let k = -6; k < 18.5; k += 2.4) jib.appendChild(s('path', { d: `M${k} -1.1 l1.2 2.2 l1.2 -2.2`, fill: 'none', stroke: P.orange, 'stroke-width': 0.3 }));
  jib.appendChild(s('rect', { x: -8.5, y: -2, width: 4, height: 4, rx: 0.4, fill: P.rock }));
  jib.appendChild(s('rect', { x: -1.6, y: -1.6, width: 3.2, height: 3.2, rx: 0.5, fill: P.blue }));
  const hook = s('g', { transform: 'translate(15 0)' });
  hook.appendChild(s('rect', { x: -1.6, y: -1.6, width: 3.2, height: 3.2, rx: 0.4, fill: P.red }));
  hook.appendChild(s('rect', { x: -1.2, y: -1.2, width: 2.4, height: 1, rx: 0.3, fill: P.white, opacity: 0.4 }));
  jib.appendChild(hook);
  base.appendChild(jib);
  ctx.stage.layers.sky.appendChild(base);
  // the jib always points away from the letter so it never hides what the child traces
  const away = (Math.atan2(y - 50, x - 50) * 180) / Math.PI;
  let angle = away;
  let target = angle;
  let spin = 0;
  ctx.scope.add((dt) => {
    if (Math.abs(target - angle) < 0.5 && Math.random() < dt * 0.4) target = away + ctx.rand.range(-50, 50);
    angle += (target - angle) * Math.min(1, dt * 0.8) + spin * dt;
    spin *= Math.exp(-dt * 1.5);
    jib.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
  });
  ctx.stage.tappables.push({ x, y, r: 5, tap: () => (spin = 360) });
}

/** Parked excavator whose arm digs now and then (dust puffs). */
function excavator(ctx: ThemeCtx, x: number, y: number) {
  const rot = ctx.rand.range(0, 360);
  const root = s('g', { transform: `translate(${x} ${y}) rotate(${rot})` });
  root.appendChild(s('rect', { x: -4.4, y: -3.6, width: 8.8, height: 7.2, rx: 1.2, fill: P.shadow, transform: 'translate(1 1.3)' }));
  for (const yy of [-3.6, 2]) root.appendChild(s('rect', { x: -4.4, y: yy, width: 8.8, height: 1.6, rx: 0.8, fill: P.ink }));
  const turret = s('g');
  turret.appendChild(s('rect', { x: -3.2, y: -2.6, width: 6, height: 5.2, rx: 1, fill: P.yellow }));
  turret.appendChild(s('rect', { x: -0.4, y: -2.2, width: 2.4, height: 2.2, rx: 0.4, fill: '#bfe9fb' }));
  turret.appendChild(s('rect', { x: -3, y: -2.3, width: 2.2, height: 4.6, rx: 0.5, fill: P.ink, opacity: 0.2 }));
  const arm = s('g', { transform: 'translate(2.6 1)' });
  arm.appendChild(s('rect', { x: 0, y: -0.6, width: 8, height: 1.2, rx: 0.5, fill: P.orange }));
  const bucket = s('g', { transform: 'translate(8 0)' });
  bucket.appendChild(s('path', { d: 'M0 -1.4 L2 -1.6 L2 1.6 L0 1.4 Z', fill: P.ink }));
  arm.appendChild(bucket);
  turret.appendChild(arm);
  root.appendChild(turret);
  ctx.stage.layers.overhead.appendChild(root);
  let t0 = ctx.rand.range(0, 5);
  ctx.scope.add((dt) => {
    t0 += dt;
    const cycle = t0 % 6;
    const swing = cycle < 3 ? Math.sin((cycle / 3) * Math.PI) * 40 : 0;
    const reach = cycle > 3 && cycle < 5 ? 0.7 + 0.3 * Math.cos(((cycle - 3) / 2) * Math.PI * 2) : 1;
    turret.setAttribute('transform', `rotate(${swing.toFixed(1)})`);
    arm.setAttribute('transform', `translate(2.6 1) scale(${reach.toFixed(3)} 1)`);
    if (cycle > 4 && cycle < 4.05) {
      const a = ((rot + swing) * Math.PI) / 180;
      ctx.stage.particles.burst(5, () => ({ x: x + Math.cos(a) * 9, y: y + Math.sin(a) * 9, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, drag: 2, size: 1, sizeEnd: 3, maxLife: 0.8, color: P.sand, alpha: 0.6, shape: 'puff', front: false }));
    }
  });
}

export const camionTheme: ThemeModule = {
  id: 'camion',
  ghost: { fill: 'rgba(255,255,255,0.7)', edge: 'rgba(150,110,50,0.45)' },
  ink: '#ffffff',

  decor(ctx) {
    siteScenery(ctx, (taken) => {
      const g = ctx.stage.layers.ground;
      // sand piles
      const { x: vx, y: vy, w: vw, h: vh } = ctx.stage.vb;
      const V = { x0: vx, y0: vy, x1: vx + vw, y1: vy + vh };
      for (const p of scatter(ctx, density(0.04), 4, 6, 12, taken, V)) {
        g.appendChild(s('ellipse', { cx: p.x + 1, cy: p.y + 1.2, rx: p.r * 1.1, ry: p.r * 0.85, fill: P.shadow }));
        g.appendChild(s('ellipse', { cx: p.x, cy: p.y, rx: p.r, ry: p.r * 0.8, fill: P.sandDark }));
        g.appendChild(s('ellipse', { cx: p.x - p.r * 0.2, cy: p.y - p.r * 0.2, rx: p.r * 0.55, ry: p.r * 0.4, fill: P.sand }));
      }
      // striped barriers
      for (const p of scatter(ctx, density(0.04), 4, 4, 11, taken, V)) {
        const rot = ctx.rand.range(0, 180);
        const b = s('g', { transform: `translate(${p.x} ${p.y}) rotate(${rot})` });
        b.appendChild(s('rect', { x: -4, y: -0.6, width: 8, height: 1.2, rx: 0.4, fill: P.shadow, transform: 'translate(0.5 0.7)' }));
        b.appendChild(s('rect', { x: -4, y: -0.6, width: 8, height: 1.2, rx: 0.4, fill: P.white }));
        for (let k = -3.5; k < 4; k += 2) b.appendChild(s('rect', { x: k, y: -0.6, width: 1, height: 1.2, fill: P.red }));
        g.appendChild(b);
      }
      const [c] = scatter(ctx, 1, 4, 4, 13, taken, { x0: -15, y0: -25, x1: 115, y1: 125 });
      if (c) crane(ctx, c.x, c.y);
      for (const p of scatter(ctx, 1, 7, 7, 10, taken, V)) excavator(ctx, p.x, p.y);
    });
  },

  demoActor() {
    const t = drawDumpTruck();
    const g = s('g');
    g.appendChild(t.g);
    t.g.setAttribute('transform', 'scale(0.7)');
    return g;
  },

  async transform(ctx) {
    fadeGhost(ctx);
    const tracks = ctx.strokes.map((p) => buildTrack(ctx, p));
    let last = 0;
    await sweepStrokes(
      ctx,
      1.15,
      (i, front, k) => {
        const tr = tracks[i];
        tr.reveal.forEach((f) => f(front));
        tr.ruts.forEach((f) => f(Math.max(0, front - 4)));
        while (tr.coneIdx < tr.cones.length && tr.cones[tr.coneIdx].s <= front) {
          const c = tr.cones[tr.coneIdx++];
          c.el.style.visibility = '';
          void ctx.scope.tween(0.4, (q) => c.el.setAttribute('transform', `translate(${c.x} ${c.y - (1 - q) * 4}) scale(${Math.max(0.01, q)})`), easeOutBack);
          if (performance.now() - last > 70) {
            last = performance.now();
            sfx.click(0.9);
          }
        }
        fadeInk(ctx, i, k);
        const p = pointAt(ctx.strokes[i], front);
        for (let n = 0; n < 2; n++) ctx.stage.particles.emit({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 16, drag: 3, size: 1, sizeEnd: 3, maxLife: 0.7, color: P.sand, alpha: 0.7, shape: 'puff', front: false });
      },
      (i) => {
        sfx.rumble();
        const end = pointAt(ctx.strokes[i], ctx.strokes[i].length);
        starBurst(ctx.stage.particles, end.x, end.y, [P.yellow, P.orange, P.white], 6, 18);
      },
    );
  },

  reward(ctx) {
    return new CamionReward(ctx);
  },
};

interface Cone {
  s: number;
  el: SVGGElement;
  x: number;
  y: number;
}

let allCones: Cone[] = [];

function buildTrack(ctx: ThemeCtx, path: SampledPath) {
  const g = s('g');
  ctx.stage.layers.track.appendChild(g);
  const L = path.length;
  const mk = (stroke: string, w: number) => {
    const el = s('path', { d: path.d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    g.appendChild(el);
    return prepReveal(el, L);
  };
  const reveal = [mk(P.shadow, 14), mk(P.sandDark, 13), mk(P.sand, 11.2)];
  const ruts: Array<(front: number) => void> = [];
  for (const off of [-2.4, 2.4]) {
    const el = s('path', { d: polyToD(offsetPolyline(path, off)), fill: 'none', stroke: P.woodDark, 'stroke-width': 1.3, 'stroke-dasharray': '0.9 0.7', opacity: 0.28 });
    g.appendChild(el);
    // tyre marks fade in behind the grader (a dash pattern can't also be used for a stroke reveal)
    el.style.opacity = '0';
    ruts.push((front) => (el.style.opacity = front > 0 ? String(Math.min(0.28, (front / L) * 0.6)) : '0'));
  }
  const cones: Cone[] = [];
  let side = 1;
  for (let sp = 5; sp < L - 3; sp += 11) {
    const a = angleAt(path, sp, 1);
    const c = pointAt(path, sp);
    side = -side;
    const q = { x: c.x - Math.sin(a) * side * 7.6, y: c.y + Math.cos(a) * side * 7.6 };
    if (!clearOfLetter(ctx, q, 6.4)) continue;
    const el = drawCone();
    el.style.visibility = 'hidden';
    ctx.stage.layers.actors.appendChild(el);
    const cone = { s: sp, el, x: q.x, y: q.y };
    cones.push(cone);
  }
  allCones = allCones.filter((c) => c.el.isConnected).concat(cones);
  return { reveal, ruts, cones, coneIdx: 0 };
}

class CamionReward implements RewardRun {
  private cv: Convoy;
  private portals: Portals;
  private dump: TruckParts;
  private mixer: TruckParts;
  private finaleDone = false;
  private drumSpeed = 6;
  private drumPos = 0;
  private tipping = false;

  constructor(private ctx: ThemeCtx) {
    this.dump = drawDumpTruck();
    this.mixer = drawMixer();
    const strokeLen = ctx.strokes.reduce((a, p) => a + p.length, 0);
    this.cv = new Convoy(ctx, [this.dump, this.mixer], { vmax: Math.max(40, Math.min(60, strokeLen / 4)), turnSlow: 0.5, sway: 0.6 });
    this.cv.onPortal = (c, i, appearing) => {
      portalSparkle(ctx, c, i, appearing);
      if (appearing && i === 0) sfx.vroom();
    };
    this.portals = new Portals(ctx, this.cv);
    for (const c of allCones) ctx.stage.tappables.push({ x: c.x, y: c.y, r: 2.6, tap: () => this.hopCone(c) });
    ctx.scope.later(0.35, () => {
      sfx.vroom();
      this.cv.started = true;
    });
    ctx.scope.add((dt, t) => this.update(dt, t));
  }

  private update(dt: number, t: number) {
    const cv = this.cv;
    cv.update(dt, t);
    if (!this.finaleDone && cv.odo >= cv.lastStrokeEnd + 4) this.finale();
    this.drumSpeed += (6 - this.drumSpeed) * Math.min(1, dt * 0.8);
    this.drumPos = (this.drumPos + this.drumSpeed * dt) % 4;
    this.mixer.drumStripes?.setAttribute('transform', `translate(${this.drumPos.toFixed(2)} 0)`);
    // diesel puffs from the exhaust stacks
    cv.cars.forEach((c, i) => {
      if (c.scale > 0.8 && Math.random() < dt * (cv.v > 3 ? 5 : 1.5)) {
        const e = cv.localToWorld(i, 1.8, -3);
        this.ctx.stage.particles.emit({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 4, vy: -3, drag: 1.4, size: 0.5, sizeEnd: 2.2, maxLife: 1, color: '#cfcbdc', alpha: 0.7, shape: 'puff', front: false });
      }
    });
    this.portals.update();
  }

  private hopCone(c: Cone) {
    void this.ctx.scope.tween(0.45, (k) => c.el.setAttribute('transform', `translate(${c.x} ${c.y - Math.sin(k * Math.PI) * 3}) scale(${1 + Math.sin(k * Math.PI) * 0.4})`), (k) => k);
  }

  private tip() {
    if (this.tipping || !this.dump.bed) return;
    this.tipping = true;
    sfx.beep();
    const bed = this.dump.bed;
    void this.ctx.scope.tween(0.5, (k) => (bed.style.transform = `scaleX(${1 - 0.35 * k})`), easeInOutSine).then(async () => {
      sfx.rocks();
      const back = this.cv.localToWorld(0, -7.5, 0);
      this.ctx.stage.particles.burst(12, () => ({ x: back.x, y: back.y, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 18, drag: 3, size: 0.9 + Math.random() * 0.6, sizeEnd: 0.8, maxLife: 1.4, color: Math.random() < 0.5 ? P.rock : P.rockLight, shape: 'circle', front: false }));
      this.ctx.stage.particles.burst(6, () => ({ x: back.x, y: back.y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, drag: 2, size: 1.5, sizeEnd: 4, maxLife: 0.9, color: P.sand, alpha: 0.6, shape: 'puff', front: false }));
      await this.ctx.scope.wait(0.4);
      await this.ctx.scope.tween(0.5, (k) => (bed.style.transform = `scaleX(${0.65 + 0.35 * k})`), easeInOutSine);
      this.tipping = false;
    });
  }

  private finale() {
    this.finaleDone = true;
    this.cv.vmax *= 0.62;
    celebrate(this.ctx, { colors: [P.yellow, P.orange, P.red, P.teal, P.blue, P.white] });
    allCones.forEach((c, i) => this.ctx.scope.later(0.2 + i * 0.05, () => this.hopCone(c)));
    this.drumSpeed = 30;
  }

  tap(q: Pt): boolean {
    const i = this.cv.hit(q, 8);
    if (i < 0) return false;
    this.cv.jump(i, 0.6);
    this.cv.started = true;
    if (i === 0) this.tip();
    else {
      this.drumSpeed = 40;
      sfx.gurgle();
      sfx.honk(0.7);
    }
    return true;
  }
}

