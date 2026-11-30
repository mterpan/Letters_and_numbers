#!/usr/bin/env node
/**
 * Recolour a Lottie JSON so every solid colour snaps to the nearest colour of the app palette
 * (src/theme.ts). Usage:  node scripts/recolor-lottie.mjs in.json out.json
 * Handles static and animated fills/strokes (`fl`, `st`) and gradient stops are left untouched.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/theme.ts', import.meta.url), 'utf8');
const palette = [...src.matchAll(/'#([0-9a-fA-F]{6})'/g)].map((m) => {
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
});

// perceptual-ish distance (weighted RGB, "redmean")
function d(a, b) {
  const r = (a[0] + b[0]) / 2;
  return (2 + r) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (3 - r) * (a[2] - b[2]) ** 2;
}
const snap = (c) => {
  let best = palette[0];
  for (const p of palette) if (d(c, p) < d(c, best)) best = p;
  return [...best.map((v) => +v.toFixed(4)), c[3] ?? 1];
};

let count = 0;
function walk(o) {
  if (Array.isArray(o)) return o.forEach(walk);
  if (!o || typeof o !== 'object') return;
  if ((o.ty === 'fl' || o.ty === 'st') && o.c) {
    if (o.c.a === 0 && Array.isArray(o.c.k)) {
      o.c.k = snap(o.c.k);
      count++;
    } else if (Array.isArray(o.c.k)) {
      for (const kf of o.c.k) {
        if (kf.s) (kf.s = snap(kf.s)), count++;
        if (kf.e) kf.e = snap(kf.e);
      }
    }
  }
  Object.values(o).forEach(walk);
}

const [, , inFile, outFile] = process.argv;
if (!inFile || !outFile) {
  console.error('usage: node scripts/recolor-lottie.mjs in.json out.json');
  process.exit(1);
}
const json = JSON.parse(readFileSync(inFile, 'utf8'));
walk(json);
writeFileSync(outFile, JSON.stringify(json));
console.log(`recoloured ${count} colours → ${outFile}`);
