/** La carte de France : la métropole à sa place, l'outre-mer dans des cartouches, à une autre échelle. */
import { type GeoProjection, geoAzimuthalEqualArea, geoContains, geoPath } from 'd3-geo'
import { type LieuAPlacer, lieuDe, LIEUX, nomAvecNumero, type TypeEnFrance, typeDeLieu } from '../../donnees/lieux.ts'
import { type Cadre, dansLeCadre, rassembler, REPERE, separes } from './choix.ts'
import type { FormesDeFrance } from './formes-de-france.ts'
import { kmParPixel } from './projections.ts'
import type { Lieu, Point, Scene } from './scene.ts'
import { aLEcran, type Vue, VUE_ENTIERE, zoomerSur } from './viser.ts'

/** Un morceau de carte, avec sa propre échelle. */
interface Partie {
  /** Ce qu'on écrit dessus : où il se trouve, sans donner la réponse. */
  nom: string
  /** Coin haut gauche, largeur et hauteur, en pixels. */
  x: number
  y: number
  largeur: number
  hauteur: number
  /** Ce qui doit tenir dedans : ouest, sud, est, nord. */
  bornes: [number, number, number, number]
}

interface Territoire {
  nom: string
  bornes: Partie['bornes']
  /** Tout ce qu'on y place. */
  codes: readonly string[]
  /** Part de la rangée. */
  part: number
}

const METROPOLE: Partie['bornes'] = [-5.2, 41.3, 9.6, 51.1]

/**
 * La Guadeloupe et la Martinique gardent leurs places l'une par rapport à l'autre, avec la Dominique entre les deux.
 * Mayotte et La Réunion sont à 1 400 km : chacune a son cartouche.
 */
const OUTRE_MER: readonly Territoire[] = [
  { nom: 'Antilles', bornes: [-61.95, 14.3, -60.7, 16.6], codes: ['R01', 'R02', 'D971', 'D972', 'V97105', 'V97209'], part: 0.18 },
  { nom: 'Amérique du Sud', bornes: [-54.9, 2, -51.3, 5.9], codes: ['R03', 'D973', 'V97302', 'Fmaroni', 'Foyapock'], part: 0.32 },
  { nom: 'Océan Indien', bornes: [44.95, -13.05, 45.35, -12.6], codes: ['R06', 'D976', 'V97611'], part: 0.25 },
  { nom: 'Océan Indien', bornes: [55.15, -21.45, 55.9, -20.8], codes: ['R04', 'D974', 'V97411'], part: 0.25 },
]

const VIDE = 6
/** Place du nom, en haut d'un cartouche. */
const LIGNE = 18

/** Une carte en hauteur a ses cartouches en bas. Une carte en largeur les a à gauche, deux par deux. */
function placer(largeur: number, hauteur: number, outreMer: boolean): { metropole: Partie; cartouches: Partie[] } {
  if (!outreMer) return { metropole: { nom: '', bornes: METROPOLE, x: 0, y: 0, largeur, hauteur }, cartouches: [] }
  const enLargeur = largeur > hauteur * 1.2
  const cote = Math.max(58, Math.min(enLargeur ? 0.17 * largeur : Infinity, enLargeur ? (hauteur - 3 * VIDE) / 2 : 0.24 * hauteur, 150))
  const rangee = largeur - VIDE * (OUTRE_MER.length + 1)
  let x = VIDE
  const cartouches = OUTRE_MER.map(({ nom, bornes, part }, i): Partie => {
    if (enLargeur) {
      const [colonne, rang] = [i % 2, Math.floor(i / 2)]
      return { nom, bornes, x: VIDE + colonne * (cote * 1.15 + VIDE), y: hauteur - (2 - rang) * (cote + VIDE), largeur: cote * 1.15, hauteur: cote }
    }
    const place = { nom, bornes, x, y: hauteur - cote - VIDE, largeur: rangee * part, hauteur: cote }
    x += place.largeur + VIDE
    return place
  })
  const gauche = enLargeur ? 2 * (cote * 1.15 + VIDE) : 0
  const bas = enLargeur ? 0 : cote + VIDE
  return { metropole: { nom: '', bornes: METROPOLE, x: gauche, y: 0, largeur: largeur - gauche, hauteur: hauteur - bas }, cartouches }
}

/** Avec les quatre lettres, la métropole laisse la place du repère posé sur le Nord, ou sur la pointe du Finistère. */
const MARGES = { cotes: REPERE.largeur / 2 - 4, haut: REPERE.hauteur - 6 }

