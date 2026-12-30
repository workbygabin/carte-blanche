/** Ce qu'une partie a changé, et ce qu'il reste à faire. */
import { nomDuTerrain, type Terrain, type Zone } from '../carte/zones.ts'
import { type Bilan, bilan } from '../moteur/bilan.ts'
import { NOUVEAUX_MAX } from '../moteur/composer.ts'
import { estUneLecon, type Partie } from '../moteur/journal.ts'
import { cransDe, type Notion, notionDe, rejouer, type Sens, sensDe, situer, type Suivis } from '../moteur/suivi.ts'
import { estJeu, type Jeu, JEUX, JEUX_DE_CONQUETE, lireCle, notionsDe, terrainsDe, toutesLesNotions } from './jeux.ts'

export interface Resultats {
  justes: number
  /** Les réponses sans gain ni perte ne sont pas comptées. */
  total: number
  /** Pays qui ont gagné un cran, rangés par nouvel état. */
  avances: Record<1 | 2 | 3, string[]>
  /** Déjà « Révisés », et toujours sus. */
  retenus: string[]
  /** Ratés : ils reviennent demain. */
  aRevoir: string[]
}

/** Compare ce que le joueur savait avant et après une partie. Les pays sont donnés par leur code. */
export function resultatsDe(partie: Partie, parties: readonly Partie[], maintenant: number): Resultats {
  const avant = rejouer(parties.filter((p) => p.id !== partie.id), maintenant)
  const apres = rejouer(parties, maintenant)
  const jouees = new Set(partie.reponses.map((r) => notionDe(r.cle)))
  const notions = toutesLesNotions().filter((n) => jouees.has(n.id))

  const vus = new Set<string>()
  /** Un pays n'apparaît que dans le premier groupe où il a sa place, même si la partie mélange les jeux. */
  const garder = (test: (a: Readonly<Sens>, b: Readonly<Sens>, n: Notion) => boolean) => {
    const trouves = notions.filter((n) => n.cles.some((cle) => test(sensDe(cle, avant), sensDe(cle, apres), n)))
    const codes = [...new Set(trouves.map((n) => lireCle(n.id).code))].filter((c) => !vus.has(c))
    for (const c of codes) vus.add(c)
    return codes
  }
  const avances = (etat: 1 | 2 | 3) => garder((a, b, n) => b.crans > a.crans && cransDe(n, apres.get(n.id)) === etat)
  const comptees = partie.reponses.filter((r) => r.resultat !== 'neutre')
  return {
    justes: comptees.filter((r) => r.resultat === 'juste').length,
    total: comptees.length,
    avances: { 3: avances(3), 2: avances(2), 1: avances(1) },
    retenus: garder((a, b) => a.crans === 3 && b.crans === 3 && b.echeance > a.echeance),
    aRevoir: garder((a, b) => b.rates > a.rates),
  }
}

/** Pays et lieux déjà commencés qui peuvent avancer ce jour-là, tous jeux confondus. */
export function paysEnAttente(suivis: Suivis, jour: number): Set<string> {
  const enAttente = toutesLesNotions().filter((n) => ['revision', 'encours'].includes(situer(n, suivis.get(n.id), jour).etat))
  return new Set(enAttente.map((n) => lireCle(n.id).code))
}

/** De 0 à 100. Un premier pas se voit toujours, et 100 veut dire tout. */
export const pourcentage = (nombre: number, total: number): number =>
  nombre === 0 ? 0 : Math.min(nombre < total ? 99 : 100, Math.max(1, Math.round((100 * nombre) / total)))

/** Ce qui a eu au moins une bonne réponse, dont ce qui est « Appris » et ce qui est « Révisé ». */
export interface Avancement {
  decouvert: number
  presque: number
  connu: number
}

export const avancement = ({ parCrans: [, encours, presque, connu], total }: Pick<Bilan, 'parCrans' | 'total'>): Avancement => ({
  decouvert: pourcentage(encours + presque + connu, total),
  presque: pourcentage(presque, total),
  connu: pourcentage(connu, total),
})

export interface Selection {
  jeu: Jeu
  /** Toujours un des terrains de ce jeu. */
  zone: Terrain
}

/** Un nouveau joueur commence par les drapeaux les plus connus du monde. */
const PREMIERE: Selection = { jeu: 'drapeau', zone: 'monde' }

/** « Drapeaux, Afrique ». */
export const nomDe = ({ jeu, zone }: Selection) => `${JEUX[jeu].nom}, ${nomDuTerrain(zone)}`

/** Le jeu et la zone d'une partie. Rien si elle mélange les jeux. */
export function selectionDe(partie: Partie | undefined): Selection | undefined {
  if (!estJeu(partie?.jeu)) return undefined
  const { jeu, filtre } = partie
  const zone = terrainsDe(jeu).find((t) => t === filtre)
  return zone && { jeu, zone }
}

/** En dessous, une partie ferait trop peu avancer : les autres questions ne seraient que des rappels. */
const UTILES_MIN = 5

/** La première de ces parties qui vaut le coup aujourd'hui : de quoi découvrir d'abord, avec ce qui est déjà commencé si possible. */
function choisirParmi(possibles: readonly Selection[], suivis: Suivis, jour: number): Selection | undefined {
  const nouveaux = ({ enAttente, aGagner }: Bilan) => Math.min(NOUVEAUX_MAX, aGagner - enAttente)
  const utiles = (b: Bilan) => b.enAttente + nouveaux(b)
  const criteres: ((b: Bilan) => boolean)[] = [
    (b) => nouveaux(b) > 0 && b.enAttente > 0 && utiles(b) >= UTILES_MIN,
    (b) => nouveaux(b) > 0 && utiles(b) >= UTILES_MIN,
    (b) => b.enAttente > 0 && utiles(b) >= UTILES_MIN,
    (b) => b.enAttente > 0,
    (b) => utiles(b) >= UTILES_MIN,
    (b) => b.aGagner > 0,
  ]
  const bilans = possibles.map(({ jeu, zone }) => bilan(notionsDe(jeu, zone), suivis, jour))
  const rang = criteres.map((critere) => bilans.findIndex(critere)).find((i) => i >= 0)
  return rang === undefined ? undefined : possibles[rang]
}

/** La partie la plus utile pour conquérir une zone. Les silhouettes n'arrivent que s'il ne reste rien d'autre à y gagner. */
export function partieDeZone(zone: Zone, suivis: Suivis, jour: number): Selection {
  const possibles = JEUX_DE_CONQUETE.map((jeu) => ({ jeu, zone }))
  return choisirParmi(possibles, suivis, jour) ?? choisirParmi([{ jeu: 'silhouette', zone }], suivis, jour) ?? possibles[0]!
}

/** Le jeu et la zone de la dernière partie : ce que relance le gros bouton. Un défi ou une révision, qui mélangent les jeux, n'y changent rien. */
export const derniereSelection = (parties: readonly Partie[]): Selection => selectionDe(parties.findLast((p) => p.type === 'normale' && selectionDe(p))) ?? PREMIERE

/** Le jeu montré en premier sur l'accueil : celui de la dernière leçon. Les drapeaux s'il n'y en a pas, ou si elle mélangeait les jeux. */
export const jeuDeLaDerniereLecon = (parties: readonly Partie[]): Jeu => (selectionDe(parties.findLast(estUneLecon)) ?? PREMIERE).jeu
