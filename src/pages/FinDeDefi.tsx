import { useEffect, useRef } from 'react'
import { paysDeCode } from '../../donnees/pays.ts'
import { aller } from '../adresse.ts'
import { useCompte } from '../compte/contexte.tsx'
import { QUESTIONS_DU_DEFI, scoreDe } from '../jeux/defi.ts'
import { lireCle } from '../jeux/jeux.ts'
import { useProchaine } from '../jeux/useProchaine.ts'
import type { Partie } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { prendreLeFocus } from '../ui/prendreLeFocus.ts'
import { usePret } from '../ui/usePret.ts'
import { Gains } from './Gains.tsx'

/** Les scores des amis, seulement une fois le sien connu. */
function ScoresDesAmis({ jour }: { jour: number }) {
  const { compte, etat } = useCompte()
  const connecte = etat.statut === 'connecte'
  useEffect(() => {
    if (connecte) compte.chargerAmis().catch(() => {})
  }, [connecte, compte])
  if (!connecte || !etat.amis?.length) return null
  const scores = etat.amis.flatMap(({ uid, resume }) => (resume ? [{ uid, pseudo: resume.pseudo, score: resume.defiJour === jour ? resume.defi : undefined }] : []))
  return (
    <section className="groupe">
      <h2>Tes amis</h2>
      <ul className="scores">
        {scores
          .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
          .map(({ uid, pseudo, score }) => (
            <li key={uid}>
              <span>{pseudo}</span>
              {score === undefined ? 'Pas encore fait' : <strong>{score} sur {QUESTIONS_DU_DEFI}</strong>}
            </li>
          ))}
      </ul>
    </section>
  )
}

export function FinDeDefi({ partie }: { partie: Partie }) {
  const pret = usePret('fin')
  const annonce = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    prendreLeFocus(annonce.current)
  }, [])
  const score = scoreDe(partie)
  const suite = useProchaine()
  const fete = score >= 8
  const groupes = [
    ['Trouvés', partie.reponses.filter((r) => r.resultat === 'juste')],
    ['À revoir', partie.reponses.filter((r) => r.resultat !== 'juste')],
  ] as const
  return (
    <div className="ecran">
      <main className="fin">
        <div className="cadre">
          <div className="affiche bilan">
            <Mascotte humeur={fete ? 'fete' : 'contente'} />
            <h1 ref={annonce} tabIndex={-1}>
              {score} sur {QUESTIONS_DU_DEFI}
            </h1>
            <p>Défi du jour terminé. Un nouveau t’attend demain.</p>
            <Gains.Resume partie={partie} fete={fete} />
          </div>
          <div className="actions">
            <button type="button" className="bouton bouton--contour" disabled={!pret} onClick={() => aller('')}>
              Accueil
            </button>
            {suite && (
              <button type="button" className="bouton" disabled={!pret} onClick={suite.lancer}>
                <span>
                  {suite.nom}
                  <small>{suite.detail}</small>
                </span>
              </button>
            )}
          </div>
          <div className="groupes">
            <Gains.Badges partie={partie} />
            <ScoresDesAmis jour={jourDe(partie.debut)} />
            {groupes.map(
              ([nom, reponses]) =>
                reponses.length > 0 && (
                  <section key={nom} className="groupe">
                    <h2>{nom}</h2>
                    <ul className="pays">
                      {reponses.map(({ cle }) => (
                        <li key={cle}>
                          <Drapeau code={lireCle(cle).code} />
                          {paysDeCode(lireCle(cle).code).nom}
                        </li>
                      ))}
                    </ul>
                  </section>
                ),
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
