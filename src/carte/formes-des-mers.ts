/** Lit la carte des mers. Séparé du chargement, pour servir aussi aux tests. */
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'

/** `code` pour une mer à placer, `nom` pour les autres. */
export type FormeDeMer = Feature<Polygon | MultiPolygon, { code?: string; nom?: string }>

export const formesDesMers = (topo: Topology): FormeDeMer[] => feature(topo, topo.objects.mers as GeometryCollection).features as FormeDeMer[]
