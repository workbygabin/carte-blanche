/** Où montrer chaque pays sur la carte. Calculé par `scripts/donnees/calculer-ancres.ts`. */
import donnees from './ancres.json' with { type: 'json' }

export interface Ancre {
  /** Longitude et latitude du point le plus au large dans le pays, puis des autres groupes d'îles d'un archipel dispersé. */
  lieux: [number, number][]
  /** Diamètre du plus grand cercle qui tient dans le pays, en kilomètres. */
  epaisseur: number
}

export const ANCRES = donnees as unknown as Record<string, Ancre>
