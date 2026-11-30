# Lettres : j'apprends à tracer les lettres

Application pour enfants de 3-4 ans, en français : on trace chaque lettre majuscule avec le doigt, dans l'ordre et le sens enseignés en maternelle, puis la lettre prend vie. Chaque lettre a son propre thème et son propre décor, et le thème rejoue exactement le tracé de l'enfant : un avion roule et décolle sur le A, un bateau navigue sur le B, un train parcourt le T…

**Version en ligne : https://mterpan.github.io/Letters_and_numbers/**

C'est une application web installable (PWA) : pas d'App Store, pas de compte. Une fois installée, elle s'ouvre en plein écran comme une vraie app et fonctionne **sans connexion**.

## Les 26 thèmes

Chaque thème porte le nom d'un mot qui commence par sa lettre. Ce mot est aussi montré et lu à voix haute après la récompense.

| | | | |
|---|---|---|---|
| **A** Avion | **H** Hélicoptère | **O** Otarie | **V** Voiture |
| **B** Bateau | **I** Igloo | **P** Papillon | **W** Wagonnet |
| **C** Camion | **J** Jungle | **Q** Quilles | **X** Xylophone |
| **D** Dinosaure | **K** Kayak | **R** Robot | **Y** Yoyo |
| **E** Escargot | **L** Lapin | **S** Serpent | **Z** Zèbre |
| **F** Fusée | **M** Moto | **T** Train | |
| **G** Grenouille | **N** Neige | **U** Usine à bonbons | |

## Comment ça se passe pour l'enfant

