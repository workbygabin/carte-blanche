import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { Crans } from '../ui/Crans.tsx'
import type { EtatFacette } from '../ui/Facettes.tsx'
import { Barre } from './Barre.tsx'

interface Props {
  etats: EtatFacette[]
  question: string
  /** Drapeau, ou nom du pays pour les capitales. */
  sujet: ReactNode
  crans: 0 | 1 | 2 | 3
  /** Ce qu'il faut écrire : « Nom du pays », « Capitale »… */
  attendu: string
  surReponse: (saisie: string) => void
  surPasser: () => void
  surQuitter: () => void
}

export function QuestionEcrite({ etats, question, sujet, crans, attendu, surReponse, surPasser, surQuitter }: Props) {
  const [saisie, setSaisie] = useState('')
  const champ = useId()
  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    if (saisie.trim()) surReponse(saisie)
  }
  return (
    <div className="ecran">
      <main className="jeu ecrite">
        <Barre etats={etats} surQuitter={surQuitter} />
        <form onSubmit={envoyer} autoComplete="off">
          <div className="sujet">
            {sujet}
            <div>
              <h1>
                <label htmlFor={champ}>{question}</label>
              </h1>
              <Crans crans={crans} nom />
            </div>
          </div>
          <input
            id={champ}
            className="champ"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder={attendu}
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
          />
          <button type="submit" className="bouton">
            Valider
          </button>
          <button type="button" className="lien" onClick={surPasser}>
            Je ne sais pas
          </button>
          <p className="astuce">Touche Entrée pour valider</p>
        </form>
      </main>
    </div>
  )
}
