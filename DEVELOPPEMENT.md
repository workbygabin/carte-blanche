# Développement

Le site est statique : une fois construit, ce ne sont que des fichiers. Il ne fait aucun appel extérieur pendant le jeu.

## Lancer le site

Il faut Node 24 ou plus récent.

```bash
npm ci
npm run dev
```

| Commande | Effet |
|---|---|
| `npm test` | Tests du moteur, des réponses écrites et des données |
| `npm run build` | Contrôle des types et construction du site dans `dist/` |
| `npm run test:e2e` | Parcours complets dans un navigateur, sur le site construit |
| `npm run donnees` | Compare noms et capitales avec les sources officielles gardées dans `donnees/sources/` |
| `npm run icones` | Redessine les icônes de l'écran d'accueil |
| `npm run images` | Refait les images du README, avec `npm run preview` lancé dans un autre terminal |
| `npm run cartes` | Refait les cartes vierges en PDF de `public/cartes/` |
| `npm run sons -- ../sons` | Transforme des sons WAV en MP3 pour le jeu |
| `npm run controle:installer` | Active le contrôle avant chaque commit |

Chaque envoi sur `main` relance les tests, puis met le site en ligne s'ils passent.

## Où changer quoi

| Pour changer… | Fichier |
|---|---|
| Le nom du site | `src/config/site.ts` (une seule constante) |
| Les pays interrogés, affichés seulement ou exclus d'un jeu | `donnees/perimetre.ts` (le seul fichier à modifier) |
| Un nom, une réponse acceptée, une capitale, une explication | `donnees/pays.json` |
| Une réponse refusée à tort, ou acceptée à tort | `donnees/pays.json` (`variantes` pour un autre nom, `fautes` pour une orthographe à corriger) ou `donnees/faux-amis.ts` |
| Les drapeaux qui se ressemblent | `donnees/drapeaux-proches.ts` |
| Les pays sans silhouette, car trop petits | `SANS_FORME`, dans `donnees/perimetre.ts` |
| Les régions et les départements, le tracé des massifs et des fleuves | `scripts/donnees/construire-france.ts`, qui écrit `donnees/france.json` et `donnees/carte-france.json` |
| Les mers, les villes, les massifs et les fleuves à placer, avec leur phrase d'aide | `donnees/lieux-choisis.ts`, puis relancer `construire-france.ts` et `construire-mers.ts` |
| Les contours des mers | `scripts/donnees/construire-mers.ts`, qui écrit `donnees/mers.json` et `donnees/carte-mers.json`. Leurs formes en dégradé : `scripts/donnees/degrades-des-mers.ts` |
| Les cadres de l'outre-mer | `src/carte/france.ts` |
| Un drapeau | `public/drapeaux/`, une image par code de pays, faite par `scripts/donnees/recuperer-drapeaux.ts` |
| La mascotte | `public/mascotte/` (mode d'emploi : `outils/mascotte/LISEZMOI.md`) |
| Le logo et l'icône | `src/ui/Logo.tsx` et `public/icone.svg`, puis `npm run icones` |
| Les questions et les nouveautés d'une partie | `src/moteur/composer.ts` |
| La durée visée, et le nombre de questions selon le rythme du joueur | `src/moteur/rythme.ts` |
| Les jours avant chaque révision | `src/moteur/suivi.ts` |
| Les couleurs, en clair et en sombre | `src/styles/base.css` |
| Les écrans de la première visite | `src/pages/Bienvenue.tsx` |
| Les kilomètres gagnés (« xp » dans le code), et ce que le classement compte par jour | `src/jeux/palmares.ts` |
| Les badges, leurs noms et leurs paliers | `src/jeux/badges.ts` (ne jamais changer un `id`) |
| Les images des badges | `public/badges/` (mode d'emploi : `outils/badges/LISEZMOI.md`) |
| Les sons | `src/sons/` (mode d'emploi : `src/sons/LISEZMOI.md`) |
| Ce qui est gardé pour jouer sans Internet | `scripts/hors-ligne.ts` pour la liste, `src/hors-ligne/service.js` pour le reste |
| Les pages à lire, le plan du site, `robots.txt` et `llms.txt` | `scripts/pages/` pour le texte et les cartes (changer `revue` avec le texte), `src/config/fiches.ts` pour les adresses |
| Les questions du défi du jour | `src/jeux/defi.ts` |

Après un changement dans `donnees/`, lancer `npm test` : les contrôles signalent un pays sans nom, sans drapeau,
sans capitale ou sans forme sur la carte, et une réponse qui passerait pour deux pays.

## Publier une version

Une mise à jour en ligne est une version. Le second numéro change à chaque fois (V1.1, V1.2), le premier à chaque grande étape (V2).

1. Décrire la version en tête de `donnees/versions.ts` : la page Nouveautés et la fiche publique s'y lisent.
2. Reporter son numéro dans `package.json` et dans le tableau du README. `npm test` vérifie que les trois concordent.
3. Envoyer sur `main`, et attendre que le site soit en ligne.
4. Lancer `npm run version:publier` : la version apparaît dans les « Releases » de GitHub. Il faut l'outil `gh`.

## Les comptes

Tout ce qui parle à Firebase est dans `src/compte/nuage.ts`, chargé seulement quand un compte est utile. `src/compte/compte.ts` décide quand envoyer et recevoir les parties.

`firebase/firestore.rules` dit qui peut lire et écrire quoi. Après un changement, il faut coller le fichier dans la console Firebase
(Firestore Database, onglet Règles), **avant** de mettre le site en ligne.

`npm run test:comptes` essaie les règles et les comptes sur un faux Firebase. Il faut Java 21 ou plus ; GitHub Actions le lance à chaque fois.

## Remettre les données à jour

À faire une fois par an environ, car un pays peut changer de nom, de capitale ou de drapeau.

```bash
node scripts/donnees/recuperer-sources.ts
npm run donnees
```

`git diff donnees/sources` montre alors ce qui a changé. Les autres scripts de `scripts/donnees/` refont le fond de
carte, les drapeaux et l'endroit où chaque pays est montré.

## Avant de publier

Un contrôle bloque les commits qui contiennent une clé, un chemin de la machine ou un mot privé.
La liste de ces mots se trouve hors du repo, dans `../mots-prives.txt`. Sans elle, aucun commit n'est possible.
