/** La carte des océans et des mers : le monde entier, où l'on touche l'eau. */
import { type GeoProjection, geoBounds, geoContains, geoEqualEarth, geoPath } from 'd3-geo'
import { lieuDe, LIEUX } from '../../donnees/lieux.ts'
import { type Cadre, dansLeCadre, rassembler, REPERE, separes } from './choix.ts'
import type { FormeDeMer } from './formes-des-mers.ts'
import type { Fond } from './lire.ts'
import { kmParPixel } from './projections.ts'
import { AUTRE_MER, type Lieu, type Ovale, type Point, type Scene } from './scene.ts'
import { aLEcran } from './viser.ts'
import { ZONES } from './zones.ts'

function projectionDesMers(largeur: number, hauteur: number, lettres: boolean): GeoProjection {
  const [cotes, haut] = lettres ? [REPERE.largeur / 2 - 4, REPERE.hauteur - 4] : [6, 6]
  // Du pôle Nord à l'Antarctique : deux océans sont tout au bord.
  const bords = [-85, -60, -30, 0, 30, 60, 90].flatMap((lat) => [[-168.9, lat], [190.9, lat]] as Point[])
  return geoEqualEarth()
    .rotate([-ZONES.monde.centre[0], 0])
    .fitExtent([[cotes, haut], [largeur - cotes, hauteur - 6]], { type: 'MultiPoint', coordinates: bords })
}

/** On voit au moins cette largeur au départ, en kilomètres : assez pour reconnaître les côtes. */
export const TERRAIN_DES_MERS = 2600

const CADRES: readonly Cadre[] = [[288, 280], [340, 200], [700, 420]]
const projections = CADRES.map(([largeur, hauteur]) => projectionDesMers(largeur, hauteur, true))

/** Vrai si les quatre lettres se touchent sans se gêner, sur un petit téléphone droit ou couché. */
export const merBienEcartees = (codes: readonly string[]): boolean =>
  CADRES.every(([largeur, hauteur], i) => {
    const points = codes.map((c) => projections[i]!(lieuDe(c)!.lieu)!)
    const vue = rassembler(points, kmParPixel(projections[i]!), largeur, hauteur, TERRAIN_DES_MERS)
    const places = points.map((p) => aLEcran(vue, p))
    return separes(places) && places.every((p) => dansLeCadre(p, largeur))
  })

/** Range les mers de gauche à droite : les lettres se lisent dans l'ordre. */
export const mersDeGaucheADroite = (codes: readonly string[]): string[] => {
  const x = (code: string) => projections[0]!(lieuDe(code)!.lieu)![0]
  return [...codes].sort((a, b) => x(a) - x(b))
}

/** Jusqu'où un ovale se voit bien : là, un toucher choisit cette mer, même si l'eau appartient à une voisine. */
const COEUR = 0.7

/** Zéro au centre de l'ovale, un sur son bord. */
function eloignement({ x, y, rx, ry, angle }: Ovale, [px, py]: Point): number {
  const a = (angle * Math.PI) / 180
  const [dx, dy] = [px - x, py - y]
  return Math.hypot((dx * Math.cos(a) + dy * Math.sin(a)) / rx, (dy * Math.cos(a) - dx * Math.sin(a)) / ry)
}

/** Le monde entier, avec chaque océan et chaque mer à toucher. Les terres sont posées par-dessus. */
export function sceneDesMers(fond: Fond, formes: readonly FormeDeMer[], largeur: number, hauteur: number, lettres = false): Scene {
  const projection = projectionDesMers(largeur, hauteur, lettres)
  const chemin = geoPath(projection).digits(2)
  const km = kmParPixel(projection)
  /** Un degré d'équateur, en pixels. */
  const degre = projection([ZONES.monde.centre[0] + 1, 0])![0] - projection([ZONES.monde.centre[0], 0])![0]
  const rangs = new Map(LIEUX.mers.map((l, i) => [l.code, i]))
  const boites = formes.map((forme) => {
    const { code, nom } = forme.properties
    const mer = code === undefined ? undefined : lieuDe(code)
    const ovales = mer?.ovales?.map(([lon, lat, rx, ry, angle]): Ovale => {
      const [x, y] = projection([lon, lat])!
      return { x, y, rx: rx * degre, ry: ry * degre, angle }
    })
    const lieu: Lieu = {
      a3: code ?? `${AUTRE_MER}${nom}`,
      nom: mer?.nom ?? nom!,
      ...(code === undefined ? {} : { code }),
      interroge: mer !== undefined,
      points: mer ? [mer.lieu, ...(mer.aussi ? [mer.aussi] : [])].map((p) => projection(p)!) : [],
      epaisseur: (mer?.epaisseur ?? 0) / km,
      taille: ovales ? 2 * Math.sqrt(ovales.reduce((somme, { rx, ry }) => somme + rx * ry, 0)) : 0,
      ...(ovales ? { ovales } : {}),
      trace: '',
      cadre: chemin.bounds(forme) as [Point, Point],
    }
    return { lieu, forme, bornes: geoBounds(forme) }
  })
  const lieux = boites.map((b) => b.lieu).sort((a, b) => (rangs.get(a.a3) ?? 99) - (rangs.get(b.a3) ?? 99))
  const geographie = (point: Point) => {
    const endroit = projection.invert?.(point)
    // Hors du globe, l'inverse donne un point d'une autre bande : l'aller et le retour ne tombent plus au même endroit.
    const retour = endroit && projection(endroit)
    return retour && Math.hypot(retour[0] - point[0], retour[1] - point[1]) < 1 ? (endroit as Point) : undefined
  }
  return {
    largeur,
    hauteur,
    km,
    finesse: { loin: 45, pres: 8, min: 2.5 },
    rapprochement: { max: km / 6, marge: 3 },
    lieux,
    pointilles: '',
    terres: fond.pays.map((p) => chemin(p) ?? '').join(''),
    parCode: new Map(lieux.flatMap((l) => (l.code ? [[l.code, l]] : []))),
    geographie,
    position: (endroit) => projection(endroit) ?? undefined,
    lieuEn(point) {
      const endroit = geographie(point)
      if (!endroit) return undefined
      const [lon, lat] = endroit
      const touchee = boites.find(({ forme, bornes: [[ouest, sud], [est, nord]] }) => {
        if (lat < sud - 0.01 || lat > nord + 0.01) return false
        if (!(ouest <= est ? lon >= ouest && lon <= est : lon >= ouest || lon <= est)) return false
        return geoContains(forme, endroit)
      })?.lieu
      // Sur la terre, les ovales sont cachés.
      if (!touchee) return undefined
      const proches = lieux.flatMap((lieu) => (lieu.ovales ?? []).map((o) => ({ lieu, loin: eloignement(o, point) })).filter(({ loin }) => loin < COEUR))
      // Ailleurs dans l'eau, c'est la vraie limite entre les mers qui décide.
      return proches.sort((a, b) => a.loin - b.loin)[0]?.lieu ?? touchee
    },
  }
}
