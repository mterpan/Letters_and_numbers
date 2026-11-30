import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import './style.css';
import { setRouter, type Route, type GoOptions } from './router';
import { homeScreen } from './screens/home';
import { traceScreen } from './screens/trace';
import { parentsScreen } from './screens/parents';
import { wordScreen } from './screens/word';
import { glyphIcon, tileColor } from './screens/home';
import { glyphById } from './letters';
import { waveTransition } from './ui/transition';
import { installAudioUnlock, sfx } from './audio';
import { primeSpeech } from './speech';

const root = document.getElementById('app')!;
let teardown: (() => void) | null = null;

function mount(r: Route) {
  teardown?.();
  teardown = null;
  if (r.name === 'home') teardown = homeScreen(root);
  else if (r.name === 'trace') teardown = traceScreen(root, r.id, { demo: r.demo });
  else if (r.name === 'word') teardown = wordScreen(root, r.id);
  else teardown = parentsScreen(root);
}

let busy = false;
function show(r: Route, o: GoOptions = {}) {
  if (busy) return;
  if (o.transition && r.name === 'trace') {
    busy = true;
    const ch = glyphById(r.id)?.char ?? 'A';
    void waveTransition(tileColor(ch), () => mount(r), glyphIcon(r.id, '#ffffff', 13)).then(() => (busy = false));
  } else mount(r);
}

setRouter(show);

// iOS: audio may only start inside a user gesture
installAudioUnlock();
// iOS: speech must be started once inside a gesture (as in the version where the voice worked)
window.addEventListener('pointerdown', primeSpeech, { capture: true, once: true });
// a soft click on every button press
window.addEventListener('pointerdown', (e) => {
  const btn = (e.target as Element | null)?.closest?.('button');
  // no click on the "listen" button: the voice starts right away
  if (btn && !btn.classList.contains('say-btn')) sfx.click(1.6);
});
// no long-press menu, no pinch zoom, no double-tap zoom
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// dev shortcuts: #demo=A plays a reward, #trace=A opens a letter, #word=A shows its word screen
const hash = new URLSearchParams(location.hash.slice(1));
if (hash.get('demo')) show({ name: 'trace', id: hash.get('demo')!, demo: true });
else if (hash.get('trace')) show({ name: 'trace', id: hash.get('trace')! });
else if (hash.get('word')) show({ name: 'word', id: hash.get('word')! });
else show({ name: 'home' });
