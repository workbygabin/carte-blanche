import { describe, expect, it } from 'vitest'
import { composer, NOUVEAUX_MAX, type Question, TAILLE } from './composer.ts'
import { hasard } from './hasard.ts'
import type { Reponse } from './journal.ts'
import { capitale, drapeau, jour, midi, partie, rep } from './outils-de-test.ts'
import { TAILLE_MAX, TAILLE_MIN } from './rythme.ts'
import { appliquer, notionDe, rejouer, situer, type Suivis } from './suivi.ts'

const codes = (n: number, prefixe = 'A') => Array.from({ length: n }, (_, i) => `${prefixe}${i}`)
const suivre = (reponses: Reponse[]) => rejouer([partie(reponses)], midi(10_000))
const roles = (questions: Question[]) => questions.reduce<Record<string, number>>((n, q) => ({ ...n, [q.role]: (n[q.role] ?? 0) + 1 }), {})
/** Des drapeaux « Révisés » le jour 2, donc à réviser le jour 9. */
const connus = (liste: string[], decalage = 0) =>
  liste.flatMap((c) => [0, 1, 2].map((n) => rep(`drapeau:${c}`, n + decalage)))

describe('première partie', () => {
  const notions = codes(30).map(drapeau)
  const questions = composer(notions, new Map(), jour(0), hasard(1))

  it('propose les 5 éléments les plus connus en QCM, puis les fait écrire', () => {
    expect(roles(questions)).toEqual({ nouveau: NOUVEAUX_MAX, rappel: NOUVEAUX_MAX })
    const nouveaux = questions.slice(0, NOUVEAUX_MAX)
    expect(nouveaux.every((q) => q.guidee)).toBe(true)
    expect(new Set(nouveaux.map((q) => q.cle))).toEqual(new Set(codes(NOUVEAUX_MAX).map((c) => `drapeau:${c}`)))
    expect(questions.slice(NOUVEAUX_MAX).every((q) => !q.guidee)).toBe(true)
  })

  it('laisse du temps entre une question et son rappel', () => {
    for (const [i, q] of questions.entries())
      for (const [k, r] of questions.entries()) if (k > i && r.cle === q.cle) expect(k - i).toBeGreaterThanOrEqual(4)
  })

  it('fait écrire dans un autre ordre : la suite des réponses ne se retient pas', () => {
    const ordres = new Set<string>()
    for (let graine = 0; graine < 300; graine++) {
      const posees = composer(notions, new Map(), jour(0), hasard(graine)).map((q) => q.cle)
      const [choix, ecrits] = [posees.slice(0, NOUVEAUX_MAX), posees.slice(NOUVEAUX_MAX)]
      ordres.add(ecrits.map((cle) => choix.indexOf(cle)).join(' '))
      // Deux pays choisis l'un après l'autre ne s'écrivent pas l'un après l'autre.
      for (const [i, cle] of ecrits.entries()) if (i > 0) expect(choix.indexOf(cle)).not.toBe(choix.indexOf(ecrits[i - 1]!) + 1)
    }
    expect(ordres.size).toBeGreaterThan(15)
  })
})

