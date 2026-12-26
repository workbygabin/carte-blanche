import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lieuDe, LIEUX } from '../../donnees/lieux.ts'
import { formesDesMers } from './formes-des-mers.ts'
import { lireFond } from './lire.ts'
import { merBienEcartees, sceneDesMers } from './mers.ts'
import { horsJeu, type Point } from './scene.ts'
import { aLEcran, viser, VUE_ENTIERE } from './viser.ts'

const lire = (nom: string) => JSON.parse(readFileSync(new URL(`../../donnees/${nom}.json`, import.meta.url), 'utf8'))
const fond = lireFond(lire('carte-monde'))
const formes = formesDesMers(lire('carte-mers'))
const CADRES = [[288, 300], [336, 420], [640, 220], [1080, 560]] as const
const scenes = CADRES.map(([largeur, hauteur]) => sceneDesMers(fond, formes, largeur, hauteur))

describe('la carte des mers', () => {
  it('compte 5 océans et 15 mers', () => {
    expect(LIEUX.mers.filter((m) => m.nom.startsWith('océan'))).toHaveLength(5)
    expect(LIEUX.mers).toHaveLength(20)
  })

  it('montre chaque mer à sa place, dans le cadre', () => {
    for (const scene of scenes)
      for (const { code } of LIEUX.mers) {
        const lieu = scene.parCode.get(code)!
        for (const [x, y] of lieu.points) {
          expect(x > 0 && x < scene.largeur && y > 0 && y < scene.hauteur, lieu.nom).toBe(true)
          expect(scene.lieuEn([x, y])?.nom, lieu.nom).toBe(lieu.nom)
        }
      }
  })

  it('reconnaît les deux morceaux du Pacifique, et une mer dans une plus grande', () => {
    for (const scene of scenes) {
      const en = (lon: number, lat: number) => scene.lieuEn(scene.position([lon, lat])!)?.nom
      expect(en(-150, -20)).toBe('océan Pacifique')
      expect(en(172, 10)).toBe('océan Pacifique')
      expect(en(15, 43)).toBe('mer Méditerranée')
      expect(en(-5, 45.5)).toBe('océan Atlantique')
      expect(en(2, 46.5)).toBeUndefined()
    }
  })

  it('sans frontière dessinée, un toucher choisit la mer qu’on voit, et rien sur la terre', () => {
    for (const scene of scenes) {
      for (const { code, nom } of LIEUX.mers) expect(scene.parCode.get(code)!.degrade?.couches.length, nom).toBeGreaterThan(8)
      const en = (lon: number, lat: number) => scene.lieuEn(scene.position([lon, lat])!)?.nom
      // Entre l'Atlantique et l'Arctique, loin des dégradés : la vraie limite décide.
      expect(en(-140, 48)).toBe('océan Pacifique')
      expect(en(100, -40)).toBe('océan Indien')
      expect(en(0, -62)).toBe('océan Austral')
      // Un océan recouvre une mer voisine qu'on ne demande pas.
      expect(en(132, 16)).toBe('océan Pacifique')
      expect(en(-60, -10)).toBeUndefined()
      expect(en(20, 5)).toBeUndefined()
    }
  })

  it('nomme une mer qu’on ne demande pas, sans en faire une réponse', () => {
    const scene = scenes[3]!
    const lieu = scene.lieuEn(scene.position([-90, 25])!)!
    expect(lieu.interroge).toBe(false)
    expect(horsJeu(lieu)).toBe('Golfe du Mexique : ce n’est jamais la réponse dans ce jeu.')
  })

  it('un doigt choisit chaque mer en quatre touchers au plus', () => {
    for (const scene of scenes)
      for (const { code } of LIEUX.mers) {
        const lieu = scene.parCode.get(code)!
        let vue = VUE_ENTIERE
        let trouve: string | undefined
        let touchers = 0
        while (!trouve && touchers++ < 6) {
          const [x, y] = aLEcran(vue, lieu.points[0]!) as Point
          const visee = viser(scene, vue, [x + 2, y - 2], 'doigt')
          if (visee.type === 'choisir') trouve = visee.lieu.nom
          else if (visee.type === 'zoomer') vue = visee.vue
        }
        expect(trouve, `${scene.largeur}`).toBe(lieu.nom)
        expect(touchers, `${lieu.nom} ${scene.largeur}`).toBeLessThanOrEqual(4)
      }
  })

  it('ne propose pas ensemble deux lettres qui se gênent', () => {
    expect(lieuDe('Omanche')).toBeDefined()
    expect(merBienEcartees(['Omanche', 'Onord', 'Opacifique', 'Oaustral'])).toBe(false)
  })
})
