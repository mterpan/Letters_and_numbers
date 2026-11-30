/**
 * Full-screen "wave" transition between letters (< 1.5 s): a wavy curtain in the colour of the next
 * letter sweeps across with bubbles, the screen is swapped while it is covered, then it sweeps away.
 */
import { sfx } from '../audio';
import { reducedMotion } from '../fx/anim';

export function waveTransition(color: string, swap: () => void, glyphSvg = ''): Promise<void> {
  return new Promise((resolve) => {
    if (reducedMotion()) {
      swap();
      return resolve();
    }
    const el = document.createElement('div');
    el.className = 'wave-overlay';
    el.style.setProperty('--wave', color);
    el.innerHTML = `
      <svg class="wave-shape" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M20 0 Q8 12 20 25 T20 50 T20 75 T20 100 L200 100 L200 0 Z" />
        <path class="wave-light" d="M30 0 Q18 12 30 25 T30 50 T30 75 T30 100 L40 100 Q28 88 40 75 T40 50 T40 25 T40 0 Z" />
      </svg>
      <div class="wave-bubbles">${Array.from({ length: 10 }, (_, i) => `<span style="--i:${i};--x:${(i * 37) % 100}%;--s:${12 + ((i * 13) % 26)}px"></span>`).join('')}</div>
      <div class="wave-glyph">${glyphSvg}</div>`;
    document.body.appendChild(el);
    sfx.whoosh();
    const inAnim = el.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(-12%)' }], { duration: 520, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
    inAnim.onfinish = () => {
      swap();
      el.classList.add('covered');
      setTimeout(() => {
        const out = el.animate([{ transform: 'translateX(-12%)' }, { transform: 'translateX(-120%)' }], { duration: 560, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
        out.onfinish = () => {
          el.remove();
          resolve();
        };
      }, 220);
    };
  });
}
