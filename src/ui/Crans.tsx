import type { Crans as Nombre } from '../moteur/suivi.ts'
import { type EtatFacette, Facettes } from './Facettes.tsx'

export const NOMS_DES_ETATS = ['Nouveau', 'En cours', 'Presque', 'Connu'] as const

interface Props {
  /** Nombre de crans obtenus, de 0 à 3. */
  crans: Nombre
  /** Le dernier cran vient d'être gagné : il ressort en turquoise. */
  gagne?: boolean
  /** Affiche le nom de l'état à côté des facettes. */
  nom?: boolean
}

export function Crans({ crans, gagne = false, nom = false }: Props) {
  const etats: EtatFacette[] = [1, 2, 3].map((n) =>
    n > crans ? 'avenir' : gagne && n === crans ? 'gagne' : 'acquis',
  )
  const titre = `${NOMS_DES_ETATS[crans]}, ${crans} cran${crans > 1 ? 's' : ''} sur 3`
  return (
    <span className="crans">
      <Facettes etats={etats} titre={nom ? undefined : titre} />
      {nom && NOMS_DES_ETATS[crans]}
    </span>
  )
}
