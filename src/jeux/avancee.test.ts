import { describe, expect, it } from 'vitest'
import { PAYS_INTERROGES, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { composer } from '../moteur/composer.ts'
import { hasard } from '../moteur/hasard.ts'
import type { Partie, Reponse } from '../moteur/journal.ts'
import { jour, midi, partie, rep } from '../moteur/outils-de-test.ts'
import { rejouer } from '../moteur/suivi.ts'
import { avancement, partieARelancer, partieDeZone, partieSuivante, paysEnAttente, resultatsDe, selectionDe } from './avancee.ts'
import { notionsDe } from './jeux.ts'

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

describe('partie suivante', () => {
  const afrique = { jeu: 'drapeau', zone: 'afrique' } as const
  const dernierement = (jeu: string, filtre: string, autres = {}) => partie([], { jeu, filtre, ...autres })
  const drapeauxAfrique = [dernierement('drapeau', 'afrique')]
  /** Tout ce qu'il y a à gagner dans un jeu et une zone, joué le jour 0. */
  const toutJouer = (jeu: string, zone: 'afrique' | 'europe') =>
    PAYS_INTERROGES[zone].map((c) => rep(jeu === 'capitale' ? `capitale:${c}:aller` : `${jeu}:${c}`, 0, 'juste', 'qcm'))

  it('change de jeu sans changer de zone', () => {
    expect(partieSuivante(afrique, new Map(), jour(0))).toEqual({ jeu: 'capitale', zone: 'afrique' })
    expect(partieSuivante({ jeu: 'localisation', zone: 'asie' }, new Map(), jour(0))).toEqual({ jeu: 'silhouette', zone: 'asie' })
    expect(partieSuivante({ jeu: 'silhouette', zone: 'asie' }, new Map(), jour(0))).toEqual({ jeu: 'drapeau', zone: 'asie' })
  })

  it('la carte propose d’abord ce qui conquiert un pays, puis les silhouettes', () => {
    expect(partieDeZone('europe', new Map(), jour(0))).toEqual({ jeu: 'drapeau', zone: 'europe' })
    const fini = suivre(['drapeau', 'capitale', 'localisation'].flatMap((j) => toutJouer(j, 'europe')))
    expect(partieDeZone('europe', fini, jour(0))).toEqual({ jeu: 'silhouette', zone: 'europe' })
  })

  it('préfère ce qui attend déjà aujourd’hui aux nouveautés', () => {
    const suivis = suivre([rep('localisation:KE', 0, 'juste', 'carte4')])
    expect(partieSuivante(afrique, suivis, jour(1))).toEqual({ jeu: 'localisation', zone: 'afrique' })
    expect(partieSuivante({ jeu: 'drapeau', zone: 'europe' }, suivis, jour(1))).toEqual({ jeu: 'localisation', zone: 'monde' })
  })

  it('l’accueil relance la dernière partie, sauf s’il n’y reste rien à découvrir', () => {
    expect(partieARelancer(drapeauxAfrique, new Map(), jour(0))).toEqual(afrique)
    const fini = suivre(toutJouer('drapeau', 'afrique'))
    expect(partieARelancer(drapeauxAfrique, fini, jour(0))).toEqual({ jeu: 'capitale', zone: 'afrique' })
    // Le lendemain, ils attendent, mais il n'y a plus rien à y découvrir : ceux du monde ont les deux.
    expect(partieARelancer(drapeauxAfrique, fini, jour(1))).toEqual({ jeu: 'drapeau', zone: 'monde' })
  })

  it('l’accueil propose les pays qu’il annonce avant de nouveaux pays', () => {
    const hier = [rep('capitale:KE:aller', 0, 'juste', 'qcm'), rep('drapeau:ML', 0, 'juste', 'qcm')]
    // Les drapeaux d'abord, puisqu'un pays y attend. Puis les capitales, même s'il reste des drapeaux à découvrir.
    expect(partieARelancer(drapeauxAfrique, suivre(hier), jour(1))).toEqual(afrique)
    expect(partieARelancer(drapeauxAfrique, suivre([...hier, rep('drapeau:ML', 1)]), jour(1))).toEqual({ jeu: 'capitale', zone: 'afrique' })
    // Plus rien n'attend : les nouveautés de la dernière partie.
    expect(partieARelancer(drapeauxAfrique, suivre([...hier, rep('drapeau:ML', 1), rep('capitale:KE:retour', 1, 'juste', 'qcm')]), jour(1))).toEqual(afrique)
  })

  it('ne propose une partie presque vide que s’il n’y a rien de mieux', () => {
    // En Océanie, 14 pays : tous connus sauf trois, qui attendent. En Afrique, dix capitales attendent.
    const [a, b, c, ...connus] = PAYS_INTERROGES.oceanie
    const presqueFinie = [...connus.flatMap((code) => connuLe(`drapeau:${code}`, 3)), ...[a, b, c].map((code) => rep(`drapeau:${code}`, 4, 'juste', 'qcm'))]
    const capitales = PAYS_INTERROGES.afrique.slice(0, 10).map((code) => rep(`capitale:${code}:aller`, 4, 'juste', 'qcm'))
    const parties = [dernierement('drapeau', 'oceanie', { choisie: true })]
    expect(partieARelancer(parties, suivre([...presqueFinie, ...capitales]), jour(5))).toEqual({ jeu: 'capitale', zone: 'monde' })
    // Les mêmes trois drapeaux attendent dans ceux du monde, avec des nouveautés en plus.
    expect(partieARelancer(parties, suivre(presqueFinie), jour(5))).toEqual({ jeu: 'drapeau', zone: 'monde' })
    expect(partieSuivante({ jeu: 'localisation', zone: 'oceanie' }, suivre(presqueFinie), jour(5))).toEqual({ jeu: 'drapeau', zone: 'monde' })
    // Tous les autres drapeaux du monde sont connus : on découvre les capitales. Ces trois-là attendent en Consolidation.
    const autres = TOUS_LES_PAYS.filter((code) => !PAYS_INTERROGES.oceanie.includes(code))
    expect(partieARelancer(parties, suivre([...autres.flatMap((code) => connuLe(`drapeau:${code}`, 3)), ...presqueFinie]), jour(5))).toEqual({ jeu: 'capitale', zone: 'oceanie' })
  })

  it('change de zone quand la zone est finie pour aujourd’hui', () => {
    const fini = suivre(['drapeau', 'capitale', 'localisation', 'silhouette'].flatMap((j) => toutJouer(j, 'europe')))
    expect(partieSuivante({ jeu: 'capitale', zone: 'europe' }, fini, jour(0))).toEqual({ jeu: 'localisation', zone: 'monde' })
  })
})

describe('le point de départ de « Jouer »', () => {
  const jouee = (jeu: string, filtre: string, autres = {}) => partie([], { jeu, filtre, ...autres })
  const choix = jouee('localisation', 'afrique', { choisie: true })
  const depart = (...parties: Partie[]) => partieARelancer(parties, new Map(), jour(0))

  it('reste le dernier choix du joueur, même après des parties proposées par le site', () => {
    expect(depart(jouee('capitale', 'asie', { choisie: true }), choix, jouee('drapeau', 'monde'), jouee('capitale', 'monde'))).toEqual({ jeu: 'localisation', zone: 'afrique' })
    expect(depart(choix, partie([], { type: 'entrainement' }))).toEqual({ jeu: 'localisation', zone: 'afrique' })
  })

  it('est la dernière partie s’il n’a jamais choisi, et les drapeaux du monde au tout début', () => {
    expect(depart(jouee('drapeau', 'monde'), jouee('capitale', 'monde'))).toEqual({ jeu: 'capitale', zone: 'monde' })
    expect(depart()).toEqual({ jeu: 'drapeau', zone: 'monde' })
  })

  it('un joueur retrouve son jeu chaque jour, tant qu’il y reste à découvrir, même s’il touche « Jouer » plusieurs fois', () => {
    // Lundi, les drapeaux du monde. Mardi, il choisit la localisation en Afrique, puis « Jouer » trois fois par jour.
    const alea = hasard(7)
    let parties: Partie[] = []
    const debuts: string[] = []
    for (let j = 0; j < 15; j++)
      for (let k = 0; k < 3; k++) {
        const suivis = rejouer(parties, midi(j))
        const choisie = j === 1 && k === 0
        const { jeu, zone } = choisie ? ({ jeu: 'localisation', zone: 'afrique' } as const) : partieARelancer(parties, suivis, jour(j))
        const reste = notionsDe('localisation', 'afrique').some((n) => !suivis.has(n.id))
        if (j > 1 && k === 0 && reste) debuts.push(`${jeu} ${zone}`)
        const reponses = composer(notionsDe(jeu, zone), suivis, jour(j), alea).map(({ cle, guidee, role }, i): Reponse => ({
          ...rep(cle, j, alea() < 0.8 ? 'juste' : 'faux', guidee ? 'qcm' : 'ecrit'),
          heure: midi(j) + k * 600_000 + i * 9_000,
          ...(role === 'rappel' ? { rappel: true } : {}),
        }))
        parties = [...parties, partie(reponses, { id: `${j}-${k}`, jeu, filtre: zone, ...(choisie ? { choisie: true } : {}) })]
      }
    expect(debuts.length).toBeGreaterThan(2)
    expect(new Set(debuts)).toEqual(new Set(['localisation afrique']))
  })
})

it('ignore un jeu ou une zone inventés dans une copie', () => {
  expect(selectionDe(partie([], { jeu: 'drapeau', filtre: 'asie' }))).toEqual({ jeu: 'drapeau', zone: 'asie' })
  for (const [jeu, filtre] of [['constructor', 'asie'], ['drapeau', '__proto__'], ['drapeau', 'toString']] as const)
    expect(selectionDe(partie([], { jeu, filtre })), `${jeu}, ${filtre}`).toBeUndefined()
})

it('l’avancement ne cache pas les premiers progrès et n’annonce 100 % qu’à la fin', () => {
  const part = (connus: number, total: number) => avancement({ parCrans: [total - connus, 0, 0, connus], total }).connu
  expect([part(0, 583), part(1, 583), part(70, 583), part(582, 583), part(583, 583)]).toEqual([0, 1, 12, 99, 100])
  // « Découvert » compte tout ce qui a commencé, « Presque » et « Connu » compris.
  expect(avancement({ parCrans: [60, 25, 10, 5], total: 100 })).toEqual({ decouvert: 40, presque: 10, connu: 5 })
})

describe('la France', () => {
  it('se reprend comme une autre partie, mais pas avec une zone du monde', () => {
    expect(selectionDe(partie([], { jeu: 'france', filtre: 'departements' }))).toEqual({ jeu: 'france', zone: 'departements' })
    expect(selectionDe(partie([], { jeu: 'france', filtre: 'europe' }))).toBeUndefined()
    expect(selectionDe(partie([], { jeu: 'drapeau', filtre: 'regions' }))).toBeUndefined()
  })

  it('après les régions viennent les départements, puis le monde', () => {
    const regions = notionsDe('france', 'regions').map((n) => rep(n.id, 0))
    expect(partieSuivante({ jeu: 'france', zone: 'regions' }, suivre(regions), jour(0))).toEqual({ jeu: 'france', zone: 'departements' })
    const tout = notionsDe('france').map((n) => rep(n.id, 0))
    expect(partieSuivante({ jeu: 'france', zone: 'regions' }, suivre(tout), jour(0)).jeu).not.toBe('france')
  })

  it('ne s’invite pas dans une partie du monde tant qu’il reste des pays', () => {
    expect(partieSuivante({ jeu: 'drapeau', zone: 'europe' }, suivre([]), jour(0)).jeu).not.toBe('france')
  })
})
