/** Ce qu'une partie a changé, et ce qu'il reste à faire. */
import { estZone, ORDRE_DES_ZONES, type Zone, ZONES } from '../carte/zones.ts'
import { type Bilan, bilan } from '../moteur/bilan.ts'
import type { Partie } from '../moteur/journal.ts'
import { cransDe, type Notion, notionDe, rejouer, type Sens, sensDe, situer, type Suivis } from '../moteur/suivi.ts'
import { estJeu, type Jeu, JEUX, lireCle, notionsDe, ORDRE_DES_JEUX, toutesLesNotions } from './jeux.ts'

export interface Resultats {
  justes: number
  /** Les réponses sans gain ni perte ne sont pas comptées. */
  total: number
  /** Pays qui ont gagné un cran, rangés par nouvel état. */
  avances: Record<1 | 2 | 3, string[]>
  /** Déjà « Connus », et toujours sus. */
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

/** Pays déjà commencés qui peuvent avancer ce jour-là, tous jeux confondus. */
export function paysEnAttente(suivis: Suivis, jour: number): Set<string> {
  const enAttente = toutesLesNotions().filter((n) => ['revision', 'encours'].includes(situer(n, suivis.get(n.id), jour).etat))
  return new Set(enAttente.map((n) => lireCle(n.id).code))
}

/** « 12 % ». Les premiers pays connus se voient, et « 100 % » veut dire tout. */
export function partConnue({ parCrans, total }: Pick<Bilan, 'parCrans' | 'total'>): string {
  const connus = parCrans[3]
  const part = Math.min(connus < total ? 99 : 100, Math.round((100 * connus) / total))
  return `${connus > 0 && part < 1 ? '<\u00a01' : part}\u00a0%`
}

export interface Selection {
  jeu: Jeu
  zone: Zone
}

/** Un nouveau joueur commence par les drapeaux les plus connus du monde. */
const PREMIERE: Selection = { jeu: 'drapeau', zone: 'monde' }

/** « Drapeaux, Afrique ». */
export const nomDe = ({ jeu, zone }: Selection) => `${JEUX[jeu].nom}, ${ZONES[zone].nom}`

/** Le jeu et la zone d'une partie. Rien si elle mélange les jeux. */
export const selectionDe = ({ jeu, filtre }: Partie): Selection | undefined =>
  estJeu(jeu) && estZone(filtre) ? { jeu, zone: filtre } : undefined

/** La dernière partie choisie par le joueur, sans compter les entraînements. */
export function derniereSelection(parties: readonly Partie[]): Selection {
  const derniere = parties.findLast((p) => p.type === 'normale' && selectionDe(p))
  return (derniere && selectionDe(derniere)) ?? PREMIERE
}

/** La partie à proposer après celle-ci : un autre jeu sur la même zone, puis une autre zone. */
export function partieSuivante({ jeu, zone }: Selection, suivis: Suivis, jour: number): Selection {
  const rang = ORDRE_DES_JEUX.indexOf(jeu) + 1
  const jeux = [...ORDRE_DES_JEUX.slice(rang), ...ORDRE_DES_JEUX.slice(0, rang)]
  const zones = [zone, ...ORDRE_DES_ZONES.filter((z) => z !== zone)]
  const possibles = zones
    .flatMap((z) => jeux.map((j) => ({ jeu: j, zone: z })))
    .map((selection) => ({ selection, bilan: bilan(notionsDe(selection.jeu, selection.zone), suivis, jour) }))
  // Ce qui est déjà commencé passe avant les nouveautés.
  const choisie = possibles.find((p) => p.bilan.enAttente > 0) ?? possibles.find((p) => p.bilan.aGagner > 0)
  return choisie?.selection ?? { jeu, zone }
}

/**
 * Ce que lance le gros bouton de l'accueil : la dernière partie. Si elle n'a plus rien de commencé
 * à faire avancer aujourd'hui, une autre qui en a encore, sinon ses nouveautés.
 */
export function partieARelancer(derniere: Selection, suivis: Suivis, jour: number): Selection {
  const reste = ({ jeu, zone }: Selection) => bilan(notionsDe(jeu, zone), suivis, jour)
  if (reste(derniere).enAttente > 0) return derniere
  const suite = partieSuivante(derniere, suivis, jour)
  return reste(suite).enAttente > 0 || !reste(derniere).aGagner ? suite : derniere
}
