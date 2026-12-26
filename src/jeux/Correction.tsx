import { useEffect, useRef } from 'react'
import { lieuDe } from '../../donnees/lieux.ts'
import { Contour } from '../carte/Contour.tsx'
import { CarteSituation } from '../carte/CarteSituation.tsx'
import { SituationDuLieu } from '../carte/SituationDuLieu.tsx'
import type { Seance } from '../moteur/seance.ts'
import { notionDe } from '../moteur/suivi.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { prendreLeFocus } from '../ui/prendreLeFocus.ts'
import { bonneReponse, type Enonce } from './enonces.ts'
import { expliquer, fiches } from './explications.ts'
import { elementDe } from './jeux.ts'

interface Props {
  enonce: Enonce
  verdict: Verdict
  /** La partie après la réponse, pour savoir si la question revient. */
  seance: Seance
  pret: boolean
  surContinuer: () => void
}

/** Après une erreur : la bonne réponse, sur la carte, sans jamais gronder. */
export function Correction({ enonce, verdict, seance: { partie, questions }, pret, surContinuer }: Props) {
  const { cible, jeu, question } = enonce
  const bouton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (pret) prendreLeFocus(bouton.current)
  }, [pret])
  const neutre = verdict.type === 'neutre'
  const explication = expliquer(enonce, verdict)
  const unLieu = !!lieuDe(cible.code)
  const surLaCarte = jeu === 'localisation' || unLieu
  const [bonne, autre] = fiches(enonce, verdict)
  const confusion = verdict.type !== 'juste' && 'confusion' in verdict && verdict.confusion ? elementDe(verdict.confusion) : undefined
  const revient = questions.slice(partie.reponses.length).some((q) => notionDe(q.cle) === notionDe(question.cle))
  return (
    <div className={surLaCarte ? 'correction correction--carte' : 'correction'}>
      <div className={neutre ? 'verdict verdict--neutre' : 'verdict'} role="status">
        <Mascotte humeur={neutre ? 'contente' : 'encourage'} />
        <div>
          <p className="etat">
            <Icone nom={neutre ? 'egal' : 'revoir'} />
            {neutre ? 'Ni gagné, ni perdu' : 'Pas tout à fait'}
          </p>
          <h1>{bonneReponse(enonce)}</h1>
        </div>
      </div>
      {/* Il défile sur un petit écran : au clavier aussi. */}
      <div className="corps" tabIndex={0}>
        <div className="details">
          {!surLaCarte && (
            <div className="comparaison">
              {[bonne!, ...(autre ? [autre] : [])].map(({ code, titre, detail }) => (
                <figure key={code}>
                  {jeu === 'silhouette' ? <Contour code={code} /> : <Drapeau code={code} />}
                  <figcaption>
                    {titre}
                    <small>{detail}</small>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          {explication && <p className="explication">{explication}</p>}
        </div>
        {unLieu ? (
          <SituationDuLieu code={cible.code} {...(confusion ? { montre: confusion.code } : {})} />
        ) : (
          <CarteSituation code={cible.code} nom={cible.nom} {...(surLaCarte && confusion ? { montre: confusion } : {})} />
        )}
      </div>
      <div className="suite">
        <p>{partie.type === 'defi' ? 'Dans le défi, chaque question ne vient qu’une fois.' : revient ? 'Cette question revient un peu plus loin.' : unLieu ? 'Ce lieu reviendra bientôt.' : 'Ce pays reviendra bientôt.'}</p>
        <button type="button" className="bouton" ref={bouton} disabled={!pret} onClick={surContinuer}>
          Continuer
        </button>
      </div>
    </div>
  )
}
