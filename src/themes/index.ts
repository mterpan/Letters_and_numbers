import type { ThemeId, ThemeModule } from './types';
import { trainTheme } from './train';
import { voitureTheme } from './voiture';
import { bateauTheme } from './bateau';
import { camionTheme } from './camion';
import { avionTheme } from './avion';
import { fuseeTheme } from './fusee';
import { papillonTheme } from './papillon';
import { helicoptereTheme } from './helicoptere';

/** Theme registry. Themes not yet implemented fall back to Train so every letter stays playable. */
const THEMES: Partial<Record<ThemeId, ThemeModule>> = {
  train: trainTheme,
  voiture: voitureTheme,
  bateau: bateauTheme,
  camion: camionTheme,
  avion: avionTheme,
  fusee: fuseeTheme,
  papillon: papillonTheme,
  helicoptere: helicoptereTheme,
};

export const getTheme = (id: ThemeId): ThemeModule => THEMES[id] ?? trainTheme;
export const implementedThemes = () => Object.keys(THEMES) as ThemeId[];
