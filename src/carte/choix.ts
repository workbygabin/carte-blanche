/** Première rencontre avec un pays sur la carte : quatre repères, un seul est le bon. */
import { type GeoProjection, geoAzimuthalEqualArea } from 'd3-geo'
import { ANCRES } from '../../donnees/ancres.ts'
import type { Point } from './scene.ts'
import type { Vue } from './viser.ts'

/** Un repère mesure 44 pixels de large, et sa pointe touche le pays. */
export const REPERE = { largeur: 44, hauteur: 53 }
/** Vide minimal entre deux repères. */
const VIDE = 4
/** Le plus petit cadre où la question doit rester jouable. */
export type Cadre = [largeur: number, hauteur: number]
const CADRE_MINIMAL: Cadre = [288, 280]
/** Largeur de terrain minimale, en kilomètres : assez pour reconnaître les côtes. */
const TERRAIN_MINIMAL = 1700

/** Un grand cadre laisse de la place autour des repères : les pays s'y voient en entier, avec leurs voisins. */
const marges = (largeur: number, hauteur: number) => {
  const [dx, dy] = [Math.max(0, largeur - CADRE_MINIMAL[0]) / 4, Math.max(0, hauteur - CADRE_MINIMAL[1]) / 4]
  return { cotes: REPERE.largeur / 2 + 6 + dx, haut: REPERE.hauteur + 6 + dy, bas: 16 + dy }
}

const lieuDe = (code: string): Point => ANCRES[code]!.lieux[0]!

/** Milieu de plusieurs lieux, sur la sphère : juste même de part et d'autre de 180°. */
function milieu(lieux: Point[]): Point {
  const rad = Math.PI / 180
  const [x, y, z] = lieux.reduce(
    ([a, b, c], [lon, lat]) => [
      a + Math.cos(lat * rad) * Math.cos(lon * rad),
      b + Math.cos(lat * rad) * Math.sin(lon * rad),
      c + Math.sin(lat * rad),
    ],
    [0, 0, 0],
  ) as [number, number, number]
  return [Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad]
}

/**
 * Cadre la carte sur ces pays, avec la place de leurs repères.
 * `debord` : ce qui est dessiné au-delà du cadre, en nombre de cadres, pour pouvoir dézoomer.
 */
export function projectionDesChoix(codes: readonly string[], largeur: number, hauteur: number, debord = 0): GeoProjection {
  const lieux = codes.map(lieuDe)
  const [lon, lat] = milieu(lieux)
  const projection = geoAzimuthalEqualArea().rotate([-lon, -lat]).scale(1).translate([0, 0])
  const points = lieux.map((l) => projection(l)!)
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const { cotes, haut, bas } = marges(largeur, hauteur)
  const echelle = Math.min(
    (largeur - 2 * cotes) / Math.max(x1 - x0, 1e-6),
    (hauteur - haut - bas) / Math.max(y1 - y0, 1e-6),
    (6371 * Math.min(largeur, hauteur)) / TERRAIN_MINIMAL,
  )
  return projection
    .scale(echelle)
    .translate([largeur / 2 - (echelle * (x0 + x1)) / 2, (hauteur + haut - bas) / 2 - (echelle * (y0 + y1)) / 2])
    .clipExtent([
      [-3 - debord * largeur, -3 - debord * hauteur],
      [largeur * (1 + debord) + 3, hauteur * (1 + debord) + 3],
    ])
}

/** Dézoomé à fond, on voit à peu près un continent : assez pour se repérer, sans se perdre dans le monde entier. */
const TERRAIN_MAXIMAL = 9000
/** Si les quatre pays sont déjà loin les uns des autres, on peut encore reculer d'autant. */
const RECUL_MINIMAL = 1.4
/** Au départ, la carte recule jusque-là si les repères ne se gênent pas : on reconnaît mieux un bout de continent. */
const TERRAIN_DE_DEPART = 4500
const RAPPORT_MAX = 8

export interface Zooms {
  min: number
  max: number
  /** Le zoom de la question qui s'affiche. À 1, les quatre pays remplissent le cadre. */
  depart: number
}

/** Points des repères, une fois la carte zoomée autour du milieu du cadre. */
const zoomes = (points: readonly Point[], k: number, largeur: number, hauteur: number): Point[] =>
  points.map(([x, y]) => [largeur / 2 + (x - largeur / 2) * k, hauteur / 2 + (y - hauteur / 2) * k])

/** Vrai si aucun repère n'en recouvre un autre. */
export const separes = (points: readonly Point[]): boolean =>
  points.every(([ax, ay], i) => points.slice(i + 1).every(([bx, by]) => Math.abs(ax - bx) >= REPERE.largeur + VIDE || Math.abs(ay - by) >= REPERE.hauteur + VIDE))

/** Vrai si le repère posé là tient dans la carte, à quelques pixels près. */
export const dansLeCadre = ([x, y]: Point, largeur: number): boolean => x >= REPERE.largeur / 2 - 6 && x <= largeur - REPERE.largeur / 2 + 6 && y >= REPERE.hauteur - 8

/** Jusqu'où la carte des quatre repères peut zoomer et dézoomer. `km` : kilomètres par pixel de la projection. */
export function zoomsDesChoix(points: readonly Point[], km: number, largeur: number, hauteur: number): Zooms {
  const terrain = km * Math.min(largeur, hauteur)
  const min = terrain / Math.max(TERRAIN_MAXIMAL, RECUL_MINIMAL * terrain)
  let depart = 1
  while (depart * 0.95 > min && terrain / (depart * 0.95) <= TERRAIN_DE_DEPART && separes(zoomes(points, depart * 0.95, largeur, hauteur))) depart *= 0.95
  return { min, max: RAPPORT_MAX, depart }
}

/** Vrai si chaque repère se touche sans gêner les autres, même sur le plus petit écran. */
export function bienEcartes(codes: readonly string[]): boolean {
  const projection = projectionDesChoix(codes, ...CADRE_MINIMAL)
  return separes(codes.map((c) => projection(lieuDe(c))!))
}

/** La vue d'une carte déjà dessinée qui rassemble ces points, avec la place de leurs repères. `terrain` : ce qu'on voit au minimum, en kilomètres. */
export function rassembler(points: readonly Point[], km: number, largeur: number, hauteur: number, terrain: number): Vue {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [cotes, haut, bas] = [REPERE.largeur / 2 + 6, REPERE.hauteur + 6, 16]
  const k = Math.max(1, Math.min((largeur - 2 * cotes) / Math.max(1e-6, x1 - x0), (hauteur - haut - bas) / Math.max(1e-6, y1 - y0), (km * Math.min(largeur, hauteur)) / terrain))
  const borner = (decalage: number, taille: number) => Math.min(0, Math.max(taille * (1 - k), decalage))
  return { k, x: borner(largeur / 2 - (k * (x0 + x1)) / 2, largeur), y: borner((hauteur + haut - bas) / 2 - (k * (y0 + y1)) / 2, hauteur) }
}

/** Range les pays de gauche à droite : les lettres se lisent dans l'ordre. */
export function deGaucheADroite(codes: readonly string[]): string[] {
  const projection = projectionDesChoix(codes, ...CADRE_MINIMAL)
  return [...codes].sort((a, b) => projection(lieuDe(a))![0] - projection(lieuDe(b))![0])
}
