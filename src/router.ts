export type Route = { name: 'home' } | { name: 'trace'; id: string; demo?: boolean } | { name: 'parents' };

type Handler = (r: Route) => void;
let handler: Handler = () => {};

export function setRouter(h: Handler) {
  handler = h;
}

export function go(r: Route) {
  handler(r);
}
