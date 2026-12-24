import type { ReactNode } from 'react'
import { CarteSituation } from '../carte/CarteSituation.tsx'
import { Drapeau } from '../ui/Drapeau.tsx'
import type { EtatFacette } from '../ui/Facettes.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { Barre } from './Barre.tsx'

interface Props {
  etats: EtatFacette[]
  /** La bonne réponse, telle qu'il faut l'écrire. */
  reponse: string
  pays: { code: string; nom: string }
  /** Le pays que le joueur a donné à la place, pour comparer. */
  confusion?: { code: string; nom: string }
  explication?: ReactNode
  suite: string
  surContinuer: () => void
  surQuitter: () => void
}

/** Après une erreur : la bonne réponse, sur la carte, sans jamais gronder. */
export function Correction({ etats, reponse, pays, confusion, explication, suite, surContinuer, surQuitter }: Props) {
  return (
    <div className="ecran">
      <main className="jeu correction">
        <Barre etats={etats} surQuitter={surQuitter} />
        <div className="cadre">
          <div className="verdict" role="status">
            <Mascotte humeur="encourage" />
            <div>
              <p className="etat">
                <Icone nom="revoir" />
                Pas tout à fait
              </p>
              <h1>{reponse}</h1>
            </div>
          </div>
          <div className="corps">
            <div className="details">
              <div className="comparaison">
                <figure>
                  <Drapeau code={pays.code} />
                  <figcaption>
                    {pays.nom}
                    <small>Bonne réponse</small>
                  </figcaption>
                </figure>
                {confusion && (
                  <figure>
                    <Drapeau code={confusion.code} />
                    <figcaption>
                      {confusion.nom}
                      <small>Ta réponse</small>
                    </figcaption>
                  </figure>
                )}
              </div>
              {explication && <p className="explication">{explication}</p>}
            </div>
            <CarteSituation code={pays.code} nom={pays.nom} />
          </div>
          <div className="suite">
            <p>{suite}</p>
            <button type="button" className="bouton" onClick={surContinuer}>
              Continuer
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
