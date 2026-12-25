import {
  type GeoProjection,
  geoArea,
  geoAzimuthalEqualArea,
  geoBounds,
  geoCentroid,
  geoContains,
  geoDistance,
  geoEqualEarth,
  geoInterpolate,
} from 'd3-geo'
import type { MultiPoint } from 'geojson'
import { ANCRES } from '../../donnees/ancres.ts'
import { continentDe } from '../../donnees/perimetre.ts'
import type { Forme } from './lire.ts'
import { type Zone, ZONES } from './zones.ts'

/** Kilomètres par pixel au centre de la carte. */
export const kmParPixel = (projection: GeoProjection): number => 6371 / projection.scale()

/** Points répartis sur le bord d'un rectangle de longitudes et latitudes. */
function contour([ouest, sud, est, nord]: [number, number, number, number]): MultiPoint {
  const points: [number, number][] = []
  for (let i = 0; i <= 12; i++) {
    const lon = ouest + ((est - ouest) * i) / 12
    const lat = sud + ((nord - sud) * i) / 12
    points.push([lon, sud], [lon, nord], [ouest, lat], [est, lat])
  }
  return { type: 'MultiPoint', coordinates: points }
}

/**
 * Projection d'une zone, cadrée dans un rectangle. Toutes respectent les surfaces :
 * un pays paraît aussi grand qu'il l'est vraiment.
 */
export function projectionDeZone(zone: Zone, largeur: number, hauteur: number, marge = 0): GeoProjection {
  const { centre, bornes } = ZONES[zone]
  const cadre: [[number, number], [number, number]] = [
    [marge, marge],
    [largeur - marge, hauteur - marge],
  ]
  if (zone === 'monde') return geoEqualEarth().rotate([-centre[0], 0]).fitExtent(cadre, contour(bornes))
  return geoAzimuthalEqualArea()
    .rotate([-centre[0], -centre[1]])
    .fitExtent(cadre, contour(bornes))
}

/** Partie principale d'un pays : sans les îles lointaines, qui fausseraient le cadrage. */
export function partiePrincipale(forme: Forme): Forme {
  if (forme.geometry.type === 'Polygon') return forme
  const morceaux = forme.geometry.coordinates.map((coordinates) => ({
    ...forme,
    geometry: { type: 'Polygon' as const, coordinates },
  }))
  return morceaux.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a))
}

/** Rayon, en radians, du cercle qui entoure la partie principale d'un pays. */
function rayon(forme: Forme, centre: [number, number]): number {
  const [[ouest, sud], [est, nord]] = geoBounds(forme)
  return Math.max(...([[ouest, sud], [est, sud], [est, nord], [ouest, nord]] as [number, number][]).map((p) => geoDistance(centre, p)))
}

/** Îles si isolées qu'une vue habituelle ne montrerait que de l'eau autour d'elles. */
const ILES_ISOLEES = new Set(['MU', 'SC', 'MV', 'KM'])

/** Distance montrée au minimum de part et d'autre d'un pays, en radians : assez pour voir des côtes reconnaissables. */
const porteeMinimale = (code: string) => (continentDe(code) === 'oceanie' ? 0.62 : ILES_ISOLEES.has(code) ? 0.4 : 0.27)

/** Au-delà, montrer deux pays ensemble les rendrait trop petits. */
const LOIN = 0.6

interface Situation {
  projection: GeoProjection
  /** Vrai si l'autre pays tient aussi sur la carte. */
  avecAutre: boolean
}

/** Projection centrée sur un pays, avec ses voisins. `autre` : un second pays à montrer, s'il n'est pas trop loin. */
export function projectionAutour(code: string, forme: Forme, largeur: number, hauteur: number, autre?: string): Situation {
  const repere = ANCRES[code]!.lieux[0]!
  const principale = partiePrincipale(forme)
  // Le centre d'un archipel tombe en pleine mer : son repère, lui, est sur une île. La plus grande de Kiribati est à 3 300 km de sa capitale.
  const milieu = code !== 'KI' && geoContains(principale, geoCentroid(principale)) ? geoCentroid(principale) : repere
  const distance = autre ? geoDistance(milieu, ANCRES[autre]!.lieux[0]!) : 0
  const avecAutre = distance > 0 && distance <= LOIN
  const centre = avecAutre ? geoInterpolate(milieu, ANCRES[autre!]!.lieux[0]!)(0.5) : milieu
  const portee = Math.min(1.2, Math.max(porteeMinimale(code), rayon(principale, centre) * (avecAutre ? 1.25 : 1.7), distance * 0.72))
  const projection = geoAzimuthalEqualArea()
    .rotate([-centre[0], -centre[1]])
    .scale(Math.min(largeur, hauteur) / 2 / (2 * Math.sin(portee / 2)))
    .translate([largeur / 2, hauteur / 2])
    .clipAngle(120)
  return { projection, avecAutre }
}
