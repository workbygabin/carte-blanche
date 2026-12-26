import { describe, expect, it } from 'vitest'
import { hasard } from './hasard.ts'
import type { Forme, Reponse, Resultat } from './journal.ts'
import { capitale, drapeau, jour, midi, partie, rep } from './outils-de-test.ts'
import { appliquer, cransDe, INTERVALLES, type Notion, rejouer, situer, type Suivis } from './suivi.ts'

const KE = drapeau('KE')
const cle = 'drapeau:KE'
const suivre = (reponses: Reponse[], maintenant = midi(1000)) => rejouer([partie(reponses)], maintenant)
const crans = (reponses: Reponse[], notion: Notion = KE) => cransDe(notion, suivre(reponses).get(notion.id))
/** Amène le drapeau du Kenya à « Révisé » le jour 2. */
const CONNU = [rep(cle, 0, 'juste', 'qcm'), rep(cle, 1), rep(cle, 2)]

describe('monter', () => {
  it('trois bonnes réponses le même jour ne donnent qu’un cran', () => {
    expect(crans([rep(cle, 0, 'juste', 'qcm'), rep(cle, 0, 'juste', 'ecrit', 1), rep(cle, 0, 'juste', 'ecrit', 2)])).toBe(1)
  })

  it('trois bonnes réponses sur trois jours, dont deux écrites, donnent « Révisé »', () => {
    expect(crans(CONNU.slice(0, 1))).toBe(1)
    expect(crans(CONNU.slice(0, 2))).toBe(2)
    expect(crans(CONNU)).toBe(3)
  })

  it('les jours n’ont pas besoin de se suivre', () => {
    expect(crans([rep(cle, 0), rep(cle, 9), rep(cle, 40)])).toBe(3)
  })

  it('un QCM ou une carte à quatre zones ne dépasse jamais le premier cran', () => {
    for (const forme of ['qcm', 'carte4'] as const)
      expect(crans(Array.from({ length: 20 }, (_, n) => rep(cle, n, 'juste', forme)))).toBe(1)
  })

  it('un QCM réussi à un cran n’empêche pas d’écrire la réponse le même jour', () => {
    expect(crans([rep(cle, 0, 'juste', 'qcm'), rep(cle, 1, 'juste', 'qcm'), rep(cle, 1, 'juste', 'ecrit', 1)])).toBe(2)
  })

  it('deux réponses de part et d’autre de minuit comptent pour deux jours', () => {
    const minuit = Date.parse('2027-01-04T23:00:00Z')
    const r = (heure: number): Reponse => ({ cle, forme: 'ecrit', resultat: 'juste', heure })
    expect(crans([r(minuit - 60_000), r(minuit + 60_000)])).toBe(2)
  })

  it('un rappel ne compte jamais, même après minuit', () => {
    expect(crans([rep(cle, 0), { ...rep(cle, 1), rappel: true }])).toBe(1)
    expect(crans([...CONNU, rep(cle, 9, 'faux'), { ...rep(cle, 10, 'faux'), rappel: true }])).toBe(2)
    expect(crans([...CONNU.slice(0, 2), rep(cle, 9, 'faux'), { ...rep(cle, 10), rappel: true }])).toBe(1)
  })
})

describe('descendre', () => {
  it('une erreur retire un cran, sans revenir à « Inconnu »', () => {
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 2, 'faux')])).toBe(1)
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 2, 'faux'), rep(cle, 3, 'faux'), rep(cle, 4, 'faux')])).toBe(1)
  })

  it('une nouveauté ratée reste « Inconnu » et peut se rattraper dès le lendemain', () => {
    const rate = [rep(cle, 0, 'faux', 'qcm')]
    expect(crans(rate)).toBe(0)
    expect(crans([...rate, rep(cle, 0, 'juste', 'qcm', 1)])).toBe(0)
    expect(crans([...rate, rep(cle, 1, 'juste', 'qcm')])).toBe(1)
  })

  it('après une erreur, on ne regagne rien le même jour', () => {
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 2, 'faux'), rep(cle, 2, 'juste', 'ecrit', 1)])).toBe(1)
  })

  it('après une réussite, une erreur le même jour ne coûte rien', () => {
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 1, 'faux', 'ecrit', 1)])).toBe(2)
  })

  it('un QCM raté compte comme une erreur', () => {
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 2, 'faux', 'qcm')])).toBe(1)
  })

  it('une réponse neutre ne change rien et attend le lendemain', () => {
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 2, 'neutre')])).toBe(2)
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 2, 'neutre'), rep(cle, 2, 'juste', 'ecrit', 1)])).toBe(2)
    expect(crans([rep(cle, 0), rep(cle, 1), rep(cle, 2, 'neutre'), rep(cle, 3)])).toBe(3)
  })
})

