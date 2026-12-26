# Les sons

Un fichier MP3 par moment du jeu. Pour changer un son, remplace son fichier en gardant le même nom.
Aucun code à modifier : un son qui manque reste muet.

| Fichier | Quand il se joue |
|---|---|
| `choisir` | on touche un pays ou un lieu sur la carte |
| `juste`, `juste-2`, `juste-3` | bonne réponse, puis la deuxième et la troisième d'affilée |
| `presque` | « Tu y es presque ! » : on peut réessayer |
| `faux` | « Pas tout à fait », ou « Je ne sais pas » |
| `neutre` | « Ni gagné, ni perdu » |
| `refus` | une zone hors du jeu, ou une erreur dans un formulaire |
| `fin` | partie terminée |
| `fete` | un pays ou un lieu devient « Révisé », ou défi du jour à 8 sur 10 et plus |
| `conquete` | un pays entier devient « Révisé » |
| `badge` | un badge gagné, juste après `fin` ou `fete` |
| `touche` | boutons et menu |
| `bascule` | changement de mode ou de réglage |
| `depart` | une partie commence |
| `bienvenue` | premier pseudo, ou compte créé |
| `ami` | une invitation acceptée |

Sans fichier, `juste-2` et `juste-3` jouent `juste`, et `conquete` joue `fete`.

## Ajouter des sons

Avec des fichiers WAV dans un dossier, et l'outil `ffmpeg` :

```bash
npm run sons -- ../sons
```

La commande vérifie les noms, passe chaque son en mono et l'écrit ici. Le code du jeu est public :
n'y mets que des sons dont tu as les droits.
