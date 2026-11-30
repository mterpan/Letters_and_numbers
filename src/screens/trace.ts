import { COLLECTIONS, collectionOf, itemById, neighbour as neighbourOf } from '../collections';
import type { TraceItem } from '../items';
import { Stage } from '../stage';
import { s, place, deg } from '../fx/svg';
import { Scope, rng, easeInOutSine, easeOutBack, easeOutCubic } from '../fx/anim';
import { samplePath, pointAt, angleAt, type SampledPath, type Pt } from '../engine/geometry';
import { StrokeTracer, defaultTracerOptions } from '../engine/tracer';
import { buildTraceLoop } from '../engine/routes';
import { getTheme } from '../themes';
import type { ThemeCtx, RewardRun } from '../themes/types';
import { starBurst } from '../fx/particles';
import { sfx, isMuted, setMuted } from '../audio';
import { markDone, getSettings } from '../storage';
import { iconButton, ICONS } from '../ui/icons';
import { P, FESTIVE, UI } from '../theme';
import { go } from '../router';
import { startCounting, type Counter } from '../count';

const INK_W = 10.5;

export function traceScreen(root: HTMLElement, glyphId: string, opts: { demo?: boolean } = {}) {
  const glyph = itemById(glyphId) ?? COLLECTIONS.lettres.items[0];
  const col = collectionOf(glyph.id);
  const theme = getTheme(glyph.theme);
  const screen = document.createElement('div');
  screen.className = 'screen trace-screen';
  root.appendChild(screen);

  // --- top bar ---
  const bar = document.createElement('div');
  bar.className = 'topbar';
  const bHome = iconButton('home', '', 'Accueil');
  const bPrev = iconButton('prev', '', 'Lettre précédente');
  const bNext = iconButton('next', '', 'Lettre suivante');
  const bRestart = iconButton('restart', '', 'Recommencer');
  const bSound = iconButton(isMuted() ? 'soundOff' : 'soundOn', 'small', 'Son');
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  bar.append(bHome, spacer, bPrev, bRestart, bNext, bSound);
  screen.appendChild(bar);

  const stageWrap = document.createElement('div');
  stageWrap.className = 'stage-wrap';
  screen.appendChild(stageWrap);
  const stage = new Stage(stageWrap, () => bar.getBoundingClientRect().bottom - screen.getBoundingClientRect().top);

  const nextBtn = iconButton('bigNext', 'big-next hidden', 'Suivant');
  screen.appendChild(nextBtn);

  const neighbour = (d: number) => neighbourOf(glyph.id, d).id;
  // home goes back to this collection's grid (which has its own home button)
  bHome.onclick = () => go({ name: 'grid', collection: col.id });
  bPrev.onclick = () => go({ name: 'trace', id: neighbour(-1) }, { transition: true });
  bNext.onclick = () => go({ name: 'trace', id: neighbour(1) }, { transition: true });
  // after the reward: the word screen (speech must start inside this tap on iOS)
  nextBtn.onclick = () => {
    if (opts.demo) go({ name: 'trace', id: neighbour(1), demo: true }, { transition: true });
    else if (col.id === 'lettres') go({ name: 'word', id: glyph.id });
    else if (col.id === 'formes') go({ name: 'shape', id: glyph.id });
    else go({ name: 'number', id: glyph.id });
  };
  bRestart.onclick = () => go({ name: 'trace', id: glyph.id, demo: opts.demo });
  bSound.onclick = () => {
    setMuted(!isMuted());
    bSound.innerHTML = ICONS[isMuted() ? 'soundOff' : 'soundOn'];
  };

  const run = new TraceSession(stage, glyph, theme, nextBtn, !!opts.demo);
  return () => {
    run.dispose();
    stage.dispose();
    screen.remove();
  };
}

class TraceSession {
  private scope = new Scope();
  private ctx: ThemeCtx;
  private strokes: SampledPath[];
  private tracers: StrokeTracer[];
  private current = 0;
  private inks: SVGGElement[] = [];
  private guide!: SVGGElement;
  private finger: SVGCircleElement;
  private reward: RewardRun | null = null;
  private counter: Counter | null = null;
  private demoActor: SVGGElement | null = null;
  private demoRunning = false;
  private lastTickRatio = 0;
  private pointerId: number | null = null;
  private finished = false;

