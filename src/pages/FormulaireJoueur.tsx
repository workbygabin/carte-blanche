import { type FormEvent, useId, useState } from 'react'
import { useSite } from '../etat.tsx'
import { jouer } from '../ui/sons.ts'

interface Props {
  question: string
  bouton: string
  surFait: () => void
}

/** Crée un joueur sur cet appareil. */
export function FormulaireJoueur({ question, bouton, surFait }: Props) {
  const { stockage } = useSite()
  const [pseudo, setPseudo] = useState('')
  const [erreur, setErreur] = useState<string>()
  const id = useId()

  const creer = (e: FormEvent) => {
    e.preventDefault()
    const refus = stockage.creerJoueur(pseudo)
    setErreur(refus)
    jouer(refus ? 'refus' : 'bienvenue')
    if (refus) return
    setPseudo('')
    surFait()
  }

  return (
    <form className="nouveau-joueur" onSubmit={creer} autoComplete="off">
      <label htmlFor={id}>{question}</label>
      <input
        id={id}
        className="champ"
        value={pseudo}
        onChange={(e) => setPseudo(e.target.value)}
        maxLength={20}
        placeholder="Pseudo"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        aria-describedby={`${id}-aide`}
        aria-invalid={erreur ? true : undefined}
      />
      <button type="submit" className="bouton">
        {bouton}
      </button>
      <p id={`${id}-aide`} className={erreur ? 'aide aide--alerte' : 'aide'} role="status">
        {erreur ?? 'Pas besoin de ton vrai nom.'}
      </p>
    </form>
  )
}
