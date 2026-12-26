/**
 * Ce que le joueur sait, calculé à partir de ses réponses.
 *
 * - Trois bonnes réponses, sur trois jours différents, mènent à « Révisé ».
 * - Seule la première réponse du jour compte pour une notion. Un rappel ne compte jamais, même après minuit.
 * - Quatre choix proposés ne donnent que le premier cran.
 * - Une erreur retire un cran, sans jamais revenir à « Inconnu ».
 */
import { jourDe } from './jours.ts'
import { type Partie, type Reponse, reponsesQuiComptent } from './journal.ts'

export type Crans = 0 | 1 | 2 | 3

/** Jours avant chaque révision. La dernière valeur se répète. */
export const INTERVALLES = [7, 16, 35, 90] as const

/**
 * Une notion à apprendre : un jeu et un élément, par exemple la capitale du Kenya.
 * Elle a une ou plusieurs clés : les capitales se demandent dans les deux sens.
 */
export interface Notion {
  id: string
  cles: readonly string[]
}

/** Avancée d'une clé. */
export interface Sens {
  crans: Crans
  /** Position dans INTERVALLES ; -1 tant que la prochaine réussite vaut 7 jours. */
  palier: number
  /** Jour de la prochaine révision, une fois « Révisé ». */
  echeance: number
  /** Dernier jour où une réponse a compté. */
  jour: number
  justes: number
  rates: number
}

export interface Suivi {
  /** Dernier jour où une réponse a compté pour cette notion, quel que soit le sens. */
  jour: number
  sens: Map<string, Sens>
}

/** Une entrée par notion déjà rencontrée. */
export type Suivis = Map<string, Suivi>

/** « capitale:KE:aller » → « capitale:KE ». */
export const notionDe = (cle: string): string => cle.split(':', 2).join(':')

const NEUF: Sens = { crans: 0, palier: -1, echeance: Infinity, jour: -Infinity, justes: 0, rates: 0 }

/** Avancée d'une clé précise : une capitale peut avancer dans un sens et pas dans l'autre. */
export const sensDe = (cle: string, suivis: Suivis): Readonly<Sens> => suivis.get(notionDe(cle))?.sens.get(cle) ?? NEUF

function programmer(sens: Sens, jour: number) {
  sens.palier = Math.min(sens.palier + 1, INTERVALLES.length - 1)
  sens.echeance = jour + INTERVALLES[sens.palier]!
}

/** Ajoute une réponse au suivi. Les réponses doivent arriver dans l'ordre. Vrai si elle a fait gagner une étape, ou réussi une révision à temps. */
export function appliquer(suivis: Suivis, { cle, forme, resultat, heure }: Reponse): boolean {
  const jour = jourDe(heure)
  const id = notionDe(cle)
  const suivi: Suivi = suivis.get(id) ?? { jour: -Infinity, sens: new Map() }
  if (suivi.jour === jour) return false

  const sens: Sens = suivi.sens.get(cle) ?? { ...NEUF }
  // Une bonne réponse parmi quatre choix ne prouve plus rien ensuite : elle ne compte pas, et n'empêche pas d'écrire la réponse le même jour.
  const guidee = forme === 'qcm' || forme === 'carte4'
  if (guidee && resultat === 'juste' && sens.crans > 0) return false

  suivis.set(id, suivi)
  suivi.sens.set(cle, sens)
  suivi.jour = sens.jour = jour

  if (resultat === 'juste') {
    sens.justes++
    if (sens.crans < 3) {
      sens.crans++
      if (sens.crans === 3) programmer(sens, jour)
      return true
    }
    if (jour >= sens.echeance) {
      programmer(sens, jour)
      return true
    }
  } else if (resultat === 'faux') {
    sens.rates++
    if (sens.crans === 3) {
      if (jour >= sens.echeance) {
        sens.crans = 2
        sens.echeance = Infinity
      } else {
        // Raté hors révision : l'état ne change pas, mais on vérifie dès le lendemain.
        sens.echeance = jour + 1
      }
      sens.palier = -1
    } else if (sens.crans === 2) sens.crans = 1
  }
  return false
}

/** Rejoue tout le journal. */
export function rejouer(parties: Iterable<Partie>, maintenant: number): Suivis {
  const suivis: Suivis = new Map()
  for (const reponse of reponsesQuiComptent(parties, maintenant)) appliquer(suivis, reponse)
  return suivis
}

/**
 * Crans d'une notion entière. Dès qu'un sens est réussi elle est « Découvert »,
 * mais « Appris » et « Révisé » demandent tous les sens.
 */
export function cransDe(notion: Notion, suivi: Suivi | undefined): Crans {
  const crans = notion.cles.map((cle) => suivi?.sens.get(cle)?.crans ?? 0)
  const moindre = Math.min(...crans)
  if (moindre >= 2) return moindre as Crans
  return crans.some((n) => n > 0) ? 1 : 0
}

export interface Situation {
  /**
   * `revision` : connue, à revoir aujourd'hui. `encours` : peut gagner un cran aujourd'hui.
   * `nouveau` : jamais vue. `fini` : plus rien à gagner aujourd'hui.
   */
  etat: 'revision' | 'encours' | 'nouveau' | 'fini'
  /** Le sens à demander. */
  cle: string
  sens: Sens
}

/** Ce qu'on peut faire d'une notion aujourd'hui, et dans quel sens la demander. */
export function situer(notion: Notion, suivi: Suivi | undefined, jour: number): Situation {
  const sens = notion.cles.map((cle) => ({ cle, sens: suivi?.sens.get(cle) ?? NEUF }))
  if (!suivi) return { etat: 'nouveau', ...sens[0]! }
  const premier = (liste: typeof sens, ...ordre: ((s: Sens) => number)[]) =>
    liste.sort((a, b) => ordre.map((f) => f(a.sens) - f(b.sens)).find((ecart) => ecart) ?? 0)[0]!

  // Un sens déjà demandé aujourd'hui donnerait la réponse de l'autre.
  if (suivi.jour >= jour) return { etat: 'fini', ...premier(sens, (s) => -s.jour) }
  const dus = sens.filter(({ sens: s }) => s.crans === 3 && s.echeance <= jour)
  if (dus.length) return { etat: 'revision', ...premier(dus, (s) => s.echeance) }
  const aGagner = sens.filter(({ sens: s }) => s.crans < 3)
  if (aGagner.length) return { etat: 'encours', ...premier(aGagner, (s) => s.crans, (s) => s.jour) }
  return { etat: 'fini', ...premier(sens, (s) => s.jour) }
}
