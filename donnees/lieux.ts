/**
 * Les lieux à placer qui ne sont pas des pays : la France, puis les océans et les mers.
 * `france.json` et `mers.json` sont écrits par les scripts `construire-france.ts` et `construire-mers.ts`.
 * Dans chaque type, les plus connus ou les plus peuplés d'abord.
 */
import france from './france.json' with { type: 'json' }
import mers from './mers.json' with { type: 'json' }
import type { Pays } from './pays.ts'

export type TypeEnFrance = 'villes' | 'regions' | 'departements' | 'massifs' | 'fleuves'
export type TypeDeLieu = TypeEnFrance | 'mers'

export interface LieuAPlacer {
  /** Une lettre pour le type, puis le lieu : « R84 », « D2A », « V75056 », « Malpes », « Floire », « Onoire ». */
  code: string
  nom: string
  article: Pays['article']
  /** La région d'un département ou d'une ville. */
  region?: string
  /** À lire après une erreur. */
  note?: string
  /** Longitude et latitude d'un point bien à l'intérieur, ou sur le fleuve. */
  lieu: [number, number]
  /** Un second point, pour une mer coupée par le bord de la carte. */
  aussi?: [number, number]
  /** Pour une mer, ses ovales : voir `lieux-choisis.ts`. */
  ovales?: [number, number, number, number, number][]
  /** Diamètre du plus grand cercle qui tient autour, en kilomètres. Zéro pour une ville ou un fleuve. */
  epaisseur: number
}

const TYPES: Record<string, TypeDeLieu> = { V: 'villes', R: 'regions', D: 'departements', M: 'massifs', F: 'fleuves', O: 'mers' }
export const typeDeLieu = (code: string): TypeDeLieu => TYPES[code[0]!]!

const TOUS = [...france, ...mers] as unknown as readonly LieuAPlacer[]
const parCode = new Map(TOUS.map((l) => [l.code, l]))

export const LIEUX = Object.fromEntries(Object.values(TYPES).map((type) => [type, TOUS.filter((l) => typeDeLieu(l.code) === type)])) as unknown as Record<TypeDeLieu, readonly LieuAPlacer[]>

export const lieuDe = (code: string): LieuAPlacer | undefined => parCode.get(code)

/** « Var (83) » : un département s'apprend avec son numéro. Les autres lieux n'en ont pas. */
export const nomAvecNumero = ({ code, nom }: Pick<LieuAPlacer, 'code' | 'nom'>): string => (typeDeLieu(code) === 'departements' ? `${nom} (${code.slice(1)})` : nom)
