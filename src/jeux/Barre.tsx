import { type EtatFacette, Facettes } from '../ui/Facettes.tsx'
import { Icone } from '../ui/Icone.tsx'

interface Props {
  etats: EtatFacette[]
  surQuitter: () => void
}

/** Haut d'un écran de jeu : quitter, et où on en est. */
export function Barre({ etats, surQuitter }: Props) {
  const faites = etats.filter((e) => e === 'juste' || e === 'faux').length
  return (
    <header className="barre">
      <button type="button" className="bouton-rond" aria-label="Quitter la partie" onClick={surQuitter}>
        <Icone nom="fermer" />
      </button>
      <div className="avancee">
        <Facettes etats={etats} titre={`${faites} questions faites sur ${etats.length}`} />
      </div>
    </header>
  )
}
