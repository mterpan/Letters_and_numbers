import { type SampledPath, concatPaths, dist } from './geometry';
import type { RouteHint } from '../letters';

export interface RouteSegment {
  stroke: number;
  reverse: boolean;
}

export interface Route {
  path: SampledPath;
  segments: RouteSegment[];
  /** true when the route ends where it starts (vehicles can loop without tunnels). */
  closed: boolean;
}

const EPS = 2.5;

const startOf = (p: SampledPath, rev: boolean) => (rev ? p.pts[p.pts.length - 1] : p.pts[0]);
const endOf = (p: SampledPath, rev: boolean) => (rev ? p.pts[0] : p.pts[p.pts.length - 1]);

/**
 * Turn a glyph's strokes into continuous routes for vehicles.
 * Strokes whose extremities touch are chained; leftovers become secondary routes.
 */
export function buildRoutes(paths: SampledPath[], hint?: RouteHint): Route[] {
  const segsList: RouteSegment[][] = hint
    ? hint.map((r) => r.map(([stroke, reverse]) => ({ stroke, reverse })))
    : autoChain(paths);
  return segsList.map((segments) => {
    const path = concatPaths(segments.map((s) => ({ path: paths[s.stroke], reverse: s.reverse })));
    const closed = dist(path.pts[0], path.pts[path.pts.length - 1]) < EPS && path.length > 20;
    return { path, segments, closed };
  });
}

function autoChain(paths: SampledPath[]): RouteSegment[][] {
  const unused = new Set(paths.map((_, i) => i));
  const routes: RouteSegment[][] = [];
  while (unused.size) {
    const first = Math.min(...unused);
    unused.delete(first);
    let route: RouteSegment[] = [{ stroke: first, reverse: false }];
    const extend = () => {
      for (;;) {
        const last = route[route.length - 1];
        const tip = endOf(paths[last.stroke], last.reverse);
        let found: RouteSegment | null = null;
        for (const i of unused) {
          if (dist(startOf(paths[i], false), tip) < EPS) found = { stroke: i, reverse: false };
          else if (dist(endOf(paths[i], false), tip) < EPS) found = { stroke: i, reverse: true };
          if (found) break;
        }
        if (!found) return;
        unused.delete(found.stroke);
        route.push(found);
      }
    };
    extend();
    // try the other end by flipping the route; keep tracing direction if nothing attaches there
    const before = route.length;
    route = route.reverse().map((s) => ({ stroke: s.stroke, reverse: !s.reverse }));
    extend();
    if (route.length === before) route = route.reverse().map((s) => ({ stroke: s.stroke, reverse: !s.reverse }));
    routes.push(route);
  }
  // Longest route first: it gets the main vehicle.
  return routes.sort((a, b) => routeLen(paths, b) - routeLen(paths, a));
}

const routeLen = (paths: SampledPath[], r: RouteSegment[]) => r.reduce((s, x) => s + paths[x.stroke].length, 0);
