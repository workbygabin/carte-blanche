import { type ReactNode, useEffect, useRef } from 'react'
import type { Crans as Nombre } from '../moteur/suivi.ts'
import { Crans } from '../ui/Crans.tsx'
import { Icone } from '../ui/Icone.tsx'
import { prendreLeFocus } from '../ui/prendreLeFocus.ts'
import type { Enonce } from './enonces.ts'

/** Une bonne réponse vient d'être donnée : la question reste à l'écran un instant. */
export interface Reussite {
  /** La réponse du joueur, bien écrite. */
  nom: string
  /** « On dit aussi : Pékin. » */
  aussi?: string
  /** À lire avant de continuer : l'orthographe exacte, ou une précision sur le pays. */
  aLire?: ReactNode
  continuer: () => void
}

/** Ce que reçoit chaque sorte de question. */
export interface PropsQuestion {
  enonce: Enonce
  /** Rang dans la partie : il change à chaque nouvelle question. */
  rang: number
  crans: Nombre
  /** Faux juste après l'affichage : un double toucher ne répond pas à la question suivante. */
  pret: boolean
  reussite?: Reussite
  surPasser: () => void
}

const BRAVOS = ['Exact !', 'C’est ça !', 'Bien vu !', 'Bravo !', 'Oui !']

/** La question, et les crans en jeu. */
export function Intitule({ enonce, rang, crans, champ }: Pick<PropsQuestion, 'enonce' | 'rang' | 'crans'> & { champ?: string }) {
  // Pour les lecteurs d'écran. Après quatre choix, le bouton touché disparaît : le focus passe à la nouvelle question.
  // Le champ et la carte muette, eux, gardent le leur : la question s'annonce en changeant.
  const titre = useRef<HTMLHeadingElement>(null)
  const guidee = enonce.forme === 'qcm' || enonce.forme === 'carte4'
  useEffect(() => {
    if (guidee) prendreLeFocus(titre.current)
  }, [rang])

  const [avant, fort, apres] = enonce.phrase
  const { role } = enonce.question
  const texte = (
    <>
      {avant}
      {fort && <strong>{fort}</strong>}
      {apres}
    </>
  )
  return (
    <div className="intitule">
      <h1 ref={titre} {...(guidee ? { tabIndex: -1 } : { 'aria-live': 'polite' })}>
        {champ ? <label htmlFor={champ}>{texte}</label> : texte}
      </h1>
      <div className="enjeu">
        {/* Un rappel ou une question reposée entraîne, sans rien faire gagner ni perdre. */}
        {role === 'defi' ? 'Défi du jour' : role === 'rappel' ? 'Pour t’entraîner' : role === 'retour' ? 'Deuxième chance' : <Crans crans={crans} nom />}
      </div>
    </div>
  )
}

/** Sous les réponses : passer la question, puis féliciter. */
export function Suite({ rang, pret, reussite, surPasser }: Pick<PropsQuestion, 'rang' | 'pret' | 'reussite' | 'surPasser'>) {
  return (
    <div className="suite-question">
      <div role="status">
        {reussite && (
          <p className="bravo">
            <Icone nom="valide" />
            {BRAVOS[rang % BRAVOS.length]}
          </p>
        )}
        {reussite?.aLire && <p className="a-lire">{reussite.aLire}</p>}
      </div>
      {!reussite && (
        <button type="button" className="lien" disabled={!pret} onClick={surPasser}>
          Je ne sais pas
        </button>
      )}
    </div>
  )
}
