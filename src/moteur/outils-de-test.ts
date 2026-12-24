import type { Forme, Partie, Reponse, Resultat } from './journal.ts'
import { jourDe } from './jours.ts'
import type { Notion } from './suivi.ts'

/** Midi à Paris, `n` jours après le lundi 4 janvier 2027. */
export const midi = (n: number, heures = 0) => Date.UTC(2027, 0, 4 + n, 11 + heures)
export const jour = (n: number) => jourDe(midi(n))

export const rep = (cle: string, n: number, resultat: Resultat = 'juste', forme: Forme = 'ecrit', heures = 0): Reponse => ({
  cle,
  forme,
  resultat,
  heure: midi(n, heures),
})

let numero = 0
export const partie = (reponses: Reponse[], reste: Partial<Partie> = {}): Partie => ({
  id: `p${numero++}`,
  joueur: 'test',
  type: 'normale',
  debut: reponses[0]?.heure ?? 0,
  close: true,
  reponses,
  v: 1,
  ...reste,
})

export const drapeau = (code: string): Notion => ({ id: `drapeau:${code}`, cles: [`drapeau:${code}`] })
export const capitale = (code: string): Notion => ({
  id: `capitale:${code}`,
  cles: [`capitale:${code}:aller`, `capitale:${code}:retour`],
})
