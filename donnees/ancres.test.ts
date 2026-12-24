import { readFileSync } from 'node:fs'
import { geoContains, geoDistance } from 'd3-geo'
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { describe, expect, it } from 'vitest'
import CODES from '../src/carte/codes.ts'
import { ANCRES } from './ancres.ts'
import { TOUS_LES_PAYS } from './perimetre.ts'

const topo = JSON.parse(readFileSync(new URL('./carte-monde.json', import.meta.url), 'utf8')) as Topology
const carte = feature(topo, topo.objects.pays as GeometryCollection<{ a3: string }>) as FeatureCollection<Polygon | MultiPolygon, { a3: string }>

describe('repères des pays', () => {
  it('chaque pays interrogé a le sien', () => {
    expect(Object.keys(ANCRES).sort()).toEqual([...TOUS_LES_PAYS].sort())
    for (const [code, { epaisseur }] of Object.entries(ANCRES)) expect(epaisseur, code).toBeGreaterThan(0.5)
  })

  // Si la carte change, relancer `node scripts/donnees/calculer-ancres.ts`.
  it('chaque repère tombe dans son pays', () => {
    for (const [code, { lieux }] of Object.entries(ANCRES)) {
      const forme = carte.features.find((f) => f.properties.a3 === CODES[code])!
      for (const lieu of lieux) expect(geoContains(forme, lieu), `${code} ${lieu}`).toBe(true)
    }
  })

  it('deux pays sont toujours assez écartés pour que le doigt les distingue', () => {
    const tous = Object.entries(ANCRES).flatMap(([code, { lieux }]) => lieux.map((lieu) => ({ code, lieu })))
    // Les plus proches : Sainte-Lucie et Saint-Vincent, à 74 km.
    for (const a of tous)
      for (const b of tous)
        if (a.code < b.code) expect(geoDistance(a.lieu, b.lieu) * 6371, `${a.code} et ${b.code}`).toBeGreaterThan(70)
  })
})