describe('réviser', () => {
  const echeance = (reponses: Reponse[]) => suivre(reponses).get(KE.id)!.sens.get(cle)!.echeance - jour(0)
  const etat = (reponses: Reponse[], n: number) => situer(KE, suivre(reponses).get(KE.id), jour(n)).etat

  it('suit les intervalles 7, 16, 35, 90, puis 90, à partir du jour de la réponse', () => {
    const reponses = [...CONNU]
    let n = 2
    for (const intervalle of [...INTERVALLES, 90, 90]) {
      expect(echeance(reponses)).toBe(n + intervalle)
      expect(etat(reponses, n + intervalle - 1)).toBe('fini')
      expect(etat(reponses, n + intervalle)).toBe('revision')
      n += intervalle
      reponses.push(rep(cle, n))
    }
  })

  it('en retard, reste « Révisé », et l’intervalle suivant part du jour réel', () => {
    const reponses = [...CONNU, rep(cle, 30)]
    expect(crans(CONNU)).toBe(3)
    expect(echeance(reponses)).toBe(30 + 16)
  })

  it('ratée, elle repasse à « Appris » ; regagnée, elle repart à 7 jours', () => {
    const rate = [...CONNU, rep(cle, 9), rep(cle, 25, 'faux')]
    expect(crans(rate)).toBe(2)
    expect(etat(rate, 26)).toBe('encours')
    expect(crans([...rate, rep(cle, 26)])).toBe(3)
    expect(echeance([...rate, rep(cle, 26)])).toBe(26 + 7)
  })

  it('une bonne réponse avant l’heure ne repousse pas la révision', () => {
    expect(echeance([...CONNU, rep(cle, 5)])).toBe(9)
  })

  it('ratée hors révision, reste « Révisé » mais se vérifie dès le lendemain', () => {
    const doute = [...CONNU, rep(cle, 5, 'faux')]
    expect(crans(doute)).toBe(3)
    expect(etat(doute, 5)).toBe('fini')
    expect(etat(doute, 6)).toBe('revision')
    expect(echeance([...doute, rep(cle, 6)])).toBe(6 + 7)
    expect(crans([...doute, rep(cle, 6, 'faux')])).toBe(2)
  })

  it('un QCM réussi ne valide pas une révision', () => {
    expect(etat([...CONNU, rep(cle, 9, 'juste', 'qcm')], 9)).toBe('revision')
  })
})

describe('capitales, dans les deux sens', () => {
  const CAP = capitale('KE')
  const [aller, retour] = CAP.cles as [string, string]

  it('demande un sens par jour, en alternance, et six jours pour « Révisé »', () => {
    const suivis: Suivis = new Map()
    const vus: string[] = []
    const etats: number[] = []
    for (let n = 0; n < 6; n++) {
      const { cle: demandee } = situer(CAP, suivis.get(CAP.id), jour(n))
      vus.push(demandee)
      appliquer(suivis, rep(demandee, n))
      etats.push(cransDe(CAP, suivis.get(CAP.id)))
    }
    expect(vus).toEqual([aller, retour, aller, retour, aller, retour])
    expect(etats).toEqual([1, 1, 1, 2, 2, 3])
  })

  it('une question donne la réponse de l’autre sens : un seul compte par jour', () => {
    expect(crans([rep(aller, 0), rep(retour, 0, 'juste', 'ecrit', 1)], CAP)).toBe(1)
    const suivi = suivre([rep(aller, 0), rep(retour, 0, 'juste', 'ecrit', 1)]).get(CAP.id)
    expect(suivi!.sens.has(retour)).toBe(false)
  })

  it('après une erreur, passe à l’autre sens le lendemain', () => {
    const suivre2 = (n: number, ...reponses: Reponse[]) => situer(CAP, suivre([rep(aller, 0), rep(retour, 1), ...reponses]).get(CAP.id), jour(n)).cle
    expect(suivre2(2)).toBe(aller)
    expect(suivre2(3, rep(aller, 2, 'faux'))).toBe(retour)
    expect(suivre2(4, rep(aller, 2, 'faux'), rep(retour, 3, 'faux'))).toBe(aller)
  })

  it('une fois jouée, n’a plus rien à gagner avant le lendemain', () => {
    const suivi = suivre([rep(aller, 0)]).get(CAP.id)
    expect(situer(CAP, suivi, jour(0))).toMatchObject({ etat: 'fini', cle: aller })
    expect(situer(CAP, suivi, jour(1))).toMatchObject({ etat: 'encours', cle: retour })
  })

  it('chaque sens a sa propre révision', () => {
    const reponses = [rep(aller, 0), rep(retour, 1), rep(aller, 2), rep(retour, 3), rep(aller, 4), rep(retour, 5)]
    expect(crans(reponses, CAP)).toBe(3)
    const suivi = suivre(reponses).get(CAP.id)
    expect(situer(CAP, suivi, jour(10)).etat).toBe('fini')
    expect(situer(CAP, suivi, jour(11))).toMatchObject({ etat: 'revision', cle: aller })
    expect(crans([...reponses, rep(aller, 11, 'faux')], CAP)).toBe(2)
    expect(situer(CAP, suivre([...reponses, rep(aller, 11)]).get(CAP.id), jour(12))).toMatchObject({ etat: 'revision', cle: retour })
  })
})

