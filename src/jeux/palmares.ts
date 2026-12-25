/**
 * Tout ce que les parties d'un joueur lui ont rapporté : XP, série, et de quoi donner les badges.
 * Rien n'est gardé à part : on relit le journal, donc deux appareils tombent toujours d'accord.
 */
import { CONTINENTS, type Continent, continentDe } from '../../donnees/perimetre.ts'
import { estUneLecon, type Partie, reponsesQuiComptent } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { semaineDe, type Serie, serieDe } from '../moteur/serie.ts'
import { appliquer, cransDe, notionDe, type Suivis } from '../moteur/suivi.ts'
import { defiDuJour, defiFini } from './defi.ts'
import { type Jeu, lireCle, notionDeCle, ORDRE_DES_JEUX, notionsDe } from './jeux.ts'

/** Une étape gagnée, ou une révision réussie à temps. */
export const XP_PAR_PROGRES = 10
/** Le défi du jour fini, quel que soit le score. */
export const XP_DU_DEFI = 20
/** Ce qui compte au plus par jour dans le classement : jouer souvent y vaut mieux que jouer longtemps. */
export const XP_MAX_PAR_JOUR = 150

export interface Palmares {
  xp: number
  parJour: ReadonlyMap<number, number>
  serie: Serie
  lecons: number
  /** Le plus de leçons faites en une journée. */
  leconsEnUnJour: number
  /** Le plus d'éléments « Connus » en même temps, par jeu et par continent. Un oubli ne retire pas un badge. */
  connus: Record<Jeu, Record<Continent, number>>
  /** Pareil, pour le monde entier. */
  connusDuMonde: Record<Jeu, number>
  /** Le plus de pays connus entièrement en même temps. */
  conquis: number
  /** Continents où un pays a été connu entièrement. */
  continentsConquis: number
}

const parJeu = <T>(valeur: () => T) => Object.fromEntries(ORDRE_DES_JEUX.map((jeu) => [jeu, valeur()])) as Record<Jeu, T>
const parContinent = () => Object.fromEntries(CONTINENTS.map(({ id }) => [id, 0])) as Record<Continent, number>

/** Le nombre de jeux qui existent pour chaque pays : une capitale disputée n'est jamais demandée. */
let jeuxParPays: Map<string, number> | undefined
const nombreDeJeux = (code: string) => {
  if (!jeuxParPays) {
    jeuxParPays = new Map()
    for (const jeu of ORDRE_DES_JEUX) for (const { id } of notionsDe(jeu)) jeuxParPays.set(lireCle(id).code, (jeuxParPays.get(lireCle(id).code) ?? 0) + 1)
  }
  return jeuxParPays.get(code)
}

export function palmaresDe(parties: readonly Partie[], maintenant: number): Palmares {
  const aujourdhui = jourDe(maintenant)
  const parJour = new Map<number, number>()
  const gagner = (jour: number, xp: number) => parJour.set(jour, (parJour.get(jour) ?? 0) + xp)

  const suivis: Suivis = new Map()
  const actuels = parJeu(parContinent)
  const connus = parJeu(parContinent)
  const connusDuMonde = parJeu(() => 0)
  const jeuxConnus = new Map<string, number>()
  const continents = new Set<Continent>()
  let paysConquis = 0
  let conquis = 0

  for (const reponse of reponsesQuiComptent(parties, maintenant)) {
    const { jeu, code } = lireCle(reponse.cle)
    const continent = continentDe(code)
    // Un pays ou un jeu retiré depuis : ses réponses ne rapportent plus rien.
    if (!continent || !actuels[jeu]) continue
    const notion = notionDeCle(reponse.cle)
    const avant = cransDe(notion, suivis.get(notionDe(reponse.cle))) === 3
    if (appliquer(suivis, reponse)) gagner(jourDe(reponse.heure), XP_PAR_PROGRES)
    const apres = cransDe(notion, suivis.get(notion.id)) === 3
    if (avant === apres) continue

    const ecart = apres ? 1 : -1
    actuels[jeu][continent] += ecart
    connus[jeu][continent] = Math.max(connus[jeu][continent], actuels[jeu][continent])
    connusDuMonde[jeu] = Math.max(connusDuMonde[jeu], Object.values(actuels[jeu]).reduce((a, b) => a + b, 0))
    const total = nombreDeJeux(code)
    const nombre = jeuxConnus.get(code) ?? 0
    jeuxConnus.set(code, nombre + ecart)
    if (nombre === total) paysConquis--
    if (nombre + ecart === total) {
      conquis = Math.max(conquis, ++paysConquis)
      continents.add(continent)
    }
  }

  const uniques = [...new Map(parties.map((p) => [p.id, p])).values()].filter((p) => p.debut <= maintenant)
  const joursDeDefi = new Set(uniques.filter((p) => p.type === 'defi').map((p) => jourDe(p.debut)))
  for (const jour of joursDeDefi) if (defiFini(defiDuJour(uniques, jour)!)) gagner(jour, XP_DU_DEFI)

  const lecons = new Map<number, number>()
  for (const p of uniques.filter(estUneLecon)) {
    const jour = jourDe(p.reponses.at(-1)!.heure)
    lecons.set(jour, (lecons.get(jour) ?? 0) + 1)
  }

  return {
    xp: [...parJour.values()].reduce((a, b) => a + b, 0),
    parJour,
    serie: serieDe(new Set([...lecons.keys()].filter((jour) => jour <= aujourdhui)), aujourdhui),
    lecons: [...lecons.values()].reduce((a, b) => a + b, 0),
    leconsEnUnJour: Math.max(0, ...lecons.values()),
    connus,
    connusDuMonde,
    conquis,
    continentsConquis: continents.size,
  }
}

/** L'XP d'une semaine, telle que le classement la compte. */
export function xpDeLaSemaine({ parJour }: Pick<Palmares, 'parJour'>, semaine: number): number {
  let xp = 0
  for (const [jour, gagnee] of parJour) if (semaineDe(jour) === semaine) xp += Math.min(XP_MAX_PAR_JOUR, gagnee)
  return xp
}
