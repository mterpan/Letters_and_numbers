import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import './style.css';
import { setRouter, type Route, type GoOptions } from './router';
import { homeScreen } from './screens/home';
import { traceScreen } from './screens/trace';
import { parentsScreen } from './screens/parents';
import { wordScreen } from './screens/word';
import { recordScreen } from './screens/record';
import { shapeBreakScreen } from './screens/shapebreak';
import { numberBreakScreen } from './screens/numberbreak';
import { gridScreen } from './screens/grid';
import { glyphIcon, tileColor } from './screens/tiles';
import { waveTransition } from './ui/transition';
import { registerSW } from 'virtual:pwa-register';
import { installAudioUnlock, sfx } from './audio';
import { primeSpeech } from './speech';

const root = document.getElementById('app')!;

// Offline app: the service worker keeps a copy of the app. Look for a new version at start-up,
// every time the app comes back to the foreground and every 30 minutes; when one is installed the
// page reloads itself (autoUpdate), so installed web apps on iOS no longer stay on an old version.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => {
      if (navigator.onLine) void reg.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
    window.addEventListener('focus', check);
    setInterval(check, 30 * 60 * 1000);
  },
});
let teardown: (() => void) | null = null;

function mount(r: Route) {
  teardown?.();
  teardown = null;
  if (r.name === 'home') teardown = homeScreen(root);
  else if (r.name === 'grid') teardown = gridScreen(root, r.collection);
  else if (r.name === 'trace') teardown = traceScreen(root, r.id, { demo: r.demo });
  else if (r.name === 'word') teardown = wordScreen(root, r.id);
  else if (r.name === 'record') teardown = recordScreen(root, r.id);
  else if (r.name === 'shape') teardown = shapeBreakScreen(root, r.id);
  else if (r.name === 'number') teardown = numberBreakScreen(root, r.id);
  else teardown = parentsScreen(root);
}

let busy = false;
function show(r: Route, o: GoOptions = {}) {
  if (busy) return;
  if (o.transition && r.name === 'trace') {
    busy = true;
    void waveTransition(tileColor(r.id), () => mount(r), glyphIcon(r.id, '#ffffff', 13)).then(() => (busy = false));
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
  // no click on the "listen" button (the sound starts right away), nor in the recording screen
  // (it would be recorded)
  if (btn && !btn.classList.contains('say-btn') && !btn.closest('[data-silent]')) sfx.click(1.6);
});
// no long-press menu, no pinch zoom, no double-tap zoom
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// dev shortcuts: #demo=A plays a reward, #trace=A opens a letter, #word=A shows its word screen,
// #record=A opens the recording screen
const hash = new URLSearchParams(location.hash.slice(1));
if (hash.get('demo')) show({ name: 'trace', id: hash.get('demo')!, demo: true });
else if (hash.get('trace')) show({ name: 'trace', id: hash.get('trace')! });
else if (hash.get('word')) show({ name: 'word', id: hash.get('word')! });
else if (hash.get('number')) show({ name: 'number', id: hash.get('number')! });
else if (hash.get('shape')) show({ name: 'shape', id: hash.get('shape')! });
else if (hash.has('parents')) {
  // back from the recording screen (reloaded to leave iOS "call" audio mode)
  history.replaceState(null, '', location.pathname + location.search);
  show({ name: 'parents' });
} else if (hash.has('record')) show({ name: 'record', id: hash.get('record') || undefined });
else show({ name: 'home' });
