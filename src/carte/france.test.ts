import { readFileSync } from 'node:fs'
import { geoArea } from 'd3-geo'
import { describe, expect, it } from 'vitest'
import { lieuDe, LIEUX } from '../../donnees/lieux.ts'
import { formesDeFrance } from './formes-de-france.ts'
import { bienEcartesEnFrance, cadrer, sceneDeFrance } from './france.ts'
import { aLEcran, viser, VUE_ENTIERE } from './viser.ts'
import { TERRAINS_DE_FRANCE } from './zones.ts'

const formes = formesDeFrance(JSON.parse(readFileSync(new URL('../../donnees/carte-france.json', import.meta.url), 'utf8')))
/** Petit téléphone, téléphone, téléphone couché, ordinateur. */
const CADRES = [[288, 300], [336, 420], [640, 220], [1080, 560]] as const

describe('les lieux', () => {
  it('compte 18 régions et 101 départements, outre-mer compris', () => {
    expect(LIEUX.regions).toHaveLength(18)
    expect(LIEUX.departements).toHaveLength(101)
    for (const code of ['971', '972', '973', '974', '976']) expect(lieuDe(`D${code}`), code).toBeDefined()
  })

  it('chaque département est dans une région du jeu, et chaque région a une forme', () => {
    for (const { nom, region } of LIEUX.departements) expect(lieuDe(region!), nom).toBeDefined()
    for (const type of ['regions', 'departements', 'massifs', 'fleuves'] as const) for (const { code } of LIEUX[type]) expect(formes[type].has(code), code).toBe(true)
  })

  it('garde des surfaces proches de la réalité', () => {
    // Superficies publiées par l'Insee, en km². L'estran et les lacs expliquent quelques pour cent.
    for (const [code, km2] of Object.entries({ D33: 9976, D75: 105, D48: 5167, D2A: 4014, D974: 2504, D976: 374, D972: 1128, R84: 69711, R94: 8680, R53: 27208 })) {
      const surface = geoArea(formes[code.startsWith('R') ? 'regions' : 'departements'].get(code)!) * 6371 ** 2
      expect(Math.abs(surface / km2 - 1), `${code} : ${Math.round(surface)} km²`).toBeLessThan(0.06)
    }
  })
})

describe('la carte de France', () => {
  for (const [largeur, hauteur] of CADRES)
    it(`montre chaque lieu à sa place, dans un cadre de ${largeur} × ${hauteur}`, () => {
      for (const type of TERRAINS_DE_FRANCE) {
        const scene = sceneDeFrance(formes, type, largeur, hauteur)
        for (const lieu of scene.lieux) {
          const [[x, y]] = lieu.points as [[number, number]]
          expect(x > 0 && x < largeur && y > 0 && y < hauteur, lieu.nom).toBe(true)
          // Une ville et un fleuve n'ont pas de surface : on les touche de près.
          if (type !== 'villes' && type !== 'fleuves') expect(scene.lieuEn([x, y])?.nom, lieu.nom).toBe(lieu.nom)
          // L'aller et le retour entre l'écran et le globe tombent au même endroit, même dans un cartouche.
          const retour = scene.position(scene.geographie([x, y])!)!
          expect(Math.hypot(retour[0] - x, retour[1] - y), lieu.nom).toBeLessThan(0.01)
        }
      }
    })

  it('un doigt choisit chaque lieu en quatre touchers au plus', () => {
    for (const [largeur, hauteur] of CADRES)
      for (const type of TERRAINS_DE_FRANCE) {
        const scene = sceneDeFrance(formes, type, largeur, hauteur)
        for (const lieu of scene.lieux) {
          let vue = VUE_ENTIERE
          let trouve: string | undefined
          let touchers = 0
          while (!trouve && touchers++ < 6) {
            const [x, y] = aLEcran(vue, lieu.points[0]!)
            const visee = viser(scene, vue, [x + 2, y - 2], 'doigt')
            if (visee.type === 'choisir') trouve = visee.lieu.nom
            else if (visee.type === 'zoomer') vue = visee.vue
          }
          expect(trouve, `${type} ${largeur}`).toBe(lieu.nom)
          expect(touchers, `${lieu.nom} ${largeur}`).toBeLessThanOrEqual(4)
        }
      }
  })

  it('une correction garde les deux lieux dans le cadre', () => {
    const scene = sceneDeFrance(formes, 'departements', 336, 300)
    const [paris, ...autres] = scene.lieux
    for (const autre of autres) {
      const vue = cadrer(scene, [paris!, autre])
      for (const lieu of [paris!, autre]) {
        const [x, y] = aLEcran(vue, lieu.points[0]!)
        expect(x > 0 && x < 336 && y > 0 && y < 300, autre.nom).toBe(true)
      }
    }
  })

  it('deux lettres voisines ne se proposent pas ensemble', () => {
    expect(bienEcartesEnFrance(['D75', 'D92'])).toBe(false)
    expect(bienEcartesEnFrance(['D971', 'D972'])).toBe(false)
    expect(bienEcartesEnFrance(['D29', 'D13', 'D67', 'D974'])).toBe(true)
  })
})

it('seule la carte des départements délimite les régions, et chaque département y porte son numéro', () => {
  const scene = sceneDeFrance(formes, 'departements', 336, 300)
  expect(scene.decor!.regions).toMatch(/^M/)
  expect(scene.parCode.get('D83')!.nom).toBe('Var (83)')
  expect(scene.parCode.get('D2A')!.nom).toBe('Corse-du-Sud (2A)')
  for (const type of ['regions', 'villes', 'massifs', 'fleuves'] as const) expect(sceneDeFrance(formes, type, 336, 300).decor!.regions, type).toBeUndefined()
})
