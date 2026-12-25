import { readFileSync } from 'node:fs'
import { geoBounds } from 'd3-geo'
import { expect, it } from 'vitest'
import { EXCLUS_PAR_JEU, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import a3 from './codes.ts'
import { COTE, formeReconnaissable, tracer } from './contour.ts'
import { lireFond } from './lire.ts'

const fond = lireFond(JSON.parse(readFileSync('donnees/carte-monde.json', 'utf8')))
const forme = (code: string) => fond.parCode.get(a3[code]!)!
const gardee = (code: string) => formeReconnaissable(code, forme(code))
const points = (code: string) => (gardee(code).geometry.coordinates.flat(gardee(code).geometry.type === 'Polygon' ? 1 : 2) as unknown[]).length

/** En dessous, il ne reste qu'un triangle ou une patate. */
const POINTS_MIN = 26

it('écarte exactement les pays dont la forme est illisible', () => {
  expect(TOUS_LES_PAYS.filter((code) => points(code) < POINTS_MIN).sort()).toEqual(Object.keys(EXCLUS_PAR_JEU.silhouette!).sort())
})

it('garde les îles proches, pas les terres lointaines', () => {
  const [[ouest, sud], [est, nord]] = geoBounds(gardee('FR'))
  expect([ouest, sud, est, nord].map(Math.round)).toEqual([-5, 41, 10, 51])
  expect(geoBounds(gardee('US'))[1][1]).toBeLessThan(50)
  expect(geoBounds(gardee('NO'))[1][1]).toBeLessThan(72)
  // Gaza et la Cisjordanie.
  expect(gardee('PS').geometry.coordinates).toHaveLength(2)
})

it('chaque forme remplit le même carré, sans en sortir', () => {
  for (const code of TOUS_LES_PAYS.filter((c) => !(c in EXCLUS_PAR_JEU.silhouette!))) {
    const nombres = tracer(code, forme(code)).match(/-?[\d.]+/g)!.map(Number)
    expect(Math.min(...nombres), code).toBeGreaterThanOrEqual(1.9)
    expect(Math.max(...nombres), code).toBeLessThanOrEqual(COTE - 1.9)
    expect(Math.max(...nombres) - Math.min(...nombres), code).toBeGreaterThan(COTE * 0.9)
  }
})
