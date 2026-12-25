import { useMemo } from 'react'
import { useFond } from './fond.ts'
import type { FormesDeFrance } from './formes-de-france.ts'
import { sceneDeFrance } from './france.ts'
import type { Fond } from './lire.ts'
import { garder, type Scene, sceneDeZone } from './scene.ts'
import { enFrance, type Terrain } from './zones.ts'

/** La carte à jouer d'une zone du monde ou de la France, dès que son fond est chargé et sa taille connue. Rien si aucun terrain n'est donné. `lettres` : pour y poser quatre repères. */
export function useScene(terrain: Terrain | undefined, largeur: number, hauteur: number, lettres = false): Scene | undefined {
  const fond = useFond(enFrance(terrain) ? 'france' : 'detaillee')
  return useMemo(() => {
    if (!terrain || !fond || !largeur || !hauteur) return undefined
    return enFrance(terrain)
      ? garder(`${terrain} ${largeur}×${hauteur} ${lettres}`, () => sceneDeFrance(fond as FormesDeFrance, terrain, largeur, hauteur, lettres))
      : sceneDeZone(fond as Fond, terrain, largeur, hauteur)
  }, [fond, terrain, largeur, hauteur, lettres])
}
