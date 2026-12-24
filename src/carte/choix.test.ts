import { describe, expect, it } from 'vitest'
import { ANCRES } from '../../donnees/ancres.ts'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { enonceDe } from '../jeux/enonces.ts'
import { projectionDesChoix, REPERE } from './choix.ts'

/** Petit téléphone, téléphone, téléphone couché, tablette, ordinateur. */
const CADRES: [number, number][] = [[288, 280], [328, 460], [560, 300], [708, 760], [1080, 600]]
const GRAINES = ['a', 'b', 'c', 'd', 'e', 'f']
const enonces = TOUS_LES_PAYS.flatMap((code) =>
  GRAINES.map((graine) => enonceDe({ cle: `localisation:${code}`, guidee: true, role: 'nouveau' }, graine + code)),
)

describe('quatre repères sur la carte', () => {
  it('quatre pays différents, dont le bon', () => {
    for (const { choix, pays } of enonces) {
      expect(new Set(choix.map((c) => c.code)).size, pays.nom).toBe(4)
      expect(choix.map((c) => c.code), pays.nom).toContain(pays.code)
      expect(choix.map((c) => c.texte).join('')).toBe('ABCD')
    }
  })

  for (const cadre of CADRES) {
    it(`aucun repère n’en recouvre un autre ni ne sort du cadre (${cadre.join(' × ')})`, () => {
      for (const { choix, pays } of enonces) {
        const codes = choix.map((c) => c.code)
        const projection = projectionDesChoix(codes, ...cadre)
        const points = codes.map((c) => projection(ANCRES[c]!.lieux[0]!)!)
        points.forEach(([x, y], i) => {
          expect(x - REPERE.largeur / 2, pays.nom).toBeGreaterThanOrEqual(0)
          expect(x + REPERE.largeur / 2, pays.nom).toBeLessThanOrEqual(cadre[0])
          expect(y - REPERE.hauteur, pays.nom).toBeGreaterThanOrEqual(0)
          expect(y, pays.nom).toBeLessThanOrEqual(cadre[1])
          for (const [a, b] of points.slice(i + 1))
            expect(Math.abs(a - x) >= REPERE.largeur || Math.abs(b - y) >= REPERE.hauteur, `${pays.nom} : ${codes}`).toBe(true)
        })
      }
    })
  }

  it('la bonne réponse n’a ni place ni lettre préférée', () => {
    const lettres = [0, 0, 0, 0]
    let auCentre = 0
    for (const { choix, pays } of enonces) {
      const codes = choix.map((c) => c.code)
      const projection = projectionDesChoix(codes, 328, 460)
      const points = codes.map((c) => projection(ANCRES[c]!.lieux[0]!)!)
      const moyenne = [0, 1].map((axe) => points.reduce((s, p) => s + p[axe]!, 0) / 4)
      const ecarts = points.map((p) => Math.hypot(p[0] - moyenne[0]!, p[1] - moyenne[1]!))
      const rang = codes.indexOf(pays.code)
      lettres[rang]!++
      if (ecarts[rang] === Math.min(...ecarts)) auCentre++
    }
    for (const n of [...lettres, auCentre]) expect(n / enonces.length).toBeGreaterThan(0.18)
    for (const n of [...lettres, auCentre]) expect(n / enonces.length).toBeLessThan(0.32)
  })
})
