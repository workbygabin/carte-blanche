import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { corriger, corrigerDrapeau, type Verdict } from '../reponses/corriger.ts'
import { normaliser } from '../reponses/ecriture.ts'
import { Icone } from '../ui/Icone.tsx'
import { jouer } from '../ui/sons.ts'
import { Intitule, type PropsQuestion, Suite } from './Intitule.tsx'
import { enImage, Sujet } from './Sujet.tsx'

/**
 * Réponse tapée au clavier. Le champ reste le même d'une question écrite à la suivante :
 * le clavier du téléphone ne se ferme pas entre deux.
 */
export function QuestionEcrite({ surReponse, ...props }: PropsQuestion & { surReponse: (verdict: Verdict) => void }) {
  const { enonce, rang, pret, reussite } = props
  const { jeu, cible, cherche, indice } = enonce
  const [saisie, setSaisie] = useState('')
  const [aide, setAide] = useState<string>()
  /** Le premier essai, presque juste. Le valider encore, par un double toucher, ne compte pas comme le second. */
  const [premier, setPremier] = useState<string>()
  const champ = useRef<HTMLInputElement>(null)
  const id = useId()

  const [rangAffiche, setRangAffiche] = useState(rang)
  if (rang !== rangAffiche) {
    setRangAffiche(rang)
    setSaisie('')
    setAide(undefined)
    setPremier(undefined)
  }
  useEffect(() => {
    champ.current?.focus({ preventScroll: true })
  }, [rang])

  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    if (reussite) return pret ? reussite.continuer() : undefined
    const verdict = jeu === 'drapeau' ? corrigerDrapeau(saisie, cible.code) : corriger(saisie, { nature: cherche === 'capitale' ? 'capitale' : 'pays', code: cible.code })
    if (verdict.type === 'vide') return
    if (verdict.type === 'preciser' || verdict.type === 'presque') jouer('presque')
    if (verdict.type === 'preciser') setAide(verdict.message)
    else if (verdict.type === 'presque' && (premier === undefined || premier === normaliser(saisie))) {
      setPremier(normaliser(saisie))
      setAide(premier === undefined ? 'Tu y es presque ! Vérifie l’orthographe.' : 'C’est presque ça ! Change le mot, ou touche « Je ne sais pas ».')
    } else {
      setAide(undefined)
      surReponse(verdict)
    }
  }

  return (
    <form className="question question--ecrite" onSubmit={envoyer} autoComplete="off">
      <div className={enImage(jeu) ? 'sujet sujet--image' : 'sujet'}>
        <Sujet jeu={jeu} code={cible.code} />
        <Intitule {...props} champ={id} />
      </div>
      <div className={reussite ? 'saisie saisie--juste' : 'saisie'}>
        <input
          id={id}
          ref={champ}
          className="champ"
          // Après une bonne réponse, les accents et les majuscules se corrigent tout seuls.
          value={reussite ? reussite.nom : saisie}
          onChange={(e) => reussite || setSaisie(e.target.value)}
          placeholder={cherche === 'capitale' ? 'Nom de la ville' : 'Nom du pays'}
          // Sans ce nom, Safari propose de remplir le champ avec une fiche de contact.
          name="search"
          autoComplete="off"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          // Le clavier ne doit pas finir le mot à la place du joueur.
          {...{ writingsuggestions: 'false' }}
          enterKeyHint="done"
          aria-describedby={`${id}-aide`}
        />
        {reussite && <Icone nom="valide" />}
      </div>
      <button type="submit" className="bouton">
        {reussite?.aLire ? 'Continuer' : 'Valider'}
      </button>
      <p className={aide ? 'aide aide--alerte' : 'aide'} id={`${id}-aide`} role="status">
        {reussite ? reussite.aussi : (aide ?? indice)}
      </p>
      <Suite {...props} />
      {!reussite && <p className="astuce">Touche Entrée pour valider</p>}
    </form>
  )
}
