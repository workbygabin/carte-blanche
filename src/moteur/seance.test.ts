import { describe, expect, it } from 'vitest'
import { composer, type Question } from './composer.ts'
import { hasard } from './hasard.ts'
import type { Resultat } from './journal.ts'
import { drapeau, jour, midi, partie } from './outils-de-test.ts'
import { questionCourante, repondre, type Seance } from './seance.ts'
import { notionDe } from './suivi.ts'

const q = (code: string, role: Question['role'] = 'encours', guidee = false): Question => ({ cle: `drapeau:${code}`, guidee, role })
const seance = (questions: Question[]): Seance => ({ questions, partie: partie([], { close: false }) })
const jouer = (s: Seance, ...resultats: Resultat[]) => resultats.reduce((etat, r, i) => repondre(etat, 'ecrit', r, midi(0) + i), s)
const suite = (s: Seance) => s.questions.map((x) => x.cle.slice(8) + (x.role === 'retour' ? '*' : '')).join(' ')

const SEPT = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((c) => q(c))

describe('une erreur revient plus loin', () => {
  it('trois questions plus tard, à la place de la dernière', () => {
    const s = jouer(seance(SEPT), 'faux')
    expect(suite(s)).toBe('A B C D A* E F')
    expect(questionCourante(s)).toMatchObject({ cle: 'drapeau:B' })
  })

  it('une seule fois', () => {
    expect(suite(jouer(seance(SEPT), 'faux', 'juste', 'juste', 'juste', 'faux', 'juste', 'juste'))).toBe('A B C D A* E F')
  })

  it('sans jamais chasser un autre retour', () => {
    expect(suite(jouer(seance(SEPT.slice(0, 5)), 'faux', 'faux', 'faux', 'faux'))).toBe('A B C A* B* C*')
  })

  it('même après la dernière question', () => {
    const s = jouer(seance(SEPT.slice(0, 2)), 'juste', 'faux')
    expect(suite(s)).toBe('A B B*')
    expect(questionCourante(jouer(s, 'juste'))).toBeUndefined()
  })

  it('à la place du rappel déjà prévu, et sous la même forme', () => {
    const s = jouer(seance([q('A', 'nouveau', true), ...SEPT.slice(1, 5), q('A', 'rappel'), q('B', 'rappel')]), 'faux')
    expect(suite(s)).toBe('A B C D A* E B')
    expect(s.questions[4]).toEqual({ cle: 'drapeau:A', guidee: true, role: 'retour' })
  })

  it('mais pas pour une réponse neutre', () => {
    expect(suite(jouer(seance(SEPT), 'neutre'))).toBe('A B C D E F G')
  })
})

it('garde chaque réponse, dans l’ordre, sans modifier la séance précédente', () => {
  const debut = seance(SEPT)
  const fin = jouer(debut, 'juste', 'faux', 'neutre')
  expect(debut.partie.reponses).toHaveLength(0)
  expect(debut.questions).toHaveLength(7)
  expect(fin.partie.reponses.map((r) => [r.cle, r.resultat])).toEqual([
    ['drapeau:A', 'juste'],
    ['drapeau:B', 'faux'],
    ['drapeau:C', 'neutre'],
  ])
  expect(() => jouer(seance([]), 'juste')).toThrow()
})

it('marque les retours et les rappels, qui ne comptent jamais', () => {
  const s = jouer(seance([q('A', 'nouveau', true), q('B'), q('C', 'revision'), q('D', 'rappel')]), 'juste', 'faux', 'juste', 'juste')
  expect(s.partie.reponses.map((r) => [r.cle.slice(8), r.rappel])).toEqual([['A', undefined], ['B', undefined], ['C', undefined], ['B', true]])
  const [avecRappel] = jouer(seance([q('D', 'rappel')]), 'faux').partie.reponses
  expect(avecRappel).toMatchObject({ rappel: true })
})

it('se termine toujours, sans jamais poser plus de deux fois la même notion', () => {
  const alea = hasard(5)
  const notions = Array.from({ length: 20 }, (_, i) => drapeau(`A${i}`))
  for (let essai = 0; essai < 5_000; essai++) {
    let s = seance(composer(notions.slice(0, 1 + Math.floor(alea() * 20)), new Map(), jour(0), alea))
    const prevu = s.questions.length
    const erreurs = alea()
    while (questionCourante(s)) s = repondre(s, 'ecrit', alea() < erreurs ? 'faux' : 'juste', midi(0))
    const fois = new Map<string, number>()
    for (const r of s.partie.reponses) fois.set(notionDe(r.cle), (fois.get(notionDe(r.cle)) ?? 0) + 1)
    expect(Math.max(0, ...fois.values())).toBeLessThanOrEqual(2)
    expect(s.partie.reponses.length).toBeGreaterThanOrEqual(prevu)
    expect(s.partie.reponses.length).toBeLessThanOrEqual(prevu + 8)
  }
})