  constructor(
    private stage: Stage,
    private glyph: TraceItem,
    private theme: ReturnType<typeof getTheme>,
    private nextBtn: HTMLButtonElement,
    demo: boolean,
  ) {
    this.strokes = glyph.strokes.map((st) => samplePath(st.d));
    const tol = getSettings().tolerance * collectionOf(glyph.id).toleranceScale;
    this.tracers = this.strokes.map((p) => new StrokeTracer(p, defaultTracerOptions(100, tol)));
    this.ctx = {
      stage,
      glyph,
      strokes: this.strokes,
      loop: buildTraceLoop(this.strokes),
      scope: this.scope,
      rand: rng(hash(glyph.id)),
      demo,
    };
    stage.setFit(this.strokes.flatMap((p) => p.pts));
    theme.decor(this.ctx);
    this.drawGhost();
    this.finger = s('circle', { r: 5, fill: '#ffffff', opacity: 0, class: 'finger' });
    stage.layers.guide.appendChild(this.finger);
    this.bindInput();
    this.introLetter().then(() => {
      if (this.scope.dead) return;
      if (demo) void this.playDemoReward();
      else this.beginStroke(0);
    });
  }

  dispose() {
    this.scope.dispose();
  }

  // --- drawing ---------------------------------------------------------------------------------