function projeter({ bornes: [ouest, sud, est, nord], x, y, largeur, hauteur, nom }: Partie, lettres: boolean): GeoProjection {
  const haut = nom ? LIGNE : lettres ? MARGES.haut : 8
  const cotes = !nom && lettres ? MARGES.cotes : 6
  const coins = [ouest, (ouest + est) / 2, est].flatMap((lon) => [[lon, sud], [lon, nord]] as Point[])
  return geoAzimuthalEqualArea()
    .rotate([-(ouest + est) / 2, -(sud + nord) / 2])
    .fitExtent([[x + cotes, y + haut], [x + largeur - cotes, y + hauteur - 6]], { type: 'MultiPoint', coordinates: coins })
}

const dansLaPartie = ({ x, y, largeur, hauteur }: Partie, [px, py]: Point) => px >= x && px <= x + largeur && py >= y && py <= y + hauteur

interface Morceau {
  partie: Partie
  projection: GeoProjection
}

/** Les morceaux de la carte : la métropole d'abord, puis l'outre-mer dans l'ordre, s'il y a quelque chose à y placer. */
function morceauxDe(type: TypeEnFrance, largeur: number, hauteur: number, lettres: boolean): [Morceau, ...Morceau[]] {
  const { metropole, cartouches } = placer(largeur, hauteur, LIEUX[type].some((l) => morceauDe(l.code) > 0))
  const morceau = (partie: Partie): Morceau => ({ partie, projection: projeter(partie, lettres) })
  return [morceau(metropole), ...cartouches.map(morceau)]
}

/** Le rang du morceau où un lieu est dessiné. */
export const morceauDe = (code: string): number => OUTRE_MER.findIndex(({ codes }) => codes.includes(code)) + 1

const positionDe = ({ code, lieu }: LieuAPlacer, morceaux: readonly Morceau[]): Point => morceaux[morceauDe(code)]!.projection(lieu)!

/** Sans cartouche, la carte se rapproche des quatre lettres, mais on voit toujours au moins cette largeur, en kilomètres. */
export const TERRAIN_EN_FRANCE = 600

/** Vrai si les quatre lettres se touchent sans se gêner, sur un petit téléphone droit ou couché. */
const CADRES: readonly Cadre[] = [[288, 280], [340, 200]]
export const bienEcartesEnFrance = (codes: readonly string[]): boolean =>
  CADRES.every(([largeur, hauteur]) => {
    const morceaux = morceauxDe(typeDeLieu(codes[0]!) as TypeEnFrance, largeur, hauteur, true)
    const points = codes.map((c) => positionDe(lieuDe(c)!, morceaux))
    const vue = morceaux.length > 1 ? VUE_ENTIERE : rassembler(points, kmParPixel(morceaux[0].projection), largeur, hauteur, TERRAIN_EN_FRANCE)
    const places = points.map((p) => aLEcran(vue, p))
    return separes(places) && places.every((p) => dansLeCadre(p, largeur))
  })

/** Range les lieux de gauche à droite : les lettres se lisent dans l'ordre. */
export function deGaucheADroiteEnFrance(codes: readonly string[]): string[] {
  const morceaux = morceauxDe(typeDeLieu(codes[0]!) as TypeEnFrance, ...CADRES[0]!, true)
  const x = (code: string) => positionDe(lieuDe(code)!, morceaux)[0]
  return [...codes].sort((a, b) => x(a) - x(b))
}

