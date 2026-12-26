/** Lit la carte de France. Séparé du chargement, pour servir aussi aux tests et aux scripts. */
import type { Feature, LineString, MultiLineString, MultiPolygon, Polygon } from 'geojson'
import { feature, merge, mesh } from 'topojson-client'
import type { GeometryCollection, MultiPolygon as TopoMulti, Polygon as TopoPoly, Topology } from 'topojson-specification'

export type FormeDeFrance = Feature<Polygon | MultiPolygon, { code: string }>

export type FormesDeFrance = Record<'regions' | 'departements' | 'massifs', Map<string, FormeDeFrance>> & {
  fleuves: Map<string, LineString>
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
  const reliefs = (feature(topo, topo.objects.massifs as GeometryCollection<{ code: string }>).features as FormeDeFrance[]).map((f) => forme(f.properties.code, f.geometry))
  const fleuves = feature(topo, topo.objects.fleuves as GeometryCollection<{ code: string }>).features as Feature<LineString, { code: string }>[]
  return {
    massifs: new Map(reliefs),
    fleuves: new Map(fleuves.map((f) => [f.properties.code, f.geometry])),
    departements: new Map(geometries.map((g) => forme(`D${g.properties.code}`, (feature(topo, g) as Feature<Polygon | MultiPolygon>).geometry))),
    // Une région est la réunion de ses départements.
    regions: new Map([...regions].map(([code, siens]) => forme(`R${code}`, merge(topo, siens)))),
    voisins: merge(topo, voisins.geometries as (TopoPoly | TopoMulti)[]),
    frontieres: mesh(topo, voisins as Parameters<typeof mesh>[1], (a, b) => a !== b),
  }
}
