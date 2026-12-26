/**
 * Décide ce que fait un toucher sur la carte : choisir un pays, zoomer, ou rien.
 *
 * Un doigt cache environ 44 pixels. Quand un petit pays se trouve dessous, on zoome d'abord :
 * le joueur choisit ensuite sur une carte plus grande, au lieu de tomber sur le voisin.
 */
import type { Lieu, Point, Scene } from './scene.ts'

/** Position de la carte : un point de la carte sans zoom s'affiche en `k * point + (x, y)`. */
export interface Vue {
  k: number
  x: number
  y: number
}

export const VUE_ENTIERE: Vue = { k: 1, x: 0, y: 0 }

export type Visee = { type: 'choisir'; lieu: Lieu } | { type: 'zoomer'; vue: Vue } | { type: 'rien' }

export type Pointeur = 'doigt' | 'souris'

const REGLAGES: Record<Pointeur, { portee: number; ecart: number; petit: number }> = {
  /** `portee` : rayon d'un toucher. `ecart` : imprécision habituelle. `petit` : épaisseur en dessous de laquelle un pays se rate. */
  doigt: { portee: 22, ecart: 9, petit: 24 },
  souris: { portee: 9, ecart: 3, petit: 9 },
}

/** Un zoom automatique ne dépasse pas ce rapport : au-delà, on ne sait plus où on est. */
const RAPPORT_MAX = 8

export const zoomMaximal = (scene: Scene): number => Math.max(1, scene.km / scene.finesse.min)

const surLaCarte = ({ k, x, y }: Vue, [px, py]: Point): Point => [(px - x) / k, (py - y) / k]
export const aLEcran = ({ k, x, y }: Vue, [px, py]: Point): Point => [px * k + x, py * k + y]

/** Agrandit autour d'un point de l'écran, qui passe au centre. La carte remplit toujours le cadre. */
export function zoomerSur(scene: Scene, vue: Vue, point: Point, rapport: number): Vue {
  const { largeur, hauteur } = scene
  const k = Math.min(zoomMaximal(scene), Math.max(1, vue.k * rapport))
  const [x, y] = surLaCarte(vue, point)
  const borner = (decalage: number, taille: number) => Math.min(0, Math.max(taille * (1 - k), decalage))
  return { k, x: borner(largeur / 2 - x * k, largeur), y: borner(hauteur / 2 - y * k, hauteur) }
}

/** La même vue quand le cadre change de taille : même endroit au centre, même échelle. */
export function reporter(ancienne: Scene, vue: Vue, nouvelle: Scene): Vue {
  if (vue.k <= 1) return VUE_ENTIERE
  const endroit = ancienne.geographie(surLaCarte(vue, [ancienne.largeur / 2, ancienne.hauteur / 2]))
  const centre = endroit && nouvelle.position(endroit)
  return centre ? zoomerSur(nouvelle, VUE_ENTIERE, centre, (vue.k * nouvelle.km) / ancienne.km) : VUE_ENTIERE
}

const autour = ([x, y]: Point, rayon: number): Point[] =>
  Array.from({ length: 8 }, (_, i) => [x + rayon * Math.cos((i * Math.PI) / 4), y + rayon * Math.sin((i * Math.PI) / 4)])

/** Distance entre un point et une ligne brisée. */
function loinDe([x, y]: Point, ligne: readonly Point[]): number {
  let min = Infinity
  for (let i = 1; i < ligne.length; i++) {
    const [[ax, ay], [bx, by]] = [ligne[i - 1]!, ligne[i]!]
    const [dx, dy] = [bx - ax, by - ay]
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    min = Math.min(min, Math.hypot(ax + t * dx - x, ay + t * dy - y))
  }
  return min
}

export function viser(scene: Scene, vue: Vue, point: Point, pointeur: Pointeur): Visee {
  const { portee, ecart, petit } = REGLAGES[pointeur]
  const sous = (p: Point) => scene.lieuEn(surLaCarte(vue, p))
  const estPetit = (l: Lieu) => l.interroge && l.epaisseur * vue.k < petit
  /** Distance entre le doigt et un pays : zéro s'il est touché en son repère. */
  const distance = (l: Lieu) =>
    l.ligne ? loinDe(surLaCarte(vue, point), l.ligne) * vue.k : Math.min(
      ...l.points.map((p) => {
        const [x, y] = aLEcran(vue, p)
        return Math.max(0, Math.hypot(x - point[0], y - point[1]) - (l.epaisseur * vue.k) / 2)
      }),
    )

  const centre = sous(point)
  const bord = autour(point, ecart).map(sous)
  // En plein dans un grand pays : seul un petit pays tout proche peut encore faire hésiter.
  const enPlein = centre !== undefined && bord.every((l) => l === centre)
  const rayon = enPlein ? portee / 2 : portee
  // Un pays long et mince, comme le Chili, est petit même loin de son repère.
  const touches = new Set(enPlein ? [] : [centre, ...bord])
  const proches = scene.lieux.filter((l) => estPetit(l) && (touches.has(l) || (distance(l) < rayon && !(enPlein && l === centre))))
  const km = scene.km / vue.k
  const { loin, pres } = scene.finesse
  const max = vue.k >= zoomMaximal(scene) * 0.99

  if (proches.length > 0) {
    const seul = proches.length === 1 && (!centre || centre === proches[0])
    if (!max && (km > loin || (km > pres && !seul))) {
      const plusMince = Math.min(...proches.map((l) => l.epaisseur * scene.km))
      const cible = Math.max((4 / 7) * pres, plusMince / (petit * 1.6))
      return { type: 'zoomer', vue: zoomerSur(scene, vue, point, Math.min(RAPPORT_MAX, Math.max(2, km / cible))) }
    }
    const lieu = proches.sort((a, b) => distance(a) - distance(b))[0]!
    // Sous le doigt, un grand pays l'emporte sur un petit voisin qu'on a seulement frôlé.
    return { type: 'choisir', lieu: centre && centre !== lieu && !estPetit(centre) && distance(lieu) > portee / 2 ? centre : lieu }
  }
  if (centre) return { type: 'choisir', lieu: centre }
  // En mer, près d'une côte : le pays le plus proche.
  const cote = [...bord, ...autour(point, (portee + ecart) / 2).map(sous), ...autour(point, portee).map(sous)].find((l) => l !== undefined)
  if (cote) return { type: 'choisir', lieu: cote }
  return { type: 'rien' }
}
