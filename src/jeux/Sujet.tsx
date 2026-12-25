import { Contour } from '../carte/Contour.tsx'
import { Drapeau } from '../ui/Drapeau.tsx'
import type { Jeu } from './jeux.ts'

/** Les jeux où l'on part d'une image. */
export const enImage = (jeu: Jeu) => jeu === 'drapeau' || jeu === 'silhouette'

/** L'image à reconnaître. */
export function Sujet({ jeu, code }: { jeu: Jeu; code: string }) {
  if (jeu === 'drapeau') return <Drapeau code={code} texte="Drapeau à trouver" />
  if (jeu === 'silhouette') return <Contour code={code} texte="Forme du pays à trouver" />
  return null
}
