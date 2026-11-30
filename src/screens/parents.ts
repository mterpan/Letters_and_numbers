import { GLYPHS } from '../letters';
import { getSettings, saveSettings, resetAll } from '../storage';
import { implementedThemes } from '../themes';
import { glyphIcon } from './home';
import { go } from '../router';

const THEME_NAMES: Record<string, string> = { train: 'Train', road: 'Route', river: 'Rivière', flowers: 'Fleurs', space: 'Espace' };

/** Grown-ups' area: reward demo, tracing tolerance, progress reset, credits. */
export function parentsScreen(root: HTMLElement) {
  const screen = document.createElement('div');
  screen.className = 'screen parents-screen';
  const settings = getSettings();
  const themes = implementedThemes();

  const demoRows = themes
    .map((t) => {
      const letters = GLYPHS.filter((g) => g.theme === t);
      return `<div class="demo-row"><span class="demo-theme">${THEME_NAMES[t] ?? t}</span>${letters
        .map((g) => `<button class="demo-letter" data-id="${g.id}" aria-label="${g.char}">${glyphIcon(g.id, '#3d3a5c', 12)}</button>`)
        .join('')}</div>`;
    })
    .join('');

  screen.innerHTML = `
    <div class="parents-card">
      <h1>Espace parents</h1>
      <section>
        <h2>Démo des récompenses</h2>
        <p class="hint">Joue directement l’animation de récompense d’une lettre, sans tracer.</p>
        ${demoRows}
      </section>
      <section>
        <h2>Tolérance du tracé</h2>
        <p class="hint">Distance autorisée entre le doigt et la lettre.</p>
        <div class="tol"><span>Précis</span><input type="range" min="0.05" max="0.15" step="0.01" value="${settings.tolerance}"><span>Facile</span></div>
        <p class="hint tol-value"></p>
      </section>
      <section>
        <h2>Progression</h2>
        <button class="danger reset">Réinitialiser les étoiles</button>
      </section>
      <section>
        <h2>Crédits</h2>
        <p class="hint">Illustrations, animations et sons créés pour cette application (SVG et Web Audio, aucun fichier tiers pour l’instant). Détails dans ASSETS.md du dépôt.</p>
      </section>
      <button class="close">Fermer</button>
    </div>`;

  const range = screen.querySelector<HTMLInputElement>('input[type=range]')!;
  const tolValue = screen.querySelector<HTMLElement>('.tol-value')!;
  const showTol = () => (tolValue.textContent = `${Math.round(Number(range.value) * 100)} % de la taille de la lettre`);
  showTol();
  range.oninput = () => {
    saveSettings({ ...settings, tolerance: Number(range.value) });
    showTol();
  };
  screen.querySelector<HTMLButtonElement>('.reset')!.onclick = () => {
    if (confirm('Effacer toutes les étoiles gagnées ?')) resetAll();
  };
  screen.querySelector<HTMLButtonElement>('.close')!.onclick = () => go({ name: 'home' });
  screen.querySelectorAll<HTMLButtonElement>('.demo-letter').forEach((b) => (b.onclick = () => go({ name: 'trace', id: b.dataset.id!, demo: true })));
  root.appendChild(screen);
  return () => screen.remove();
}
