/** Une zone prête à jouer : chaque pays dessiné, son repère, et ce qui se trouve sous un point. */
import { type GeoProjection, geoBounds, geoContains, geoPath } from 'd3-geo'
import type { Polygon } from 'geojson'
import { ANCRES } from '../../donnees/ancres.ts'
import { regionDOutreMer } from '../../donnees/outre-mer.ts'
import { majuscule, PAYS } from '../../donnees/pays.ts'
import { continentDe } from '../../donnees/perimetre.ts'
import { TERRITOIRES } from '../../donnees/territoires.ts'
import a3 from './codes.ts'
import type { DegradeDeMer } from './formes-des-mers.ts'
import type { Fond, Forme } from './lire.ts'
import { kmParPixel, projectionDeZone } from './projections.ts'
import { type Zone, ZONES } from './zones.ts'

export type Point = [number, number]

/** Le dégradé d'une mer, et comment le poser sur la carte. */
export interface Degrade extends DegradeDeMer {
  place: string
}

/** Un pays ou un territoire. Les positions sont en pixels, sur la carte sans zoom. */
export interface Lieu {
  a3: string
  nom: string
  /** Absent pour un territoire. */
  code?: string
  /** Vrai si c'est une réponse possible dans cette zone. */
  interroge: boolean
  /** Où le montrer : un point, ou plusieurs pour un archipel dispersé. */
  points: Point[]
  /** Diamètre du plus grand cercle qui tient dedans. */
  epaisseur: number
  /** Diamètre du cercle de même surface : le Japon est grand, même s'il est mince. */
  taille: number
  trace: string
  /** Une mer n'a pas de contour net : son dégradé remplace `trace`. */
  degrade?: Degrade
  /** Un fleuve se touche tout le long de son cours. */
  ligne?: Point[]
  /** Le rectangle qui l'entoure, si son repère n'en donne pas une bonne idée. */
  cadre?: [Point, Point]
}

/** Ce qu'on dessine autour des lieux à placer, sur la carte de France. */
export interface Decor {
  /** Les pays autour, puis les frontières entre eux. */
  voisins: string
  frontieres: string
  /** Épaisseur du trait qui comble le vide entre les voisins et la France. */
  raccord: number
  /** Les régions, sous les villes, les massifs et les fleuves. */
  socle?: string
  /** Les limites des régions, par-dessus les départements. */
  regions?: string
  /** L'outre-mer, dans des cadres à une autre échelle. */
  cartouches: { nom: string; x: number; y: number; largeur: number; hauteur: number; voisins: string }[]
}

/** Trois échelles, en kilomètres par pixel, qui décident des zooms : voir viser.ts. */
export interface Finesse {
  /** Au-delà, un petit lieu demande toujours un zoom. */
  loin: number
  /** En dessous, deux repères voisins sont assez écartés pour choisir directement. */
  pres: number
  /** L'échelle la plus fine de la carte. */
  min: number
}

const FINESSE_DU_MONDE: Finesse = { loin: 12, pres: 3.5, min: 0.7 }

export interface Scene {
  largeur: number
  hauteur: number
  /** Échelle de la carte sans zoom. */
  km: number
  finesse: Finesse
  decor?: Decor
  /** Les terres, posées sur les mers : leurs côtes sont toujours celles de la carte du monde. */
  terres?: string
  /** Jusqu'où une correction se rapproche, et la place qu'elle laisse autour des lieux. */
  rapprochement?: { max: number; marge: number }
  lieux: Lieu[]
  /** Frontières contestées, en pointillé. */
  pointilles: string
  parCode: Map<string, Lieu>
  /** Le pays ou le territoire dessiné en ce point. */
  lieuEn: (point: Point) => Lieu | undefined
  /** Longitude et latitude d'un point. */
  geographie: (point: Point) => Point | undefined
  /** L'inverse : où se trouve un endroit sur la carte. */
  position: (endroit: Point) => Point | undefined
}

const codes = new Map(Object.entries(a3).map(([code, c]) => [c, code]))
const noms = new Map(PAYS.map((p) => [p.code, p.nom]))

