/** Transforme une question du moteur en ce qu'on affiche : la phrase, les choix, la bonne réponse. */
import { geoDistance } from 'd3-geo'
import { drapeauxProches, jumeauDe, JUMEAUX } from '../../donnees/drapeaux-proches.ts'
import { avecArticle, type Capitale, deArticle, majuscule, nomsDesCapitales, type Pays, paysDeCode } from '../../donnees/pays.ts'
import { lieuDe, LIEUX, typeDeLieu } from '../../donnees/lieux.ts'
import { continentDe } from '../../donnees/perimetre.ts'
import { bienEcartes, deGaucheADroite } from '../carte/choix.ts'
import { bienEcartesEnFrance, deGaucheADroiteEnFrance } from '../carte/france.ts'
import { merBienEcartees, mersDeGaucheADroite } from '../carte/mers.ts'
import type { Question } from '../moteur/composer.ts'
import { hasard, melanger } from '../moteur/hasard.ts'
import type { Forme } from '../moteur/journal.ts'
import { type Element, elementDe, type Jeu, lireCle, notionsDe } from './jeux.ts'

export interface Choix {
  code: string
  /** Un pays, une capitale, ou la lettre d'un repère sur la carte. */
  texte: string
}

export interface Enonce {
  question: Question
  jeu: Jeu
  /** Le pays ou le lieu demandé. */
  cible: Element
  forme: Forme
  /** Ce que le joueur doit donner. */
  cherche: 'pays' | 'capitale' | 'lieu'
  /** La question. Le morceau du milieu est mis en valeur. */
  phrase: readonly [string, string, string]
  /** Départage deux drapeaux presque identiques, quand il faut écrire le nom. */
  indice?: string
  /** Quatre réponses proposées, ou rien si la réponse est libre. */
  choix: readonly Choix[]
}

const nomComplet = ({ nom, article }: Capitale) => (article ? `${article} ${nom}` : nom)
const demandees = ({ capitales }: Pays) => capitales.filter((c) => c.demandee !== false)

/** Les autres pays du jeu, au hasard mais les plus proches d'abord : même sous-région, même continent, puis le monde. */
export function voisinsDe(code: string, jeu: Jeu, tirer: () => number): string[] {
  const { region } = paysDeCode(code)
  const continent = continentDe(code)
  const eloignement = (c: string) => (paysDeCode(c).region === region ? 0 : continentDe(c) === continent ? 1 : 2)
  const autres = notionsDe(jeu).map((n) => lireCle(n.id).code)
  return melanger(
    autres.filter((c) => c !== code),
    tirer,
  ).sort((a, b) => eloignement(a) - eloignement(b))
}

/** Trois mauvaises réponses crédibles. Deux drapeaux presque identiques ne se retrouvent jamais ensemble. */
function mauvaisChoix(code: string, jeu: Jeu, tirer: () => number): string[] {
  const ressemblants = jeu === 'drapeau' ? melanger(drapeauxProches(code), tirer).slice(0, 2) : []
  const retenus: string[] = []
  for (const c of [...ressemblants, ...voisinsDe(code, jeu, tirer)]) {
    const jumeau = jeu === 'drapeau' ? jumeauDe(c) : undefined
    if (retenus.includes(c) || (jumeau && [code, ...retenus].includes(jumeau))) continue
    retenus.push(c)
    if (retenus.length === 3) break
  }
  return retenus
}

/** Les autres lieux du même type : les plus proches d'abord, avec un peu de hasard. */
function lieuxVoisins(code: string, tirer: () => number): string[] {
  const { lieu } = lieuDe(code)!
  const autres = LIEUX[typeDeLieu(code)].filter((l) => l.code !== code)
  const rangs = new Map(autres.map((l) => [l.code, geoDistance(lieu, l.lieu) * (1 + tirer())]))
  return [...rangs.keys()].sort((a, b) => rangs.get(a)! - rangs.get(b)!)
}

/** Trois pays voisins, dont les repères ne se gênent pas sur la carte. */
function autresLieux(code: string, tousLesVoisins: readonly string[], ecartes: (codes: readonly string[]) => boolean): string[] {
  let voisins = tousLesVoisins
  for (;;) {
    const retenus: string[] = []
    for (const c of voisins) if (retenus.length < 3 && ecartes([code, ...retenus, c])) retenus.push(c)
    if (retenus.length === 3 || voisins.length <= 3) return retenus
    // Deux pays trop proches, comme les deux Corées, ne laissent de place à aucun autre : on se passe du premier.
    voisins = voisins.filter((c) => c !== (retenus[0] ?? c))
  }
}

