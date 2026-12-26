import type { TypeDeLieu, TypeEnFrance } from '../../donnees/lieux.ts'
import type { Continent } from '../../donnees/perimetre.ts'

export type Zone = 'monde' | Continent

interface Cadrage {
  nom: string
  /** Centre de la projection : longitude, latitude. */
  centre: [number, number]
  /** Coins à faire tenir dans le cadre : ouest, sud, est, nord. */
  bornes: [number, number, number, number]
}

/**
 * Cadrage de chaque zone de jeu, îles comprises : du Cap-Vert à Maurice pour l'Afrique.
 * L'est de l'Océanie dépasse 180° : le Pacifique reste d'un seul tenant, jusqu'à Kiritimati.
 */
export const ZONES: Record<Zone, Cadrage> = {
  monde: { nom: 'Monde', centre: [11, 0], bornes: [-169, -57, 191, 84] },
  afrique: { nom: 'Afrique', centre: [17, 2], bornes: [-26, -35, 59, 37.5] },
  'amerique-nord': { nom: 'Amérique du Nord', centre: [-95, 42], bornes: [-165, 7, -55, 73] },
  'amerique-sud': { nom: 'Amérique du Sud', centre: [-60, -20], bornes: [-82, -56, -34, 13] },
  asie: { nom: 'Asie', centre: [88, 28], bornes: [27, -10, 146, 54] },
  europe: { nom: 'Europe', centre: [15, 53], bornes: [-23, 35, 45, 71] },
  oceanie: { nom: 'Océanie', centre: [160, -16], bornes: [113, -47, 203, 15] },
}

export const ORDRE_DES_ZONES = Object.keys(ZONES) as Zone[]

/** Ce qu'on joue sur une carte : une zone du monde, les mers, ou un type de lieu en France. */
export type Terrain = Zone | TypeDeLieu

const EN_FRANCE: Record<TypeEnFrance, string> = { villes: 'Grandes villes', regions: 'Régions', departements: 'Départements', massifs: 'Massifs', fleuves: 'Fleuves' }
export const TERRAINS_DE_FRANCE = Object.keys(EN_FRANCE) as TypeEnFrance[]

export const enFrance = (x: string | undefined): x is TypeEnFrance => x !== undefined && Object.hasOwn(EN_FRANCE, x)
/** Tout ce qui n'est pas une carte de pays : la France, ou les océans et les mers. */
export const estTypeDeLieu = (x: string | undefined): x is TypeDeLieu => x === 'mers' || enFrance(x)
export const nomDuTerrain = (terrain: Terrain): string => (enFrance(terrain) ? EN_FRANCE[terrain] : ZONES[terrain === 'mers' ? 'monde' : terrain].nom)

export const estZone = (x: string | undefined): x is Zone => x !== undefined && Object.hasOwn(ZONES, x)
