/** Ce que les amis voient d'un joueur : rien d'autre ne leur est envoyé. */
import { CONTINENTS, type Continent, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { lireCle, toutesLesNotions } from '../jeux/jeux.ts'
import type { Partie } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { cransDe, rejouer } from '../moteur/suivi.ts'

export interface Resume {
  pseudo: string
  /** Pays dont tout est « Connu » : drapeau, capitale et place sur la carte. */
  connus: number
  /** Part de ce qui est « Connu » dans chaque continent, de 0 à 100. */
  continents: Record<Continent, number>
  /** Jour de `parties`, à Paris. */
  jour: number
  /** Parties finies ce jour-là. */
  parties: number
}

/** Une partie quittée après deux questions n'est pas une partie faite. */
const REPONSES_MIN = 5

export function resumer(pseudo: string, parties: readonly Partie[], maintenant: number): Resume {
  const suivis = rejouer(parties, maintenant)
  const jour = jourDe(maintenant)
  const incomplets = new Set<string>()
  const continents = {} as Record<Continent, number>
  for (const { id } of CONTINENTS) {
    const notions = toutesLesNotions(id)
    const connues = notions.filter((n) => {
      const connue = cransDe(n, suivis.get(n.id)) === 3
      if (!connue) incomplets.add(lireCle(n.id).code)
      return connue
    })
    // Arrondi vers le bas : 100 veut dire tout.
    continents[id] = Math.floor((100 * connues.length) / notions.length)
  }
  return {
    pseudo,
    connus: TOUS_LES_PAYS.filter((code) => !incomplets.has(code)).length,
    continents,
    jour,
    parties: parties.filter((p) => p.close && p.reponses.length >= REPONSES_MIN && jourDe(p.reponses.at(-1)!.heure) === jour).length,
  }
}
