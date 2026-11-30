# Lettres : j'apprends à tracer les lettres

Application pour enfants de 3-4 ans, en français : on trace chaque lettre majuscule avec le doigt, dans l'ordre et le sens enseignés en maternelle, puis la lettre prend vie. Chaque lettre a son propre thème et son propre décor, et le thème rejoue exactement le tracé de l'enfant : un avion roule et décolle sur le A, un bateau navigue sur le B, un train parcourt le T…

**Version en ligne : https://mterpan.github.io/Letters_and_numbers/**

C'est une application web installable (PWA) : pas d'App Store, pas de compte. Une fois installée, elle s'ouvre en plein écran comme une vraie app et fonctionne **sans connexion**.

## Les 26 thèmes

Chaque thème porte le nom d'un mot qui commence par sa lettre. Après la récompense, ce mot sert à faire entendre le son de la lettre (« mmm… moto »).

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

1. **Accueil** : trois grandes tuiles animées, sans texte : **Formes** (une vague), **Lettres** (un A), **Chiffres** (un 3). Chacune ouvre la grille de sa collection, où une étoile apparaît sur ce qui est déjà réussi (progression gardée par collection).
2. **Tracé** : la lettre apparaît en grand. Un point rouge qui pulse montre où commencer, des petites flèches montrent le sens, et le personnage du thème fait le geste une fois. L'enfant trace ; le trait se remplit derrière son doigt. S'il sort du trait ou recule, rien ne se passe (pas d'erreur, pas de son négatif). S'il lève le doigt, il reprend là où il s'était arrêté.
3. **Récompense** : la lettre se transforme (piste, route, rivière, rails, fleurs…), puis le thème s'anime en suivant les traits dans l'ordre et le sens du tracé. Entre deux traits, le personnage plonge dans l'étoile d'arrivée et ressort au point rouge suivant, comme le doigt qu'on lève. Final en feu d'artifice. On peut toucher les personnages et le décor pour les faire réagir.
4. **Le son de la lettre** : la lettre et une illustration ; on entend le son de la lettre, pas son nom (« mmm », « mmm », puis « mmm… moto »), et la lettre pulse en même temps. Toucher la lettre rejoue le son, toucher l'image rejoue « mmm… moto ». Ce qui est montré dépend du mode choisi par les parents (voir plus bas).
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

- Tout est téléchargé à la première ouverture (moins de 1 Mo). Ensuite l'app fonctionne en mode avion.
- Les mises à jour s'installent toutes seules la prochaine fois que l'app est ouverte avec une connexion. Pour être sûr d'avoir la dernière version, fermer complètement l'app (la balayer vers le haut dans le sélecteur d'apps) et la rouvrir deux fois.

## Espace parents

Sur l'accueil, **appui long de 2 secondes** sur l'engrenage pâle en haut à droite (un anneau se remplit). On y trouve :

- **Démo des récompenses** : joue directement l'animation de n'importe quelle lettre, sans tracer.
- **Tolérance du tracé** : de « Précis » à « Facile » (distance autorisée entre le doigt et la lettre).
- **Écran entre les lettres** : trois modes selon l'âge.
  - **Petit** (3 ans, par défaut) : le son seulement, aucun texte ; le nom de la lettre n'est jamais dit.
  - **Moyen** (4 ans) : le son et le mot écrit en minuscules, l'initiale s'allume quand son son est joué.
  - **Grand** (5 ans) : « La lettre M fait mmm, comme dans moto », le mot écrit, la majuscule à côté de la minuscule.
- **Sons des lettres** : l'enregistrement guidé (voir ci-dessous).
- **Voix de l'appareil** : utilisée pour les mots qui ne sont pas enregistrés, avec un bouton pour la tester.
- **Progression** : effacer les étoiles gagnées.
- **Crédits**.

Le bouton haut-parleur (accueil, tracé, écran mot) coupe tous les sons et la voix.

### Enregistrer les sons des lettres

Les voix de synthèse prononcent très mal les sons isolés (« mmm », « sss », « be »), alors les sons sont enregistrés par un parent, une seule fois, depuis l'espace parents → **Enregistrer les sons** (environ 10 minutes pour les 26 lettres).

- Pour chaque lettre, l'écran indique quoi dire et comment : « mmm » tenu une seconde, « be » bref avec un tout petit « e », jamais le nom de la lettre. Pour le H, un petit souffle.
- Toucher **Enregistrer**, attendre « Parlez ! », dire le son, toucher **Arrêter**. L'app coupe les silences, ajuste le volume et fait réécouter. On peut refaire ou effacer.
- **Le son** est le seul enregistrement nécessaire. **Le mot** (« moto ») est facultatif : sans lui, c'est la voix de l'appareil qui le dit. **La phrase** du mode Grand est facultative aussi : sans elle, l'app enchaîne le son et le mot.
- Une lettre sans son enregistré n'en joue pas : mieux vaut pas de son qu'un son faux.
- Les enregistrements restent sur l'appareil et fonctionnent hors ligne. **Exporter** crée un fichier `lettres-sons.json` (sur iPhone : « Enregistrer dans Fichiers » ou AirDrop), **Importer** le charge sur un autre appareil.
- Au premier enregistrement, le navigateur demande l'accès au micro. S'il a été refusé : sur iPhone, **Réglages → Safari → Micro**.

## Dépannage

**Pas de son.**
- Sur iPhone, les bruitages suivent le bouton silencieux : vérifier qu'il n'est pas activé, et monter le volume.
- Toucher l'écran une fois : iOS n'autorise le son qu'après un toucher. Si le son s'était coupé, ce toucher le relance.
- Vérifier que le haut-parleur de l'app n'est pas barré.

**On n'entend pas le son de la lettre.** Vérifier dans l'espace parents que le son de cette lettre est enregistré (pastille verte dans « Enregistrer les sons »).

**Les mots ne sont pas lus.**
- L'app utilise la voix française de l'appareil, et ne lit rien plutôt que d'utiliser une voix anglaise. L'espace parents indique quelle voix est trouvée.
- Sur iPhone, on peut installer ou changer la voix dans **Réglages → Accessibilité → Contenu énoncé → Voix → Français**.
- Sur iOS, la voix et les bruitages partagent la même sortie audio : pendant que le mot est lu, les bruitages sont mis en pause.
- Pour ne plus dépendre de la voix de l'appareil, enregistrer aussi les mots (« Enregistrer les sons »).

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
- `#word=A` affiche directement son écran « mot » ;
- `#record=A` ouvre l'enregistrement des sons sur la lettre A.

Technique : Vite + TypeScript sans framework ; tout est dessiné en SVG dans le code, particules en Canvas 2D, bruitages synthétisés avec Web Audio (aucun fichier son), sons des lettres enregistrés dans l'app (MediaRecorder, IndexedDB), mots avec `speechSynthesis` quand ils ne sont pas enregistrés, PWA avec `vite-plugin-pwa` (Workbox). Poids total ≈ 0,5 Mo.

### Organisation du code

| Fichier | Rôle |
|---|---|
| `src/items.ts` | Format commun d'un élément à tracer (lettre, chiffre, forme) : traits, thème, mot, son |
| `src/collections.ts` | Les collections (Formes, Lettres, Chiffres) : ordre, grille, réglages de tracé |
| `src/letters.ts`, `src/numbers.ts`, `src/shapes.ts` | **Données** de chaque collection, au même format : traits (chemins SVG dans le sens du tracé), thème, mot |
| `src/modes.ts` | Les trois modes selon l'âge (un mode = une configuration) |
| `src/recording/` | Enregistrement des sons : micro, nettoyage (silences, volume), stockage, export/import, lecture |
| `src/theme.ts` | Palette commune (toutes les couleurs de l'app) |
| `src/engine/tracer.ts` | Validation du tracé : projection sur le chemin, tolérance, sens imposé, reprise |
| `src/engine/routes.ts` | La « boucle de tracé » que suivent les personnages : traits dans l'ordre, sauts cachés entre les traits |
| `src/themes/<theme>/` | Un thème = un module : décor, objet de démonstration, transformation, récompense, réactions au tap |
| `src/themes/common/` | Briques partagées : `Convoy` (personnages qui rejouent le tracé), repères point rouge / étoile, final, roues et ombres |
| `src/themes/scenery.ts`, `decor.ts` | Décors vus du dessus, un par thème |
| `src/screens/` | Écrans : accueil, tracé, mot (+ illustrations), espace parents, enregistrement des sons |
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

### Ajouter un thème

1. Créer `src/themes/<id>/index.ts` qui exporte un `ThemeModule` (voir `src/themes/types.ts`) : `decor`, `demoActor`, `transform`, `reward`.
2. Pour un personnage qui suit les traits, réutiliser `Convoy` et `Portals` (`src/themes/common/`). Les thèmes existants (par exemple `voiture` ou `bateau`) servent de modèles.
3. Ajouter l'identifiant dans `ThemeId` (`types.ts`) et l'enregistrer dans `src/themes/index.ts`.

## Licences

Le code, les dessins et les bruitages de ce dépôt ont été créés pour le projet. Les sons des lettres sont enregistrés par chaque famille et ne quittent pas l'appareil. La police Andika (écran « mot ») est © SIL International, sous licence SIL Open Font License 1.1. Le détail est dans `ASSETS.md`.
