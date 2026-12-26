/**
 * Les points qui montrent les petits pays.
 *
 * Un point affiché le reste : zoomer en ajoute, sans jamais en retirer. Sinon, celui qu'on allait toucher
 * disparaît au moment où la carte s'agrandit.
 */
import type { Lieu, Point, Scene } from './scene.ts'

export interface Repere {
  lieu: Lieu
  point: Point
}

/** Rayon d'un point à l'écran : discret sur un monde entier dans un téléphone, plus gros de près. */
export const rayonDesPoints = (scene: Scene, k: number): number => Math.min(4, Math.max(2, (110 * k) / scene.km))

/** Vide minimal entre deux points. */
const VIDE = 3

const reperes = new WeakMap<Scene, Repere[]>()

/** Les petits pays de la carte, du plus grand au plus petit. La liste dépend de la carte entière, pas du zoom. */
function reperesDe(scene: Scene): Repere[] {
  let liste = reperes.get(scene)
  if (!liste) {
    // 2 pixels sur un monde entier dans un téléphone, où l'Europe serait couverte de points. 8 sur un continent.
    const seuil = 3 * rayonDesPoints(scene, 1) - 4
    liste = scene.lieux
      .filter((l) => l.interroge && !l.ligne && l.taille < seuil)
      .sort((a, b) => b.taille - a.taille)
      .flatMap((lieu) => lieu.points.map((point) => ({ lieu, point })))
    reperes.set(scene, liste)
  }
  return liste
}

/** Les points à afficher à ce zoom. Un point trop proche d'un pays plus grand attend que la carte les sépare. */
export function pointsDe(scene: Scene, k: number): Repere[] {
  const ecart = (2 * rayonDesPoints(scene, k) + VIDE) / k
  return reperesDe(scene).filter(({ point: [x, y] }, i, tous) => tous.slice(0, i).every(({ point }) => Math.hypot(point[0] - x, point[1] - y) >= ecart))
}

/** Un pays choisi se voit toujours : trop fin pour que sa couleur suffise, il prend un gros point. */
export const rayonDuChoix = (lieu: Lieu, k: number): number | undefined => (!lieu.ligne && lieu.epaisseur * k < 6 ? 8 : undefined)
