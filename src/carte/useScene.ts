import { useMemo } from 'react'
import { useFond } from './fond.ts'
import { sceneDeFrance } from './france.ts'
import { sceneDesMers } from './mers.ts'
import { garder, type Scene, sceneDeZone } from './scene.ts'
import { enFrance, type Terrain } from './zones.ts'

/** La carte à jouer d'un terrain, dès que son fond est chargé et sa taille connue. Rien si aucun terrain n'est donné. `lettres` : pour y poser quatre repères. */
export function useScene(terrain: Terrain | undefined, largeur: number, hauteur: number, lettres = false): Scene | undefined {
  const france = useFond(enFrance(terrain) ? 'france' : undefined)
  const monde = useFond(enFrance(terrain) ? undefined : 'detaillee')
  const mers = useFond(terrain === 'mers' ? 'mers' : undefined)
  return useMemo(() => {
    if (!terrain || !largeur || !hauteur) return undefined
    const nom = `${terrain} ${largeur}×${hauteur} ${lettres}`
    if (enFrance(terrain)) return france && garder(nom, () => sceneDeFrance(france, terrain, largeur, hauteur, lettres))
    if (terrain === 'mers') return monde && mers && garder(nom, () => sceneDesMers(monde, mers, largeur, hauteur, lettres))
    return monde && sceneDeZone(monde, terrain, largeur, hauteur)
  }, [france, monde, mers, terrain, largeur, hauteur, lettres])
}
