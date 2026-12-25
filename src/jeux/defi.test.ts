import { expect, it } from 'vitest'
import { midi, partie, rep } from '../moteur/outils-de-test.ts'
import { jourDe } from '../moteur/jours.ts'
import { repondre } from '../moteur/seance.ts'
import { defiDuJour, graineDe, questionsDuDefi, scoreDe } from './defi.ts'
import { enonceDe } from './enonces.ts'
import { lireCle } from './jeux.ts'

const JOURS = Array.from({ length: 400 }, (_, i) => 20_800 + i)

it('dix questions, dix pays, trois jeux, et jamais les mêmes d’un jour à l’autre', () => {
  const vues = new Set<string>()
  for (const jour of JOURS) {
    const questions = questionsDuDefi(jour)
    expect(questions).toHaveLength(10)
    expect(new Set(questions.map((q) => lireCle(q.cle).code)).size).toBe(10)
    expect(new Set(questions.map((q) => lireCle(q.cle).jeu)).size).toBe(3)
    vues.add(questions.map((q) => q.cle).join())
  }
  expect(vues.size).toBe(JOURS.length)
})

it('les questions et leurs choix sont les mêmes pour deux joueurs', () => {
  const lire = (id: string, heure: number) => {
    const p = partie([], { id, type: 'defi', debut: midi(0, heure) })
    return questionsDuDefi(jourDe(p.debut)).map((q) => enonceDe(q, graineDe(p)).choix)
  }
  expect(lire('zoe', 0)).toEqual(lire('max', 5))
})

it('une erreur ne revient pas, et le premier défi du jour est le bon', () => {
  const questions = questionsDuDefi(jourDe(midi(0)))
  const seance = repondre({ questions, partie: partie([], { type: 'defi', debut: midi(0) }) }, 'qcm', 'faux', midi(0))
  expect(seance.questions).toEqual(questions)
  const premier = partie([rep('drapeau:FR', 0)], { type: 'defi' })
  const second = partie([rep('drapeau:FR', 0, 'juste', 'qcm', 3), rep('drapeau:IT', 0, 'juste', 'qcm', 3)], { type: 'defi' })
  expect(defiDuJour([second, premier], jourDe(midi(0)))).toBe(premier)
  expect(scoreDe(second)).toBe(2)
  expect(defiDuJour([premier], jourDe(midi(1)))).toBeUndefined()
})
