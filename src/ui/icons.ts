/** Inline SVG icons (no text anywhere for the child). */
const wrap = (body: string, vb = '0 0 48 48') =>
  `<svg viewBox="${vb}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  home: wrap('<path d="M8 23 L24 9 L40 23"/><path d="M13 20 V39 H35 V20" /><path d="M21 39 V29 H27 V39"/>'),
  prev: wrap('<path d="M29 10 L15 24 L29 38"/>'),
  next: wrap('<path d="M19 10 L33 24 L19 38"/>'),
  restart: wrap('<path d="M38 24 A14 14 0 1 1 33.9 14.1"/><path d="M35 5 V15 H25"/>'),
  soundOn: wrap('<path d="M8 19 H16 L26 10 V38 L16 29 H8 Z" fill="currentColor" stroke-width="3"/><path d="M32 17 Q37 24 32 31"/><path d="M37 12 Q45 24 37 36"/>'),
  soundOff: wrap('<path d="M8 19 H16 L26 10 V38 L16 29 H8 Z" fill="currentColor" stroke-width="3"/><path d="M33 18 L43 30 M43 18 L33 30"/>'),
  bigNext: wrap('<path d="M10 24 H36"/><path d="M26 12 L38 24 L26 36"/>'),
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.1 6.1 20.3l1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffd43b" stroke="#f0a500" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
  lock: wrap('<rect x="12" y="22" width="24" height="17" rx="4"/><path d="M17 22 V16 A7 7 0 0 1 31 16 V22"/>'),
  gear: wrap('<circle cx="24" cy="24" r="6"/><path d="M24 6 V12 M24 36 V42 M6 24 H12 M36 24 H42 M11 11 L15 15 M33 33 L37 37 M11 37 L15 33 M33 15 L37 11"/>'),
};

export function iconButton(name: keyof typeof ICONS, cls = '', label = ''): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = `icon-btn ${cls}`;
  b.innerHTML = ICONS[name];
  b.setAttribute('aria-label', label || name);
  return b;
}
