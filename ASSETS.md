# Assets et licences

## État actuel (étape 1)

**Aucun fichier tiers n'est inclus.** Tout ce que l'app affiche et fait entendre est produit par le code du dépôt :

| Élément | Fichier | Origine | Licence |
|---|---|---|---|
| Décor vu du dessus (prairie, arbres, buissons, rochers, fleurs, maisons, mare, nuages, oiseaux) | `src/themes/decor.ts` | dessiné en SVG dans le code | celle du dépôt |
| Train : locomotive, tender, wagons (rondins, balles, animaux), draisine, tunnels, heurtoirs, quai, voyageurs | `src/themes/train/drawings.ts` | dessiné en SVG dans le code | celle du dépôt |
| Rails, traverses, ballast | `src/themes/train/index.ts` | généré à partir du chemin de chaque lettre | celle du dépôt |
| Particules (fumée, étoiles, confettis, feux d'artifice) | `src/fx/particles.ts` | Canvas 2D | celle du dépôt |
| Sons (sifflet, tchou, clics, carillons, fanfare…) | `src/audio.ts` | synthétisés avec Web Audio | celle du dépôt |
| Tous les décors et personnages des 26 thèmes | `src/themes/*/`, `src/themes/scenery.ts` | dessinés en SVG dans le code | celle du dépôt |
| Icônes de l'application | `public/icons/` | dessinées en SVG pour le projet, PNG générés à partir du SVG | celle du dépôt |
| Illustrations de l'écran « mot » | `src/screens/pictures.ts` + personnages des thèmes | dessinées en SVG dans le code | celle du dépôt |
| Police **Andika** (écran « mot ») | paquet npm `@fontsource/andika` | © SIL International, https://software.sil.org/andika/ | **SIL Open Font License 1.1** : diffusion libre, crédit dans l'écran Crédits (espace parents) |
| Sons des lettres, « son + mot », phrases (`public/assets/audio/sons/`) | `scripts/generate-sounds/` | générés avec **Piper** (synthèse vocale libre, hors ligne), voix `fr_FR-siwis-medium` entraînée sur le corpus SIWIS (Université d'Édimbourg, https://datashare.is.ed.ac.uk/handle/10283/2353), puis nettoyés et assemblés par le script | voix : **CC BY 4.0** (crédit dans l'écran Crédits) |
| Extraits de comparaison des voix (`public/assets/audio/voix/`, page de contrôle seulement) | `scripts/generate-sounds/` | Piper, voix siwis (CC BY 4.0), tom (AGPLv3), upmc (CC BY-SA 4.0), gilles (CC0), mls (CC BY 4.0) | licences des voix indiquées |

Toutes les couleurs viennent de la palette commune `src/theme.ts`.

## Pourquoi pas encore de Lottie

Le réseau de l'environnement de développement bloque `lottiefiles.com`, `lottie.host` et `assets*.lottiefiles.com` (réponse 403 du proxy). Je n'ai donc pas pu prévisualiser les animations, vérifier leur licence, ni les télécharger.

Il y a aussi une raison de fond : les véhicules qui roulent **sur** la lettre doivent être vus du dessus et articulés (chaque wagon s'oriente selon les rails sous ses propres bogies, la fumée sort de la cheminée, les roues tournent selon la vitesse). Les Lottie de trains, voitures et bateaux qu'on trouve sont presque toutes vues de côté. Ces véhicules restent donc dessinés dans le code. Les Lottie servent surtout pour les personnages d'ambiance (papillons, abeilles, poissons qui sautent, astronaute, animaux de l'écran « mot »).

## Comment ajouter une animation Lottie

1. Télécharger le fichier **Lottie JSON** (pas `.lottie`) et le placer dans `public/assets/lottie/<theme>/<nom>.json`.
2. Ramener ses couleurs à la palette : `node scripts/recolor-lottie.mjs entree.json public/assets/lottie/<theme>/<nom>.json`
3. Le code le charge avec `lottieActor('<theme>', '<nom>', groupe)` (`src/fx/lottie.ts`) ; lottie-web n'est téléchargé que si un fichier existe. Sinon, le dessin SVG reste en place.
4. Ajouter une ligne au tableau ci-dessous (source, auteur, licence, modifications).

## Candidats à vérifier (je n'ai pas pu les ouvrir moi-même)

Licences acceptées : Lottie Simple License (usage commercial autorisé, attribution non obligatoire mais encouragée ; les fichiers redistribués restent sous la même licence), CC0, CC BY (avec crédit dans l'écran Crédits).

| Thème | Élément | Où chercher | Remarque |
|---|---|---|---|
| Fleurs | papillon | https://lottiefiles.com/free-animation/butterfly-flying-iLaJ7ODbRC | annoncé « Free, Lottie Simple License », JSON ≈ 17 Ko. Style plat à confirmer |
| Fleurs | papillons, abeilles | https://lottiefiles.com/free-animations/butterfly | 90 animations gratuites ; choisir un auteur qui a aussi une abeille |
| Train | (ambiance seulement) | https://lottiefiles.com/free-animations/trains | les trains seront vus de côté : à utiliser pour l'écran « mot », pas sur les rails |
| Rivière | poisson qui saute, éclaboussure | https://lottiefiles.com/free-animations/fish | à faire |
| Espace | astronaute qui flotte, planète qui tourne | https://lottiefiles.com/free-animations/astronaut | à faire |

**Règle de cohérence** : prendre au maximum un ou deux auteurs, en style plat sans contour, puis tout passer au script de recoloration. Si une animation ne colle pas, on la redessine en SVG plutôt que de casser l'unité visuelle.

## Fichiers intégrés

_(aucun pour l'instant)_
