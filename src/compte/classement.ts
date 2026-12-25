/** Le classement de la semaine, entre amis. Il repart de zéro chaque lundi. */
import type { Resume } from './resume.ts'

/** L'XP d'un ami pendant cette semaine. Son résumé date de sa dernière visite : il peut parler d'une autre semaine. */
export const xpDUnAmi = (resume: Resume | undefined, semaine: number): number =>
  resume?.semaine === semaine ? (resume.xp ?? 0) : resume?.semaine === semaine + 1 ? (resume.xpAvant ?? 0) : 0

export interface Place {
  uid: string
  pseudo: string
  xp: number
  /** Deux joueurs à égalité ont le même rang. */
  rang: number
}

export function classer(joueurs: readonly Omit<Place, 'rang'>[]): Place[] {
  return [...joueurs]
    .sort((a, b) => b.xp - a.xp || a.pseudo.localeCompare(b.pseudo, 'fr'))
    .map((j) => ({ ...j, rang: 1 + joueurs.filter((autre) => autre.xp > j.xp).length }))
}

/** Seul en piste, on ne finit pas premier : il faut qu'un ami ait joué aussi. */
export const finiPremier = (moi: number, amis: readonly number[]): boolean => moi > 0 && Math.max(0, ...amis) > 0 && amis.every((xp) => xp <= moi)
