/** Ce que partagent les scripts qui dessinent les cartes. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { geoArea, geoAzimuthalEqualArea, geoCentroid } from 'd3-geo'
import type { MultiPolygon, Polygon } from 'geojson'
import type { MultiPolygon as Surfaces } from 'polygon-clipping'
import polylabel from 'polylabel'
import { feature } from 'topojson-client'
import { presimplify } from 'topojson-simplify'
import type { GeometryCollection, Topology } from 'topojson-specification'

export type Surface = Polygon | MultiPolygon
export type Point = [number, number]

export const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const CACHE = resolve(RACINE, '.cache/sources')
const RAYON = 6371

/** Lit une source dans le cache, ou la télécharge. */
export async function source(nom: string, adresse: string): Promise<Buffer> {
  const fichier = resolve(CACHE, nom)
  if (!existsSync(fichier)) {
    const r = await fetch(adresse, { headers: { 'User-Agent': 'geo-quiz-data-check/0.1' } })
    if (!r.ok) throw new Error(`${r.status} pour ${adresse}`)
    mkdirSync(CACHE, { recursive: true })
    writeFileSync(fichier, Buffer.from(await r.arrayBuffer()))
  }
  return readFileSync(fichier)
}

export const surfaces = (g: Surface) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as unknown as Surfaces

/** d3-geo attend le contour extérieur dans le sens horaire et les trous dans l'autre sens. */
export function orienter(coordonnees: Surfaces): Surfaces {
  const signe = (r: number[][]) =>
    r.reduce((s, [x, y], i) => {
      const [x2, y2] = r[(i + 1) % r.length]!
      return s + (x! * y2! - x2! * y!)
    }, 0)
  return coordonnees.map((polygone) =>
    polygone.map((anneau, i) => {
      const horaire = signe(anneau as unknown as number[][]) < 0
      return horaire === (i === 0) ? anneau : [...anneau].reverse()
    }),
  ) as Surfaces
}

export const multiple = (coordonnees: Surfaces) => ({ type: 'MultiPolygon', coordinates: orienter(coordonnees) }) as unknown as MultiPolygon

export interface Reglages {
  /** Surface minimale, en degrés carrés, du triangle formé par un point et ses voisins. */
  seuil: number
  /** Une petite île garde toujours assez de points pour garder sa forme. */
  pointsMinimum: number
  /** Un objet dessiné seulement pour se repérer : ses lignes sont allégées bien davantage. */
  decor?: { objet: string; seuil: number }
  /** Écart maximal entre deux points, en degrés. Entre deux points éloignés, d3-geo suit le plus court chemin sur le globe, pas le parallèle. */
  pasMaximal?: number
}

const nombreDePoints = (arcs: readonly { length: number }[]) => arcs.reduce((s, a) => s + a.length, 0)

/** Retire les points qui ne changent rien à l'écran, puis les îlots réduits à presque rien. Donne le nombre de points avant et après. */
export function alleger(topo: Topology, { seuil, pointsMinimum, decor, pasMaximal = Infinity }: Reglages): [number, number] {
  const { transform } = topo
  if (!transform) throw new Error('Topologie non quantifiée')
  const pesee = presimplify(topo as unknown as Parameters<typeof presimplify>[0]) as unknown as { arcs: [number, number, number][][] }
  const avant = nombreDePoints(pesee.arcs)
  const lignes = (objets: GeometryCollection[]) => new Set((objets.flatMap((o) => o.geometries.map((g) => ('arcs' in g ? g.arcs : []))).flat(9) as unknown as number[]).map((i) => (i < 0 ? ~i : i)))
  const objets = Object.entries(topo.objects) as [string, GeometryCollection][]
  const enJeu = lignes(objets.filter(([nom]) => nom !== decor?.objet).map(([, o]) => o))
  topo.arcs = pesee.arcs.map((arc, i) => {
    const [plancher, minimum] = decor && !enJeu.has(i) ? [decor.seuil, 3] : [seuil, pointsMinimum]
    const rang = arc.map((p) => p[2]).sort((a, b) => b - a)
    const limite = Math.min(plancher, rang[Math.min(minimum, rang.length) - 1]!)
    let x0 = 0
    let y0 = 0
    const garde: [number, number][] = []
    for (const [lon, lat, poids] of arc) {
      if (poids < limite) continue
      const x = Math.round((lon - transform.translate[0]) / transform.scale[0])
      const y = Math.round((lat - transform.translate[1]) / transform.scale[1])
      if (garde.length > 0 && x === x0 && y === y0) continue
      const pas = garde.length ? Math.max(1, Math.ceil(Math.max(Math.abs(x - x0) * transform.scale[0], Math.abs(y - y0) * transform.scale[1]) / pasMaximal)) : 1
      const [x1, y1] = [x0, y0]
      for (let n = 1; n <= pas; n++) {
        const [xn, yn] = [Math.round(x1 + ((x - x1) * n) / pas), Math.round(y1 + ((y - y1) * n) / pas)]
        garde.push([xn - x0, yn - y0])
        x0 = xn
        y0 = yn
      }
    }
    return garde.length > 1 ? garde : [...garde, [0, 0]]
  })

  // Un îlot réduit à presque rien peut se retourner : il couvrirait alors toute la carte.
  const lisible = (arcs: number[][]) => {
    const surface = geoArea(feature(topo, { type: 'Polygon', arcs }))
    return surface > 1e-10 && surface < 2 * Math.PI
  }
  for (const objet of Object.values(topo.objects) as GeometryCollection[])
    for (const g of objet.geometries)
      if (g.type === 'MultiPolygon') g.arcs = g.arcs.filter(lisible)
      else if (g.type === 'Polygon' && !lisible(g.arcs)) Object.assign(g, { type: 'MultiPolygon', arcs: [] })
  return [avant, nombreDePoints(topo.arcs)]
}

/** Le centre du plus grand cercle qui tient dans un morceau, le diamètre de ce cercle et la surface, en kilomètres. */
export function mesurer(coordinates: number[][][]) {
  const morceau: Polygon = { type: 'Polygon', coordinates }
  const [lon, lat] = geoCentroid(morceau)
  // Projection locale en kilomètres : elle garde les surfaces, et presque les distances.
  const projection = geoAzimuthalEqualArea().rotate([-lon, -lat]).scale(RAYON).translate([0, 0]).precision(0)
  const plan = coordinates.map((anneau) => anneau.map((p) => projection(p as Point)!))
  const pole = polylabel(plan, 0.2) as unknown as number[] & { distance: number }
  return { lieu: projection.invert!([pole[0]!, pole[1]!])! as Point, epaisseur: 2 * pole.distance, km2: geoArea(morceau) * RAYON ** 2 }
}

export const arrondi = (n: number, decimales: number) => Number(n.toFixed(decimales))
