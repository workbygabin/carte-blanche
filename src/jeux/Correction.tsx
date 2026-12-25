import { useEffect, useRef } from 'react'
import { CarteSituation } from '../carte/CarteSituation.tsx'
import { useSite } from '../etat.tsx'
import type { Seance } from '../moteur/seance.ts'
import { notionDe, situer } from '../moteur/suivi.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { prendreLeFocus } from '../ui/prendreLeFocus.ts'
import { paysDeCode } from '../../donnees/pays.ts'
import { bonneReponse, type Enonce } from './enonces.ts'
import { expliquer, fiches } from './explications.ts'
import { notionDeCle } from './jeux.ts'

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
  const { suivis, jour } = useSite()
  const { pays, question } = enonce
  const bouton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (pret) prendreLeFocus(bouton.current)
  }, [pret])
  const neutre = verdict.type === 'neutre'
  const explication = expliquer(enonce, verdict)
  const surLaCarte = enonce.jeu === 'localisation'
  const [bonne, autre] = fiches(enonce, verdict)
  const confusion = verdict.type !== 'juste' && 'confusion' in verdict && verdict.confusion ? paysDeCode(verdict.confusion) : undefined
  const notion = notionDeCle(question.cle)
  const revient = questions.slice(partie.reponses.length).some((q) => notionDe(q.cle) === notion.id)
  // Un pays « Connu » raté en s'entraînant garde sa date de révision : il ne revient pas forcément demain.
  const demain = situer(notion, suivis.get(notion.id), jour + 1).etat !== 'fini'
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
      <div className="corps">
        <div className="details">
          {!surLaCarte && (
            <div className="comparaison">
              {[bonne!, ...(autre ? [autre] : [])].map(({ code, titre, detail }) => (
                <figure key={code}>
                  <Drapeau code={code} />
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
        <CarteSituation code={pays.code} nom={pays.nom} {...(surLaCarte && confusion ? { montre: confusion } : {})} />
      </div>
      <div className="suite">
        <p>{revient ? 'Cette question revient un peu plus loin.' : `Ce pays reviendra ${demain ? 'demain' : 'un autre jour'}.`}</p>
        <button type="button" className="bouton" ref={bouton} disabled={!pret} onClick={surContinuer}>
          Continuer
        </button>
      </div>
    </div>
  )
}
