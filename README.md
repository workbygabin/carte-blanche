# Carte Blanche

Un jeu gratuit, en français, pour apprendre la géographie : drapeaux, capitales et pays sur la carte.
Le site est statique, sans publicité, sans traceur et sans appel extérieur pendant le jeu.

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
| `npm run controle:installer` | Active le contrôle avant chaque commit |

Chaque envoi sur `main` relance les tests, puis met le site en ligne s'ils passent.

## Où changer quoi

| Pour changer… | Fichier |
|---|---|
| Le nom du site | `src/config/site.ts` (une seule constante) |
| Les pays interrogés, affichés seulement ou exclus d'un jeu | `donnees/perimetre.ts` (le seul fichier à modifier) |
| Un nom, une réponse acceptée, une capitale, une explication | `donnees/pays.json` |
| Une réponse refusée à tort, ou acceptée à tort | `donnees/pays.json` (`variantes`) ou `donnees/faux-amis.ts` |
| Les drapeaux qui se ressemblent | `donnees/drapeaux-proches.ts` |
| Un drapeau | `public/drapeaux/`, un fichier SVG par code de pays |
| La mascotte | `public/mascotte/`, avec son mode d'emploi |
| Le logo et l'icône | `src/ui/Logo.tsx` et `public/icone.svg`, puis `npm run icones` |
| Le nombre de questions et de nouveautés par partie | `src/moteur/composer.ts` |
| Les jours avant chaque révision | `src/moteur/suivi.ts` |

Après un changement dans `donnees/`, lancer `npm test` : les contrôles signalent un pays sans nom, sans drapeau,
sans capitale ou sans forme sur la carte, et une réponse qui passerait pour deux pays.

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
