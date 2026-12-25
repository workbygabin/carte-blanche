import { expect, it } from 'vitest'
import { TAILLE } from './composer.ts'
import type { Partie } from './journal.ts'
import { midi, partie, rep } from './outils-de-test.ts'
import { TAILLE_MAX, TAILLE_MIN, tailleDePartie } from './rythme.ts'

/** Une partie où chaque réponse prend `secondes`. */
const auRythmeDe = (secondes: number, nombre = 15, reste: Partial<Partie> = {}) => {
  const reponses = Array.from({ length: nombre }, (_, i) => ({ ...rep(`drapeau:A${i}`, 0), heure: midi(0) + (i + 1) * secondes * 1000 }))
  return partie(reponses, { jeu: 'drapeau', debut: midi(0), ...reste })
}

it('vise quatre minutes, au rythme du joueur', () => {
  expect(tailleDePartie([auRythmeDe(12)], 'drapeau')).toBe(20)
  expect(tailleDePartie([auRythmeDe(15)], 'drapeau')).toBe(16)
  // Ni trop longue pour qui va vite, ni trop courte pour qui prend son temps.
  expect(tailleDePartie([auRythmeDe(5)], 'drapeau')).toBe(TAILLE_MAX)
  expect(tailleDePartie([auRythmeDe(0)], 'drapeau')).toBe(TAILLE_MAX)
  expect(tailleDePartie([auRythmeDe(30)], 'drapeau')).toBe(TAILLE_MIN)
})

it('commence par une partie courte dans un jeu qu’on découvre', () => {
  expect(tailleDePartie([], 'drapeau')).toBe(TAILLE)
  expect(tailleDePartie([auRythmeDe(5)], 'localisation')).toBe(TAILLE)
  expect(tailleDePartie([auRythmeDe(5, 3)], 'drapeau')).toBe(TAILLE)
})

it('suit les progrès, et oublie les pauses', () => {
  const plusTard = (secondes: number) => {
    const p = auRythmeDe(secondes, 40)
    return { ...p, debut: midi(1), reponses: p.reponses.map((r) => ({ ...r, heure: r.heure + midi(1) - midi(0) })) }
  }
  expect(tailleDePartie([plusTard(12), auRythmeDe(30)], 'drapeau')).toBe(20)
  // Une partie laissée deux heures, puis reprise.
  const reprise = auRythmeDe(12, 40)
  const coupee = { ...reprise, reponses: reprise.reponses.map((r, i) => (i < 20 ? r : { ...r, heure: r.heure + 2 * 3600_000 })) }
  expect(tailleDePartie([coupee], 'drapeau')).toBeGreaterThanOrEqual(18)
})
