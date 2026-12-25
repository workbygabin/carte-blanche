import { describe, expect, it } from 'vitest'
import { PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import type { Reponse } from '../moteur/journal.ts'
import { jour, midi, partie, rep } from '../moteur/outils-de-test.ts'
import { rejouer } from '../moteur/suivi.ts'
import { partConnue, partieARelancer, paysEnAttente, partieSuivante, resultatsDe, selectionDe } from './avancee.ts'

const suivre = (reponses: Reponse[]) => rejouer([partie(reponses)], midi(10_000))
/** Résultats de la partie du jour `n`, après des parties plus anciennes. */
const resultats = (avant: Reponse[], pendant: Reponse[]) => {
  const p = partie(pendant)
  return resultatsDe(p, [partie(avant), p], midi(10_000))
}
const connu = (cle: string) => [rep(cle, 0, 'juste', 'qcm'), rep(cle, 1), rep(cle, 2)]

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

describe('partie suivante', () => {
  const afrique = { jeu: 'drapeau', zone: 'afrique' } as const
  /** Tout ce qu'il y a à gagner dans un jeu et une zone, joué le jour 0. */
  const toutJouer = (jeu: string, zone: 'afrique' | 'europe') =>
    PAYS_INTERROGES[zone].map((c) => rep(jeu === 'capitale' ? `capitale:${c}:aller` : `${jeu}:${c}`, 0, 'juste', 'qcm'))

  it('change de jeu sans changer de zone', () => {
    expect(partieSuivante(afrique, new Map(), jour(0))).toEqual({ jeu: 'capitale', zone: 'afrique' })
    expect(partieSuivante({ jeu: 'localisation', zone: 'asie' }, new Map(), jour(0))).toEqual({ jeu: 'drapeau', zone: 'asie' })
  })

  it('préfère ce qui attend déjà aujourd’hui aux nouveautés', () => {
    const suivis = suivre([rep('localisation:KE', 0, 'juste', 'carte4')])
    expect(partieSuivante(afrique, suivis, jour(1))).toEqual({ jeu: 'localisation', zone: 'afrique' })
    expect(partieSuivante({ jeu: 'drapeau', zone: 'europe' }, suivis, jour(1))).toEqual({ jeu: 'localisation', zone: 'monde' })
  })

  it('l’accueil relance la dernière partie, sauf s’il n’y reste rien à gagner', () => {
    expect(partieARelancer(afrique, new Map(), jour(0))).toEqual(afrique)
    const fini = suivre(toutJouer('drapeau', 'afrique'))
    expect(partieARelancer(afrique, fini, jour(0))).toEqual({ jeu: 'capitale', zone: 'afrique' })
    expect(partieARelancer(afrique, fini, jour(1))).toEqual(afrique)
  })

  it('l’accueil propose les pays qu’il annonce avant de nouveaux pays', () => {
    const hier = [rep('capitale:KE:aller', 0, 'juste', 'qcm'), rep('drapeau:ML', 0, 'juste', 'qcm')]
    // Les drapeaux d'abord, puisqu'un pays y attend. Puis les capitales, même s'il reste des drapeaux à découvrir.
    expect(partieARelancer(afrique, suivre(hier), jour(1))).toEqual(afrique)
    expect(partieARelancer(afrique, suivre([...hier, rep('drapeau:ML', 1)]), jour(1))).toEqual({ jeu: 'capitale', zone: 'afrique' })
    // Plus rien n'attend : les nouveautés de la dernière partie.
    expect(partieARelancer(afrique, suivre([...hier, rep('drapeau:ML', 1), rep('capitale:KE:retour', 1, 'juste', 'qcm')]), jour(1))).toEqual(afrique)
  })

  it('change de zone quand la zone est finie pour aujourd’hui', () => {
    const fini = suivre(['drapeau', 'capitale', 'localisation'].flatMap((j) => toutJouer(j, 'europe')))
    expect(partieSuivante({ jeu: 'capitale', zone: 'europe' }, fini, jour(0))).toEqual({ jeu: 'localisation', zone: 'monde' })
  })
})

it('ignore un jeu ou une zone inventés dans une copie', () => {
  expect(selectionDe(partie([], { jeu: 'drapeau', filtre: 'asie' }))).toEqual({ jeu: 'drapeau', zone: 'asie' })
  for (const [jeu, filtre] of [['constructor', 'asie'], ['drapeau', '__proto__'], ['drapeau', 'toString']] as const)
    expect(selectionDe(partie([], { jeu, filtre })), `${jeu}, ${filtre}`).toBeUndefined()
})

it('la part connue ne cache pas les premiers progrès et n’annonce « 100 % » qu’à la fin', () => {
  const part = (connus: number, total: number) => partConnue({ parCrans: [total - connus, 0, 0, connus], total })
  expect([part(0, 583), part(1, 583), part(70, 583), part(582, 583), part(583, 583)].map((x) => x.replaceAll('\u00a0', ' '))).toEqual([
    '0 %', '< 1 %', '12 %', '99 %', '100 %',
  ])
})
