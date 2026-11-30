import { GLYPHS } from '../letters';
import { getSettings, saveSettings, resetAll } from '../storage';
import { implementedThemes } from '../themes';
import { glyphIcon } from './home';
import { go } from '../router';
import { say, voiceInfo } from '../speech';

/** Grown-ups' area: reward demo, tracing tolerance, progress reset, credits. */
export function parentsScreen(root: HTMLElement) {
  const screen = document.createElement('div');
  screen.className = 'screen parents-screen';
  const settings = getSettings();
  const done = new Set(implementedThemes());
  const demoRows = `<div class="demo-row">${GLYPHS.map(
    (g) =>
      `<button class="demo-letter" data-id="${g.id}" aria-label="${g.char}">${glyphIcon(g.id, '#3d3a5c', 12)}<span>${g.word.word}${done.has(g.theme) ? '' : ' *'}</span></button>`,
  ).join('')}</div><p class="hint">* thème pas encore fait : le train le remplace.</p>`;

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
        <h2>Voix</h2>
        <p class="hint voice-info"></p>
        <button class="close voice-test" style="margin-top:4px">Tester la voix</button>
      </section>
      <section>
        <h2>Sons des lettres</h2>
        <p class="hint">Écouter et contrôler les sons générés pour chaque lettre.</p>
        <a class="close" href="sons-preview.html" style="display:block;text-align:center;text-decoration:none;margin-top:4px">Écouter les sons</a>
      </section>
      <section>
        <h2>Progression</h2>
        <button class="danger reset">Réinitialiser les étoiles</button>
      </section>
      <section>
        <h2>Crédits</h2>
        <p class="hint">Illustrations, animations et sons créés pour cette application (SVG et Web Audio). Police Andika © SIL International, licence SIL Open Font License 1.1. Sons des lettres et des mots : synthèse vocale Piper, voix « fr_FR-siwis-medium » entraînée sur le corpus SIWIS (Université d’Édimbourg), licence CC BY 4.0. Détails dans ASSETS.md du dépôt.</p>
      </section>
      <p class="hint" style="margin-top:18px">Version : ${__APP_VERSION__}</p>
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
  const vi = screen.querySelector<HTMLElement>('.voice-info')!;
  vi.textContent = voiceInfo();
  setTimeout(() => (vi.textContent = voiceInfo()), 800);
  screen.querySelector<HTMLButtonElement>('.voice-test')!.onclick = () => {
    say('un avion, une grenouille');
    vi.textContent = voiceInfo();
  };
  screen.querySelector<HTMLButtonElement>('.close:not(.voice-test)')!.onclick = () => go({ name: 'home' });
  screen.querySelectorAll<HTMLButtonElement>('.demo-letter').forEach((b) => (b.onclick = () => go({ name: 'trace', id: b.dataset.id!, demo: true }, { transition: true })));
  root.appendChild(screen);
  return () => screen.remove();
}