1. **Accueil** : l'alphabet en grosses tuiles colorées ; une étoile apparaît sur les lettres déjà réussies.
2. **Tracé** : la lettre apparaît en grand. Un point rouge qui pulse montre où commencer, des petites flèches montrent le sens, et le personnage du thème fait le geste une fois. L'enfant trace ; le trait se remplit derrière son doigt. S'il sort du trait ou recule, rien ne se passe (pas d'erreur, pas de son négatif). S'il lève le doigt, il reprend là où il s'était arrêté.
3. **Récompense** : la lettre se transforme (piste, route, rivière, rails, fleurs…), puis le thème s'anime en suivant les traits dans l'ordre et le sens du tracé. Entre deux traits, le personnage plonge dans l'étoile d'arrivée et ressort au point rouge suivant, comme le doigt qu'on lève. Final en feu d'artifice. On peut toucher les personnages et le décor pour les faire réagir.
4. **Mot** : la lettre, une illustration et le mot en majuscules avec l'initiale en couleur (« UN AVION »), lu à voix haute.
5. **Transition** : une vague de couleur emmène vers la lettre suivante.

## Installer l'application

### iPhone / iPad (Safari)

1. Ouvrir **https://mterpan.github.io/Letters_and_numbers/** dans **Safari**. Sur iOS, seul Safari sait installer une web app.
2. Toucher le bouton **Partager** (le carré avec une flèche vers le haut).
3. Choisir **« Sur l'écran d'accueil »**, puis **Ajouter**.
4. Lancer l'app depuis l'icône (le A blanc sur fond orange). Elle s'ouvre en plein écran.

### Tablette ou téléphone Android (Chrome)

1. Ouvrir **https://mterpan.github.io/Letters_and_numbers/** dans **Chrome**.
2. Toucher le menu **⋮** puis **« Installer l'application »** (ou **« Ajouter à l'écran d'accueil »**). Chrome peut aussi le proposer de lui-même avec un bandeau en bas de l'écran.
3. Lancer l'app depuis son icône.

### Hors ligne et mises à jour

- Tout est téléchargé à la première ouverture (environ 0,5 Mo). Ensuite l'app fonctionne en mode avion.
- Les mises à jour s'installent toutes seules la prochaine fois que l'app est ouverte avec une connexion. Pour être sûr d'avoir la dernière version, fermer complètement l'app (la balayer vers le haut dans le sélecteur d'apps) et la rouvrir deux fois.

## Espace parents

Sur l'accueil, **appui long de 2 secondes** sur l'engrenage pâle en haut à droite (un anneau se remplit). On y trouve :

- **Démo des récompenses** : joue directement l'animation de n'importe quelle lettre, sans tracer.
- **Tolérance du tracé** : de « Précis » à « Facile » (distance autorisée entre le doigt et la lettre).
- **Voix** : la voix utilisée pour lire les mots, et un bouton pour la tester.
- **Progression** : effacer les étoiles gagnées.
- **Crédits**.

Le bouton haut-parleur (accueil, tracé, écran mot) coupe tous les sons et la voix.

## Dépannage

**Pas de son.**
- Sur iPhone, les bruitages suivent le bouton silencieux : vérifier qu'il n'est pas activé, et monter le volume.
- Toucher l'écran une fois : iOS n'autorise le son qu'après un toucher. Si le son s'était coupé, ce toucher le relance.
- Vérifier que le haut-parleur de l'app n'est pas barré.

**Les mots ne sont pas lus.**
- L'app utilise la voix française de l'appareil, et ne lit rien plutôt que d'utiliser une voix anglaise. L'espace parents indique quelle voix est trouvée.
- Sur iPhone, on peut installer ou changer la voix dans **Réglages → Accessibilité → Contenu énoncé → Voix → Français**.
- Sur iOS, la voix et les bruitages partagent la même sortie audio : pendant que le mot est lu, les bruitages sont mis en pause.

**L'app installée n'a pas la dernière version.** La fermer complètement et la rouvrir deux fois. En dernier recours, supprimer l'icône et la réinstaller depuis Safari ou Chrome. La progression (les étoiles) est conservée tant qu'on ne supprime pas les données du site.

## Publier sa propre copie sur GitHub Pages

Le dépôt contient une GitHub Action (`.github/workflows/deploy.yml`) qui, à chaque push :

1. installe les dépendances et lance les tests (`npm test`) ;
2. construit l'app avec le bon chemin (`BASE_PATH=/<nom-du-dépôt>/`) ;
3. publie le dossier `dist/` sur la branche **`gh-pages`**.

Mise en place, une seule fois :

1. Le dépôt doit être **public** (ou le compte doit avoir un abonnement GitHub qui autorise Pages sur un dépôt privé).
2. **Settings → Pages → Build and deployment → Source : « Deploy from a branch »**, branche **`gh-pages`**, dossier **`/ (root)`**, puis **Save**.
3. Pousser sur `main` (ou lancer l'action à la main : **Actions → Deploy to GitHub Pages → Run workflow**).
4. Après 1 à 2 minutes, le site est en ligne sur `https://<utilisateur>.github.io/<nom-du-dépôt>/`.

Les branches qui déclenchent la publication sont listées en haut du fichier `deploy.yml` (`on: push: branches:`).

## Développement

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm run dev        # http://localhost:5173, aussi accessible depuis une tablette sur le même Wi-Fi
npm test           # tests du moteur de tracé (Vitest)
npm run build      # build de production (PWA) dans dist/
npm run preview    # sert le build pour tester la version installable
```

Raccourcis dans l'adresse :
- `#trace=A` ouvre directement le tracé du A ;
- `#demo=A` joue directement sa récompense ;
- `#word=A` affiche directement son écran « mot ».

Technique : Vite + TypeScript sans framework ; tout est dessiné en SVG dans le code, particules en Canvas 2D, sons synthétisés avec Web Audio (aucun fichier son), voix avec `speechSynthesis`, PWA avec `vite-plugin-pwa` (Workbox). Poids total ≈ 0,5 Mo.

### Organisation du code

| Fichier | Rôle |
|---|---|
| `src/letters.ts` | **Données des lettres** : traits (chemins SVG dans le sens du tracé), thème, mot |
| `src/theme.ts` | Palette commune (toutes les couleurs de l'app) |
| `src/engine/tracer.ts` | Validation du tracé : projection sur le chemin, tolérance, sens imposé, reprise |
| `src/engine/routes.ts` | La « boucle de tracé » que suivent les personnages : traits dans l'ordre, sauts cachés entre les traits |
| `src/themes/<theme>/` | Un thème = un module : décor, objet de démonstration, transformation, récompense, réactions au tap |
| `src/themes/common/` | Briques partagées : `Convoy` (personnages qui rejouent le tracé), repères point rouge / étoile, final, roues et ombres |
| `src/themes/scenery.ts`, `decor.ts` | Décors vus du dessus, un par thème |
| `src/screens/` | Écrans : accueil, tracé, mot (+ illustrations), espace parents |
| `src/audio.ts`, `src/speech.ts` | Sons synthétisés et lecture vocale (avec les contournements nécessaires pour iOS) |
| `src/ui/transition.ts` | Transition « vague » entre les lettres |
| `ASSETS.md` | Origine et licence de chaque élément visuel ou sonore |

### Ajouter ou ajuster une lettre

Chaque lettre se déclare dans `src/letters.ts`, dans une boîte de 100 × 100 (y vers le bas, haut des majuscules à y = 8, ligne de base à y = 92). Chaque trait est écrit **dans le sens où il doit être tracé**, et son point de départ devient le point rouge :

```ts
{
  id: 'A', char: 'A', set: 'upper', theme: 'avion',
  strokes: [
    { d: 'M50 8 L15 92' },   // trait gauche : du sommet vers le bas
    { d: 'M50 8 L85 92' },   // trait droit
    { d: 'M29 62 L71 62' },  // barre : de gauche à droite
  ],
  word: { text: 'un avion', word: 'avion', picture: 'avion' },
}
```

Le champ `set` (`upper` / `lower` / `digit`) est prévu pour ajouter les minuscules et les chiffres sans changer le moteur : il suffit de déclarer de nouvelles entrées et de les afficher sur l'accueil.

### Régénérer les sons des lettres

Les sons (« mmm », « mmm… moto », « La lettre M fait mmm, comme dans moto ») sont générés une fois avec **Piper** (synthèse vocale libre, hors ligne) à partir des champs `sound`, `altSound` et `word` de `src/letters.ts`, puis livrés dans `public/assets/audio/sons/` :

```bash
scripts/generate-sounds/run.sh                       # voix par défaut : fr_FR-siwis-medium
scripts/generate-sounds/run.sh fr_FR-tom-medium      # avec une autre voix
```

Il faut Python 3, ffmpeg et, la première fois, un accès à huggingface.co pour télécharger la voix. Le script nettoie chaque son (consonnes tenues sans voyelle ajoutée, occlusives avec un « e » minimal), normalise le volume et écrit `index.json` pour la page de contrôle `sons-preview.html`, accessible depuis l'espace parents. Les avis de qualité affichés sur cette page sont dans `scripts/generate-sounds/review.json`.

### Ajouter un thème

1. Créer `src/themes/<id>/index.ts` qui exporte un `ThemeModule` (voir `src/themes/types.ts`) : `decor`, `demoActor`, `transform`, `reward`.
2. Pour un personnage qui suit les traits, réutiliser `Convoy` et `Portals` (`src/themes/common/`). Les thèmes existants (par exemple `voiture` ou `bateau`) servent de modèles.
3. Ajouter l'identifiant dans `ThemeId` (`types.ts`) et l'enregistrer dans `src/themes/index.ts`.

## Licences

Le code, les dessins et les sons de ce dépôt ont été créés pour le projet. La police Andika (écran « mot ») est © SIL International, sous licence SIL Open Font License 1.1. Le détail est dans `ASSETS.md`.
