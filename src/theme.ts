/**
 * Shared palette. Every drawing (SVG in code, and any Lottie file via scripts/recolor-lottie.mjs)
 * must use these colours so all themes look like the same app: flat, soft, rounded, no outlines,
 * one darker shade for shadows and one lighter shade for highlights.
 */
export const P = {
  // ground & nature
  grass: '#8fd17a',
  grassLight: '#a9de8f',
  grassDark: '#6fb860',
  leaf: '#4fae5e',
  leafLight: '#79c873',
  leafDark: '#3a8f4f',
  trunk: '#9a6a4a',
  rock: '#b9b3c9',
  rockLight: '#d6d1e2',
  sand: '#f3d9a4',
  sandDark: '#dfbd7f',
  // water
  water: '#5cc4ef',
  waterLight: '#9be0fa',
  waterDark: '#3a9fd6',
  // sky / space
  sky: '#cdeefe',
  night: '#2b2d6e',
  nightMid: '#3a3c86',
  snow: '#f4f6fb',
  ice: '#e6f3fb',
  iceDark: '#c6e2f3',
  iceBlue: '#8ccbee',
  lava: '#ff7a3d',
  mountain: '#a7a1bd',
  mountainDark: '#8c86a6',
  nightDeep: '#1b1c4a',
  // accents (vehicles, flowers, confetti)
  red: '#ff6b6b',
  redDark: '#d94f5c',
  orange: '#ffa94d',
  yellow: '#ffd43b',
  yellowLight: '#ffe98a',
  pink: '#f78fb3',
  purple: '#a78bfa',
  blue: '#4dabf7',
  blueDark: '#3b82c4',
  teal: '#38d9a9',
  // neutrals
  white: '#ffffff',
  cream: '#fff8ec',
  ink: '#3d3a5c', // the darkest colour used anywhere (eyes, details). Never pure black.
  steel: '#8a94a6',
  steelLight: '#c9d1dd',
  wood: '#b07a52',
  woodDark: '#8a5a3a',
  pavement: '#ddd8e6',
  pavementLight: '#e9e5f0',
  pavementDark: '#c9c2d6',
  earth: '#e8cf9c',
  earthDark: '#d4b47c',
  wheat: '#f5d76e',
  lavender: '#b9a3ef',
  plowed: '#c8946a',
  asphalt: '#6f6b88',
  asphaltDark: '#5a5673',
  ballast: '#c8bfae',
  ballastDark: '#a89c88',
  shadow: 'rgba(40, 60, 40, 0.18)',
};

/** Colours used for confetti / particles, in rotation. */
export const FESTIVE = [P.red, P.orange, P.yellow, P.teal, P.blue, P.purple, P.pink];

/** UI */
export const UI = {
  bg: '#fff3dc',
  tile: '#ffffff',
  tileShadow: '#f0d9b5',
  accent: P.orange,
  ghost: 'rgba(255,255,255,0.82)',
  ghostEdge: 'rgba(80,100,80,0.12)',
  ink: '#ffffff',
  startDot: '#ff5a5f',
};
