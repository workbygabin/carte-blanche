import type { Seance } from '../moteur/seance.ts'
import { type EtatFacette, Facettes } from '../ui/Facettes.tsx'
import { Icone } from '../ui/Icone.tsx'

interface Props {
  seance: Seance
  surQuitter: () => void
}

/** Haut d'un écran de jeu : quitter, et où on en est. */
export function Barre({ seance: { partie, questions }, surQuitter }: Props) {
  const faites = partie.reponses.length
  const etats = questions.map((_, i): EtatFacette => partie.reponses[i]?.resultat ?? (i === faites ? 'encours' : 'avenir'))
  return (
    <header className="barre">
      <button type="button" className="bouton-rond" aria-label="Quitter la partie" onClick={surQuitter}>
        <Icone nom="fermer" />
      </button>
      <div className="avancee">
        <Facettes etats={etats} titre={`${faites} sur ${questions.length}`} />
      </div>
    </header>
  )
}
