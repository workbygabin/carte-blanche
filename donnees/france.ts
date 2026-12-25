/**
 * Les lieux du jeu France : régions et départements, outre-mer compris.
 * `france.json` est écrit par `scripts/donnees/construire-france.ts`, du plus peuplé au moins peuplé.
 */
import brut from './france.json' with { type: 'json' }
import type { Pays } from './pays.ts'

export type TypeDeLieu = 'regions' | 'departements'

export interface LieuDeFrance {
  /** « R84 » pour une région, « D2A » pour un département. */
  code: string
  nom: string
  article: Pays['article']
  /** La région d'un département. */
  region?: string
  /** Longitude et latitude du point le plus au large dans le lieu. */
  lieu: [number, number]
  /** Diamètre du plus grand cercle qui tient dedans, en kilomètres. */
  epaisseur: number
}

const LIEUX = brut as unknown as readonly LieuDeFrance[]
const parCode = new Map(LIEUX.map((l) => [l.code, l]))

export const LIEUX_DE_FRANCE: Record<TypeDeLieu, readonly LieuDeFrance[]> = {
  regions: LIEUX.filter((l) => l.code.startsWith('R')),
  departements: LIEUX.filter((l) => l.code.startsWith('D')),
}

export const lieuDeFrance = (code: string): LieuDeFrance | undefined => parCode.get(code)
export const typeDeLieu = (code: string): TypeDeLieu => (code.startsWith('R') ? 'regions' : 'departements')