describe('journal', () => {
  it('ignore les réponses datées du futur, jusqu’à ce que leur heure arrive', () => {
    const futur = [partie([rep(cle, 5)])]
    expect(rejouer(futur, midi(4)).size).toBe(0)
    expect(rejouer(futur, midi(5) - 9 * 60_000).size).toBe(1)
    expect(rejouer(futur, midi(6)).size).toBe(1)
  })

  it('ignore les défis', () => {
    expect(rejouer([partie([rep(cle, 0)], { type: 'defi' })], midi(9)).size).toBe(0)
  })

  it('garde la version la plus complète d’une partie reçue deux fois', () => {
    const debut = partie([rep(cle, 0)], { id: 'x' })
    const fin = partie([rep(cle, 0), rep('drapeau:FR', 0)], { id: 'x' })
    expect(rejouer([debut, fin], midi(9)).size).toBe(2)
    expect(rejouer([fin, debut], midi(9)).size).toBe(2)
  })
})

/**
 * Seconde écriture des règles, jour par jour et sans rien partager avec le moteur :
 * les deux doivent toujours donner le même résultat.
 */
// La Suède écrit ses dates 2027-01-04.
const dateSuedoise = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' })
function reference(reponses: Reponse[]) {
  const jourDe = (t: number) => {
    const [a, m, j] = dateSuedoise.format(t).split('-').map(Number)
    return Date.UTC(a!, m! - 1, j!) / 86_400_000
  }
  const crans: Record<string, number> = {}
  const suite: Record<string, number[]> = {}
  const due: Record<string, number> = {}
  const parJour = new Map<string, Reponse[]>()
  for (const r of reponses.filter((r) => !r.rappel).sort((a, b) => a.heure - b.heure)) {
    const k = `${jourDe(r.heure)}|${r.cle.split(':').slice(0, 2).join(':')}`
    parJour.set(k, [...(parJour.get(k) ?? []), r])
  }
  for (const [k, liste] of parJour) {
    const j = Number(k.split('|')[0])
    // Première réponse du jour qui compte.
    const r = liste.find((x) => !(x.resultat === 'juste' && ['qcm', 'carte4'].includes(x.forme) && (crans[x.cle] ?? 0) >= 1))
    if (!r || r.resultat === 'neutre') continue
    const n = crans[r.cle] ?? 0
    if (r.resultat === 'juste') {
      if (n < 2) crans[r.cle] = n + 1
      else if (n === 2 || j >= due[r.cle]!) {
        if (n === 2) suite[r.cle] = [7, 16, 35]
        crans[r.cle] = 3
        due[r.cle] = j + (suite[r.cle]!.shift() ?? 90)
      }
    } else if (n === 3 && j < due[r.cle]!) {
      due[r.cle] = j + 1
      suite[r.cle] = [7, 16, 35]
    } else if (n > 1) crans[r.cle] = n - 1
  }
  return { crans, due }
}

