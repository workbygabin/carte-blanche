# La mascotte

Quatre images, une par humeur. Pour changer de mascotte, remplace-les en gardant
exactement les mêmes noms. Aucun code à modifier.

| Fichier | Quand elle apparaît |
|---|---|
| `neutre.png` | sur l'accueil |
| `contente.png` | à la première visite, dans Progrès et en fin de partie |
| `encourage.png` | après une erreur |
| `fete.png` | en fin de partie, quand un pays devient « Connu » |

## Format

- PNG carré de 512 × 512 pixels, fond transparent.
- Le personnage est tourné vers la gauche et occupe environ 80 % du cadre.
- Moins de 200 Ko par image, pour que le site reste rapide.

## Avec Blender

1. Ouvre `outils/mascotte/mascotte.blend` : c'est la tortue actuelle, prête à modifier.
   Tu peux aussi partir de ton propre modèle.
2. Propriétés du rendu → Film → coche « Transparent ».
3. Propriétés de sortie → 512 × 512, format PNG, couleur RGBA.
4. Lance le rendu (F12), puis enregistre l'image sous le bon nom.

Un fichier `.blend` garde en mémoire des chemins de l'ordinateur, qui contiennent
souvent un nom de famille. Ce site est public : n'envoie que les images PNG.
