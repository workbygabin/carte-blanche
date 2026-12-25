/**
 * Le journal des parties est la seule vérité : tout le reste (états, révisions,
 * et plus tard XP, série, badges) se recalcule en le rejouant.
 */

/** `qcm` et `carte4` proposent quatre choix ; `ecrit` et `carteMuette` n'aident pas. */
export type Forme = 'qcm' | 'ecrit' | 'carte4' | 'carteMuette'

/** `neutre` : ni gain ni perte, par exemple entre deux drapeaux presque identiques. */
export type Resultat = 'juste' | 'faux' | 'neutre'

export interface Reponse {
  /** « drapeau:KE », « capitale:KE:aller », « capitale:KE:retour », « localisation:KE ». */
  cle: string
  forme: Forme
  resultat: Resultat
  heure: number
  /** Une question reposée ou un simple rappel entraîne, sans rien faire gagner ni perdre. */
  rappel?: true
}

export interface Partie {
  /** Créé une seule fois, sur l'appareil. Réunir deux appareils, c'est réunir leurs parties par identifiant. */
  id: string
  joueur: string
  /** Un défi ne change pas les états. */
  type: 'normale' | 'entrainement' | 'defi'
  jeu?: string
  filtre?: string
  /** Jeu et zone choisis par le joueur, et non proposés par le site : « Jouer » repart de là. */
  choisie?: true
  debut: number
  /** Une partie close ne change plus jamais. */
  close: boolean
  reponses: Reponse[]
  /** Version du format. Les anciennes versions doivent toujours rester lisibles. */
  v: 1
}

/** Deux copies de la même partie : la plus complète l'emporte, et une partie close le reste. */
export function reunir(a: Partie | undefined, b: Partie): Partie {
  if (!a) return b
  return { ...(a.reponses.length > b.reponses.length ? a : b), close: a.close || b.close }
}

/** Une partie quittée après deux questions n'est pas une leçon. */
const REPONSES_MIN = 5
export const estUneLecon = (p: Partie): boolean => p.close && p.reponses.length >= REPONSES_MIN

/** Une horloge peut avancer un peu ; au-delà, la réponse attend son heure. */
const MARGE_HORLOGE = 10 * 60_000

/** Les réponses qui comptent, dans l'ordre, sans doublon, quel que soit l'ordre des parties. */
export function reponsesQuiComptent(parties: Iterable<Partie>, maintenant: number): Reponse[] {
  const uniques = new Map<string, Partie>()
  for (const p of parties) uniques.set(p.id, reunir(uniques.get(p.id), p))
  return [...uniques.values()]
    .filter((p) => p.type !== 'defi')
    .flatMap((p) => p.reponses.map((reponse, rang) => ({ reponse, id: p.id, rang })))
    .filter(({ reponse }) => !reponse.rappel && reponse.heure <= maintenant + MARGE_HORLOGE)
    .sort((a, b) => a.reponse.heure - b.reponse.heure || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.rang - b.rang))
    .map(({ reponse }) => reponse)
}
