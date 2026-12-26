/** Ce que les amis voient d'un joueur : rien d'autre ne leur est envoyé. */
import { CONTINENTS, type Continent, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { avancement } from '../jeux/avancee.ts'
import { AUCUN_FAIT, ecrireNiveaux, type Faits, niveauxDe } from '../jeux/badges.ts'
import { compterEtapes, conquetes } from '../jeux/conquete.ts'
import { defiDuJour, defiFini, scoreDe } from '../jeux/defi.ts'
import { notionsDeConquete } from '../jeux/jeux.ts'
import { palmaresDe, xpDeLaSemaine } from '../jeux/palmares.ts'
import { estUneLecon, type Partie } from '../moteur/journal.ts'
import { bilan } from '../moteur/bilan.ts'
import { jourDe } from '../moteur/jours.ts'
import { semaineDe } from '../moteur/serie.ts'
import { rejouer } from '../moteur/suivi.ts'

type ParContinent = Record<Continent, number>

export interface Resume {
  pseudo: string
  /** Pays dont tout est « Révisé » : drapeau, capitale et place sur la carte. */
  connus: number
  /** Pays dont tout est au moins « Appris », sans être « Révisé ». Absent des résumés envoyés avant la V2.1, comme les trois suivants. */
  presque?: number
  /** Pays avec au moins une bonne réponse, dans n'importe quel jeu. */
  decouverts?: number
  /** Part de ce qui est « Révisé » dans chaque continent, de 0 à 100. */
  continents: ParContinent
  continentsPresque?: ParContinent
  continentsDecouverts?: ParContinent
  /** Jour de `parties`, à Paris. */
  jour: number
  /** Parties finies ce jour-là. */
  parties: number
  /** Semaine de `xp`. Absent des résumés envoyés avant la V3, comme tout ce qui suit. */
  semaine?: number
  /** XP de la semaine, telle que le classement la compte, puis celle de la semaine d'avant. */
  xp?: number
  xpAvant?: number
  /** Jours joués d'affilée, et le dernier jour où cette série vit encore. */
  serie?: number
  serieJusqua?: number
  /** « serie:2 compte:1 ». */
  badges?: string
  /** Le défi de ce jour-là, s'il est fini : son jour, et le score sur dix. */
  defiJour?: number
  defi?: number
}

export function resumer(pseudo: string, parties: readonly Partie[], maintenant: number, faits: Faits = AUCUN_FAIT): Resume {
  const suivis = rejouer(parties, maintenant)
  const jour = jourDe(maintenant)
  const [, encours, presque, connus] = compterEtapes(TOUS_LES_PAYS, conquetes(suivis))
  const parts = CONTINENTS.map(({ id }) => [id, avancement(bilan(notionsDeConquete(id), suivis, jour))] as const)
  const parContinent = (quoi: 'connu' | 'presque' | 'decouvert') => Object.fromEntries(parts.map(([id, p]) => [id, p[quoi]])) as ParContinent
  const palmares = palmaresDe(parties, maintenant)
  const semaine = semaineDe(jour)
  const defi = defiDuJour(parties, jour)
  return {
    pseudo,
    connus,
    presque,
    decouverts: encours + presque + connus,
    continents: parContinent('connu'),
    continentsPresque: parContinent('presque'),
    continentsDecouverts: parContinent('decouvert'),
    jour,
    parties: parties.filter((p) => estUneLecon(p) && jourDe(p.reponses.at(-1)!.heure) === jour).length,
    semaine,
    xp: xpDeLaSemaine(palmares, semaine),
    xpAvant: xpDeLaSemaine(palmares, semaine - 1),
    serie: palmares.serie.actuelle,
    serieJusqua: palmares.serie.jusqua,
    badges: ecrireNiveaux(niveauxDe(palmares, faits)),
    ...(defi && defiFini(defi) ? { defiJour: jour, defi: scoreDe(defi) } : {}),
  }
}