  private drawGhost() {
    const { ghost, ink } = this.stage.layers;
    for (const p of this.strokes) {
      ghost.appendChild(s('path', { d: p.d, fill: 'none', stroke: this.theme.ghost.edge, 'stroke-width': 17.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    }
    for (const p of this.strokes) {
      ghost.appendChild(s('path', { d: p.d, fill: 'none', stroke: this.theme.ghost.fill, 'stroke-width': 15, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    }
    for (const p of this.strokes) {
      const g = s('g');
      const L = p.length;
      const sh = s('path', { d: p.d, fill: 'none', stroke: 'rgba(40,60,40,0.18)', 'stroke-width': INK_W, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(0.6 0.9)', pathLength: L });
      const main = s('path', { d: p.d, fill: 'none', stroke: this.theme.ink, 'stroke-width': INK_W, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: L });
      for (const el of [sh, main]) {
        el.style.strokeDasharray = `${L} ${L + 1}`;
        el.style.strokeDashoffset = String(L);
      }
      g.append(sh, main);
      ink.appendChild(g);
      this.inks.push(g);
    }
  }

  private setInk(i: number, len: number) {
    const L = this.strokes[i].length;
    for (const el of Array.from(this.inks[i].children) as SVGElement[]) el.style.strokeDashoffset = String(Math.max(0, L - len));
  }

  /** The ghost letter pops in with a soft bounce. */
  private introLetter() {
    const layers = [this.stage.layers.ghost, this.stage.layers.ink];
    return this.scope.tween(0.55, (k) => {
      for (const g of layers) {
        g.setAttribute('transform', `translate(50 50) scale(${(0.6 + 0.4 * k).toFixed(3)}) translate(-50 -50)`);
        if (g === layers[0]) g.setAttribute('opacity', String(Math.min(1, k * 1.5)));
      }
    }, easeOutBack);
  }

  // --- stroke guidance -------------------------------------------------------------------------

  private beginStroke(i: number) {
    this.current = i;
    this.lastTickRatio = 0;
    const p = this.strokes[i];
    this.guide?.remove();
    this.guide = s('g');
    this.stage.layers.guide.insertBefore(this.guide, this.finger);

    // chevrons showing the direction, flowing along the stroke
    const chevs = s('g');
    const n = Math.max(1, Math.floor((p.length - 14) / 7));
    for (let k = 0; k <= n; k++) {
      const sPos = 9 + (k * (p.length - 15)) / Math.max(1, n);
      const q = pointAt(p, sPos);
      const wrap = s('g', { transform: `translate(${q.x} ${q.y}) rotate(${deg(angleAt(p, sPos, 1.5))})` });
      wrap.appendChild(s('path', { d: 'M-1.4 -2 L1 0 L-1.4 2', fill: 'none', stroke: '#ff8a5c', 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'chev', style: `animation-delay:${(k * 0.11).toFixed(2)}s` }));
      wrap.dataset.s = String(sPos);
      chevs.appendChild(wrap);
    }
    this.guide.appendChild(chevs);

    // end target
    const end = pointAt(p, p.length);
    const endRing = s('circle', { cx: end.x, cy: end.y, r: 2.6, fill: 'rgba(255,255,255,0.7)', stroke: '#ffb199', 'stroke-width': 0.8, 'stroke-dasharray': '1.2 1' });
    this.guide.appendChild(endRing);

    // start dot (pulses)
    const st = pointAt(p, this.tracers[i].progress);
    const dot = s('g', { class: 'start-dot', transform: `translate(${st.x} ${st.y})` });
    dot.appendChild(s('circle', { r: 6.5, fill: UI.startDot, opacity: 0.35, class: 'pulse' }));
    dot.appendChild(s('circle', { r: 4.6, fill: UI.startDot, stroke: '#ffffff', 'stroke-width': 1.3 }));
    dot.appendChild(s('circle', { cx: -1.3, cy: -1.4, r: 1.1, fill: '#ffffff', opacity: 0.7 }));
    this.guide.appendChild(dot);
    void this.scope.tween(0.4, (k) => dot.setAttribute('transform', `translate(${st.x} ${st.y}) scale(${Math.max(0.01, k)})`), easeOutBack);

    void this.playDemo(i);
  }

  /** Theme object traces the stroke once to show the gesture. Interrupted by the child's finger. */
  private async playDemo(i: number) {
    const p = this.strokes[i];
    const actor = this.theme.demoActor(this.ctx);
    this.demoActor = actor;
    this.demoRunning = true;
    actor.style.opacity = '0';
    this.stage.layers.actors.appendChild(actor);
    await this.scope.wait(0.35);
    const dur = Math.min(2.2, 0.8 + p.length / 80);
    const trail: number[] = [];
    await this.scope.tween(dur, (k) => {
      if (!this.demoRunning) return;
      const sPos = k * p.length;
      const q = pointAt(p, sPos);
      actor.style.opacity = String(Math.min(1, k * 6, (1 - k) * 6));
      place(actor, q.x, q.y, deg(angleAt(p, sPos, 2)));
      if (trail.length === 0 || sPos - trail[trail.length - 1] > 3) {
        trail.push(sPos);
        this.stage.particles.emit({ x: q.x, y: q.y, maxLife: 0.9, size: 1, sizeEnd: 0.3, color: '#ffffff', alpha: 0.9, shape: 'circle', front: false });
      }
    }, easeInOutSine);
    actor.remove();
    if (this.demoActor === actor) this.demoActor = null;
    this.demoRunning = false;
  }

  private stopDemo() {
    if (!this.demoActor) return;
    const a = this.demoActor;
    this.demoRunning = false;
    this.demoActor = null;
    void this.scope.tween(0.2, (k) => (a.style.opacity = String(1 - k))).then(() => a.remove());
  }

  // --- input -----------------------------------------------------------------------------------

  private bindInput() {
    const el = this.stage.el;
    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      const p = this.stage.toGlyph(e);
      if (this.finished) {
        this.handleRewardTap(p);
        return;
      }
      if (this.pointerId !== null) return;
      const tr = this.tracers[this.current];
      if (!tr) return;
      const ev = tr.down(p);
      if (ev === 'ignored') {
        // gentle hint: the start dot wiggles
        this.guide?.querySelector('.start-dot')?.animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], { duration: 400 });
        return;
      }
      this.pointerId = e.pointerId;
      el.setPointerCapture?.(e.pointerId);
      this.stopDemo();
      this.guide?.querySelector('.start-dot')?.setAttribute('opacity', '0');
      this.finger.setAttribute('opacity', '0.35');
      this.afterMove(ev, p);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerId) return;
      e.preventDefault();
      const tr = this.tracers[this.current];
      const events = (e.getCoalescedEvents?.() ?? []).length ? e.getCoalescedEvents() : [e];
      for (const ce of events) {
        const p = this.stage.toGlyph(ce);
        const ev = tr.move(p);
        this.afterMove(ev, p);
        if (ev === 'complete') break;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerId = null;
      this.tracers[this.current]?.up();
      this.finger.setAttribute('opacity', '0');
      // show the dot where the child stopped, so they know where to resume
      if (!this.finished && !this.tracers[this.current]?.done) {
        const head = this.tracers[this.current].head;
        const dot = this.guide?.querySelector('.start-dot');
        dot?.setAttribute('opacity', '1');
        dot?.setAttribute('transform', `translate(${head.x} ${head.y})`);
      }
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    this.scope.onDispose(() => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    });
  }

  private afterMove(ev: string, p: Pt) {
    const tr = this.tracers[this.current];
    this.finger.setAttribute('cx', String(p.x));
    this.finger.setAttribute('cy', String(p.y));
    this.setInk(this.current, tr.progress);
    // hide passed chevrons
    for (const c of Array.from(this.guide.querySelectorAll<SVGGElement>('g[data-s]'))) {
      if (Number(c.dataset.s) < tr.progress + 2) c.remove();
    }
    if (ev === 'advance') {
      const head = tr.head;
      if (Math.random() < 0.35) this.stage.particles.emit({ x: head.x, y: head.y, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, drag: 3, maxLife: 0.6, size: 1.1, sizeEnd: 0.2, color: Math.random() < 0.5 ? P.yellowLight : '#ffffff', shape: 'star', vrot: 6 });
      if (tr.ratio - this.lastTickRatio > 0.08) {
        this.lastTickRatio = tr.ratio;
        sfx.tick(tr.ratio);
      }
    }
    if (ev === 'complete') this.completeStroke();
  }

  private completeStroke() {
    const i = this.current;
    const p = this.strokes[i];
    this.pointerId = null;
    this.finger.setAttribute('opacity', '0');
    this.setInk(i, p.length);
    this.guide.remove();
    const end = pointAt(p, p.length);
    // end target becomes a star
    const star = s('g');
    star.appendChild(s('path', { d: starD(4.2), fill: P.yellow, stroke: P.orange, 'stroke-width': 0.7, 'stroke-linejoin': 'round' }));
    star.appendChild(s('path', { d: starD(1.6), fill: '#fff6c2', transform: 'translate(-0.8 -0.9)' }));
    this.stage.layers.guide.insertBefore(star, this.finger);
    void this.scope.tween(0.5, (k) => star.setAttribute('transform', `translate(${end.x} ${end.y}) rotate(${(1 - k) * -90}) scale(${Math.max(0.01, k)})`), easeOutBack);
    starBurst(this.stage.particles, end.x, end.y, [P.yellow, P.orange, '#ffffff', P.pink], 20, 42);
    sfx.chime();
    if (i + 1 < this.strokes.length) {
      this.scope.later(0.4, () => this.beginStroke(i + 1));
    } else {
      this.finished = true;
      markDone(collectionOf(this.glyph.id).id, this.glyph.id);
      this.scope.later(0.35, () => void this.playReward(true));
    }
  }

  // --- reward ----------------------------------------------------------------------------------

  private async playDemoReward() {
    // parents' demo: draw the letter instantly (quick fill) then play the reward
    this.finished = true;
    for (let i = 0; i < this.strokes.length; i++) {
      const L = this.strokes[i].length;
      await this.scope.tween(0.18, (k) => this.setInk(i, L * k), easeOutCubic);
    }
    await this.playReward(false);
  }

  private async playReward(withStars: boolean) {
    const stage = this.stage;
    if (withStars) {
      sfx.sparkle();
      // a wave of light runs along the finished letter
      for (const p of this.strokes) {
        for (let k = 0; k < 8; k++) {
          const q = pointAt(p, (p.length * k) / 7);
          this.scope.later(k * 0.04, () => starBurst(stage.particles, q.x, q.y, FESTIVE, 4, 16));
        }
      }
      await this.scope.wait(0.35);
    }
    // stars on stroke ends fade away as the theme takes over
    const guide = stage.layers.guide;
    void this.scope.tween(0.4, (k) => (guide.style.opacity = String(1 - k)));
    await this.theme.transform(this.ctx);
    if (this.scope.dead) return;
    this.reward = this.theme.reward(this.ctx);
    let nextAt = 4.8;
    // digits: after the theme has come to life, count as many things as the digit's value
    const value = this.glyph.value;
    if (value !== undefined) {
      const startAt = 3.2;
      this.scope.later(startAt, () => (this.counter = startCounting(this.ctx, value, this.theme.id)));
      nextAt = Math.max(nextAt, startAt + (value === 0 ? 4.6 : value * 1.15 + 1));
    }
    this.scope.later(nextAt, () => {
      this.nextBtn.classList.remove('hidden');
    });
  }

  private handleRewardTap(p: Pt) {
    if (this.counter?.tap(p)) return;
    if (this.reward?.tap(p)) return;
    for (const t of this.stage.tappables) {
      if (Math.hypot(t.x - p.x, t.y - p.y) < t.r) {
        t.tap();
        sfx.pop(0.7 + Math.random() * 0.3);
        return;
      }
    }
    // always some feedback: a few sparkles where the finger touched
    starBurst(this.stage.particles, p.x, p.y, [P.white, P.yellowLight], 6, 16);
  }
}

function starD(r: number) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(2)} ${(Math.sin(a) * rr).toFixed(2)}`;
  }
  return d + 'Z';
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