/** Trois de ces voisins, essayés dans l'ordre jusqu'à ce que les quatre lettres aient chacune leur place. */
function troisLieux(voisins: readonly string[], ecartes: (codes: readonly string[]) => boolean, retenus: readonly string[], rang = 0): readonly string[] | undefined {
  if (retenus.length === 4) return retenus
  for (let i = rang; i < voisins.length; i++) {
    const essai = [...retenus, voisins[i]!]
    const trouve = ecartes(essai) && troisLieux(voisins, ecartes, essai, i + 1)
    if (trouve) return trouve
  }
  return undefined
}

/**
 * `partie` : son identifiant. Une question y garde toujours les mêmes choix, même après un
 * rechargement. Quand elle revient après une erreur, ils changent : on ne retient pas une place.
 */
export function enonceDe(question: Question, partie: string): Enonce {
  const { jeu, code, sens } = lireCle(question.cle)
  const cible = elementDe(code)
  const tirer = hasard(`${partie}:${question.cle}:${question.role}`)
  const pluriel = cible.article === 'les'
  const base = { question, jeu, cible, choix: [] }

  const type = lieuDe(code) && typeDeLieu(code)
  if (jeu === 'localisation' || type) {
    const phrase = [type === 'fleuves' ? 'Où coule ' : pluriel ? 'Où sont ' : 'Où est ', avecArticle(cible), ' ?'] as const
    if (!question.guidee) return { ...base, cherche: 'lieu', phrase, forme: 'carteMuette' }
    const lieux =
      type === 'mers'
        ? mersDeGaucheADroite(troisLieux(lieuxVoisins(code, tirer), merBienEcartees, [code]) ?? [code])
        : type
        ? deGaucheADroiteEnFrance(troisLieux(lieuxVoisins(code, tirer), bienEcartesEnFrance, [code]) ?? [code])
        : deGaucheADroite([code, ...autresLieux(code, voisinsDe(code, 'localisation', tirer), bienEcartes)])
    const choix = lieux.map((c, i) => ({ code: c, texte: 'ABCD'[i]! }))
    return { ...base, cherche: 'lieu', phrase, forme: 'carte4', choix }
  }

  const pays = paysDeCode(code)
  const forme = question.guidee ? 'qcm' : 'ecrit'
  const cherche = sens === 'aller' ? 'capitale' : 'pays'
  const capitale = melanger(demandees(pays), tirer)[0]
  const texteDuChoix = (c: string) =>
    cherche === 'pays' ? paysDeCode(c).nom : c === code ? capitale!.nom : demandees(paysDeCode(c))[0]!.nom
  const choix = question.guidee ? melanger([code, ...mauvaisChoix(code, jeu, tirer)], tirer).map((c) => ({ code: c, texte: texteDuChoix(c) })) : []

  if (jeu === 'drapeau') {
    const indice = question.guidee ? undefined : JUMEAUX.find((j) => j.codes.includes(code))?.indices[code]
    return { ...base, cherche, forme, choix, phrase: ['À quel pays appartient ce drapeau ?', '', ''], ...(indice ? { indice } : {}) }
  }
  if (jeu === 'silhouette') return { ...base, cherche, forme, choix, phrase: ['Quel pays a cette forme ?', '', ''] }
  const plusieurs = pays.capitales.length > 1
  const phrase: Enonce['phrase'] =
    cherche === 'capitale'
      ? [plusieurs ? 'Cite une capitale ' : 'Quelle est la capitale ', deArticle(pays), plusieurs ? '.' : ' ?']
      : ['', majuscule(nomComplet(capitale!)), plusieurs ? ' est une des capitales de quel pays ?' : ' est la capitale de quel pays ?']
  return { ...base, cherche, forme, choix, phrase }
}

/** La bonne réponse : « C’est la Côte d’Ivoire », « Ce sont Sucre et La Paz », « Le Kenya est ici ». */
export function bonneReponse({ cherche, cible }: Pick<Enonce, 'cherche' | 'cible'>): string {
  const pluriel = cible.article === 'les'
  if (cherche === 'lieu') return `${majuscule(avecArticle(cible))} ${lieuDe(cible.code) && typeDeLieu(cible.code) === 'fleuves' ? 'coule' : pluriel ? 'sont' : 'est'} ici`
  if (cherche === 'pays') return `${pluriel ? 'Ce sont' : 'C’est'} ${avecArticle(cible)}`
  const pays = paysDeCode(cible.code)
  return pays.capitales.length > 1 ? `Ce sont ${nomsDesCapitales(pays)}` : `C’est ${nomComplet(pays.capitales[0]!)}`
}
