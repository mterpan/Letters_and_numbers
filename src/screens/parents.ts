import { LETTERS as GLYPHS } from '../letters';
import { COLLECTIONS, COLLECTION_ORDER } from '../collections';
import { getSettings, saveSettings, resetAll } from '../storage';
import { glyphIcon } from './tiles';
import { go } from '../router';
import { say, voiceInfo } from '../speech';
import { MODES, MODE_ORDER, getMode, setMode } from '../modes';
import { clipKey, listKeys } from '../recording/store';

/** Grown-ups' area: reward demo, tracing tolerance, progress reset, credits. */
export function parentsScreen(root: HTMLElement) {
  const screen = document.createElement('div');
  screen.className = 'screen parents-screen';
  const settings = getSettings();
  // reward demo: every collection, so each animation can be checked without tracing
  const demoRows = COLLECTION_ORDER.map((id) => {
    const col = COLLECTIONS[id];
    const items = col.items.length
      ? col.items.map((g) => `<button class="demo-letter" data-id="${g.id}" aria-label="${g.char}">${glyphIcon(g.id, '#3d3a5c', 12)}<span>${g.set === 'shape' ? g.word.text.replace(/^(des|un|une) /, '') : g.word.word}</span></button>`).join('')
      : '<span class="hint">bientôt</span>';
    return `<h3 class="demo-col">${col.label}</h3><div class="demo-row">${items}</div>`;
  }).join('');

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
        <h2>Écran entre les lettres</h2>
        <p class="hint">Ce qui est montré et dit après chaque lettre, selon l’âge.</p>
        <div class="modes">${MODE_ORDER.map((id) => {
          const m = MODES[id];
          return `<button class="mode${getMode().id === id ? ' on' : ''}" data-mode="${id}"><b>${m.label}</b> <span>${m.age}</span><small>${m.description}</small></button>`;
        }).join('')}</div>
      </section>
      <section>
        <h2>Sons des lettres</h2>
        <p class="hint">Les sons des lettres (« mmm », « sss »…), les nombres pour compter et les noms des formes s’enregistrent avec votre voix. Une lettre sans enregistrement reste silencieuse ; les mots et les nombres non enregistrés sont dits par la voix de l’appareil.</p>
        <p class="hint rec-summary"></p>
        <button class="close rec-open" style="margin-top:4px">Enregistrer les sons</button>
      </section>
      <section>
        <h2>Voix de l’appareil</h2>
        <p class="hint">Utilisée pour les mots qui ne sont pas enregistrés.</p>
        <p class="hint voice-info"></p>
        <button class="close voice-test" style="margin-top:4px">Tester la voix</button>
      </section>
      <section>
        <h2>Progression</h2>
        <button class="danger reset">Réinitialiser les étoiles</button>
      </section>
      <section>
        <h2>Crédits</h2>
        <p class="hint">Illustrations, animations et sons créés pour cette application (SVG et Web Audio). Police Andika © SIL International, licence SIL Open Font License 1.1. Détails dans ASSETS.md du dépôt.</p>
      </section>
      <p class="hint" style="margin-top:18px">Version : ${new Date(__BUILD_TIME__).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} (${__APP_SHA__}), heure de cet appareil</p>
      <button class="close parents-close">Fermer</button>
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
  screen.querySelector<HTMLButtonElement>('.parents-close')!.onclick = () => go({ name: 'home' });
  screen.querySelectorAll<HTMLButtonElement>('.demo-letter').forEach((b) => (b.onclick = () => go({ name: 'trace', id: b.dataset.id!, demo: true }, { transition: true })));
  screen.querySelectorAll<HTMLButtonElement>('.mode').forEach(
    (b) =>
      (b.onclick = () => {
        setMode(b.dataset.mode as keyof typeof MODES);
        screen.querySelectorAll('.mode').forEach((x) => x.classList.toggle('on', x === b));
      }),
  );
  screen.querySelector<HTMLButtonElement>('.rec-open')!.onclick = () => go({ name: 'record' });
  void listKeys().then((keys) => {
    const n = GLYPHS.filter((g) => keys.has(clipKey(g.id, 'son'))).length;
    screen.querySelector<HTMLElement>('.rec-summary')!.textContent = `${n} son${n > 1 ? 's' : ''} enregistré${n > 1 ? 's' : ''} sur ${GLYPHS.length}.`;
  });
  root.appendChild(screen);
  return () => screen.remove();
}
