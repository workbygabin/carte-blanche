/**
 * Calcule où montrer chaque pays sur la carte : `donnees/ancres.json`.
 *
 *   node scripts/donnees/calculer-ancres.ts
 *
 * L'ancre d'un pays est le centre du plus grand cercle qui tient dans ses frontières, et
 * son épaisseur est le diamètre de ce cercle, en kilomètres. Un centre de gravité ne
 * conviendrait pas : celui de la Croatie tombe en Bosnie, celui de Kiribati en pleine mer.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoDistance } from 'd3-geo'
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import polylabel from 'polylabel'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { Ancre } from '../../donnees/ancres.ts'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import CODES from '../../src/carte/codes.ts'

const DONNEES = resolve(dirname(fileURLToPath(import.meta.url)), '../../donnees')
const RAYON = 6371

type Point = [number, number]

/** Pays montrés ailleurs qu'en leur point le plus large, pour tomber là où on les cherche. */
const LIEUX_CHOISIS: Record<string, { lieu: Point; exact?: true; raison: string }> = {
  RU: { lieu: [44, 57], exact: true, raison: 'à l’est de Moscou, plutôt qu’au milieu de la Sibérie' },
  MY: { lieu: [102.2, 4], raison: 'la péninsule, où se trouve la capitale, plutôt que Bornéo' },
  KI: { lieu: [173.1, 1.4], raison: 'Tarawa, l’île de la capitale, plutôt que Kiritimati, à 3 000 km' },
}

/** Un archipel minuscule et dispersé a un repère par groupe d'îles. Distances en kilomètres. */
const PETIT = 20
const DISPERSE = 500
const ILE_MINIMUM = 15

const topo = JSON.parse(readFileSync(resolve(DONNEES, 'carte-monde.json'), 'utf8')) as Topology
const carte = feature(topo, topo.objects.pays as GeometryCollection<{ a3: string }>) as FeatureCollection<Polygon | MultiPolygon, { a3: string }>
const parCode = new Map(carte.features.map((f) => [f.properties.a3, f.geometry]))

const km = (a: Point, b: Point) => geoDistance(a, b) * RAYON
const arrondi = (n: number, decimales: number) => Number(n.toFixed(decimales))

function mesurer(coordinates: number[][][]) {
  const morceau: Polygon = { type: 'Polygon', coordinates }
  const [lon, lat] = geoCentroid(morceau)
  // Projection locale en kilomètres : elle garde les surfaces, et presque les distances.
  const projection = geoAzimuthalEqualArea().rotate([-lon, -lat]).scale(RAYON).translate([0, 0]).precision(0)
  const plan = coordinates.map((anneau) => anneau.map((p) => projection(p as Point)!))
  const pole = polylabel(plan, 0.2) as unknown as number[] & { distance: number }
  return { lieu: projection.invert!([pole[0]!, pole[1]!])! as Point, epaisseur: 2 * pole.distance, km2: geoArea(morceau) * RAYON ** 2 }
}

const ancres: Record<string, Ancre> = {}
for (const code of TOUS_LES_PAYS) {
  const geometrie = parCode.get(CODES[code]!)
  if (!geometrie) throw new Error(`${code} n'est pas sur la carte`)
  const morceaux = (geometrie.type === 'Polygon' ? [geometrie.coordinates] : geometrie.coordinates).map(mesurer)
  const choix = LIEUX_CHOISIS[code]
  const plusLarge = (a: (typeof morceaux)[number], b: (typeof morceaux)[number]) => (a.epaisseur >= b.epaisseur ? a : b)
  const plusProche: typeof plusLarge = (a, b) => (km(choix!.lieu, a.lieu) <= km(choix!.lieu, b.lieu) ? a : b)
  const principal = morceaux.reduce(choix && !choix.exact ? plusProche : plusLarge)
  const lieux: Point[] = [choix?.exact ? choix.lieu : principal.lieu]
  if (principal.epaisseur < PETIT)
    for (const m of morceaux.sort((a, b) => b.km2 - a.km2))
      if (m.km2 >= ILE_MINIMUM && lieux.every((l) => km(l, m.lieu) > DISPERSE)) lieux.push(m.lieu)
  ancres[code] = {
    lieux: lieux.map(([lon, lat]) => [arrondi(lon, 3), arrondi(lat, 3)]),
    epaisseur: arrondi(principal.epaisseur, principal.epaisseur < 10 ? 1 : 0),
  }
}

const lignes = Object.entries(ancres).map(([code, a]) => `  ${JSON.stringify(code)}: ${JSON.stringify(a)}`)
writeFileSync(resolve(DONNEES, 'ancres.json'), `{\n${lignes.join(',\n')}\n}\n`)

const minces = Object.entries(ancres).sort(([, a], [, b]) => a.epaisseur - b.epaisseur)
console.log(`${lignes.length} pays. Les plus petits : ${minces.slice(0, 12).map(([c, a]) => `${c} ${a.epaisseur} km`).join(', ')}`)
console.log(`Archipels à plusieurs repères : ${minces.filter(([, a]) => a.lieux.length > 1).map(([c, a]) => `${c} (${a.lieux.length})`).join(', ')}`)
for (const [code, { raison }] of Object.entries(LIEUX_CHOISIS)) console.log(`Lieu choisi à la main pour ${code} : ${raison}`)
