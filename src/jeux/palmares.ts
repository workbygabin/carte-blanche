/**
 * Tout ce que les parties d'un joueur lui ont rapporté : XP, série, et de quoi donner les badges.
 * Rien n'est gardé à part : on relit le journal, donc deux appareils tombent toujours d'accord.
 */
import { CONTINENTS, type Continent, continentDe } from '../../donnees/perimetre.ts'
import { LIEUX, type TypeEnFrance, typeDeLieu } from '../../donnees/lieux.ts'
import { DRAPEAUX_RESSEMBLANTS, GROUPES_RESSEMBLANTS } from '../../donnees/drapeaux-proches.ts'
import { estUneLecon, type Partie, reponsesQuiComptent } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { semaineDe, type Serie, serieDe } from '../moteur/serie.ts'
import { appliquer, cransDe, notionDe, type Suivis } from '../moteur/suivi.ts'
import { defiDuJour, defiFini } from './defi.ts'
import { type Jeu, JEUX_DE_CONQUETE, lireCle, notionDeCle, notionsDe, ORDRE_DES_JEUX, toutesLesNotions } from './jeux.ts'

/** Une étape gagnée, ou une révision réussie à temps. */
export const XP_PAR_PROGRES = 10
/**
 * Une erreur en retire. Entre quatre réponses, répondre au hasard fait alors perdre plus que gagner.
 * Une partie ne descend jamais sous zéro : on n'a rien à craindre d'un jeu qu'on découvre.
 */
export const XP_PAR_ERREUR = 5
/** Le défi du jour fini, quel que soit le score. */
export const XP_DU_DEFI = 20

/** Les lieux qui se comptent à part : les océans, les autres mers, et chaque type de lieu en France. */
export type GroupeDeLieux = 'oceans' | 'mers' | TypeEnFrance
const estUnOcean = (nom: string) => nom.startsWith('océan ')
/** Les codes de chaque groupe. */
export const GROUPES_DE_LIEUX: Record<GroupeDeLieux, ReadonlySet<string>> = {
  oceans: new Set(LIEUX.mers.filter((l) => estUnOcean(l.nom)).map((l) => l.code)),
  mers: new Set(LIEUX.mers.filter((l) => !estUnOcean(l.nom)).map((l) => l.code)),
  villes: new Set(LIEUX.villes.map((l) => l.code)),
  regions: new Set(LIEUX.regions.map((l) => l.code)),
  departements: new Set(LIEUX.departements.map((l) => l.code)),
  massifs: new Set(LIEUX.massifs.map((l) => l.code)),
  fleuves: new Set(LIEUX.fleuves.map((l) => l.code)),
}
const groupeDe = (code: string): GroupeDeLieux => (GROUPES_DE_LIEUX.oceans.has(code) ? 'oceans' : typeDeLieu(code))
const parGroupe = () => Object.fromEntries(Object.keys(GROUPES_DE_LIEUX).map((g) => [g, 0])) as Record<GroupeDeLieux, number>

export interface Palmares {
  xp: number
  parJour: ReadonlyMap<number, number>
  serie: Serie
  lecons: number
  /** Le plus de leçons faites en une journée. */
  leconsEnUnJour: number
  /** Le plus d'éléments « Révisés » en même temps, par jeu et par continent. Un oubli ne retire pas un badge. */
  connus: Record<Jeu, Record<Continent, number>>
  /** Pareil, pour le monde entier. */
  connusDuMonde: Record<Jeu, number>
  /** Pareil, pour les mers et les lieux de France. */
  lieuxConnus: Record<GroupeDeLieux, number>
  /** Pareil, pour toute la France. */
  franceConnue: number
  /** Le plus de pays connus entièrement en même temps. */
  conquis: number
  /** Continents où un pays a été connu entièrement. */
  continentsConquis: number
  /** Le plus de drapeaux connus en même temps que tous ceux d'un groupe où l'on peut les confondre. */
  sosies: number
}

const parJeu = <T>(valeur: () => T) => Object.fromEntries(ORDRE_DES_JEUX.map((jeu) => [jeu, valeur()])) as Record<Jeu, T>
const parContinent = () => Object.fromEntries(CONTINENTS.map(({ id }) => [id, 0])) as Record<Continent, number>

/** Le nombre de jeux à connaître pour conquérir chaque pays : une capitale disputée n'est jamais demandée. */
let jeuxParPays: Map<string, number> | undefined
const nombreDeJeux = (code: string) => {
  if (!jeuxParPays) {
    jeuxParPays = new Map()
    for (const jeu of JEUX_DE_CONQUETE) for (const { id } of notionsDe(jeu)) jeuxParPays.set(lireCle(id).code, (jeuxParPays.get(lireCle(id).code) ?? 0) + 1)
  }
  return jeuxParPays.get(code)
}

