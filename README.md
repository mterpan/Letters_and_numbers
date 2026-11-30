# Lettres : apprendre à tracer les lettres

Application web installable (PWA) pour enfants de 3-4 ans : on trace chaque lettre majuscule avec le doigt, dans l'ordre et le sens enseignés en maternelle, puis le thème de la lettre s'anime sur le tracé (un train qui parcourt le A, etc.).

> **État : étapes 2 et 3 terminées.** Les 26 majuscules sont traçables, chacune avec son thème animé et son propre décor, nommé d'après un mot qui commence par la lettre : Avion, Bateau, Camion, Dinosaure, Escargot, Fusée, Grenouille, Hélicoptère, Igloo, Jungle, Kayak, Lapin, Moto, Neige, Oiseau, Papillon, Quilles, Robot, Serpent, Train, Usine à bonbons, Voiture, Wagonnet, Xylophone, Yoyo, Zèbre. **Étape 3 terminée** : application installable et hors ligne (PWA), écran « mot » avec lecture vocale, transitions animées entre les lettres, encouragements vocaux.
>
> Version en ligne : https://mterpan.github.io/Letters_and_numbers/ (republiée à chaque push).

## Lancer en local

```bash
npm install
npm run dev        # http://localhost:5173 (aussi accessible depuis une tablette sur le même Wi-Fi)
npm test           # tests du moteur de tracé (Vitest)
npm run build      # build de production dans dist/
```

Raccourcis de développement :
- `#trace=A` ouvre directement le tracé du A
- `#demo=A` joue directement la récompense du A
- `#word=A` affiche directement l'écran « mot » du A

**Espace parents** : sur l'accueil, appui long (2 s) sur l'engrenage pâle en haut à droite. On y trouve la démo des récompenses, le réglage de la tolérance du tracé et la remise à zéro des étoiles.

## Organisation du code

| Fichier | Rôle |
|---|---|
| `src/letters.ts` | **Données des lettres** : traits (chemins SVG dans le sens du tracé), thème, mot-récompense |
| `src/theme.ts` | Palette commune (toutes les couleurs de l'app) |
| `src/engine/tracer.ts` | Validation du tracé : projection sur le chemin, tolérance, sens imposé |
| `src/engine/routes.ts` | Enchaîne les traits en parcours pour les véhicules de la récompense |
| `src/themes/<theme>/` | Un thème = un module : décor, objet de démonstration, transformation, récompense, réactions au tap |
| `src/themes/common/` | Briques partagées : `Convoy` (véhicules qui rejouent le tracé : sortie du point rouge, plongée dans l'étoile), repères, final, dessins de roues/ombres |
| `src/themes/decor.ts` | Décor partagé vu du dessus (arbres, nuages, mare…) |
| `src/fx/` | Animation (ticker, easings), particules Canvas, helpers SVG, chargement Lottie optionnel |
| `src/audio.ts` | Sons synthétisés (Web Audio), débloqués au premier tap |
| `ASSETS.md` | Origine et licence de chaque visuel |

### Ajouter ou ajuster une lettre

Chaque lettre se déclare dans `src/letters.ts`, dans une boîte de 100 × 100 (y vers le bas, haut des majuscules à y = 8, ligne de base à y = 92) :

```ts
{
  id: 'A', char: 'A', set: 'upper', theme: 'train',
  strokes: [
    { d: 'M50 8 L15 92' },   // trait gauche, du sommet vers le bas
    { d: 'M50 8 L85 92' },   // trait droit
    { d: 'M29 62 L71 62' },  // barre, de gauche à droite
  ],
  word: { text: 'un ananas', word: 'ananas', picture: 'ananas' },
}
```

Le champ `set` (`upper` / `lower` / `digit`) permettra d'ajouter minuscules et chiffres sans changer le moteur.
