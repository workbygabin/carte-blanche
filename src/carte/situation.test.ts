import { readFileSync } from 'node:fs'
import { geoContains } from 'd3-geo'
import { describe, expect, it } from 'vitest'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { paysDeCode } from '../../donnees/pays.ts'
import { enonceDe } from '../jeux/enonces.ts'
import { lireFond } from './lire.ts'
import { situerSurLaCarte } from './situation.ts'

const fond = lireFond(JSON.parse(readFileSync(new URL('../../donnees/carte-monde.json', import.meta.url), 'utf8')))
/** Petit téléphone, téléphone, ordinateur. */
const CADRES = [[288, 200], [358, 409], [640, 420]] as const

/** Le bon pays et celui montré à tort : les erreurs possibles parmi quatre repères. */
const paires = [...new Set(
  TOUS_LES_PAYS.flatMap((code) =>
    ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].flatMap((graine) =>
      enonceDe({ cle: `localisation:${code}`, guidee: true, role: 'nouveau' }, graine).choix.filter((c) => c.code !== code).map((c) => `${code} ${c.code}`),
    ),
  ),
)].map((paire) => paire.split(' ').map((c) => paysDeCode(c)) as [ReturnType<typeof paysDeCode>, ReturnType<typeof paysDeCode>])

/** Entourés par l'Afrique du Sud, ils ne peuvent avoir leur nom que chez elle. */
const ENCLAVES = ['Lesotho', 'Eswatini']

describe('deux pays sur la carte de correction', () => {
  for (const [largeur, hauteur] of CADRES)
    it(`aucun nom n’est écrit sur l’autre pays, ni sur l’autre nom (${largeur} × ${hauteur})`, () => {
      const chezLAutre: string[] = []
      const melanges: string[] = []
      let ensemble = 0
      for (const [bon, faux] of paires) {
        const { cible, autre, projection } = situerSurLaCarte(fond, bon, faux, largeur, hauteur)!
        if (!autre) continue
        ensemble++
        for (const [place, voisin, { nom }] of [[cible, autre, bon], [autre, cible, faux]] as const) {
          expect(place.ligne, nom).toBeGreaterThanOrEqual(20)
          expect(place.ligne, nom).toBeLessThanOrEqual(hauteur - 10)
          if (!ENCLAVES.includes(nom) && geoContains(voisin.forme, projection.invert!([place.milieu, place.ligne - 5])!)) chezLAutre.push(`${nom}, pour ${bon.nom} et ${faux.nom}`)
        }
        const seTouchent = Math.abs(cible.milieu - autre.milieu) < ((bon.nom.length + faux.nom.length) * 9) / 2
        if (seTouchent && Math.abs(cible.ligne - autre.ligne) < 18) melanges.push(`${bon.nom} et ${faux.nom}`)
      }
      expect(ensemble).toBeGreaterThan(500)
      expect(chezLAutre).toEqual([])
      expect(melanges).toEqual([])
    })
})