export function palmaresDe(parties: readonly Partie[], maintenant: number): Palmares {
  const aujourdhui = jourDe(maintenant)
  const parJour = new Map<number, number>()
  const gagner = (jour: number, xp: number) => parJour.set(jour, (parJour.get(jour) ?? 0) + xp)

  const partieDe = new Map(parties.flatMap((p) => p.reponses.map((r) => [r, p.id] as const)))
  /** Ce que rapporte chaque partie, jour par jour : elle peut passer minuit. */
  const parPartie = new Map<string, { jour: number; xp: number }>()

  const existantes = new Set(toutesLesNotions().map((n) => n.id))
  const suivis: Suivis = new Map()
  const actuels = parJeu(parContinent)
  const connus = parJeu(parContinent)
  const connusDuMonde = parJeu(() => 0)
  const lieuxActuels = parGroupe()
  const lieuxConnus = parGroupe()
  let franceActuelle = 0
  let franceConnue = 0
  const jeuxConnus = new Map<string, number>()
  const continents = new Set<Continent>()
  let paysConquis = 0
  let conquis = 0
  const drapeauxConnus = new Set<string>()
  let sosies = 0

  for (const reponse of reponsesQuiComptent(parties, maintenant)) {
    const { jeu, code } = lireCle(reponse.cle)
    const continent = continentDe(code)
    // Un élément ou un jeu retiré depuis : ses réponses ne rapportent plus rien.
    if (!existantes.has(notionDe(reponse.cle))) continue
    const notion = notionDeCle(reponse.cle)
    const avant = cransDe(notion, suivis.get(notionDe(reponse.cle))) === 3
    const progres = appliquer(suivis, reponse)
    const jour = jourDe(reponse.heure)
    const cle = `${partieDe.get(reponse)}:${jour}`
    const rapport = parPartie.get(cle) ?? { jour, xp: 0 }
    rapport.xp += progres ? XP_PAR_PROGRES : reponse.resultat === 'faux' ? -XP_PAR_ERREUR : 0
    parPartie.set(cle, rapport)
    const apres = cransDe(notion, suivis.get(notion.id)) === 3
    if (avant === apres) continue

    const ecart = apres ? 1 : -1
    // Les mers et la France ont leurs badges, sans rien conquérir du monde.
    if (!continent) {
      const groupe = groupeDe(code)
      lieuxActuels[groupe] += ecart
      lieuxConnus[groupe] = Math.max(lieuxConnus[groupe], lieuxActuels[groupe])
      if (jeu === 'france') franceConnue = Math.max(franceConnue, (franceActuelle += ecart))
      continue
    }
    actuels[jeu][continent] += ecart
    connus[jeu][continent] = Math.max(connus[jeu][continent], actuels[jeu][continent])
    connusDuMonde[jeu] = Math.max(connusDuMonde[jeu], Object.values(actuels[jeu]).reduce((a, b) => a + b, 0))
    if (jeu === 'drapeau') {
      drapeauxConnus[apres ? 'add' : 'delete'](code)
      if (apres && DRAPEAUX_RESSEMBLANTS.has(code)) {
        const departages = GROUPES_RESSEMBLANTS.filter((groupe) => groupe.every((c) => drapeauxConnus.has(c)))
        sosies = Math.max(sosies, new Set(departages.flat()).size)
      }
    }
    // Une silhouette connue ne conquiert rien.
    if (!JEUX_DE_CONQUETE.some((j) => j === jeu)) continue
    const total = nombreDeJeux(code)
    const nombre = jeuxConnus.get(code) ?? 0
    jeuxConnus.set(code, nombre + ecart)
    if (nombre === total) paysConquis--
    if (nombre + ecart === total) {
      conquis = Math.max(conquis, ++paysConquis)
      continents.add(continent)
    }
  }

  for (const { jour, xp } of parPartie.values()) if (xp > 0) gagner(jour, xp)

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
    lieuxConnus,
    franceConnue,
    conquis,
    continentsConquis: continents.size,
    sosies,
  }
}

/** L'XP d'une semaine, telle que le classement la compte. */
export function xpDeLaSemaine({ parJour }: Pick<Palmares, 'parJour'>, semaine: number): number {
  let xp = 0
  for (const [jour, gagnee] of parJour) if (semaineDe(jour) === semaine) xp += gagnee
  return xp
}