describe('cent mille journaux au hasard', () => {
  it('donnent le même résultat que la seconde écriture des règles, quel que soit l’appareil et l’ordre', () => {
    const alea = hasard(20261224)
    const choix = <T,>(liste: readonly T[]) => liste[Math.floor(alea() * liste.length)]!
    const cles = ['drapeau:KE', 'capitale:KE:aller', 'capitale:KE:retour']
    const debut = Date.UTC(2027, 2, 20)
    let connus = 0

    for (let essai = 0; essai < 100_000; essai++) {
      // Beaucoup de réponses justes et d'écarts d'un jour, sinon « Révisé » serait trop rare.
      let t = debut + alea() * 9e8
      const reponses: Reponse[] = []
      for (let i = 0, n = 3 + Math.floor(alea() * 22); i < n; i++) {
        t += choix([60_000, 5 * 3_600_000, 20 * 3_600_000, 24 * 3_600_000, 26 * 3_600_000, 8 * 86_400_000, 20 * 86_400_000]) * (0.5 + alea())
        reponses.push({
          cle: choix(cles),
          forme: choix<Forme>(['ecrit', 'ecrit', 'ecrit', 'qcm', 'carteMuette', 'carte4']),
          resultat: choix<Resultat>(['juste', 'juste', 'juste', 'juste', 'faux', 'neutre']),
          heure: Math.floor(t),
          ...(alea() < 0.15 ? { rappel: true } : {}),
        })
      }

      // Deux appareils, des parties coupées n'importe où, reçues dans le désordre et parfois deux fois.
      const appareils: Reponse[][] = [[], []]
      for (const r of reponses) choix(appareils).push(r)
      const parties = appareils.flatMap((liste, a) => {
        const morceaux = []
        for (let i = 0; i < liste.length; i += 4) morceaux.push(partie(liste.slice(i, i + 4), { id: `${essai}-${a}-${i}` }))
        return morceaux
      })
      parties.sort(() => alea() - 0.5)
      if (alea() < 0.3) parties.push(parties[0]!)

      const suivis = rejouer(parties, t + 1)
      const attendu = reference(reponses)
      for (const c of cles) {
        const sens = suivis.get(c.split(':', 2).join(':'))?.sens.get(c)
        const n = attendu.crans[c] ?? 0
        if ((sens?.crans ?? 0) !== n) throw new Error(`Journal ${essai}, ${c} : ${sens?.crans} au lieu de ${n}\n${JSON.stringify(reponses)}`)
        if (n === 3) {
          connus++
          if (sens!.echeance !== attendu.due[c]) throw new Error(`Journal ${essai}, ${c} : échéance ${sens!.echeance} au lieu de ${attendu.due[c]}`)
        }
      }
    }
    // Le hasard doit vraiment mener jusqu'à « Révisé » pour que la comparaison ait un sens.
    expect(connus).toBeGreaterThan(20_000)
  })

  it('ne donnent jamais « Révisé » sans trois jours différents ni deux réponses sans aide', () => {
    const alea = hasard(7)
    for (let essai = 0; essai < 20_000; essai++) {
      const suivis: Suivis = new Map()
      const reussites = new Set<number>()
      const sansAide = new Set<number>()
      let avant = 0
      let gagneLe = -1
      for (let i = 0, heures = 0; i < 25; i++) {
        heures += Math.floor(alea() * 30)
        const r = rep(cle, 0, alea() < 0.8 ? 'juste' : 'faux', alea() < 0.5 ? 'qcm' : 'ecrit', heures)
        const j = jour(0) + Math.floor((heures + 12) / 24)
        appliquer(suivis, r)
        if (r.resultat === 'juste') {
          reussites.add(j)
          if (r.forme === 'ecrit') sansAide.add(j)
        }
        const n = cransDe(KE, suivis.get(KE.id))
        expect(n - avant).toBeLessThanOrEqual(1)
        if (n > avant) {
          expect(j).not.toBe(gagneLe)
          gagneLe = j
        }
        if (avant > 0) expect(n).toBeGreaterThan(0)
        if (n === 3) {
          expect(reussites.size).toBeGreaterThanOrEqual(3)
          expect(sansAide.size).toBeGreaterThanOrEqual(2)
        }
        avant = n
      }
    }
  })
})
