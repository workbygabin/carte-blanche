/** Lit la carte de France. Séparé du chargement, pour servir aussi aux tests et aux scripts. */
import type { Feature, MultiLineString, MultiPolygon, Polygon } from 'geojson'
import { feature, merge, mesh } from 'topojson-client'
import type { GeometryCollection, MultiPolygon as TopoMulti, Polygon as TopoPoly, Topology } from 'topojson-specification'
import type { TypeDeLieu } from '../../donnees/france.ts'

export type FormeDeFrance = Feature<Polygon | MultiPolygon, { code: string }>

export type FormesDeFrance = Record<TypeDeLieu, Map<string, FormeDeFrance>> & {
  /** Les pays autour, pour se repérer, et les frontières entre eux. */
  voisins: MultiPolygon
  frontieres: MultiLineString
}

export function formesDeFrance(topo: Topology): FormesDeFrance {
  type Departement = (TopoPoly | TopoMulti) & { properties: { code: string; region: string } }
  const geometries = (topo.objects.departements as GeometryCollection).geometries as Departement[]
  const forme = (code: string, geometry: Polygon | MultiPolygon): [string, FormeDeFrance] => [code, { type: 'Feature', properties: { code }, geometry }]
  const regions = new Map<string, Departement[]>()
  for (const g of geometries) regions.set(g.properties.region, [...(regions.get(g.properties.region) ?? []), g])
  const voisins = topo.objects.voisins as GeometryCollection
  return {
    departements: new Map(geometries.map((g) => forme(`D${g.properties.code}`, (feature(topo, g) as Feature<Polygon | MultiPolygon>).geometry))),
    // Une région est la réunion de ses départements.
    regions: new Map([...regions].map(([code, siens]) => forme(`R${code}`, merge(topo, siens)))),
    voisins: merge(topo, voisins.geometries as (TopoPoly | TopoMulti)[]),
    frontieres: mesh(topo, voisins as Parameters<typeof mesh>[1], (a, b) => a !== b),
  }
}