/** Trouve la forme qui contient un point. Chaque île a son cadre : la Guyane n'étire pas celui de la France. */
function chercheur(formes: Forme[]) {
  const morceaux = formes.flatMap((forme) => {
    const { geometry: g } = forme
    return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((coordinates) => {
      const polygone: Polygon = { type: 'Polygon', coordinates }
      return { forme, polygone, cadre: geoBounds(polygone) }
    })
  })
  return ([lon, lat]: Point) =>
    morceaux.find(({ polygone, cadre: [[ouest, sud], [est, nord]] }) => {
      if (lat < sud || lat > nord) return false
      // Un cadre à cheval sur 180° a son bord ouest à droite de son bord est.
      const dedans = ouest <= est ? lon >= ouest && lon <= est : lon >= ouest || lon <= est
      return dedans && geoContains(polygone, [lon, lat])
    })?.forme
}
const chercheurs = new WeakMap<Fond, ReturnType<typeof chercheur>>()

export function construireScene(fond: Fond, projection: GeoProjection, largeur: number, hauteur: number, zone: Zone): Scene {
  const chemin = geoPath(projection).digits(2)
  const km = kmParPixel(projection)
  let chercher = chercheurs.get(fond)
  if (!chercher) chercheurs.set(fond, (chercher = chercheur(fond.pays)))

  const parForme = new Map<Forme, Lieu>()
  for (const forme of fond.pays) {
    const trace = chemin(forme)
    if (!trace) continue
    const code = codes.get(forme.properties.a3)
    const ancre = code ? ANCRES[code] : undefined
    parForme.set(forme, {
      a3: forme.properties.a3,
      nom: (code && noms.get(code)) ?? TERRITOIRES[forme.properties.a3] ?? '',
      ...(code ? { code } : {}),
      interroge: code !== undefined && (zone === 'monde' || continentDe(code) === zone),
      points: (ancre?.lieux ?? []).flatMap((l) => {
        const p = projection(l)
        return p && p[0] >= 0 && p[0] <= largeur && p[1] >= 0 && p[1] <= hauteur ? [p] : []
      }),
      epaisseur: (ancre?.epaisseur ?? 0) / km,
      taille: 2 * Math.sqrt(chemin.area(forme) / Math.PI),
      trace,
    })
  }
  const lieux = [...parForme.values()]
  const geographie = (point: Point) => projection.invert?.(point) ?? undefined
  return {
    largeur,
    hauteur,
    km,
    finesse: FINESSE_DU_MONDE,
    lieux,
    pointilles: chemin(fond.pointilles) ?? '',
    parCode: new Map(lieux.flatMap((l) => (l.code ? [[l.code, l]] : []))),
    geographie,
    position: (endroit) => projection(endroit) ?? undefined,
    lieuEn(point) {
      const position = geographie(point)
      const forme = position && chercher(position)
      return forme && parForme.get(forme)
    },
  }
}

/** Les dernières cartes dessinées : passer d'une question à l'autre ne les recalcule pas. */
const gardees = new Map<string, Scene>()

export function garder(nom: string, construire: () => Scene): Scene {
  let scene = gardees.get(nom)
  if (!scene) {
    scene = construire()
    if (gardees.size > 2) gardees.delete(gardees.keys().next().value!)
    gardees.set(nom, scene)
  }
  return scene
}

export function sceneDeZone(fond: Fond, zone: Zone, largeur: number, hauteur: number): Scene {
  return garder(`${zone} ${largeur}×${hauteur}`, () => {
    const projection = projectionDeZone(zone, largeur, hauteur, 8)
    if (zone !== 'monde') projection.clipExtent([[-4, -4], [largeur + 4, hauteur + 4]])
    return construireScene(fond, projection, largeur, hauteur, zone)
  })
}

/** Le début de l'identifiant d'une mer qu'on n'interroge pas. */
export const AUTRE_MER = 'mer:'

/** Pourquoi un lieu touché n'est pas une réponse possible. `position` : longitude et latitude du toucher. */
export function horsJeu({ a3, code, nom, interroge }: Lieu, position?: Point): string | undefined {
  if (interroge) return undefined
  const continent = code && continentDe(code)
  if (a3.startsWith(AUTRE_MER)) return `${majuscule(nom)} : ce n’est jamais la réponse dans ce jeu.`
  if (!continent) return `${nom} : jamais demandé dans ce jeu.`
  const zone = ZONES[continent].nom
  const region = code === 'FR' && position && regionDOutreMer(position)
  return region ? `${majuscule(region)} fait partie de la France, un pays de la zone ${zone}.` : `${nom} : c’est dans la zone ${zone}.`
}
