/**
 * Parents' area: guided recording of the letter sounds, one letter after another. For each letter:
 * the sound (needed), the word and the big kids' sentence (both optional). Each take is cleaned up
 * (silence cut, same loudness), played back, and saved on the device right away; it can be
 * redone or deleted. Export / import move the recordings to another device.
 */
import type { TraceItem } from '../items';
import { COLLECTIONS, COLLECTION_ORDER, collectionOf, itemById, type CollectionId } from '../collections';
import { go } from '../router';
import { glyphIcon } from './tiles';
import { micReleased } from '../audio';
import { promptsForItem, mainKind, type Prompt } from '../recording/prompts';
import { recordingSupported, startTake, STORE_RATE, type Take } from '../recording/recorder';
import { clearAll, clipKey, deleteClip, exportAll, importAll, listKeys, putClip } from '../recording/store';
import { playClip, playSamples } from '../recording/play';

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function recordScreen(root: HTMLElement, startId?: string) {
  const screen = document.createElement('div');
  screen.className = 'screen parents-screen record-screen';
  // no click sound on these buttons: it would end up in the recording
  screen.dataset.silent = '';
  let col: CollectionId = startId && itemById(startId) ? collectionOf(startId).id : 'lettres';
  const items = () => COLLECTIONS[col].items;
  let glyph: TraceItem = itemById(startId ?? '') ?? items()[0];
  let keys = new Set<string>();
  let take: Take | null = null;
  let alive = true;
  let micUsed = false;

  screen.innerHTML = `
    <div class="parents-card">
      <h1>Enregistrer les sons</h1>
      <div class="rec-tabs">${COLLECTION_ORDER.map((id) => `<button class="rec-tab" data-col="${id}">${COLLECTIONS[id].label}</button>`).join('')}</div>
      <p class="hint">Dans une pièce calme, le téléphone à une vingtaine de centimètres de la bouche. Touchez « Enregistrer », attendez « Parlez », dites le son, puis touchez « Arrêter ». Les silences sont coupés et le volume est ajusté automatiquement.</p>
      <p class="hint rec-count"></p>
      <div class="rec-strip"></div>
      <div class="rec-unsupported" hidden>
        <p><b>L’enregistrement n’est pas possible dans ce navigateur.</b> Sur iPhone, utilisez Safari (iOS 14.3 ou plus récent) ; sur Android, Chrome.</p>
      </div>
      <div class="rec-panel"></div>
      <div class="rec-nav">
        <button class="close rec-prev">← Précédente</button>
        <button class="close rec-next">Suivante →</button>
      </div>
      <section>
        <h2>Sauvegarde</h2>
        <p class="hint">Les enregistrements restent sur cet appareil. Pour les copier sur un autre téléphone ou une tablette : « Exporter », puis « Importer » le fichier sur l’autre appareil.</p>
        <div class="rec-tools">
          <button class="close rec-export">Exporter</button>
          <button class="close rec-import">Importer</button>
          <input type="file" accept="application/json,.json" hidden>
        </div>
        <p class="hint rec-tools-msg"></p>
        <button class="danger rec-clear">Tout effacer</button>
      </section>
      <button class="close rec-back">Retour à l’espace parents</button>
    </div>`;

  const strip = screen.querySelector<HTMLElement>('.rec-strip')!;
  const panel = screen.querySelector<HTMLElement>('.rec-panel')!;
  const count = screen.querySelector<HTMLElement>('.rec-count')!;
  const toolsMsg = screen.querySelector<HTMLElement>('.rec-tools-msg')!;
  const fileInput = screen.querySelector<HTMLInputElement>('input[type=file]')!;

  if (!recordingSupported()) screen.querySelector<HTMLElement>('.rec-unsupported')!.hidden = false;

  const fillStrip = () => {
    strip.innerHTML = items().map((g) => `<button class="rec-letter" data-id="${g.id}" aria-label="${g.char}">${glyphIcon(g.id, '#3d3a5c', 12)}<i></i></button>`).join('');
    screen.querySelectorAll<HTMLElement>('.rec-tab').forEach((t) => t.classList.toggle('on', t.dataset.col === col));
  };
  fillStrip();

  const refreshStrip = () => {
    const list = items();
    const n = list.filter((g) => keys.has(clipKey(g.id, mainKind(g)))).length;
    const what = col === 'lettres' ? 'son' : col === 'chiffres' ? 'nombre' : 'nom';
    count.textContent = `${n} ${what}${n > 1 ? 's' : ''} enregistré${n > 1 ? 's' : ''} sur ${list.length}.`;
    strip.querySelectorAll<HTMLElement>('.rec-letter').forEach((b) => {
      b.classList.toggle('current', b.dataset.id === glyph.id);
      b.classList.toggle('has', keys.has(clipKey(b.dataset.id!, mainKind(itemById(b.dataset.id!)!))));
    });
  };

  const cardHtml = (p: Prompt) => {
    const has = keys.has(clipKey(glyph.id, p.kind));
    return `
      <div class="rec-card${has ? ' has' : ''}" data-kind="${p.kind}">
        <div class="rec-head"><b>${p.title}</b>${p.optional ? ' <span class="hint">(facultatif)</span>' : ''}<span class="rec-state">${has ? '✓ enregistré' : ''}</span></div>
        <div class="rec-say">${esc(p.say)}</div>
        <p class="hint">${esc(p.tip)}</p>
        <div class="rec-btns">
          <button class="rec-go">● ${has ? 'Refaire' : 'Enregistrer'}</button>
          <button class="rec-play" ${has ? '' : 'disabled'} aria-label="Écouter">▶</button>
          <button class="rec-del" ${has ? '' : 'disabled'} aria-label="Effacer">✕</button>
        </div>
        <p class="rec-msg"></p>
      </div>`;
  };

  const render = () => {
    const prompts = promptsForItem(glyph);
    const title = col === 'lettres' ? `<b>${glyph.char}</b> comme <b>${esc(glyph.word.word)}</b>` : `<b>${esc(glyph.word.text)}</b>`;
    panel.innerHTML = `
      <div class="rec-title"><div class="rec-glyph">${glyphIcon(glyph.id, '#3d3a5c', 13)}</div><div>${title}</div></div>
      ${prompts.map(cardHtml).join('')}`;
    prompts.forEach((p) => wire(p, panel.querySelector<HTMLElement>(`.rec-card[data-kind="${p.kind}"]`)!));
    refreshStrip();
  };

  const busy = (on: boolean) => {
    screen.classList.toggle('recording', on);
    screen.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      if (!b.classList.contains('rec-go') || !b.closest('.rec-card.live')) b.disabled = on || b.dataset.off === '1';
    });
  };

  function wire(p: Prompt, card: HTMLElement) {
    const goBtn = card.querySelector<HTMLButtonElement>('.rec-go')!;
    const playBtn = card.querySelector<HTMLButtonElement>('.rec-play')!;
    const delBtn = card.querySelector<HTMLButtonElement>('.rec-del')!;
    const msg = card.querySelector<HTMLElement>('.rec-msg')!;
    const key = clipKey(glyph.id, p.kind);
    playBtn.dataset.off = playBtn.disabled ? '1' : '0';
    delBtn.dataset.off = delBtn.disabled ? '1' : '0';

    playBtn.onclick = () => void playClip(key, { force: true });
    delBtn.onclick = async () => {
      await deleteClip(key);
      keys = await listKeys();
      render();
    };
    goBtn.onclick = async () => {
      if (take) {
        take.stop();
        return;
      }
      if (!recordingSupported()) return;
      card.classList.add('live');
      busy(true);
      goBtn.textContent = '■ Arrêter';
      msg.className = 'rec-msg';
      msg.textContent = 'Préparation du micro…';
      micUsed = true;
      const t = startTake(p.maxSeconds);
      take = t;
      let tick = 0;
      void t.started.then(() => {
        if (take !== t) return;
        const t0 = performance.now();
        msg.className = 'rec-msg speak';
        const upd = () => (msg.textContent = `Parlez ! ${((performance.now() - t0) / 1000).toFixed(1).replace('.', ',')} s`);
        upd();
        tick = window.setInterval(upd, 100);
      });
      try {
        const pcm = await t.result;
        clearInterval(tick);
        if (!alive) return;
        if (pcm.length === 0) {
          msg.className = 'rec-msg warn';
          msg.textContent = 'Rien entendu. Réessayez un peu plus fort ou plus près du micro.';
        } else {
          await putClip(key, pcm, STORE_RATE);
          keys = await listKeys();
          msg.className = 'rec-msg';
          msg.textContent = `Enregistré (${(pcm.length / STORE_RATE).toFixed(1).replace('.', ',')} s). Réécoute…`;
          playSamples(pcm, STORE_RATE, { force: true });
          const text = msg.textContent;
          take = null;
          micReleased();
          busy(false);
          render();
          const newMsg = panel.querySelector<HTMLElement>(`.rec-card[data-kind="${p.kind}"] .rec-msg`);
          if (newMsg) newMsg.textContent = text.replace(' Réécoute…', ' Refaites-le si besoin.');
          return;
        }
      } catch (e) {
        clearInterval(tick);
        const name = (e as { name?: string })?.name;
        msg.className = 'rec-msg warn';
        msg.textContent =
          name === 'NotAllowedError' || name === 'SecurityError'
            ? 'Le micro est refusé. Autorisez le micro pour ce site (sur iPhone : Réglages → Safari → Micro), puis réessayez.'
            : name === 'NotFoundError'
              ? 'Aucun micro trouvé sur cet appareil.'
              : 'L’enregistrement n’a pas marché. Réessayez.';
      }
      take = null;
      micReleased();
      card.classList.remove('live');
      goBtn.textContent = `● ${keys.has(key) ? 'Refaire' : 'Enregistrer'}`;
      busy(false);
    };
  }

  const select = (g: TraceItem) => {
    if (take) return;
    glyph = g;
    render();
    // scroll only the strip (scrollIntoView would also scroll the page)
    const cur = strip.querySelector<HTMLElement>('.rec-letter.current');
    if (cur) strip.scrollTo({ left: cur.offsetLeft - strip.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' });
  };
  strip.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.rec-letter');
    if (b) select(itemById(b.dataset.id!)!);
  });
  const step = (d: number) => {
    const list = items();
    select(list[(list.indexOf(glyph) + d + list.length) % list.length]);
  };
  const firstMissing = () => items().find((g) => !keys.has(clipKey(g.id, mainKind(g)))) ?? items()[0];
  screen.querySelectorAll<HTMLButtonElement>('.rec-tab').forEach(
    (t) =>
      (t.onclick = () => {
        if (take || t.dataset.col === col) return;
        col = t.dataset.col as CollectionId;
        fillStrip();
        select(firstMissing());
      }),
  );
  screen.querySelector<HTMLButtonElement>('.rec-prev')!.onclick = () => step(-1);
  screen.querySelector<HTMLButtonElement>('.rec-next')!.onclick = () => step(1);
  screen.querySelector<HTMLButtonElement>('.rec-back')!.onclick = () => {
    if (micUsed) {
      // iOS keeps the audio in "call" mode after the microphone was used, until the page reloads
      location.replace(`${location.pathname}${location.search}#parents`);
      location.reload();
    } else go({ name: 'parents' });
  };

  screen.querySelector<HTMLButtonElement>('.rec-export')!.onclick = async () => {
    if (!keys.size) {
      toolsMsg.textContent = 'Rien à exporter pour l’instant.';
      return;
    }
    const blob = await exportAll();
    const name = 'lettres-sons.json';
    const file = new File([blob], name, { type: 'application/json' });
    try {
      // iPhone / iPad: the share sheet ("Enregistrer dans Fichiers", AirDrop…)
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Sons des lettres' });
        toolsMsg.textContent = 'Fichier partagé.';
        return;
      }
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toolsMsg.textContent = `Fichier « ${name} » téléchargé.`;
  };
  screen.querySelector<HTMLButtonElement>('.rec-import')!.onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (!f) return;
    try {
      const n = await importAll(f);
      keys = await listKeys();
      render();
      toolsMsg.textContent = `${n} enregistrement${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}.`;
    } catch {
      toolsMsg.textContent = 'Ce fichier n’est pas un export des sons de l’app.';
    }
  };
  screen.querySelector<HTMLButtonElement>('.rec-clear')!.onclick = async () => {
    if (!confirm('Effacer tous les enregistrements ?')) return;
    await clearAll();
    keys = await listKeys();
    render();
    toolsMsg.textContent = 'Tous les enregistrements ont été effacés.';
  };

  root.appendChild(screen);
  render();
  void listKeys().then((k) => {
    keys = k;
    if (!alive) return;
    // start on the first letter without a sound, unless a letter was asked for
    if (!startId) glyph = firstMissing();
    select(glyph);
  });

  return () => {
    alive = false;
    take?.stop();
    screen.remove();
  };
}
