/** Lit la carte des mers. Séparé du chargement, pour servir aussi aux tests. */
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'

/** L'échelle de la projection Equal Earth où les dégradés sont dessinés. */
export const ECHELLE_DES_FORMES = 6500

/** Une mer dessinée en couches emboîtées, du bord vers le centre. `n` : combien il en faut pour la couleur pleine. */
export interface DegradeDeMer {
  n: number
  couches: string[]
}

/** `code` pour une mer à placer, `nom` pour les autres. */
export type FormeDeMer = Feature<Polygon | MultiPolygon, { code?: string; nom?: string; degrade?: DegradeDeMer }>

export const formesDesMers = (topo: Topology & { degrades?: Record<string, DegradeDeMer> }): FormeDeMer[] =>
  (feature(topo, topo.objects.mers as GeometryCollection).features as FormeDeMer[]).map((f) => {
    const degrade = topo.degrades?.[f.properties.code ?? '']
    return degrade ? { ...f, properties: { ...f.properties, degrade } } : f
  })

/** Les points d'une couche, un tour par morceau. */
export const toursDe = (couche: string): [number, number][][] =>
  couche.split('z').filter(Boolean).map((tour) => {
    const n = tour.match(/-?\d+/g)!.map(Number)
    let [x, y] = [0, 0]
    return Array.from({ length: n.length / 2 }, (_, i) => [(x += n[2 * i]!), (y += n[2 * i + 1]!)])
  })
