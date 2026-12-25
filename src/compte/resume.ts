/** Ce que les amis voient d'un joueur : rien d'autre ne leur est envoyé. */
import { CONTINENTS, type Continent, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { avancement } from '../jeux/avancee.ts'
import { lireCle, toutesLesNotions } from '../jeux/jeux.ts'
import type { Partie } from '../moteur/journal.ts'
import { bilan } from '../moteur/bilan.ts'
import { jourDe } from '../moteur/jours.ts'
import { cransDe, rejouer } from '../moteur/suivi.ts'

type ParContinent = Record<Continent, number>

export interface Resume {
  pseudo: string
  /** Pays dont tout est « Connu » : drapeau, capitale et place sur la carte. */
  connus: number
  /** Pays dont tout est au moins « Presque », sans être « Connu ». Absent des résumés envoyés avant la V2.1, comme les trois suivants. */
  presque?: number
  /** Pays avec au moins une bonne réponse, dans n'importe quel jeu. */
  decouverts?: number
  /** Part de ce qui est « Connu » dans chaque continent, de 0 à 100. */
  continents: ParContinent
  continentsPresque?: ParContinent
  continentsDecouverts?: ParContinent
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
  /** Pour chaque pays, l'étape de chacun de ses jeux. */
  const etapes = new Map<string, number[]>(TOUS_LES_PAYS.map((code) => [code, []]))
  for (const n of toutesLesNotions()) etapes.get(lireCle(n.id).code)?.push(cransDe(n, suivis.get(n.id)))
  const compter = (test: (crans: number[]) => boolean) => [...etapes.values()].filter(test).length
  const parts = CONTINENTS.map(({ id }) => [id, avancement(bilan(toutesLesNotions(id), suivis, jour))] as const)
  const parContinent = (quoi: 'connu' | 'presque' | 'decouvert') => Object.fromEntries(parts.map(([id, p]) => [id, p[quoi]])) as ParContinent
  return {
    pseudo,
    connus: compter((c) => Math.min(...c) === 3),
    presque: compter((c) => Math.min(...c) === 2),
    decouverts: compter((c) => Math.max(...c) > 0),
    continents: parContinent('connu'),
    continentsPresque: parContinent('presque'),
    continentsDecouverts: parContinent('decouvert'),
    jour,
    parties: parties.filter((p) => p.close && p.reponses.length >= REPONSES_MIN && jourDe(p.reponses.at(-1)!.heure) === jour).length,
  }
}