describe('priorités', () => {
  it('réserve la place des nouveautés, puis donne deux tiers au plus aux révisions, les plus en retard en premier', () => {
    const anciens = codes(6, 'V')
    const recents = codes(8, 'R')
    const suivis = suivre([...connus(anciens), ...connus(recents, 3)].sort((a, b) => a.heure - b.heure))
    const enCours = codes(3, 'C')
    for (const c of enCours) appliquer(suivis, rep(`drapeau:${c}`, 20))
    const notions = [...codes(9, 'N'), ...enCours, ...recents, ...anciens].map(drapeau)
    const questions = composer(notions, suivis, jour(21), hasard(2), 15)

    expect(roles(questions)).toEqual({ revision: 7, encours: 3, nouveau: 5 })
    const revisees = questions.filter((q) => q.role === 'revision').map((q) => q.cle)
    for (const c of anciens) expect(revisees).toContain(`drapeau:${c}`)
    // Les nouveautés suivent l'ordre de notoriété.
    expect(questions.filter((q) => q.role === 'nouveau').map((q) => q.cle).sort()).toEqual([0, 1, 2, 3, 4].map((n) => `drapeau:N${n}`))
  })

  it('dépasse ces deux tiers seulement s’il n’y a rien d’autre à apprendre', () => {
    const liste = codes(14, 'V')
    const questions = composer(liste.map(drapeau), suivre(connus(liste)), jour(9), hasard(3))
    expect(roles(questions)).toEqual({ revision: 14 })
  })

  it('reprend d’abord les nouveautés ratées, puis les plus anciennes', () => {
    const suivis = suivre([
      ...codes(10, 'V').map((c) => rep(`drapeau:${c}`, 0)),
      ...codes(10, 'R').map((c) => rep(`drapeau:${c}`, 1)),
      ...codes(4, 'X').map((c) => rep(`drapeau:${c}`, 1, 'faux', 'qcm')),
    ])
    const notions = [...codes(10, 'R'), ...codes(4, 'X'), ...codes(10, 'V')].map(drapeau)
    const cles = composer(notions, suivis, jour(2), hasard(4), 15).map((q) => q.cle[8])
    expect(cles.filter((c) => c === 'X')).toHaveLength(4)
    expect(cles.filter((c) => c === 'V')).toHaveLength(10)
    expect(cles.filter((c) => c === 'R')).toHaveLength(1)
  })

  it('écrit d’abord, choisit ensuite', () => {
    const suivis = suivre(codes(6, 'C').map((c) => rep(`drapeau:${c}`, 0)))
    const questions = composer([...codes(6, 'C'), ...codes(20, 'N')].map(drapeau), suivis, jour(1), hasard(5), 15)
    expect(questions.map((q) => q.guidee)).toEqual([...Array(6).fill(false), ...Array(5).fill(true), ...Array(4).fill(false)])
  })
})

describe('mode Consolidation', () => {
  const vues = codes(8, 'V')
  const notions = [...codes(20, 'N'), ...vues].map(drapeau)

  it('ne pose que ce qui a déjà été vu', () => {
    const suivis = suivre(vues.map((c) => rep(`drapeau:${c}`, 0, 'juste', 'qcm')))
    expect(roles(composer(notions, suivis, jour(1), hasard(1), TAILLE, 'consolidation'))).toEqual({ encours: 8 })
    // Tout est fait pour aujourd'hui : on s'entraîne quand même, sans rien de nouveau.
    expect(roles(composer(notions, suivis, jour(0), hasard(1), TAILLE, 'consolidation'))).toEqual({ rappel: 8 })
  })

  it('n’a rien à proposer à qui n’a encore rien vu', () => {
    expect(composer(notions, new Map(), jour(0), hasard(1), TAILLE, 'consolidation')).toEqual([])
  })
})

describe('longueur', () => {
  const notions = codes(60).map(drapeau)

  it('suit le rythme du joueur quand il y a beaucoup à gagner', () => {
    const suivis = suivre(codes(40).map((c) => rep(`drapeau:${c}`, 0, 'juste', 'qcm')))
    for (const taille of [TAILLE_MIN, 20, TAILLE_MAX]) expect(roles(composer(notions, suivis, jour(1), hasard(1), taille))).toEqual({ encours: taille - NOUVEAUX_MAX, nouveau: NOUVEAUX_MAX })
  })

  it('ne remplit pas une longue partie de questions qui ne rapportent rien', () => {
    const suivis = suivre(codes(30).map((c) => rep(`drapeau:${c}`, 0, 'juste', 'qcm')))
    expect(roles(composer(notions, suivis, jour(0), hasard(1), TAILLE_MAX))).toEqual({ nouveau: 5, rappel: TAILLE - 5 })
    expect(roles(composer(notions, suivis, jour(0), hasard(1), TAILLE_MIN))).toEqual({ nouveau: 5, rappel: 7 })
  })
})

