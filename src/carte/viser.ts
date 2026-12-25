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

/** Au-delà de cette échelle, en kilomètres par pixel, un petit pays demande toujours un zoom. */
const LOIN = 12
/** En dessous, deux repères voisins sont assez écartés pour choisir directement. */
const PRES = 3.5
/** Un zoom automatique ne dépasse pas ce rapport : au-delà, on ne sait plus où on est. */
const RAPPORT_MAX = 8
/** Échelle la plus fine de la carte. */
const KM_MIN = 0.7

export const zoomMaximal = (scene: Scene): number => Math.max(1, scene.km / KM_MIN)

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

export function viser(scene: Scene, vue: Vue, point: Point, pointeur: Pointeur): Visee {
  const { portee, ecart, petit } = REGLAGES[pointeur]
  const sous = (p: Point) => scene.lieuEn(surLaCarte(vue, p))
  const estPetit = (l: Lieu) => l.interroge && l.epaisseur * vue.k < petit
  /** Distance entre le doigt et un pays : zéro s'il est touché en son repère. */
  const distance = (l: Lieu) =>
    Math.min(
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
  const max = vue.k >= zoomMaximal(scene) * 0.99

  if (proches.length > 0) {
    const seul = proches.length === 1 && (!centre || centre === proches[0])
    if (!max && (km > LOIN || (km > PRES && !seul))) {
      const plusMince = Math.min(...proches.map((l) => l.epaisseur * scene.km))
      const cible = Math.max(2, plusMince / (petit * 1.6))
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

/** Épaisseur à l'écran en dessous de laquelle un pays ne se voit pas, et rayon du signe qui le montre. */
const SIGNES = {
  rond: { epaisseur: 6, rayon: 5.5 },
  /** Sur un monde entier dans un téléphone, des ronds cacheraient la carte. */
  point: { epaisseur: 1.5, rayon: 2 },
}
const LOIN_DE_TOUT = 45
/** Un pays plus fin que cela, en kilomètres, se confond avec les îles voisines même une fois agrandi : il garde un cercle… */
const TRES_PETIT = 60
/** … tant qu'il n'a pas cette épaisseur à l'écran. */
const BIEN_VISIBLE = 14

interface Signe {
  signe: keyof typeof SIGNES | 'cercle'
  rayon: number
}

function signeDe(scene: Scene, { epaisseur }: Lieu, k: number): Signe | undefined {
  const signe = scene.km / k > LOIN_DE_TOUT ? 'point' : 'rond'
  if (epaisseur * k < SIGNES[signe].epaisseur) return { signe, rayon: SIGNES[signe].rayon }
  if (epaisseur * scene.km < TRES_PETIT && epaisseur * k < BIEN_VISIBLE) return { signe: 'cercle', rayon: (epaisseur * k) / 2 + 5 }
  return undefined
}

/** Un pays choisi se voit toujours : par un gros point s'il est minuscule, sinon comme avant. */
export const signeDuChoix = (scene: Scene, lieu: Lieu, k: number): Signe | undefined =>
  lieu.epaisseur * k < SIGNES.rond.epaisseur ? { signe: 'rond', rayon: 8 } : signeDe(scene, lieu, k)

export interface Pastille extends Signe {
  lieu: Lieu
  point: Point
}

/** Les signes qui montrent les plus petits pays. Ceux qui se chevauchent attendent le zoom suivant. */
export function pastilles(scene: Scene, k: number): Pastille[] {
  const posees: Pastille[] = []
  for (const lieu of scene.lieux) {
    const signe = lieu.interroge && signeDe(scene, lieu, k)
    if (!signe) continue
    for (const point of lieu.points) {
      const libre = posees.every((p) => Math.hypot(p.point[0] - point[0], p.point[1] - point[1]) * k >= p.rayon + signe.rayon + 3)
      if (libre) posees.push({ lieu, point, ...signe })
    }
  }
  return posees
}
