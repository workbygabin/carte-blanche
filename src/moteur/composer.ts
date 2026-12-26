import { melanger } from './hasard.ts'
import { type Notion, situer, type Situation, type Suivis } from './suivi.ts'

/** `decouverte` : quelques nouveautés à chaque partie. `consolidation` : seulement ce qu'on a déjà vu. */
export type Mode = 'decouverte' | 'consolidation'

/** Peu à la fois : on retient mieux cinq drapeaux vus plusieurs fois que dix vus une seule. */
export const NOUVEAUX_MAX = 5
/** Questions d'une partie ordinaire. S'il y a plus à gagner, elle s'allonge, au rythme du joueur : voir rythme.ts. */
export const TAILLE = 20
/** Les révisions laissent un tiers des places à ce qui est en cours. */
const revisionsMax = (places: number) => Math.round((2 * places) / 3)
/** Une notion ne revient pas avant ce nombre de questions. */
const DISTANCE_MIN = 3

/**
 * Fait écrire ce qu'on vient de choisir, dans un autre ordre : sinon, on retient la suite des réponses, pas les pays.
 * Deux pays qui se suivaient ne se suivent plus, et chacun attend au moins la moitié du chemin.
 * `entreDeux` : nombre de questions entre la première à choisir et la première à écrire.
 */
function autreOrdre<T>(choisies: readonly T[], entreDeux: number, hasard: () => number): T[] {
  const attente = Math.max(DISTANCE_MIN, Math.ceil(entreDeux / 2))
  const tirer = () => {
    const reste = choisies.map((_, i) => i)
    return choisies.map((_, place) => {
      const [i] = melanger(reste.filter((i) => entreDeux + place - i >= attente), hasard)
      reste.splice(reste.indexOf(i!), 1)
      return i!
    })
  }
  let ordre = tirer()
  // Deux ou trois pays seulement ne laissent parfois aucun autre ordre.
  for (let essai = 0; essai < 30 && ordre.some((i, place) => i === ordre[place - 1]! + 1); essai++) ordre = tirer()
  return ordre.map((i) => choisies[i]!)
}

export interface Question {
  cle: string
  /** Vrai : quatre choix proposés. Faux : réponse écrite ou carte muette. */
  guidee: boolean
  /** `rappel` : pour s'entraîner, sans gain ni perte. `retour` : une erreur de cette partie, reposée. `defi` : le défi du jour. */
  role: 'revision' | 'encours' | 'nouveau' | 'rappel' | 'retour' | 'defi'
}

/**
 * Choisit les questions d'une partie : révisions dues, notions en cours, et quelques nouveautés en mode Découverte.
 * `notions` est rangé de la plus connue à la moins connue. `taille` : nombre de questions au plus.
 */
export function composer(notions: readonly Notion[], suivis: Suivis, jour: number, hasard: () => number, taille = TAILLE, mode: Mode = 'decouverte'): Question[] {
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
  // D'abord les nouveautés ratées, puis les plus anciennes, puis les plus proches de « Révisé ».
  const enCours = trier(encours, (s) => Math.min(s.sens.crans, 1), (s) => s.sens.jour, (s) => -s.sens.crans)

  // Leur place est réservée : même avec beaucoup de révisions en retard, Découverte fait découvrir.
  const nouveautes = mode === 'decouverte' ? nouveau.slice(0, NOUVEAUX_MAX) : []
  const places = taille - nouveautes.length
  const enRevision = revisionsMax(places)
  const connues = [...revisions.slice(0, enRevision), ...enCours, ...revisions.slice(enRevision)]
  const choisies: Situation[] = [...connues.slice(0, places), ...nouveautes]

  const enjeu = melanger(choisies, hasard).map(
    ({ cle, sens, etat }): Question => ({ cle, guidee: sens.crans === 0, role: etat as 'revision' | 'encours' | 'nouveau' }),
  )
  const guidees = enjeu.filter((q) => q.guidee)

  // S'il reste de la place, on s'entraîne : on écrit ce qu'on vient de choisir, puis on revoit les notions les moins sûres.
  const rappel = ({ cle }: { cle: string }): Question => ({ cle, guidee: false, role: 'rappel' })
  // Les questions qui ne rapportent rien complètent une partie ordinaire, sans l'allonger.
  const place = Math.min(taille, Math.max(TAILLE, enjeu.length + guidees.length)) - enjeu.length
  const finis = trier(fini, (s) => s.sens.crans, (s) => s.sens.jour).map(rappel)
  const aEcrire = guidees.slice(0, place)
  // Écrire un nom qu'on vient de choisir ne fait rien retenir : sans autres questions entre les deux, on revoit plutôt d'autres notions.
  const entreDeux = guidees.length + Math.min(finis.length, place - aEcrire.length)
  const relances = entreDeux >= DISTANCE_MIN ? autreOrdre(aEcrire, entreDeux, hasard).map(rappel) : []
  const rappels = finis.slice(0, place - relances.length)

  return [
    // Les réponses écrites d'abord, ensemble : le clavier du téléphone reste ouvert.
    ...enjeu.filter((q) => !q.guidee),
    ...guidees,
    ...rappels,
    ...relances,
  ]
}
