import { geoAzimuthalEqualArea, geoCentroid, geoPath } from 'd3-geo'
import type { Feature, MultiPolygon, Polygon, Position } from 'geojson'

type Forme = Feature<Polygon | MultiPolygon>

/** Côté du carré où tient chaque forme : le Luxembourg y paraît aussi grand que la Russie. */
export const COTE = 200

/**
 * Jusqu'où une île fait partie de la forme, par rapport à la taille de ce qui est déjà gardé. La Corse et la Sicile en sont,
 * pas les Canaries ni la Guyane : le pays paraîtrait minuscule entre deux morceaux perdus.
 */
const ECART = 0.4
const ECARTS: Partial<Record<string, number>> = {
  // Sans l'Alaska ni le Svalbard, presque aussi loin que le pays est grand.
  US: 0.1,
  NO: 0.15,
  // Avec Gaza.
  PS: 1,
  // Des archipels aux îles éloignées.
  FJ: 1.2,
  SB: 1,
  VU: 1,
  BS: 1,
}

type Point = [number, number, number]

const RADIAN = Math.PI / 180
const surLaSphere = ([lon = 0, lat = 0]: Position): Point => [
  Math.cos(lat * RADIAN) * Math.cos(lon * RADIAN),
  Math.cos(lat * RADIAN) * Math.sin(lon * RADIAN),
  Math.sin(lat * RADIAN),
]
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Le pays et ses îles proches, sans les terres lointaines. */
export function formeReconnaissable(code: string, forme: Forme): Forme {
  if (forme.geometry.type === 'Polygon') return forme
  const morceaux = forme.geometry.coordinates.map((anneaux) => {
    const bord = anneaux[0]!.map(surLaSphere)
    const milieu = surLaSphere(geoCentroid({ type: 'Polygon', coordinates: anneaux }))
    return { anneaux, bord, rayon: Math.max(...bord.map((p) => distance(milieu, p))) }
  })
  const principal = morceaux.reduce((a, b) => (b.rayon > a.rayon ? b : a))
  const gardes = [principal]
  let restants = morceaux.filter((m) => m !== principal)
  const permis = ECARTS[code] ?? ECART
  for (;;) {
    const bord = gardes.flatMap((m) => m.bord)
    const milieu = surLaSphere(geoCentroid({ type: 'MultiPolygon', coordinates: gardes.map((m) => m.anneaux) }))
    const portee = permis * Math.max(...bord.map((p) => distance(milieu, p)))
    const proches = restants.filter((m) => m.bord.some((p) => bord.some((q) => distance(p, q) <= portee)))
    if (!proches.length) break
    gardes.push(...proches)
    restants = restants.filter((m) => !proches.includes(m))
  }
  return { ...forme, geometry: { type: 'MultiPolygon', coordinates: gardes.map((m) => m.anneaux) } }
}

/** Le tracé d'un pays, le nord en haut, agrandi pour remplir le carré. */
export function tracer(code: string, forme: Forme): string {
  const gardee = formeReconnaissable(code, forme)
  const [lon, lat] = geoCentroid(gardee)
  const projection = geoAzimuthalEqualArea()
    .rotate([-lon, -lat])
    .fitExtent([[2, 2], [COTE - 2, COTE - 2]], gardee)
  return geoPath(projection).digits(1)(gardee) ?? ''
}
