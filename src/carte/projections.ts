import { type GeoProjection, geoArea, geoAzimuthalEqualArea, geoBounds, geoCentroid, geoDistance, geoEqualEarth } from 'd3-geo'
import type { MultiPoint } from 'geojson'
import type { Forme } from './fond.ts'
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

/**
 * Projection centrée sur un pays, assez large pour montrer ses voisins et des
 * côtes reconnaissables.
 */
export function projectionAutour(forme: Forme, largeur: number, hauteur: number): GeoProjection {
  const principale = partiePrincipale(forme)
  const centre = geoCentroid(principale)
  /** Au moins 1 700 km de part et d'autre du pays. */
  const portee = Math.min(1.2, Math.max(0.27, rayon(principale, centre) * 1.7))
  return geoAzimuthalEqualArea()
    .rotate([-centre[0], -centre[1]])
    .scale(Math.min(largeur, hauteur) / 2 / (2 * Math.sin(portee / 2)))
    .translate([largeur / 2, hauteur / 2])
    .clipAngle(120)
}