/** La carte entière, avec chaque région ou chaque département à toucher. `lettres` : garde la place des quatre repères. */
export function sceneDeFrance(formes: FormesDeFrance, type: TypeEnFrance, largeur: number, hauteur: number, lettres = false): Scene {
  const morceaux = morceauxDe(type, largeur, hauteur, lettres)
  const [metropole, ...cartouches] = morceaux
  const chemins = morceaux.map(({ projection }) => geoPath(projection).digits(2))
  const km = kmParPixel(metropole.projection)

  const surfaces = type === 'villes' || type === 'fleuves' ? undefined : formes[type]
  const lieux = LIEUX[type].map((l): Lieu => {
    const rang = morceauDe(l.code)
    const { projection } = morceaux[rang]!
    const base = { a3: l.code, code: l.code, nom: nomAvecNumero(l), interroge: true, points: [positionDe(l, morceaux)], epaisseur: l.epaisseur / kmParPixel(projection), taille: 0, trace: '' }
    const forme = surfaces?.get(l.code)
    if (forme) return { ...base, taille: 2 * Math.sqrt(chemins[rang]!.area(forme) / Math.PI), trace: chemins[rang]!(forme) ?? '' }
    const cours = formes.fleuves.get(l.code)
    if (!cours) return base
    return { ...base, trace: chemins[rang]!(cours) ?? '', ligne: cours.coordinates.map((p) => projection(p as Point)!), cadre: chemins[rang]!.bounds(cours) as [Point, Point] }
  })
  const parCode = new Map(lieux.map((l) => [l.code!, l]))
  const boites = lieux.flatMap((lieu) => {
    const forme = surfaces?.get(lieu.a3)
    const rang = morceauDe(lieu.a3)
    return forme ? [{ lieu, rang, forme, cadre: chemins[rang]!.bounds(forme) }] : []
  })
  const toutesLesRegions = () => [...formes.regions].map(([code, forme]) => chemins[morceaux.length > 1 ? morceauDe(code) : morceauDe(code) ? -1 : 0]?.(forme) ?? '').join('')

  /** Les cartouches sont posés sur la carte : ils passent d'abord. */
  const rangDuPoint = (point: Point) => cartouches.findIndex(({ partie }) => dansLaPartie(partie, point)) + 1
  const geographie = (point: Point) => morceaux[rangDuPoint(point)]!.projection.invert?.(point) ?? undefined
  /** Ce qui sort d'un morceau de carte n'y est pas dessiné. */
  const decor = ({ partie: { x, y, largeur: l, hauteur: h }, projection }: Morceau, marge = 0) => {
    projection.clipExtent([[x - marge, y - marge], [x + l + marge, y + h + marge]])
    const chemin = geoPath(projection).digits(1)
    const trace = { voisins: chemin(formes.voisins) ?? '', frontieres: chemin(formes.frontieres) ?? '' }
    projection.clipExtent(null)
    return trace
  }

  return {
    largeur,
    hauteur,
    km,
    finesse: { loin: 4, pres: 0.4, min: 0.1 },
    lieux,
    pointilles: '',
    decor: {
      ...decor({ ...metropole, partie: { ...metropole.partie, x: 0, y: 0, largeur, hauteur } }, 40),
      // De quoi combler l'espace entre deux cartes qui ne suivent pas exactement la même frontière.
      raccord: 6 / km,
      ...(type === 'regions' || type === 'departements' ? {} : { socle: toutesLesRegions() }),
      ...(type === 'departements' ? { regions: toutesLesRegions() } : {}),
      cartouches: cartouches.map((c) => ({ ...c.partie, voisins: decor(c).voisins })),
    },
    parCode,
    geographie,
    position: (endroit) => {
      const places = morceaux.map(({ projection }) => projection(endroit))
      const rang = cartouches.findIndex(({ partie }, i) => places[i + 1] && dansLaPartie(partie, places[i + 1]!)) + 1
      return places[rang] ?? undefined
    },
    lieuEn(point) {
      const rang = rangDuPoint(point)
      const endroit = geographie(point)
      if (!endroit) return undefined
      return boites.find(({ rang: r, forme, cadre: [[x0, y0], [x1, y1]] }) => r === rang && point[0] >= x0 && point[0] <= x1 && point[1] >= y0 && point[1] <= y1 && geoContains(forme, endroit))?.lieu
    },
  }
}

/** Jusqu'où une correction se rapproche : on doit encore reconnaître les côtes ou les régions autour. */
const RAPPROCHEMENT = { max: 3.2, marge: 1.8 }

/** La vue qui montre ces lieux d'assez près. Avec l'outre-mer, c'est la carte entière. */
export function cadrer(scene: Scene, lieux: readonly Lieu[]): Vue {
  if (lieux.some((l) => morceauDe(l.a3) > 0)) return VUE_ENTIERE
  const { max, marge } = scene.rapprochement ?? RAPPROCHEMENT
  const coins = lieux.flatMap((l) => l.cadre ?? l.points.flatMap(([x, y]): Point[] => [[x - l.taille / 2, y - l.taille / 2], [x + l.taille / 2, y + l.taille / 2]]))
  const [xs, ys] = [coins.map(([x]) => x), coins.map(([, y]) => y)]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = Math.min(max, scene.largeur / (marge * Math.max(1, x1 - x0)), scene.hauteur / (marge * Math.max(1, y1 - y0)))
  return k <= 1.3 ? VUE_ENTIERE : zoomerSur(scene, VUE_ENTIERE, [(x0 + x1) / 2, (y0 + y1) / 2], k)
}
