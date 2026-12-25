import { geoContains, geoPath } from 'd3-geo'
import { ANCRES } from '../../donnees/ancres.ts'
import a3 from './codes.ts'
import type { Fond, Forme } from './lire.ts'
import { partiePrincipale, projectionAutour } from './projections.ts'

export interface PaysNomme {
  code: string
  nom: string
}

/** Un pays et son nom, sur la carte. */
interface Place {
  forme: Forme
  /** Entouré d'un cercle, pour qu'on le trouve. */
  petit: boolean
  /** Trop petit pour se voir : un point marque l'endroit. */
  minuscule: boolean
  x: number
  y: number
  /** Milieu du nom. */
  milieu: number
  /** Lignes possibles pour écrire le nom, puis celle qui est choisie. */
  dessus: number
  dessous: number
  ligne: number
}

/** Largeur moyenne d'une lettre du nom, un peu surestimée. */
const LARGEUR_DE_LETTRE = 9
/** Le milieu des lettres est un peu au-dessus de leur ligne d'écriture. */
const DEMI_LETTRE = 5

/** Où placer un pays et son nom dans un cadre. `montre` : le pays montré à tort, placé aussi s'il n'est pas trop loin. */
export function situerSurLaCarte(fond: Fond, { code, nom }: PaysNomme, montre: PaysNomme | undefined, largeur: number, hauteur: number) {
  const formeDe = (c: string) => fond.parCode.get(a3[c] ?? '')
  const principale = formeDe(code)
  if (!principale) return undefined
  const { projection, avecAutre } = projectionAutour(code, principale, largeur, hauteur, montre?.code)
  projection.clipExtent([[-3, -3], [largeur + 3, hauteur + 3]])
  const chemin = geoPath(projection)

  const placer = ({ code: c, nom }: PaysNomme): Place => {
    const forme = formeDe(c)!
    const [[x0, y0], [x1, y1]] = chemin.bounds(partiePrincipale(forme))
    const taille = Math.max(x1 - x0, y1 - y0)
    const petit = taille < 26
    const [x, y] = petit ? projection(ANCRES[c]!.lieux[0]!)! : [(x0 + x1) / 2, (y0 + y1) / 2]
    const [haut, bas] = petit ? [y - 20, y + 20] : [y0, y1]
    // Un nom long près du bord se décale pour rester entier.
    const demi = Math.min(largeur / 2, (nom.length * LARGEUR_DE_LETTRE) / 2 + 6)
    const milieu = Math.min(largeur - demi, Math.max(demi, x))
    const [dessus, dessous] = [Math.max(22, haut - 8), Math.min(hauteur - 10, bas + 20)]
    return { forme, petit, minuscule: taille < 6, x, y, milieu, dessus, dessous, ligne: dessous }
  }
  const cible = placer({ code, nom })
  const autre = avecAutre && montre ? placer(montre) : undefined

  // Deux noms : chacun du côté opposé à l'autre pays, sauf si c'est encore chez lui. La Corée du Nord est
  // plus au nord que le milieu de la Chine, mais au-dessus d'elle, c'est toujours la Chine.
  if (autre) {
    const chezLAutre = (p: Place, ligne: number) => geoContains((p === cible ? autre : cible).forme, projection.invert!([p.milieu, ligne - DEMI_LETTRE])!)
    const nord = autre.y <= cible.y ? autre : cible
    for (const p of [cible, autre]) {
      const lignes = p === nord ? [p.dessus, p.dessous] : [p.dessous, p.dessus]
      p.ligne = lignes.find((ligne) => !chezLAutre(p, ligne)) ?? lignes[0]!
    }
  }
  return { projection, cible, autre }
}
