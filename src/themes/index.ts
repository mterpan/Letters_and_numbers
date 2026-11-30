import type { ThemeId, ThemeModule } from './types';
import { trainTheme } from './train';

/** Theme registry. Themes not yet implemented fall back to Train so every letter stays playable. */
const THEMES: Partial<Record<ThemeId, ThemeModule>> = {
  train: trainTheme,
};

export const getTheme = (id: ThemeId): ThemeModule => THEMES[id] ?? trainTheme;
export const implementedThemes = () => Object.keys(THEMES) as ThemeId[];
