import { expect, it } from 'vitest'
import { PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import { notionsDeConquete } from '../jeux/jeux.ts'
import type { Partie } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { resumer } from './resume.ts'

const JOUR = 86_400_000
const MIDI = Date.UTC(2026, 11, 25, 11)

/** Une partie d'il y a `jours`, avec une bonne réponse écrite pour chaque clé. */
const partie = (jours: number, cles: readonly string[], n = 0): Partie => ({
  id: `p${jours}-${n}`,
  joueur: 'zoe',
  type: 'normale',
  debut: MIDI - jours * JOUR,
  close: true,
  reponses: cles.map((cle) => ({ cle, forme: 'ecrit', resultat: 'juste', heure: MIDI - jours * JOUR })),
  v: 1,
})

it('un nouveau joueur n’a rien à montrer, mais ses continents existent', () => {
  const resume = resumer('Zoé', [], MIDI)
  expect(resume).toMatchObject({ pseudo: 'Zoé', connus: 0, presque: 0, decouverts: 0, parties: 0, jour: jourDe(MIDI) })
  expect(Object.keys(resume.continents).sort()).toEqual(Object.keys(PAYS_INTERROGES).sort())
  for (const parts of [resume.continents, resume.continentsPresque, resume.continentsDecouverts]) expect(new Set(Object.values(parts!))).toEqual(new Set([0]))
})

it('un pays compte quand tous ses jeux sont connus, et 100 veut dire tout le continent', () => {
  // Un sens de capitale par jour : six jours suffisent pour tout connaître.
  const cles = notionsDeConquete('amerique-sud').map((n) => n.cles)
  const parties = [6, 5, 4, 3, 2, 1].map((j) => partie(j, cles.map((c) => c[j % c.length]!)))
  const tout = resumer('Zoé', parties, MIDI)
  expect(tout.connus).toBe(PAYS_INTERROGES['amerique-sud'].length)
  expect(tout.continents['amerique-sud']).toBe(100)
  expect(tout.continents.europe).toBe(0)
  expect(tout).toMatchObject({ presque: 0, decouverts: tout.connus })
  // Aucune silhouette n'a été jouée : les pourcentages ne les attendent pas.
  const sansUn = resumer('Zoé', parties.map((p) => ({ ...p, reponses: p.reponses.filter((r) => r.cle !== 'drapeau:BR') })), MIDI)
  expect(sansUn.connus).toBe(tout.connus - 1)
  expect(sansUn.decouverts).toBe(tout.connus)
  expect(sansUn.continents['amerique-sud']).toBeLessThan(100)
})

it('les premiers pas se voient dès le premier jour', () => {
  const resume = resumer('Zoé', [partie(0, ['drapeau:FR', 'capitale:FR:aller', 'drapeau:JP'])], MIDI)
  expect(resume).toMatchObject({ connus: 0, presque: 0, decouverts: 2 })
  expect(resume.continentsDecouverts).toMatchObject({ europe: 2, asie: 1, afrique: 0 })
  expect(resume.continents.europe).toBe(0)
})

it('ne compte que les vraies parties du jour', () => {
  const cinq = ['drapeau:FR', 'drapeau:ES', 'drapeau:IT', 'drapeau:DE', 'drapeau:PT']
  const parties = [partie(0, cinq), partie(0, cinq, 1), partie(0, cinq.slice(1), 2), partie(1, cinq), { ...partie(0, cinq, 3), close: false }]
  expect(resumer('Zoé', parties, MIDI).parties).toBe(2)
})

it('l’XP, la série, les badges et le défi du jour partent aussi', () => {
  const cinq = ['drapeau:FR', 'drapeau:ES', 'drapeau:IT', 'drapeau:DE', 'drapeau:PT']
  const defi = (n: number): Partie => ({ ...partie(0, [...cinq, ...cinq].slice(0, n)), id: 'defi', type: 'defi' })
  // Le 25 décembre 2026 est un vendredi : cinq jours plus tôt, c'était la semaine d'avant.
  // Le lundi manqué a déjà pris le jour pardonné de la semaine.
  const parties = [partie(5, cinq), partie(1, cinq), partie(0, cinq)]
  const jour = jourDe(MIDI)
  expect(resumer('Zoé', [...parties, defi(10)], MIDI)).toMatchObject({ xp: 120, xpAvant: 50, serie: 2, serieJusqua: jour + 1, badges: 'journee:1 lecons:1 xp:2 drapeau-europe:1', defi: 10, defiJour: jour })
  expect(resumer('Zoé', [...parties, defi(9)], MIDI)).not.toHaveProperty('defi')
})
