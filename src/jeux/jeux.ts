import { EXCLUS_PAR_JEU, PAYS_INTERROGES, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { PAYS } from '../../donnees/pays.ts'
import type { Zone } from '../carte/zones.ts'
import type { Notion } from '../moteur/suivi.ts'
import type { NomIcone } from '../ui/Icone.tsx'

/** Les jeux qui colorent un pays sur la carte, et qui font les pourcentages et les badges. */
export type JeuDeConquete = 'drapeau' | 'capitale' | 'localisation'
export type Jeu = JeuDeConquete | 'silhouette'

/** Les jeux, dans l'ordre où l'accueil les présente. */
export const JEUX: Record<Jeu, { nom: string; icone: NomIcone }> = {
  drapeau: { nom: 'Drapeaux', icone: 'drapeau' },
  capitale: { nom: 'Capitales', icone: 'capitale' },
  localisation: { nom: 'Localisation', icone: 'localisation' },
  silhouette: { nom: 'Silhouettes', icone: 'silhouette' },
}
export const ORDRE_DES_JEUX = Object.keys(JEUX) as Jeu[]
/** Un jeu ajouté plus tard n'entre pas ici : il ferait perdre leur couleur à des pays déjà conquis, et baisser les pourcentages. */
export const JEUX_DE_CONQUETE: readonly JeuDeConquete[] = ['drapeau', 'capitale', 'localisation']

export const estJeu = (x: string | undefined): x is Jeu => x !== undefined && Object.hasOwn(JEUX, x)

/** Un pays et sa capitale s'apprennent dans les deux sens : le pays vers la capitale, puis le retour. */
export type Sens = 'aller' | 'retour'
const SENS: Partial<Record<Jeu, readonly Sens[]>> = { capitale: ['aller', 'retour'] }

/** « capitale:KE:aller » → le jeu, le pays et le sens. */
export function lireCle(cle: string) {
  const [jeu, code, sens] = cle.split(':') as [Jeu, string, Sens | undefined]
  return { jeu, code, sens }
}

const notion = (jeu: Jeu, code: string): Notion => {
  const id = `${jeu}:${code}`
  return { id, cles: SENS[jeu]?.map((sens) => `${id}:${sens}`) ?? [id] }
}

/** Ce que travaille une question : pour une capitale, les deux sens. */
export function notionDeCle(cle: string): Notion {
  const { jeu, code } = lireCle(cle)
  return notion(jeu, code)
}

const catalogue = new Map<string, readonly Notion[]>()

/** Ce qu'un jeu fait apprendre dans une zone, du pays le plus connu au moins connu. */
export function notionsDe(jeu: Jeu, zone: Zone = 'monde'): readonly Notion[] {
  const nom = `${jeu}:${zone}`
  let notions = catalogue.get(nom)
  if (!notions) {
    const codes = new Set(zone === 'monde' ? TOUS_LES_PAYS : PAYS_INTERROGES[zone])
    const exclus = EXCLUS_PAR_JEU[jeu] ?? {}
    notions = PAYS.filter((p) => codes.has(p.code) && !(p.code in exclus)).map((p) => notion(jeu, p.code))
    catalogue.set(nom, notions)
  }
  return notions
}

/** Tout ce qu'il y a à apprendre dans une zone, tous jeux confondus. */
export const toutesLesNotions = (zone: Zone = 'monde'): Notion[] => ORDRE_DES_JEUX.flatMap((jeu) => notionsDe(jeu, zone))

/** Ce qui compte pour conquérir une zone. */
export const notionsDeConquete = (zone: Zone = 'monde'): Notion[] => JEUX_DE_CONQUETE.flatMap((jeu) => notionsDe(jeu, zone))
