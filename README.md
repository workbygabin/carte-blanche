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
| `npm run controle:installer` | Active le contrôle avant chaque commit |

Chaque envoi sur `main` relance les tests, puis met le site en ligne s'ils passent.

## Où changer quoi

| Pour changer… | Fichier |
|---|---|
| Le nom du site | `src/config/site.ts` (une seule constante) |

## Avant de publier

Un contrôle bloque les commits qui contiennent une clé, un chemin de la machine ou un mot privé.
La liste de ces mots se trouve hors du repo, dans `../mots-prives.txt`. Sans elle, aucun commit n'est possible.
