import { expect, it } from 'vitest'
import type { Son } from './noms-des-sons.ts'
import { debutDe, sonDeReponse, trouver } from './sons.ts'

it('le son d’une bonne réponse monte jusqu’à la troisième d’affilée', () => {
  expect(sonDeReponse(['juste'])).toBe('juste')
  expect(sonDeReponse(['faux', 'juste', 'juste'])).toBe('juste-2')
  expect(sonDeReponse(['juste', 'juste', 'juste', 'juste'])).toBe('juste-3')
  expect(sonDeReponse(['juste', 'juste', 'neutre', 'juste'])).toBe('juste')
  expect(sonDeReponse(['juste', 'faux'])).toBe('faux')
  expect(sonDeReponse(['neutre'])).toBe('neutre')
})

it('un son en bonus qui manque laisse la place au son simple', () => {
  const avec = (...sons: Son[]) => (s: Son) => sons.includes(s)
  expect(trouver('juste-3', avec('juste'))).toBe('juste')
  expect(trouver('juste-3', avec('juste', 'juste-2'))).toBe('juste-2')
  expect(trouver('conquete', avec('fete'))).toBe('fete')
  expect(trouver('faux', avec('juste'))).toBeUndefined()
})

it('saute le silence ajouté au début par la compression', () => {
  const son = new Float32Array(1000).fill(0.5, 480)
  expect(debutDe(son, 48_000)).toBeCloseTo(0.008)
  expect(debutDe(new Float32Array(10), 48_000)).toBe(0)
})
