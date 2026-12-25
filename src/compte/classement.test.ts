import { expect, it } from 'vitest'
import { classer, finiPremier, xpDUnAmi } from './classement.ts'
import type { Resume } from './resume.ts'

const resume = (semaine: number, xp: number, xpAvant: number) => ({ semaine, xp, xpAvant }) as Resume

it('l’XP d’un ami est celle de la bonne semaine, même s’il n’est pas revenu depuis', () => {
  expect(xpDUnAmi(resume(10, 80, 300), 10)).toBe(80)
  expect(xpDUnAmi(resume(10, 80, 300), 9)).toBe(300)
  expect(xpDUnAmi(resume(9, 80, 300), 10)).toBe(0)
  expect(xpDUnAmi({ pseudo: 'V2' } as Resume, 10)).toBe(0)
  expect(xpDUnAmi(undefined, 10)).toBe(0)
})

it('à égalité, même rang', () => {
  const places = classer([{ uid: 'a', pseudo: 'Zoé', xp: 50 }, { uid: 'b', pseudo: 'Max', xp: 90 }, { uid: 'c', pseudo: 'Léa', xp: 50 }, { uid: 'd', pseudo: 'Ali', xp: 0 }])
  expect(places.map((p) => [p.rang, p.pseudo])).toEqual([[1, 'Max'], [2, 'Léa'], [2, 'Zoé'], [4, 'Ali']])
})

it('on finit premier devant au moins un ami qui a joué', () => {
  expect(finiPremier(100, [40, 0])).toBe(true)
  expect(finiPremier(100, [100])).toBe(true)
  expect(finiPremier(100, [110])).toBe(false)
  expect(finiPremier(100, [0])).toBe(false)
  expect(finiPremier(100, [])).toBe(false)
  expect(finiPremier(0, [0])).toBe(false)
})
