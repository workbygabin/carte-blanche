import type { Crans as Nombre } from '../moteur/suivi.ts'
import { type EtatFacette, Facettes } from './Facettes.tsx'

/** Les quatre stades d'apprentissage, les mêmes partout. */
export const NOMS_DES_ETATS = ['Inconnu', 'Découvert', 'Appris', 'Révisé'] as const
export const ETATS_AU_PLURIEL = ['Inconnus', 'Découverts', 'Appris', 'Révisés'] as const

interface Props {
  /** Nombre de crans obtenus, de 0 à 3. */
  crans: Nombre
  /** Affiche le nom de l'état à côté des facettes. */
  nom?: boolean
}

/** Des facettes à la couleur de l'état, la même que dans les barres de la page Stats. */
export function Crans({ crans, nom = false }: Props) {
  const etats: EtatFacette[] = [1, 2, 3].map((n) => (n > crans ? 'avenir' : 'acquis'))
  const titre = `${NOMS_DES_ETATS[crans]}, ${crans} cran${crans > 1 ? 's' : ''} sur 3`
  return (
    <span className={`crans crans--${crans}`}>
      <Facettes etats={etats} titre={nom ? undefined : titre} />
      {nom && NOMS_DES_ETATS[crans]}
    </span>
  )
}
