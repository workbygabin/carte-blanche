import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lireFond } from './lire.ts'
import { pointsDe } from './points.ts'
import { sceneDeZone } from './scene.ts'
import { zoomMaximal } from './viser.ts'
import { ORDRE_DES_ZONES } from './zones.ts'

const fond = lireFond(JSON.parse(readFileSync(new URL('../../donnees/carte-monde.json', import.meta.url), 'utf8')))
const TAILLES = [[343, 420], [343, 560], [700, 760], [1100, 620]] as const

const codesA = (...[zone, largeur, hauteur, k]: [...Parameters<typeof scene>, number]) => new Set(pointsDe(scene(zone, largeur, hauteur), k).map((p) => p.lieu.code))
const scene = (zone: (typeof ORDRE_DES_ZONES)[number], largeur: number, hauteur: number) => sceneDeZone(fond, zone, largeur, hauteur)

describe('les points des petits pays', () => {
  it('ne disparaissent jamais en zoomant', () => {
    for (const zone of ORDRE_DES_ZONES) {
      for (const [largeur, hauteur] of TAILLES) {
        const carte = scene(zone, largeur, hauteur)
        const max = zoomMaximal(carte)
        let avant = new Set<string>()
        for (let k = 1; k <= max; k *= 1.15) {
          const points = new Set(pointsDe(carte, k).map(({ lieu, point }) => `${lieu.a3} ${point}`))
          expect([...avant].filter((p) => !points.has(p)), `${zone}, ${largeur} px, zoom ${k.toFixed(1)}`).toEqual([])
          avant = points
        }
      }
    }
  })

  it('montrent tous les plus petits pays, une fois la carte agrandie', () => {
    const montres = codesA('monde', 343, 420, 64)
    for (const code of ['MC', 'VA', 'SM', 'MT', 'SG', 'MV', 'NR', 'TV', 'KN', 'LI', 'AD', 'BH', 'LU', 'KM']) expect(montres, code).toContain(code)
  })

  it('laissent tranquilles les pays qui se voient', () => {
    for (const [largeur, hauteur] of TAILLES) {
      for (const [zone, codes] of [['monde', ['FR', 'JP', 'VN', 'NZ', 'PT']], ['asie', ['JP', 'KR', 'PH', 'NP']], ['europe', ['BE', 'NL', 'DK', 'SI']]] as const) {
        const points = codesA(zone, largeur, hauteur, 1)
        expect(codes.filter((c) => points.has(c)), `${zone}, ${largeur} px`).toEqual([])
      }
    }
  })
})
