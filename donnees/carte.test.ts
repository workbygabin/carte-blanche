import { readFileSync } from 'node:fs'
import { geoArea, geoContains } from 'd3-geo'
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { describe, expect, it } from 'vitest'
import insee from './sources/insee-pays-2026.json' with { type: 'json' }
import { AFFICHES_SEULEMENT, TOUS_LES_PAYS } from './perimetre.ts'
import { TERRITOIRES } from './territoires.ts'

type Surface = Polygon | MultiPolygon

const topo = JSON.parse(readFileSync(new URL('./carte-monde.json', import.meta.url), 'utf8')) as Topology
const carte = feature(topo, topo.objects.pays as GeometryCollection<{ a3: string }>) as FeatureCollection<Surface, { a3: string }>
const parCode = new Map<string, Feature<Surface, { a3: string }>>(carte.features.map((f) => [f.properties.a3, f]))
const a3 = new Map(insee.map((p) => [p.code, p.a3]))

const paysA = (lon: number, lat: number) =>
  carte.features.filter((f) => geoContains(f, [lon, lat])).map((f) => f.properties.a3)

/** Lieux sensibles : longitude, latitude, puis le pays attendu sur la carte. */
const POINTS_SENSIBLES: [string, number, number, string][] = [
  ['Simferopol (Crimée)', 34.1, 44.95, 'UKR'],
  ['Kertch (Crimée)', 36.2, 45.3, 'UKR'],
  ['Donetsk', 37.8, 48.0, 'UKR'],
  ['Louhansk', 39.2, 48.57, 'UKR'],
  ['Melitopol', 35.4, 46.85, 'UKR'],
  ['Kherson', 32.7, 46.7, 'UKR'],
  ['Laâyoune (Sahara occidental)', -13.1, 27.1, 'ESH'],
  ['Tifariti (Sahara occidental)', -10.57, 26.16, 'ESH'],
  ['Golan', 35.8, 33.0, 'SYR'],
  ['Quneitra', 35.824, 33.126, 'SYR'],
  ['Mont Hermon', 35.857, 33.416, 'SYR'],
  ['Hargeisa (Somaliland)', 44.06, 9.56, 'SOM'],
  ['Nord de Chypre', 33.4, 35.27, 'CYP'],
  ['Pristina (Kosovo)', 21.17, 42.66, 'XKX'],
  ['Taipei (Taïwan)', 121.5, 25.0, 'TWN'],
  ['Abyei', 28.43, 9.6, 'SDN'],
  ['Bir Tawil', 33.7, 21.87, 'SDN'],
  ['Halaïb', 35.5, 22.5, 'EGY'],
  ['Srinagar (Cachemire)', 74.8, 34.08, 'IND'],
  ['Gilgit (Cachemire)', 74.3, 35.9, 'PAK'],
  ['Glacier du Siachen', 77.1, 35.4, 'IND'],
  ['Aksaï Chin', 79.5, 35.2, 'CHN'],
  ['Jérusalem-Est', 35.24, 31.78, 'PSE'],
  ['Gaza', 34.4, 31.42, 'PSE'],
  ['Ramallah', 35.2, 31.9, 'PSE'],
  ['Akrotiri', 32.97, 34.6, 'CYP'],
]

describe('carte du monde', () => {
  it('dessine chacun des pays interrogés, avec une surface', () => {
    const manquants = TOUS_LES_PAYS.filter((code) => {
      const forme = parCode.get(a3.get(code) ?? '')
      return !forme || !(geoArea(forme) > 0) || geoArea(forme) > 2 * Math.PI
    })
    expect(manquants).toEqual([])
  })

  it('dessine aussi les territoires affichés mais jamais interrogés', () => {
    const codes = { XK: 'XKX', TW: 'TWN', EH: 'ESH' }
    for (const code of AFFICHES_SEULEMENT) expect(parCode.has(codes[code])).toBe(true)
  })

  it('sait nommer tout ce qu’elle dessine', () => {
    const duJeu = new Set(TOUS_LES_PAYS.map((code) => a3.get(code)))
    const autres = [...parCode.keys()].filter((code) => !duJeu.has(code)).sort()
    expect(autres).toEqual(Object.keys(TERRITOIRES).sort())
  })

  it('ne dessine aucun pays deux fois', () => {
    expect(parCode.size).toBe(carte.features.length)
  })

  it.each(POINTS_SENSIBLES)('%s', (_nom, lon, lat, attendu) => {
    expect(paysA(lon, lat)).toEqual([attendu])
  })
})
