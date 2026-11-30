/**
 * Side / front-view illustrations for the word screen, for words whose reward character is hard to
 * recognise from above. Everything else reuses the theme's own character (demoActor), enlarged.
 * Drawn in a box of about 40 × 40 units centred on (0, 0), shared palette, no outlines.
 */
import { P } from '../theme';
import { s } from '../fx/svg';
import type { ThemeId } from '../themes/types';

const pics: Partial<Record<ThemeId, () => SVGGElement>> = {
  train() {
    const g = s('g');
    for (const x of [-12, -3, 8]) g.appendChild(s('circle', { cx: x, cy: 10, r: 4, fill: P.ink }));
    for (const x of [-12, -3, 8]) g.appendChild(s('circle', { cx: x, cy: 10, r: 1.6, fill: P.steelLight }));
    g.appendChild(s('rect', { x: -17, y: -4, width: 34, height: 12, rx: 2, fill: P.red }));
    g.appendChild(s('rect', { x: -17, y: -16, width: 13, height: 14, rx: 2, fill: P.blue }));
    g.appendChild(s('rect', { x: -14, y: -13, width: 7, height: 6, rx: 1, fill: '#bfe9fb' }));
    g.appendChild(s('rect', { x: -19, y: -19, width: 17, height: 3.5, rx: 1.5, fill: P.blueDark }));
    g.appendChild(s('rect', { x: 6, y: -14, width: 5, height: 10, rx: 1, fill: P.ink }));
    g.appendChild(s('rect', { x: 4.5, y: -16, width: 8, height: 3, rx: 1, fill: P.ink }));
    g.appendChild(s('circle', { cx: 0, cy: -6, r: 2.4, fill: P.yellow }));
    g.appendChild(s('path', { d: 'M17 0 L22 8 L17 8 Z', fill: P.yellow }));
    for (const [x, y, r] of [
      [10, -21, 3],
      [14, -25, 4],
      [19, -29, 5],
    ])
      g.appendChild(s('circle', { cx: x, cy: y, r, fill: P.white, opacity: 0.9 }));
    return g;
  },
  quilles() {
    const g = s('g');
    const pin = (x: number, y: number, k: number) => {
      const p = s('g', { transform: `translate(${x} ${y}) scale(${k})` });
      p.appendChild(s('path', { d: 'M0 -16 C3 -16 3.4 -12 2.2 -9 C1.6 -7 4.6 -3 4.6 3 C4.6 9 2.6 12 0 12 C-2.6 12 -4.6 9 -4.6 3 C-4.6 -3 -1.6 -7 -2.2 -9 C-3.4 -12 -3 -16 0 -16 Z', fill: P.white }));
      p.appendChild(s('rect', { x: -2.6, y: -8.5, width: 5.2, height: 1.4, fill: P.red }));
      p.appendChild(s('rect', { x: -2.9, y: -6.4, width: 5.8, height: 1.4, fill: P.red }));
      p.appendChild(s('ellipse', { cx: -1.6, cy: 2, rx: 1, ry: 4, fill: P.steelLight, opacity: 0.6 }));
      return p;
    };
    g.appendChild(pin(-10, 2, 0.9));
    g.appendChild(pin(10, 2, 0.9));
    g.appendChild(pin(0, -2, 1.05));
    g.appendChild(s('circle', { cx: -14, cy: 12, r: 7, fill: P.purple }));
    for (const [x, y] of [
      [-15, 9],
      [-12, 10],
      [-14, 13],
    ])
      g.appendChild(s('circle', { cx: x, cy: y, r: 0.9, fill: P.nightDeep }));
    return g;
  },
  robot() {
    const g = s('g');
    g.appendChild(s('rect', { x: -10, y: 2, width: 20, height: 15, rx: 3, fill: P.steelLight }));
    g.appendChild(s('rect', { x: -5, y: 6, width: 10, height: 6, rx: 1.5, fill: P.blue }));
    for (const x of [-16, 12]) g.appendChild(s('rect', { x, y: 4, width: 4, height: 10, rx: 2, fill: P.steel }));
    g.appendChild(s('rect', { x: -9, y: -14, width: 18, height: 14, rx: 4, fill: P.white }));
    g.appendChild(s('rect', { x: -7, y: -11, width: 14, height: 8, rx: 3, fill: P.nightDeep }));
    for (const x of [-3.5, 3.5]) g.appendChild(s('circle', { cx: x, cy: -7, r: 2, fill: P.teal }));
    g.appendChild(s('path', { d: 'M-3 -2.5 Q0 0 3 -2.5', fill: 'none', stroke: P.steel, 'stroke-width': 1, 'stroke-linecap': 'round' }));
    g.appendChild(s('rect', { x: -0.6, y: -19, width: 1.2, height: 5, fill: P.steel }));
    g.appendChild(s('circle', { cy: -20, r: 2, fill: P.red }));
    for (const x of [-7, 3]) g.appendChild(s('rect', { x, y: 17, width: 4, height: 4, rx: 1, fill: P.ink }));
    return g;
  },
  igloo() {
    const g = s('g');
    g.appendChild(s('path', { d: 'M-18 10 A18 18 0 0 1 18 10 Z', fill: P.white }));
    for (const y of [4, -2, -8]) g.appendChild(s('path', { d: `M${-Math.sqrt(324 - (10 - y) ** 2) + 0.5} ${y} H${Math.sqrt(324 - (10 - y) ** 2) - 0.5}`, stroke: P.iceDark, 'stroke-width': 0.7 }));
    for (const [x, y] of [
      [-10, 7],
      [2, 7],
      [-4, 1],
      [8, 1],
      [-8, -5],
      [4, -5],
    ])
      g.appendChild(s('path', { d: `M${x} ${y} v3`, stroke: P.iceDark, 'stroke-width': 0.7 }));
    g.appendChild(s('path', { d: 'M4 10 V3 A5 5 0 0 1 14 3 V10 Z', fill: P.iceDark }));
    g.appendChild(s('path', { d: 'M6 10 V4 A3 3 0 0 1 12 4 V10 Z', fill: '#26304d' }));
    g.appendChild(s('ellipse', { cy: 11, rx: 22, ry: 2.5, fill: P.iceBlue, opacity: 0.6 }));
    // a penguin friend
    const p = s('g', { transform: 'translate(-16 4)' });
    p.appendChild(s('ellipse', { rx: 4, ry: 6, fill: P.ink }));
    p.appendChild(s('ellipse', { cy: 1, rx: 2.8, ry: 4.6, fill: P.white }));
    for (const x of [-1.2, 1.2]) p.appendChild(s('circle', { cx: x, cy: -3, r: 0.6, fill: P.ink }));
    p.appendChild(s('path', { d: 'M-1 -1.6 L1 -1.6 L0 0 Z', fill: P.orange }));
    for (const x of [-1.6, 1.6]) p.appendChild(s('ellipse', { cx: x, cy: 6, rx: 1.4, ry: 0.6, fill: P.orange }));
    g.appendChild(p);
    return g;
  },
  neige() {
    const g = s('g');
    g.appendChild(s('circle', { cy: 10, r: 10, fill: P.white }));
    g.appendChild(s('circle', { cy: -6, r: 7, fill: P.white }));
    g.appendChild(s('rect', { x: -6, y: -1, width: 12, height: 3, rx: 1.5, fill: P.red }));
    g.appendChild(s('rect', { x: 2, y: 0, width: 3, height: 8, rx: 1.5, fill: P.red }));
    for (const x of [-2.4, 2.4]) g.appendChild(s('circle', { cx: x, cy: -8, r: 0.9, fill: P.ink }));
    g.appendChild(s('path', { d: 'M0 -6 L6 -5 L0 -4 Z', fill: P.orange }));
    for (const y of [6, 10, 14]) g.appendChild(s('circle', { cy: y, r: 1, fill: P.ink }));
    g.appendChild(s('rect', { x: -6, y: -13, width: 12, height: 2, rx: 1, fill: P.ink }));
    g.appendChild(s('rect', { x: -4, y: -20, width: 8, height: 8, rx: 1, fill: P.ink }));
    for (const [x, y] of [
      [-16, -14],
      [15, -10],
      [-14, 4],
      [17, 8],
      [12, -20],
    ])
      g.appendChild(s('circle', { cx: x, cy: y, r: 1.2, fill: P.iceBlue }));
    return g;
  },
  jungle() {
    const g = s('g');
    // a monkey hanging from a liana, front view
    g.appendChild(s('path', { d: 'M-22 -20 Q0 -10 22 -20', fill: 'none', stroke: '#7a5236', 'stroke-width': 2 }));
    g.appendChild(s('path', { d: 'M-4 -14 L-6 -4 M4 -14 L6 -4', stroke: '#9a6a4a', 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    g.appendChild(s('path', { d: 'M6 12 C14 14 16 4 12 2', fill: 'none', stroke: '#9a6a4a', 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
    g.appendChild(s('ellipse', { cy: 8, rx: 7, ry: 8, fill: '#9a6a4a' }));
    g.appendChild(s('ellipse', { cy: 9, rx: 4.4, ry: 5.4, fill: '#e6c193' }));
    for (const x of [-8, 8]) g.appendChild(s('circle', { cx: x, cy: -3, r: 3, fill: '#e6c193' }));
    g.appendChild(s('circle', { cy: -3, r: 7, fill: '#9a6a4a' }));
    g.appendChild(s('ellipse', { cy: -1.6, rx: 5, ry: 4.4, fill: '#e6c193' }));
    for (const x of [-2, 2]) g.appendChild(s('circle', { cx: x, cy: -3, r: 0.9, fill: P.ink }));
    g.appendChild(s('path', { d: 'M-2 0.6 Q0 2.2 2 0.6', fill: 'none', stroke: P.ink, 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
    for (const [x, r] of [
      [-16, 0],
      [16, 180],
    ])
      g.appendChild(s('path', { d: 'M0 0 Q4 -3 8 0 Q4 3 0 0 Z', fill: P.leaf, transform: `translate(${x} -16) rotate(${r})` }));
    return g;
  },
zebre() {
    const g = s('g');
    for (const x of [-10, -6, 7, 11]) {
      g.appendChild(s('rect', { x: x - 1.2, y: 2, width: 2.4, height: 14, rx: 1.2, fill: P.white }));
      for (const y of [6, 10]) g.appendChild(s('rect', { x: x - 1.2, y, width: 2.4, height: 1.4, fill: P.ink }));
      g.appendChild(s('rect', { x: x - 1.4, y: 14, width: 2.8, height: 2.4, rx: 0.6, fill: P.ink }));
    }
    g.appendChild(s('path', { d: 'M-15 -2 Q-21 4 -19 10', fill: 'none', stroke: P.white, 'stroke-width': 1.2, 'stroke-linecap': 'round' }));
    g.appendChild(s('ellipse', { cx: -19, cy: 10.5, rx: 1.4, ry: 2.2, fill: P.ink }));
    g.appendChild(s('ellipse', { cy: 0, rx: 15, ry: 8, fill: P.white }));
    for (let k = -4; k <= 3; k++) g.appendChild(s('path', { d: `M${k * 3.4} -7.6 Q${k * 3.4 + 2} 0 ${k * 3.4} 7.6`, fill: 'none', stroke: P.ink, 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
    g.appendChild(s('path', { d: 'M10 -4 L16 -16 L22 -14 L18 -2 Z', fill: P.white }));
    for (const y of [-12, -8.5, -5]) g.appendChild(s('path', { d: `M${13 + (y + 12) * -0.3} ${y} l6 1`, stroke: P.ink, 'stroke-width': 1.1, 'stroke-linecap': 'round' }));
    g.appendChild(s('ellipse', { cx: 21, cy: -14, rx: 6, ry: 4, fill: P.white, transform: 'rotate(20 21 -14)' }));
    g.appendChild(s('ellipse', { cx: 25.5, cy: -12.4, rx: 2.4, ry: 2.6, fill: P.ink }));
    g.appendChild(s('circle', { cx: 20, cy: -15.5, r: 0.9, fill: P.ink }));
    g.appendChild(s('path', { d: 'M15 -18 L16 -22 L18 -18 Z', fill: P.white }));
    g.appendChild(s('path', { d: 'M11 -17 Q12 -21 16 -19', fill: 'none', stroke: P.ink, 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
    return g;
  },
  serpent() {
    const g = s('g');
    g.appendChild(s('ellipse', { cy: 12, rx: 15, ry: 5, fill: '#4fae5e' }));
    g.appendChild(s('ellipse', { cy: 6, rx: 11, ry: 4.5, fill: '#5cc46a' }));
    g.appendChild(s('ellipse', { cy: 1, rx: 7.5, ry: 4, fill: '#4fae5e' }));
    for (const [x, y] of [
      [-8, 12],
      [0, 13.5],
      [8, 12],
      [-5, 6.5],
      [4, 6.5],
      [0, 1],
    ])
      g.appendChild(s('ellipse', { cx: x, cy: y, rx: 1.4, ry: 0.9, fill: P.yellow }));
    g.appendChild(s('path', { d: 'M3 0 Q8 -8 4 -14', fill: 'none', stroke: '#5cc46a', 'stroke-width': 5, 'stroke-linecap': 'round' }));
    g.appendChild(s('ellipse', { cx: 6, cy: -16, rx: 6, ry: 4.4, fill: '#5cc46a' }));
    for (const x of [4, 8]) {
      g.appendChild(s('circle', { cx: x, cy: -17.5, r: 1.6, fill: P.white }));
      g.appendChild(s('circle', { cx: x + 0.4, cy: -17.3, r: 0.8, fill: P.ink }));
    }
    g.appendChild(s('path', { d: 'M3 -13.5 Q6 -12 9 -13.5', fill: 'none', stroke: P.ink, 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
    g.appendChild(s('path', { d: 'M11.5 -15 L15 -15 M15 -15 L16 -16 M15 -15 L16 -14', stroke: P.red, 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
    return g;
  },
  escargot() {
    const g = s('g');
    g.appendChild(s('path', { d: 'M-18 12 Q-18 6 -10 6 L12 6 Q18 6 18 0 L18 -6', fill: 'none', stroke: '#f6d98a', 'stroke-width': 6, 'stroke-linecap': 'round' }));
    for (const x of [15, 20]) {
      g.appendChild(s('path', { d: `M17 -4 L${x} -13`, stroke: '#e7c26c', 'stroke-width': 1, 'stroke-linecap': 'round' }));
      g.appendChild(s('circle', { cx: x, cy: -13.5, r: 1.4, fill: P.white }));
      g.appendChild(s('circle', { cx: x + 0.3, cy: -13.5, r: 0.7, fill: P.ink }));
    }
    g.appendChild(s('circle', { cx: -2, cy: -4, r: 11, fill: P.orange }));
    g.appendChild(s('path', { d: 'M-2 -4 m1.4 0 a1.4 1.4 0 1 1 -2.8 0 a3.4 3.4 0 1 1 6.8 0 a5.6 5.6 0 1 1 -11.2 0 a8 8 0 1 1 16 0', fill: 'none', stroke: P.redDark, 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
    g.appendChild(s('ellipse', { cx: -6, cy: -10, rx: 3, ry: 1.6, fill: P.white, opacity: 0.45 }));
    g.appendChild(s('path', { d: 'M15 0 Q17 2 19 0', fill: 'none', stroke: P.ink, 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
    return g;
  },
  dinosaure() {
    const g = s('g');
    for (const x of [-8, -2, 6, 12]) g.appendChild(s('rect', { x: x - 2, y: 4, width: 4.4, height: 11, rx: 2, fill: '#26a07c' }));
    g.appendChild(s('path', { d: 'M-12 0 Q-24 2 -28 10 Q-20 6 -10 6 Z', fill: P.teal }));
    g.appendChild(s('ellipse', { cx: 2, cy: 0, rx: 15, ry: 9, fill: P.teal }));
    g.appendChild(s('ellipse', { cx: 2, cy: 4, rx: 11, ry: 4.5, fill: '#9fe0c4', opacity: 0.8 }));
    g.appendChild(s('path', { d: 'M12 -4 Q18 -16 22 -18', fill: 'none', stroke: P.teal, 'stroke-width': 6, 'stroke-linecap': 'round' }));
    g.appendChild(s('ellipse', { cx: 24, cy: -19, rx: 5.4, ry: 3.8, fill: P.teal }));
    g.appendChild(s('circle', { cx: 24, cy: -20.5, r: 1.3, fill: P.white }));
    g.appendChild(s('circle', { cx: 24.4, cy: -20.4, r: 0.65, fill: P.ink }));
    g.appendChild(s('path', { d: 'M24 -17.2 Q26.5 -16 29 -17.6', fill: 'none', stroke: P.ink, 'stroke-width': 0.6, 'stroke-linecap': 'round' }));
    for (const [x, y] of [
      [-10, -7],
      [-4, -9.5],
      [2, -10],
      [8, -9],
    ])
      g.appendChild(s('path', { d: `M${x - 2.6} ${y + 2} L${x} ${y - 3} L${x + 2.6} ${y + 2} Z`, fill: P.orange }));
    for (const [x, y] of [
      [-4, -2],
      [5, 1],
      [10, -4],
    ])
      g.appendChild(s('circle', { cx: x, cy: y, r: 1.4, fill: P.yellowLight, opacity: 0.8 }));
    return g;
  },
  lapin() {
    const g = s('g');
    g.appendChild(s('circle', { cx: -12, cy: 4, r: 3.4, fill: P.white }));
    g.appendChild(s('ellipse', { cx: -2, cy: 6, rx: 11, ry: 8, fill: P.white }));
    g.appendChild(s('ellipse', { cx: -6, cy: 12.5, rx: 6, ry: 2.4, fill: '#ece8f4' }));
    g.appendChild(s('ellipse', { cx: 6, cy: 13, rx: 2.4, ry: 1.6, fill: '#ece8f4' }));
    g.appendChild(s('circle', { cx: 8, cy: -3, r: 7, fill: P.white }));
    for (const [x, r] of [
      [5, -12],
      [10, 8],
    ]) {
      g.appendChild(s('ellipse', { cx: x, cy: -15, rx: 2.6, ry: 8, fill: P.white, transform: `rotate(${r} ${x} -9)` }));
      g.appendChild(s('ellipse', { cx: x, cy: -15, rx: 1.3, ry: 6, fill: P.pink, transform: `rotate(${r} ${x} -9)` }));
    }
    g.appendChild(s('circle', { cx: 11, cy: -4, r: 1.2, fill: P.ink }));
    g.appendChild(s('ellipse', { cx: 14.6, cy: -1.6, rx: 1, ry: 0.8, fill: P.pink }));
    g.appendChild(s('path', { d: 'M14 -0.5 L18 -1.5 M14 0 L18 0.8', stroke: P.steel, 'stroke-width': 0.4 }));
    // a carrot
    g.appendChild(s('path', { d: 'M14 8 L24 4 L15 12 Z', fill: P.orange }));
    g.appendChild(s('path', { d: 'M24 4 l3 -3 M24 4 l4 0 M24 4 l2 -4', stroke: P.leaf, 'stroke-width': 1, 'stroke-linecap': 'round' }));
    return g;
  },
  bateau() {
    const g = s('g');
    g.appendChild(s('path', { d: 'M-22 6 L22 6 L16 16 L-16 16 Z', fill: P.red }));
    g.appendChild(s('rect', { x: -19, y: 9, width: 38, height: 2, fill: P.white }));
    g.appendChild(s('rect', { x: -0.8, y: -22, width: 1.6, height: 28, fill: P.woodDark }));
    g.appendChild(s('path', { d: 'M1 -21 L1 3 L18 3 Z', fill: P.cream }));
    g.appendChild(s('path', { d: 'M-1 -18 L-1 3 L-14 3 Z', fill: P.white }));
    g.appendChild(s('path', { d: 'M0.8 -22 L8 -20 L0.8 -18 Z', fill: P.yellow }));
    g.appendChild(s('path', { d: 'M-26 19 q4 -3 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0', fill: 'none', stroke: P.water, 'stroke-width': 2, 'stroke-linecap': 'round' }));
    return g;
  },
  voiture() {
    const g = s('g');
    g.appendChild(s('path', { d: 'M-22 8 L-22 0 Q-22 -3 -18 -4 L-12 -5 L-6 -13 Q-4 -15 0 -15 L10 -15 Q13 -15 15 -12 L19 -5 Q24 -4 24 0 L24 8 Z', fill: P.red }));
    g.appendChild(s('path', { d: 'M-4 -12 L0 -12 L0 -5 L-9 -5 Z M3 -12 L10 -12 Q12 -12 13 -10 L16 -5 L3 -5 Z', fill: '#bfe9fb' }));
    g.appendChild(s('rect', { x: -22, y: 2, width: 46, height: 2, fill: P.white, opacity: 0.4 }));
    for (const x of [-12, 13]) {
      g.appendChild(s('circle', { cx: x, cy: 9, r: 5.4, fill: P.ink }));
      g.appendChild(s('circle', { cx: x, cy: 9, r: 2.4, fill: P.steelLight }));
    }
    g.appendChild(s('circle', { cx: 22, cy: -1, r: 1.4, fill: P.yellowLight }));
    return g;
  },
  camion() {
    const g = s('g');
    for (const x of [-14, -6, 14]) {
      g.appendChild(s('circle', { cx: x, cy: 11, r: 4.6, fill: P.ink }));
      g.appendChild(s('circle', { cx: x, cy: 11, r: 2, fill: P.steelLight }));
    }
    g.appendChild(s('path', { d: 'M-22 6 L-22 -8 L4 -8 L8 6 Z', fill: P.orange }));
    for (const [x, y, r] of [
      [-16, -10, 3],
      [-10, -12, 3.6],
      [-4, -10, 3],
      [-12, -7, 2.4],
    ])
      g.appendChild(s('circle', { cx: x, cy: y, r, fill: P.rock }));
    g.appendChild(s('path', { d: 'M8 6 L8 -10 L16 -10 Q20 -10 21 -6 L23 0 L23 6 Z', fill: P.yellow }));
    g.appendChild(s('path', { d: 'M11 -8 L16 -8 Q18 -8 19 -5 L20 -2 L11 -2 Z', fill: '#bfe9fb' }));
    g.appendChild(s('rect', { x: -22, y: 5, width: 45, height: 3, fill: P.ink }));
    g.appendChild(s('rect', { x: 11, y: -13, width: 3, height: 3, rx: 1, fill: P.orange }));
    return g;
  },
  moto() {
    const g = s('g');
    for (const x of [-14, 14]) {
      g.appendChild(s('circle', { cx: x, cy: 10, r: 7, fill: P.ink }));
      g.appendChild(s('circle', { cx: x, cy: 10, r: 3, fill: P.steelLight }));
    }
    g.appendChild(s('path', { d: 'M-14 10 L-4 2 L8 2 L14 10', fill: 'none', stroke: P.steel, 'stroke-width': 1.6 }));
    g.appendChild(s('path', { d: 'M-10 0 Q-6 -6 4 -6 L14 -4 L10 2 L-6 4 Z', fill: P.red }));
    g.appendChild(s('path', { d: 'M10 -5 L16 -12', stroke: P.ink, 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
    g.appendChild(s('path', { d: 'M-4 -6 L0 -16 L6 -16 L8 -8 Z', fill: P.blue }));
    g.appendChild(s('circle', { cx: 4, cy: -20, r: 5, fill: P.yellow }));
    g.appendChild(s('path', { d: 'M6 -22 L9.4 -20 L9 -17 L5 -17 Z', fill: P.ink }));
    g.appendChild(s('path', { d: 'M4 -12 L12 -10', stroke: P.blue, 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    return g;
  },


  xylophone() {
    const g = s('g');
    g.appendChild(s('path', { d: 'M-22 -6 L20 -12 M-22 10 L20 6', stroke: P.woodDark, 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    const cols = [P.red, P.orange, P.yellow, P.teal, P.blue, P.purple, P.pink];
    cols.forEach((c, k) => {
      const x = -19 + k * 6;
      const h = 22 - k * 1.6;
      g.appendChild(s('rect', { x: x - 2.4, y: 2 - h / 2 - k * 0.8, width: 4.8, height: h, rx: 1.2, fill: c }));
      g.appendChild(s('rect', { x: x - 1.6, y: 3 - h / 2 - k * 0.8, width: 1.2, height: h - 2, rx: 0.6, fill: P.white, opacity: 0.45 }));
    });
    for (const [x, y, r, c] of [
      [10, -22, 30, P.red],
      [20, -18, 60, P.blue],
    ] as const) {
      const m = s('g', { transform: `translate(${x} ${y}) rotate(${r})` });
      m.appendChild(s('rect', { x: -0.6, y: 0, width: 1.2, height: 14, rx: 0.6, fill: P.wood }));
      m.appendChild(s('circle', { r: 2.6, fill: c }));
      g.appendChild(m);
    }
    for (const [x, y] of [
      [-18, -20],
      [-8, -24],
    ])
      g.appendChild(s('path', { d: `M${x} ${y} m0 4 a1.6 1.2 -20 1 1 0.1 0 M${x + 1.5} ${y + 3.6} V${y - 2} q2 0.6 2 2.4`, fill: P.purple, stroke: P.purple, 'stroke-width': 0.6 }));
    return g;
  },
  wagonnet() {
    const g = s('g');
    g.appendChild(s('rect', { x: -26, y: 13, width: 52, height: 1.4, fill: P.steel }));
    for (let x = -24; x < 26; x += 6) g.appendChild(s('rect', { x, y: 14.4, width: 3, height: 2, fill: P.wood }));
    for (const x of [-10, 10]) {
      g.appendChild(s('circle', { cx: x, cy: 9, r: 4.4, fill: P.ink }));
      g.appendChild(s('circle', { cx: x, cy: 9, r: 1.8, fill: P.steelLight }));
    }
    g.appendChild(s('path', { d: 'M-18 -6 L18 -6 L14 8 L-14 8 Z', fill: '#6b5a4c' }));
    g.appendChild(s('rect', { x: -18.5, y: -7.5, width: 37, height: 3, rx: 1, fill: P.steel }));
    for (const x of [-9, 0, 9]) g.appendChild(s('rect', { x: x - 0.6, y: -4.5, width: 1.2, height: 12, fill: '#5a4a3e' }));
    for (const [x, y, r, c] of [
      [-10, -9, 3.4, P.yellow],
      [-3, -11, 3.8, P.yellow],
      [5, -10, 3.4, P.yellow],
      [11, -8.5, 2.8, P.purple],
      [0, -7, 2.4, P.teal],
      [-14, -7.5, 2.2, P.pink],
    ] as const) {
      g.appendChild(s('circle', { cx: x, cy: y, r, fill: c }));
      g.appendChild(s('circle', { cx: x - r * 0.3, cy: y - r * 0.3, r: r * 0.3, fill: P.white, opacity: 0.7 }));
    }
    for (const [x, y] of [
      [-6, -18],
      [8, -17],
    ])
      g.appendChild(s('path', { d: `M${x} ${y - 2} L${x + 0.6} ${y - 0.6} L${x + 2} ${y} L${x + 0.6} ${y + 0.6} L${x} ${y + 2} L${x - 0.6} ${y + 0.6} L${x - 2} ${y} L${x - 0.6} ${y - 0.6} Z`, fill: P.yellowLight }));
    return g;
  },
  helicoptere() {
    const g = s('g');
    g.appendChild(s('rect', { x: -24, y: -15, width: 40, height: 1.6, rx: 0.8, fill: P.ink }));
    g.appendChild(s('rect', { x: -2, y: -14, width: 3, height: 4, fill: P.steel }));
    g.appendChild(s('path', { d: 'M-6 -10 Q8 -12 12 0 Q12 8 2 8 L-8 8 Q-12 8 -12 2 L-12 -2 Q-12 -10 -6 -10 Z', fill: P.red }));
    g.appendChild(s('path', { d: 'M2 -8 Q9 -8 11 0 L2 0 Z', fill: '#bfe9fb' }));
    g.appendChild(s('path', { d: 'M-11 -2 L-28 -4 L-28 1 L-11 4 Z', fill: P.red }));
    g.appendChild(s('path', { d: 'M-28 -4 L-30 -10 L-25 -4 Z', fill: P.redDark }));
    g.appendChild(s('circle', { cx: -28, cy: -1, r: 3.4, fill: 'none', stroke: P.ink, 'stroke-width': 0.8 }));
    g.appendChild(s('rect', { x: -6, y: -4, width: 5, height: 5, fill: P.white }));
    g.appendChild(s('path', { d: 'M-3.5 -3 V0 M-5 -1.5 H-2', stroke: P.red, 'stroke-width': 1.2 }));
    g.appendChild(s('path', { d: 'M-8 8 L-9 13 M6 8 L7 13 M-14 13 H12', stroke: P.ink, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
    return g;
  },

  otarie() {
    const g = s('g');
    g.appendChild(s('ellipse', { cy: 16, rx: 20, ry: 3, fill: P.water, opacity: 0.6 }));
    g.appendChild(s('path', { d: 'M-16 14 Q-20 10 -22 13 Q-20 16 -14 16 Z', fill: '#6e4f3d' }));
    g.appendChild(s('path', { d: 'M-14 15 Q-12 2 0 -2 Q8 -6 8 -14 L14 -14 Q16 2 6 10 Q0 16 -14 15 Z', fill: '#8f6a52' }));
    g.appendChild(s('path', { d: 'M-2 6 Q4 8 8 14 L2 15 Z', fill: '#6e4f3d' }));
    g.appendChild(s('ellipse', { cx: 11, cy: -16, rx: 5.4, ry: 4.4, fill: '#8f6a52' }));
    g.appendChild(s('ellipse', { cx: 16, cy: -15, rx: 2.4, ry: 1.8, fill: '#7a5a46' }));
    g.appendChild(s('circle', { cx: 18, cy: -15.5, r: 0.8, fill: P.ink }));
    g.appendChild(s('circle', { cx: 11.5, cy: -18, r: 0.9, fill: P.ink }));
    for (const dy of [-1, 0.5]) g.appendChild(s('path', { d: `M16 ${-14.5 + dy} l4 ${dy * 1.2}`, stroke: P.cream, 'stroke-width': 0.3 }));
    g.appendChild(s('circle', { cx: 17, cy: -24, r: 4, fill: P.white }));
    for (let k = 0; k < 3; k++) g.appendChild(s('path', { d: `M17 -24 L${17 + Math.cos(k * 2.09) * 4} ${-24 + Math.sin(k * 2.09) * 4} A4 4 0 0 1 ${17 + Math.cos(k * 2.09 + 1.05) * 4} ${-24 + Math.sin(k * 2.09 + 1.05) * 4} Z`, fill: [P.red, P.yellow, P.blue][k] }));
    return g;
  },
};

export const customPicture = (id: ThemeId) => pics[id]?.();
