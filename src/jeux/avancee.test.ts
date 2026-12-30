import { describe, expect, it } from 'vitest'
import { PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import type { Reponse } from '../moteur/journal.ts'
import { jour, midi, partie, rep } from '../moteur/outils-de-test.ts'
import { rejouer } from '../moteur/suivi.ts'
import { avancement, derniereSelection, jeuDeLaDerniereLecon, partieDeZone, paysEnAttente, resultatsDe, selectionDe } from './avancee.ts'

const suivre = (reponses: Reponse[]) => rejouer([partie(reponses)], midi(10_000))
/** Résultats de la partie du jour `n`, après des parties plus anciennes. */
const resultats = (avant: Reponse[], pendant: Reponse[]) => {
  const p = partie(pendant)
  return resultatsDe(p, [partie(avant), p], midi(10_000))
}
/** Une notion connue le jour `n`. */
const connuLe = (cle: string, n: number) => [rep(cle, n - 2, 'juste', 'qcm'), rep(cle, n - 1), rep(cle, n)]
const connu = (cle: string) => connuLe(cle, 2)

describe('résultats d’une partie', () => {
  it('range les pays par nouvel état', () => {
    const r = resultats(
      [...connu('drapeau:FR').slice(0, 2), rep('drapeau:KE', 0, 'juste', 'qcm')],
      [rep('drapeau:FR', 5), rep('drapeau:KE', 5), rep('drapeau:BR', 5, 'juste', 'qcm'), rep('drapeau:ML', 5, 'faux', 'qcm')],
    )
    expect(r).toEqual({ justes: 3, total: 4, avances: { 3: ['FR'], 2: ['KE'], 1: ['BR'] }, retenus: [], aRevoir: ['ML'] })
  })

  it('distingue une révision réussie d’une révision ratée', () => {
    const avant = [...connu('drapeau:FR'), ...connu('drapeau:KE')]
    const r = resultats(avant, [rep('drapeau:FR', 9), rep('drapeau:KE', 9, 'faux')])
    expect(r).toMatchObject({ retenus: ['FR'], aRevoir: ['KE'], avances: { 3: [], 2: [], 1: [] } })
  })

  it('ne compte ni les rappels, ni les retours, ni les réponses neutres', () => {
    const r = resultats([], [
      rep('drapeau:FR', 0, 'juste', 'qcm'),
      rep('drapeau:KE', 0, 'faux', 'qcm', 1),
      rep('drapeau:TD', 0, 'neutre', 'ecrit', 2),
      rep('drapeau:KE', 0, 'juste', 'ecrit', 3),
      rep('drapeau:FR', 0, 'juste', 'ecrit', 4),
    ])
    expect(r).toEqual({ justes: 3, total: 4, avances: { 3: [], 2: [], 1: ['FR'] }, retenus: [], aRevoir: ['KE'] })
  })

  it('compte une capitale qui avance dans un seul sens', () => {
    const r = resultats([rep('capitale:KE:aller', 0, 'juste', 'qcm')], [rep('capitale:KE:retour', 1, 'juste', 'qcm')])
    expect(r.avances).toEqual({ 3: [], 2: [], 1: ['KE'] })
  })

  it('ne cite un pays qu’une fois dans une partie qui mélange les jeux', () => {
    const r = resultats([rep('drapeau:KE', 0, 'juste', 'qcm')], [rep('capitale:KE:aller', 1, 'faux', 'qcm'), rep('drapeau:KE', 1)])
    expect(r).toMatchObject({ avances: { 3: [], 2: ['KE'], 1: [] }, aRevoir: [] })
  })
})

describe('pays en attente', () => {
  it('compte chaque pays une seule fois, tous jeux confondus', () => {
    const suivis = suivre([
      rep('drapeau:KE', 0, 'juste', 'qcm'),
      rep('capitale:KE:aller', 0, 'juste', 'qcm'),
      rep('localisation:BR', 0, 'faux', 'carte4'),
      ...connu('drapeau:FR'),
    ])
    // La France est connue le jour 2, à réviser le jour 9.
    expect([...paysEnAttente(suivis, jour(3))].sort()).toEqual(['BR', 'KE'])
    expect([...paysEnAttente(suivis, jour(9))].sort()).toEqual(['BR', 'FR', 'KE'])
  })

  it('ne compte pas ce qui a déjà été joué aujourd’hui, ni les nouveautés', () => {
    expect(paysEnAttente(suivre([rep('drapeau:KE', 0, 'juste', 'qcm')]), jour(0)).size).toBe(0)
    expect(paysEnAttente(new Map(), jour(0)).size).toBe(0)
  })
})

describe('partie proposée par la carte', () => {
  /** Tout ce qu'il y a à gagner dans un jeu et une zone, joué le jour 0. */
  const toutJouer = (jeu: string, zone: 'europe') =>
    PAYS_INTERROGES[zone].map((c) => rep(jeu === 'capitale' ? `capitale:${c}:aller` : `${jeu}:${c}`, 0, 'juste', 'qcm'))

  it('la carte propose d’abord ce qui conquiert un pays, puis les silhouettes', () => {
    expect(partieDeZone('europe', new Map(), jour(0))).toEqual({ jeu: 'drapeau', zone: 'europe' })
    const fini = suivre(['drapeau', 'capitale', 'localisation'].flatMap((j) => toutJouer(j, 'europe')))
    expect(partieDeZone('europe', fini, jour(0))).toEqual({ jeu: 'silhouette', zone: 'europe' })
  })
})

it('« Jouer » relance le jeu et la zone de la dernière partie, même s’il n’y reste rien à découvrir', () => {
  const jouee = (jeu: string, filtre: string) => partie([], { jeu, filtre })
  expect(derniereSelection([])).toEqual({ jeu: 'drapeau', zone: 'monde' })
  expect(derniereSelection([jouee('capitale', 'asie'), jouee('localisation', 'afrique')])).toEqual({ jeu: 'localisation', zone: 'afrique' })
  // Une révision et un défi mélangent les jeux : ils ne comptent pas.
  expect(derniereSelection([jouee('france', 'regions'), partie([], { type: 'entrainement' }), partie([], { type: 'defi' })])).toEqual({ jeu: 'france', zone: 'regions' })
})

it('l’accueil s’ouvre sur le jeu de la dernière leçon, sinon sur les drapeaux', () => {
  const cinq = Array.from({ length: 5 }, () => rep('drapeau:FR', 0))
  const mers = partie(cinq, { jeu: 'mers', filtre: 'mers', close: true })
  const capitales = partie(cinq, { jeu: 'capitale', filtre: 'asie', close: true })
  expect(jeuDeLaDerniereLecon([])).toBe('drapeau')
  expect(jeuDeLaDerniereLecon([capitales, mers])).toBe('mers')
  // Quittée presque tout de suite, une partie n'est pas une leçon.
  expect(jeuDeLaDerniereLecon([capitales, { ...mers, reponses: cinq.slice(0, 2) }])).toBe('capitale')
  // Une révision et un défi mélangent les jeux : on ne reste pas bloqué sur le précédent.
  for (const type of ['entrainement', 'defi'] as const) expect(jeuDeLaDerniereLecon([mers, partie(cinq, { type, close: true })])).toBe('drapeau')
})

it('ignore un jeu ou une zone inventés dans une copie', () => {
  expect(selectionDe(partie([], { jeu: 'drapeau', filtre: 'asie' }))).toEqual({ jeu: 'drapeau', zone: 'asie' })
  for (const [jeu, filtre] of [['constructor', 'asie'], ['drapeau', '__proto__'], ['drapeau', 'toString']] as const)
    expect(selectionDe(partie([], { jeu, filtre })), `${jeu}, ${filtre}`).toBeUndefined()
})

it('l’avancement ne cache pas les premiers progrès et n’annonce 100 % qu’à la fin', () => {
  const part = (connus: number, total: number) => avancement({ parCrans: [total - connus, 0, 0, connus], total }).connu
  expect([part(0, 583), part(1, 583), part(70, 583), part(582, 583), part(583, 583)]).toEqual([0, 1, 12, 99, 100])
  // « Découvert » compte tout ce qui a commencé, « Appris » et « Révisé » compris.
  expect(avancement({ parCrans: [60, 25, 10, 5], total: 100 })).toEqual({ decouvert: 40, presque: 10, connu: 5 })
})

describe('la France', () => {
  it('se reprend comme une autre partie, mais pas avec une zone du monde', () => {
    expect(selectionDe(partie([], { jeu: 'france', filtre: 'departements' }))).toEqual({ jeu: 'france', zone: 'departements' })
    expect(selectionDe(partie([], { jeu: 'france', filtre: 'europe' }))).toBeUndefined()
    expect(selectionDe(partie([], { jeu: 'drapeau', filtre: 'regions' }))).toBeUndefined()
  })
})
