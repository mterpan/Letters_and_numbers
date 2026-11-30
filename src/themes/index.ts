import type { ThemeId, ThemeModule } from './types';
import { trainTheme } from './train';
import { voitureTheme } from './voiture';
import { bateauTheme } from './bateau';
import { camionTheme } from './camion';
import { avionTheme } from './avion';
import { fuseeTheme } from './fusee';
import { papillonTheme } from './papillon';
import { helicoptereTheme } from './helicoptere';
import { dinosaureTheme } from './dinosaure';
import { escargotTheme } from './escargot';
import { grenouilleTheme } from './grenouille';
import { iglooTheme } from './igloo';
import { jungleTheme } from './jungle';
import { kayakTheme } from './kayak';
import { lapinTheme } from './lapin';
import { motoTheme } from './moto';
import { neigeTheme } from './neige';
import { otarieTheme } from './otarie';
import { quillesTheme } from './quilles';
import { robotTheme } from './robot';
import { serpentTheme } from './serpent';
import { bonbonsTheme } from './bonbons';
import { wagonnetTheme } from './wagonnet';
import { xylophoneTheme } from './xylophone';
import { yoyoTheme } from './yoyo';
import { zebreTheme } from './zebre';
import { merTheme } from './mer';
import { pluieTheme } from './pluie';
import { tobogganTheme } from './toboggan';
import { mareTheme } from './mare';
import { guirlandesTheme } from './guirlandes';
import { montagnesTheme } from './montagnes';
import { chateauTheme } from './chateau';
import { soleilTheme } from './soleil';
import { loopingTheme } from './looping';
import { coquilleTheme } from './coquille';
import { maisonTheme } from './maison';
import { pizzaTheme } from './pizza';

/** Theme registry: one theme per letter (an unknown id falls back to Train). */
const THEMES: Partial<Record<ThemeId, ThemeModule>> = {
  train: trainTheme,
  voiture: voitureTheme,
  bateau: bateauTheme,
  camion: camionTheme,
  avion: avionTheme,
  fusee: fuseeTheme,
  papillon: papillonTheme,
  helicoptere: helicoptereTheme,
  dinosaure: dinosaureTheme,
  escargot: escargotTheme,
  grenouille: grenouilleTheme,
  igloo: iglooTheme,
  jungle: jungleTheme,
  kayak: kayakTheme,
  lapin: lapinTheme,
  moto: motoTheme,
  neige: neigeTheme,
  otarie: otarieTheme,
  quilles: quillesTheme,
  robot: robotTheme,
  serpent: serpentTheme,
  bonbons: bonbonsTheme,
  wagonnet: wagonnetTheme,
  xylophone: xylophoneTheme,
  yoyo: yoyoTheme,
  zebre: zebreTheme,
  mer: merTheme,
  pluie: pluieTheme,
  toboggan: tobogganTheme,
  mare: mareTheme,
  guirlandes: guirlandesTheme,
  montagnes: montagnesTheme,
  chateau: chateauTheme,
  soleil: soleilTheme,
  looping: loopingTheme,
  coquille: coquilleTheme,
  maison: maisonTheme,
  pizza: pizzaTheme,
};

export const getTheme = (id: ThemeId): ThemeModule => THEMES[id] ?? trainTheme;
export const implementedThemes = () => Object.keys(THEMES) as ThemeId[];
