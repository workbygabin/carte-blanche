/** Lit un fond de carte TopoJSON. Séparé du chargement, pour servir aussi aux tests et aux scripts. */
import type { Feature, FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'

export type Forme = Feature<Polygon | MultiPolygon, { a3: string }>

export interface Fond {
  /** Pays et territoires. */
  pays: Forme[]
  parCode: Map<string, Forme>
  /** Frontières contestées, à dessiner en pointillé. Vide sur la carte légère. */
  pointilles: FeatureCollection<LineString | MultiLineString>
}

export function lireFond(topo: Topology): Fond {
  const collection = feature(topo, topo.objects.pays as GeometryCollection<{ a3: string }>)
  const pays = (collection as FeatureCollection<Polygon | MultiPolygon, { a3: string }>).features
  const lignes = topo.objects.pointilles as GeometryCollection | undefined
  return {
    pays,
    parCode: new Map(pays.map((p) => [p.properties.a3, p])),
    pointilles: (lignes ? feature(topo, lignes) : { type: 'FeatureCollection', features: [] }) as Fond['pointilles'],
  }
}
