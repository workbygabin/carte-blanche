import { describe, expect, it } from 'vitest'
import { ANCRES } from '../../donnees/ancres.ts'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { enonceDe } from '../jeux/enonces.ts'
import { projectionDesChoix, REPERE, separes, zoomsDesChoix } from './choix.ts'
import { kmParPixel } from './projections.ts'

/** Petit téléphone, téléphone, téléphone couché, tablette, ordinateur. */
const CADRES: [number, number][] = [[288, 280], [328, 460], [560, 300], [708, 760], [1080, 600]]
const GRAINES = ['a', 'b', 'c', 'd', 'e', 'f']
const enonces = TOUS_LES_PAYS.flatMap((code) =>
  GRAINES.map((graine) => enonceDe({ cle: `localisation:${code}`, guidee: true, role: 'nouveau' }, graine + code)),
)

describe('quatre repères sur la carte', () => {
  it('quatre pays différents, dont le bon', () => {
    for (const { choix, cible } of enonces) {
      expect(new Set(choix.map((c) => c.code)).size, cible.nom).toBe(4)
      expect(choix.map((c) => c.code), cible.nom).toContain(cible.code)
      expect(choix.map((c) => c.texte).join('')).toBe('ABCD')
    }
  })

  for (const cadre of CADRES) {
    it(`aucun repère n’en recouvre un autre ni ne sort du cadre (${cadre.join(' × ')})`, () => {
      for (const { choix, cible } of enonces) {
        const codes = choix.map((c) => c.code)
        const projection = projectionDesChoix(codes, ...cadre)
        const points = codes.map((c) => projection(ANCRES[c]!.lieux[0]!)!)
        points.forEach(([x, y], i) => {
          expect(x - REPERE.largeur / 2, cible.nom).toBeGreaterThanOrEqual(0)
          expect(x + REPERE.largeur / 2, cible.nom).toBeLessThanOrEqual(cadre[0])
          expect(y - REPERE.hauteur, cible.nom).toBeGreaterThanOrEqual(0)
          expect(y, cible.nom).toBeLessThanOrEqual(cadre[1])
          for (const [a, b] of points.slice(i + 1))
            expect(Math.abs(a - x) >= REPERE.largeur || Math.abs(b - y) >= REPERE.hauteur, `${cible.nom} : ${codes}`).toBe(true)
        })
      }
    })
  }

  it('on peut toujours dézoomer, et la carte part d’un peu plus loin quand les repères le permettent', () => {
    let recules = 0
    for (const { choix, cible } of enonces) {
      const projection = projectionDesChoix(choix.map((c) => c.code), 328, 460)
      const points = choix.map((c) => projection(ANCRES[c.code]!.lieux[0]!)!)
      const { min, max, depart } = zoomsDesChoix(points, kmParPixel(projection), 328, 460)
      expect(min, cible.nom).toBeLessThan(0.75)
      expect(depart, cible.nom).toBeGreaterThanOrEqual(min)
      expect(max).toBeGreaterThan(1)
      expect(separes(points.map(([x, y]) => [164 + (x - 164) * depart, 230 + (y - 230) * depart])), cible.nom).toBe(true)
      if (depart < 1) recules++
    }
    expect(recules).toBeGreaterThan(enonces.length / 10)
  })

  it('la bonne réponse n’a ni place ni lettre préférée', () => {
    const lettres = [0, 0, 0, 0]
    let auCentre = 0
    for (const { choix, cible } of enonces) {
      const codes = choix.map((c) => c.code)
      const projection = projectionDesChoix(codes, 328, 460)
      const points = codes.map((c) => projection(ANCRES[c]!.lieux[0]!)!)
      const moyenne = [0, 1].map((axe) => points.reduce((s, p) => s + p[axe]!, 0) / 4)
      const ecarts = points.map((p) => Math.hypot(p[0] - moyenne[0]!, p[1] - moyenne[1]!))
      const rang = codes.indexOf(cible.code)
      lettres[rang]!++
      if (ecarts[rang] === Math.min(...ecarts)) auCentre++
    }
    for (const n of [...lettres, auCentre]) expect(n / enonces.length).toBeGreaterThan(0.18)
    for (const n of [...lettres, auCentre]) expect(n / enonces.length).toBeLessThan(0.32)
  })
})
