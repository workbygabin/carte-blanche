import { melanger } from './hasard.ts'
import { type Notion, situer, type Situation, type Suivis } from './suivi.ts'

/** Questions par partie : de 3 à 5 minutes. */
export const TAILLE = 15
export const REVISIONS_MAX = 10
export const NOUVEAUX_MAX = 8
/** Une notion ne revient pas avant ce nombre de questions. */
const DISTANCE_MIN = 3

export interface Question {
  cle: string
  /** Vrai : quatre choix proposés. Faux : réponse écrite ou carte muette. */
  guidee: boolean
  /** `rappel` : pour s'entraîner, sans gain ni perte. `retour` : une erreur de cette partie, reposée. */
  role: 'revision' | 'encours' | 'nouveau' | 'rappel' | 'retour'
}

/**
 * Choisit les questions d'une partie : révisions dues, notions en cours, puis nouveautés.
 * `notions` est rangé de la plus connue à la moins connue.
 */
export function composer(notions: readonly Notion[], suivis: Suivis, jour: number, hasard: () => number): Question[] {
  const parEtat: Record<Situation['etat'], Situation[]> = { revision: [], encours: [], nouveau: [], fini: [] }
  for (const n of notions) {
    const situation = situer(n, suivis.get(n.id), jour)
    parEtat[situation.etat].push(situation)
  }
  const { revision, encours, nouveau, fini } = parEtat

  // À égalité, l'ordre change d'une partie à l'autre : le tri est stable, on mélange avant.
  const trier = (liste: Situation[], ...ordre: ((s: Situation) => number)[]) =>
    melanger(liste, hasard).sort((a, b) => ordre.map((f) => f(a) - f(b)).find((ecart) => ecart) ?? 0)

  const revisions = trier(revision, (s) => s.sens.echeance)
  // D'abord les nouveautés ratées, puis les plus anciennes, puis les plus proches de « Connu ».
  const enCours = trier(encours, (s) => Math.min(s.sens.crans, 1), (s) => s.sens.jour, (s) => -s.sens.crans)

  const choisies: Situation[] = []
  const ajouter = (liste: Situation[]) => choisies.push(...liste.slice(0, TAILLE - choisies.length))
  ajouter(revisions.slice(0, REVISIONS_MAX))
  ajouter(enCours)
  ajouter(nouveau.slice(0, NOUVEAUX_MAX))
  ajouter(revisions.slice(REVISIONS_MAX))

  const enjeu = melanger(choisies, hasard).map(
    ({ cle, sens, etat }): Question => ({ cle, guidee: sens.crans === 0, role: etat as 'revision' | 'encours' | 'nouveau' }),
  )
  const guidees = enjeu.filter((q) => q.guidee)

  // S'il reste de la place, on s'entraîne : on écrit ce qu'on vient de choisir, puis on revoit les notions les moins sûres.
  const rappel = ({ cle }: { cle: string }): Question => ({ cle, guidee: false, role: 'rappel' })
  const place = TAILLE - enjeu.length
  const finis = trier(fini, (s) => s.sens.crans, (s) => s.sens.jour).map(rappel)
  const aEcrire = guidees.slice(0, place)
  // Écrire un nom qu'on vient de choisir ne fait rien retenir : sans autres questions entre les deux, on revoit plutôt d'autres notions.
  const entreDeux = guidees.length + Math.min(finis.length, place - aEcrire.length)
  const relances = entreDeux >= DISTANCE_MIN ? aEcrire.map(rappel) : []
  const rappels = finis.slice(0, place - relances.length)

  return [
    // Les réponses écrites d'abord, ensemble : le clavier du téléphone reste ouvert.
    ...enjeu.filter((q) => !q.guidee),
    ...guidees,
    ...rappels,
    // Dans le même ordre que les choix, pour laisser le plus de temps possible entre les deux.
    ...relances,
  ]
}