describe('quand il reste peu à apprendre', () => {
  it('ne pose que des rappels quand tout est fait pour aujourd’hui', () => {
    const liste = codes(12)
    const suivis = suivre(liste.map((c, i) => rep(`drapeau:${c}`, 0, i < 3 ? 'faux' : 'juste', 'qcm')))
    const questions = composer(liste.map(drapeau), suivis, jour(0), hasard(6))
    expect(roles(questions)).toEqual({ rappel: 12 })
    expect(questions.every((q) => !q.guidee)).toBe(true)
    // Les notions ratées aujourd'hui reviennent en premier.
    expect(new Set(questions.slice(0, 3).map((q) => q.cle))).toEqual(new Set(['drapeau:A0', 'drapeau:A1', 'drapeau:A2']))
  })

  it('ne fait pas écrire tout de suite ce qu’on vient de choisir', () => {
    expect(composer([drapeau('A')], new Map(), jour(0), hasard(7))).toHaveLength(1)
    expect(composer(codes(2).map(drapeau), new Map(), jour(0), hasard(7))).toHaveLength(2)
    expect(composer(codes(3).map(drapeau), new Map(), jour(0), hasard(7))).toHaveLength(6)
  })

  it('remplit la partie même s’il n’y a pas la place de faire écrire ce qu’on vient de choisir', () => {
    const [enCours, finies] = [codes(11, 'A'), codes(5, 'B')]
    const suivis = suivre([...enCours.map((c) => rep(`drapeau:${c}`, 0, 'juste', 'qcm')), ...finies.map((c) => rep(`drapeau:${c}`, 1, 'juste', 'qcm'))])
    const questions = composer([...enCours, ...finies, ...codes(2, 'C')].map(drapeau), suivis, jour(1), hasard(3), 15)
    expect(questions.map((q) => q.role).filter((r) => r !== 'encours')).toEqual(['nouveau', 'nouveau', 'rappel', 'rappel'])
    expect(questions).toHaveLength(15)
  })

  it('renvoie une partie vide si on ne lui donne rien', () => {
    expect(composer([], new Map(), jour(0), hasard(8))).toEqual([])
  })
})

it('demande un seul sens par capitale, et le bon', () => {
  const notions = codes(8).map(capitale)
  const suivis = suivre(notions.map((n) => rep(n.cles[0]!, 0, 'juste', 'qcm')))
  const questions = composer(notions, suivis, jour(1), hasard(9)).filter((q) => q.role === 'encours')
  expect(questions).toHaveLength(8)
  expect(questions.every((q) => q.cle.endsWith(':retour') && q.guidee)).toBe(true)
})

it('respecte ses règles dans vingt mille situations au hasard', () => {
  const alea = hasard(99)
  for (let essai = 0; essai < 20_000; essai++) {
    const notions = [...codes(Math.floor(alea() * 25)).map(drapeau), ...codes(Math.floor(alea() * 12), 'K').map(capitale)]
    const suivis: Suivis = new Map()
    for (let n = 0; n < 25; n += 1 + Math.floor(alea() * 4))
      for (const notion of notions)
        if (alea() < 0.4) {
          const s = situer(notion, suivis.get(notion.id), jour(n))
          appliquer(suivis, rep(s.cle, n, alea() < 0.75 ? 'juste' : 'faux', s.sens.crans === 0 ? 'qcm' : 'ecrit'))
        }
    const aujourdhui = jour(Math.floor(alea() * 3) + 24)
    const taille = TAILLE_MIN + Math.floor(alea() * (TAILLE_MAX - TAILLE_MIN + 1))
    const questions = composer(notions, suivis, aujourdhui, alea, taille)
    const enjeu = questions.filter((q) => q.role !== 'rappel')
    const gagnables = notions.filter((n) => situer(n, suivis.get(n.id), aujourdhui).etat !== 'fini')

    expect(questions.length).toBeLessThanOrEqual(taille)
    // Aucune place perdue tant qu'il y a quelque chose à gagner.
    const nouveaux = gagnables.filter((n) => !suivis.has(n.id)).length
    expect(enjeu.length).toBe(Math.min(taille, gagnables.length - Math.max(0, nouveaux - NOUVEAUX_MAX)))
    expect(enjeu.filter((q) => q.role === 'nouveau').length).toBeLessThanOrEqual(NOUVEAUX_MAX)
    // Une question à enjeu par notion, un seul rappel, jamais deux sens de la même capitale.
    expect(new Set(enjeu.map((q) => notionDe(q.cle))).size).toBe(enjeu.length)
    const rappels = questions.filter((q) => q.role === 'rappel')
    expect(new Set(rappels.map((q) => notionDe(q.cle))).size).toBe(rappels.length)
    for (const r of rappels) {
      const i = questions.findIndex((q) => notionDe(q.cle) === notionDe(r.cle))
      const k = questions.indexOf(r)
      if (i !== k) {
        expect(questions[i]!.cle).toBe(r.cle)
        expect(k - i).toBeGreaterThanOrEqual(3)
      }
    }
    // Quatre choix seulement avant le premier cran.
    for (const q of questions) if (q.guidee) expect(suivis.get(notionDe(q.cle))?.sens.get(q.cle)?.crans ?? 0).toBe(0)
  }
})
