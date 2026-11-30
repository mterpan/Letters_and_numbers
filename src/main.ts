import './style.css';
import { setRouter, type Route } from './router';
import { homeScreen } from './screens/home';
import { traceScreen } from './screens/trace';
import { parentsScreen } from './screens/parents';
import { unlock } from './audio';

const root = document.getElementById('app')!;
let teardown: (() => void) | null = null;

function show(r: Route) {
  teardown?.();
  teardown = null;
  if (r.name === 'home') teardown = homeScreen(root);
  else if (r.name === 'trace') teardown = traceScreen(root, r.id, { demo: r.demo });
  else teardown = parentsScreen(root);
}

setRouter(show);

// iOS: audio may only start inside a user gesture
window.addEventListener('pointerdown', unlock, { capture: true });
// no long-press menu, no pinch zoom, no double-tap zoom
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// dev shortcut: #demo=A plays a reward, #trace=A opens a letter
const hash = new URLSearchParams(location.hash.slice(1));
if (hash.get('demo')) show({ name: 'trace', id: hash.get('demo')!, demo: true });
else if (hash.get('trace')) show({ name: 'trace', id: hash.get('trace')! });
else show({ name: 'home' });
