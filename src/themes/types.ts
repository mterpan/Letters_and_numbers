import type { Stage } from '../stage';
import type { TraceItem } from '../items';
import type { SampledPath, Pt } from '../engine/geometry';
import type { TraceLoop } from '../engine/routes';
import type { Scope, Rng } from '../fx/anim';

/** Letters: one theme per letter, named after a word starting with it. Shapes and digits add theirs. */
export type ThemeId =
  | 'avion' | 'bateau' | 'camion' | 'dinosaure' | 'escargot' | 'fusee' | 'grenouille' | 'helicoptere'
  | 'igloo' | 'jungle' | 'kayak' | 'lapin' | 'moto' | 'neige' | 'oiseau' | 'otarie' | 'papillon' | 'quilles'
  | 'robot' | 'serpent' | 'train' | 'bonbons' | 'voiture' | 'wagonnet' | 'xylophone' | 'yoyo' | 'zebre'
  // shapes (graphisme)
  | 'mer' | 'pluie' | 'toboggan' | 'mare' | 'guirlandes' | 'montagnes' | 'chateau' | 'soleil' | 'looping' | 'coquille' | 'maison' | 'pizza';

/** Everything a theme needs to draw on and animate one glyph. */
export interface ThemeCtx {
  stage: Stage;
  glyph: TraceItem;
  strokes: SampledPath[];
  /** the strokes in tracing order and direction, joined by air jumps: what reward vehicles follow */
  loop: TraceLoop;
  /** cancelled when the screen changes; all updaters/tweens must go through it */
  scope: Scope;
  rand: Rng;
  /** true when the parents' "reward demo" plays the sequence without tracing */
  demo: boolean;
}

export interface RewardRun {
  /** handle a tap during the reward; return true if something reacted */
  tap(p: Pt): boolean;
}

/**
 * A theme = one module. The tracing screen calls, in order:
 *   decor() → (for each stroke: demo()) → transform() → reward()
 */
export interface ThemeModule {
  id: ThemeId;
  /** colour of the ghost letter and of the traced ink on this theme's background */
  ghost: { fill: string; edge: string };
  ink: string;
  /** background + ambient life (built as soon as the letter shows) */
  decor(ctx: ThemeCtx): void;
  /** a small element (pointing toward +x) that demonstrates the gesture along a stroke */
  demoActor(ctx: ThemeCtx): SVGGElement;
  /** the traced letter turns into the theme (≈ 1 s), following stroke order and direction */
  transform(ctx: ThemeCtx): Promise<void>;
  /** the theme comes to life on the letter; loops gently until the screen changes */
  reward(ctx: ThemeCtx): RewardRun;
}
