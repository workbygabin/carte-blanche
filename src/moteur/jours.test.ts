import { expect, it } from 'vitest'
import { jourDe } from './jours.ts'

const jour = (iso: string) => jourDe(Date.parse(iso))

it('change de jour à minuit à Paris, pas à minuit en temps universel', () => {
  // Hiver : Paris a une heure d'avance.
  expect(jour('2027-01-04T22:59:59Z')).toBe(jour('2027-01-04T12:00:00Z'))
  expect(jour('2027-01-04T23:00:00Z')).toBe(jour('2027-01-04T12:00:00Z') + 1)
  // Été : deux heures d'avance.
  expect(jour('2027-07-04T21:59:59Z')).toBe(jour('2027-07-04T12:00:00Z'))
  expect(jour('2027-07-04T22:00:00Z')).toBe(jour('2027-07-04T12:00:00Z') + 1)
})

it('compte un seul jour aux changements d’heure et au passage de l’année', () => {
  for (const [veille, lendemain] of [
    ['2027-03-27T12:00:00Z', '2027-03-28T12:00:00Z'],
    ['2027-03-28T12:00:00Z', '2027-03-29T12:00:00Z'],
    ['2027-10-30T12:00:00Z', '2027-10-31T12:00:00Z'],
    ['2027-10-31T12:00:00Z', '2027-11-01T12:00:00Z'],
    ['2026-12-31T12:00:00Z', '2027-01-01T12:00:00Z'],
    ['2028-02-28T12:00:00Z', '2028-02-29T12:00:00Z'],
  ] as const)
    expect(jour(lendemain) - jour(veille), veille).toBe(1)
})

it('ne dépend pas de l’ordre des calculs', () => {
  const instants = Array.from({ length: 5000 }, (_, i) => Date.UTC(2027, 0, 1) + i * 5_400_000)
  const attendu = (t: number) => {
    const [a, m, j] = new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }).split('-').map(Number)
    return Date.UTC(a!, m! - 1, j!) / 86_400_000
  }
  for (const t of [...instants].reverse()) expect(jourDe(t)).toBe(attendu(t))
})
