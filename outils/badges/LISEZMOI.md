# Les badges

Chaque badge est fait de deux images de `public/badges/`, posées l'une sur l'autre :

- `ecaille-….webp` : l'écaille de la tortue. Sa matière dit le niveau, du bronze au diamant ;
- `….webp` : l'objet, toujours le même. Son nom est l'`id` du badge dans `src/jeux/badges.ts`.

Tout est dessiné par `badges.py`, avec Blender, dans le style de la mascotte.

## Changer un badge

1. Modifie sa fonction dans `badges.py`.
2. Lance le rendu, en donnant son nom (sans nom, tout est refait, en cinq minutes environ) :

   ```bash
   blender -b --factory-startup -P outils/badges/badges.py -- /tmp/badges drapeau-asie
   ```

3. Transforme l'image pour le site :

   ```bash
   cwebp -q 84 -resize 288 288 /tmp/badges/drapeau-asie.png -o public/badges/drapeau-asie.webp
   ```

Un nouveau badge demande une fonction, une ligne dans `OBJETS` et une image. `npm test` signale une image qui manque.
Les matières de chaque niveau se règlent dans `src/jeux/badges.ts`.
