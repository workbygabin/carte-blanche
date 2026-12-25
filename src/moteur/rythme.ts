import { TAILLE } from './composer.ts'
import type { Partie } from './journal.ts'

/** Une partie dure de 3 à 5 minutes. */
const DUREE = 4 * 60_000
export const TAILLE_MIN = 12
export const TAILLE_MAX = 25
/** Au-delà, le joueur a fait une pause. */
const PAUSE = 60_000
/** Le rythme se lit dans les dernières réponses : on va plus vite en apprenant. */
const MESUREES = 40

/** Nombre de questions qui tiennent dans une partie, au rythme du joueur dans ce jeu. */
export function tailleDePartie(parties: readonly Partie[], jeu: string | undefined): number {
  const temps = parties
    .filter((p) => p.jeu === jeu && p.type !== 'defi')
    .sort((a, b) => a.debut - b.debut)
    .flatMap(({ debut, reponses }) => reponses.map((r, i) => Math.min(PAUSE, Math.max(0, r.heure - (reponses[i - 1]?.heure ?? debut)))))
    .slice(-MESUREES)
  if (temps.length < MESUREES / 4) return TAILLE
  const rythme = temps.reduce((somme, t) => somme + t, 0) / temps.length
  return Math.min(TAILLE_MAX, Math.max(TAILLE_MIN, Math.round(DUREE / rythme)))
}
