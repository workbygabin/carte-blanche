import { describe, expect, it } from 'vitest'
import { jour } from './outils-de-test.ts'
import { semaineDe, serieDe } from './serie.ts'

/** Le jour 0 des tests est le lundi 4 janvier 2027. */
const jours = (...n: number[]) => new Set(n.map(jour))
const serie = (n: number, ...joues: number[]) => serieDe(jours(...joues), jour(n))

describe('la série', () => {
  it('compte les jours d’affilée, et attend la fin de la journée', () => {
    expect(serie(0)).toMatchObject({ actuelle: 0, record: 0, joker: true })
    expect(serie(2, 0, 1, 2)).toMatchObject({ actuelle: 3, joueAujourdhui: true })
    expect(serie(3, 0, 1, 2)).toMatchObject({ actuelle: 3, joueAujourdhui: false, joker: true })
  })
  it('pardonne un jour par semaine, sans le compter', () => {
    expect(serie(3, 0, 1, 3)).toMatchObject({ actuelle: 3, joker: false })
    expect(serie(5, 0, 1, 3, 5)).toMatchObject({ actuelle: 1, record: 3 })
  })
  it('rend le jour pardonné le lundi', () => {
    // Mercredi manqué, puis le mardi de la semaine suivante.
    expect(serie(9, 0, 1, 3, 4, 5, 6, 7, 9)).toMatchObject({ actuelle: 8, joker: false })
    expect(semaineDe(jour(6))).toBe(semaineDe(jour(0)))
    expect(semaineDe(jour(7))).toBe(semaineDe(jour(0)) + 1)
  })
  it('dit jusqu’à quand elle vit : le même calcul, fait plus tard, est d’accord', () => {
    for (const joues of [[0], [0, 1, 3], [0, 1, 2, 3, 4, 5, 6], [3, 4]]) {
      const dernier = Math.max(...joues)
      const { jusqua } = serie(dernier, ...joues)
      for (let n = dernier; n < dernier + 12; n++) expect(serie(n, ...joues).actuelle > 0, `${joues} vu le ${n}`).toBe(jour(n) <= jusqua)
    }
  })
})
