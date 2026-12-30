import { EXCLUS_PAR_JEU, PAYS_INTERROGES, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { lieuDe, LIEUX, nomAvecNumero } from '../../donnees/lieux.ts'
import { PAYS, type Pays, paysDeCode } from '../../donnees/pays.ts'
import { estTypeDeLieu, ORDRE_DES_ZONES, type Terrain, TERRAINS_DE_FRANCE, type Zone } from '../carte/zones.ts'
import type { Notion } from '../moteur/suivi.ts'
import type { NomIcone } from '../ui/Icone.tsx'

/** Les jeux qui colorent un pays sur la carte, et qui font les pourcentages. */
export type JeuDeConquete = 'drapeau' | 'capitale' | 'localisation'
export type Jeu = JeuDeConquete | 'silhouette' | 'mers' | 'france'

/** Les jeux, dans l'ordre où l'accueil les présente. */
export const JEUX: Record<Jeu, { nom: string; icone: NomIcone }> = {
  drapeau: { nom: 'Drapeaux', icone: 'drapeau' },
  capitale: { nom: 'Capitales', icone: 'capitale' },
  localisation: { nom: 'Localisation', icone: 'localisation' },
  silhouette: { nom: 'Silhouettes', icone: 'silhouette' },
  mers: { nom: 'Océans et mers', icone: 'mer' },
  france: { nom: 'France', icone: 'france' },
}
export const ORDRE_DES_JEUX = Object.keys(JEUX) as Jeu[]
/** Un jeu ajouté plus tard n'entre pas ici : il ferait perdre leur couleur à des pays déjà conquis, et baisser les pourcentages. */
export const JEUX_DE_CONQUETE: readonly JeuDeConquete[] = ['drapeau', 'capitale', 'localisation']

export const estJeu = (x: string | undefined): x is Jeu => x !== undefined && Object.hasOwn(JEUX, x)

/** Un pays et sa capitale s'apprennent dans les deux sens : le pays vers la capitale, puis le retour. */
export type Sens = 'aller' | 'retour'
const SENS: Partial<Record<Jeu, readonly Sens[]>> = { capitale: ['aller', 'retour'] }

/** Les parties qu'un jeu propose : le monde et ses continents, les mers, ou les types de lieux en France. */
export const terrainsDe = (jeu: Jeu): readonly Terrain[] => (jeu === 'france' ? TERRAINS_DE_FRANCE : jeu === 'mers' ? ['mers'] : ORDRE_DES_ZONES)

/** Ce qu'on apprend : un pays, une mer, une ville, un fleuve… Seuls les pays ont une capitale, un drapeau… */
export type Element = Pick<Pays, 'code' | 'nom' | 'article'> & Partial<Pays>

export function elementDe(code: string): Element {
  const lieu = lieuDe(code)
  return lieu ? { code, nom: nomAvecNumero(lieu), article: lieu.article } : paysDeCode(code)
}

/** « 3 pays », ou « 3 lieux » dès qu'il y a autre chose que des pays. */
export function compter(codes: Iterable<string>): string {
  const liste = [...codes]
  return `${liste.length} ${liste.some(lieuDe) ? (liste.length > 1 ? 'lieux' : 'lieu') : 'pays'}`
}

/** « capitale:KE:aller » → le jeu, l'élément et le sens. */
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
  let trouvee = parCle.get(cle)
  if (!trouvee) {
    const { jeu, code } = lireCle(cle)
    parCle.set(cle, (trouvee = notion(jeu, code)))
  }
  return trouvee
}
/** Le palmarès relit des milliers de réponses, toujours sur les mêmes éléments. */
const parCle = new Map<string, Notion>()

const catalogue = new Map<string, readonly Notion[]>()

/** Les éléments d'un jeu, du plus connu au moins connu. Les lieux de France et les mers sont dans le monde, jamais dans un continent. */
function codesDe(jeu: Jeu, terrain: Terrain): readonly string[] {
  if (jeu === 'france' || jeu === 'mers') {
    const types = jeu === 'mers' ? (['mers'] as const) : TERRAINS_DE_FRANCE
    return types.filter((t) => terrain === 'monde' || t === terrain).flatMap((t) => LIEUX[t].map((l) => l.code))
  }
  if (estTypeDeLieu(terrain)) return []
  const codes = new Set(terrain === 'monde' ? TOUS_LES_PAYS : PAYS_INTERROGES[terrain])
  const exclus = EXCLUS_PAR_JEU[jeu] ?? {}
  return PAYS.map((p) => p.code).filter((code) => codes.has(code) && !(code in exclus))
}

/** Ce qu'un jeu fait apprendre sur un terrain, du plus connu au moins connu. */
export function notionsDe(jeu: Jeu, terrain: Terrain = 'monde'): readonly Notion[] {
  const nom = `${jeu}:${terrain}`
  let notions = catalogue.get(nom)
  if (!notions) {
    notions = codesDe(jeu, terrain).map((code) => notion(jeu, code))
    catalogue.set(nom, notions)
  }
  return notions
}

/** Tout ce qu'il y a à apprendre dans une zone, tous jeux confondus. */
export const toutesLesNotions = (zone: Zone = 'monde'): Notion[] => ORDRE_DES_JEUX.flatMap((jeu) => notionsDe(jeu, zone))

/** Ce qui compte pour conquérir une zone. */
export const notionsDeConquete = (zone: Zone = 'monde'): Notion[] => JEUX_DE_CONQUETE.flatMap((jeu) => notionsDe(jeu, zone))
