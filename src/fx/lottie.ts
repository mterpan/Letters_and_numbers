/**
 * Optional Lottie actors. A theme can ask for `public/assets/lottie/<theme>/<name>.json`; if the
 * file exists, lottie-web is loaded lazily (separate chunk) and the animation is rendered as SVG
 * inside the given group. If it doesn't exist, `null` is returned and the theme keeps its own SVG
 * drawing. This lets us swap in licensed Lottie files later without touching theme code.
 */
const cache = new Map<string, Promise<object | null>>();

function fetchJson(url: string) {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  return cache.get(url)!;
}

export async function lottieActor(theme: string, name: string, host: SVGGElement, size = 10): Promise<{ destroy(): void; setSpeed(v: number): void } | null> {
  const data = await fetchJson(`${import.meta.env.BASE_URL}assets/lottie/${theme}/${name}.json`);
  if (!data) return null;
  const { default: lottie } = await import('lottie-web/build/player/lottie_light');
  const fo = document.createElementNS('http://www.w3.org/2000/svg', 'foreignObject');
  fo.setAttribute('x', String(-size / 2));
  fo.setAttribute('y', String(-size / 2));
  fo.setAttribute('width', String(size));
  fo.setAttribute('height', String(size));
  const div = document.createElement('div');
  div.style.width = div.style.height = '100%';
  fo.appendChild(div);
  host.appendChild(fo);
  const anim = lottie.loadAnimation({ container: div, renderer: 'svg', loop: true, autoplay: true, animationData: structuredClone(data) });
  return {
    destroy: () => {
      anim.destroy();
      fo.remove();
    },
    setSpeed: (v: number) => anim.setSpeed(v),
  };
}
