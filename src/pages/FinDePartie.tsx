import { useEffect, useMemo, useRef } from 'react'
import { lieuDe } from '../../donnees/lieux.ts'
import { majuscule } from '../../donnees/pays.ts'
import { aller } from '../adresse.ts'
import { Contour } from '../carte/Contour.tsx'
import { useSite } from '../etat.tsx'
import { paysEnAttente, resultatsDe } from '../jeux/avancee.ts'
import { compter, elementDe } from '../jeux/jeux.ts'
import { useProchaine } from '../jeux/useProchaine.ts'
import type { Partie } from '../moteur/journal.ts'
import { Crans, NOMS_DES_ETATS } from '../ui/Crans.tsx'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { prendreLeFocus } from '../ui/prendreLeFocus.ts'
import { usePret } from '../ui/usePret.ts'
import { FinDeDefi } from './FinDeDefi.tsx'
import { Gains } from './Gains.tsx'

function Liste({ codes }: { codes: string[] }) {
  return (
    <ul className="pays">
      {codes.map((code) => (
        <li key={code}>
          {lieuDe(code) ? <Contour code={code} /> : <Drapeau code={code} />}
          {majuscule(elementDe(code).nom)}
        </li>
      ))}
    </ul>
  )
}

export function FinDePartie({ id }: { id: string }) {
  const partie = useSite().etat.parties.find((p) => p.id === id)
  useEffect(() => {
    if (!partie) aller('', { remplacer: true })
  }, [partie])
  if (!partie) return null
  return partie.type === 'defi' ? <FinDeDefi partie={partie} /> : <Bilan partie={partie} />
}

function Bilan({ partie }: { partie: Partie }) {
  const { etat, suivis, jour } = useSite()
  const resultats = useMemo(() => resultatsDe(partie, etat.parties, Date.now()), [partie, etat.parties])
  // Un double toucher sur le dernier « Continuer » lancerait une autre partie, sans avoir vu ce bilan.
  const pret = usePret('fin')
  // Pour les lecteurs d'écran : le résultat est annoncé en arrivant.
  const annonce = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    prendreLeFocus(annonce.current)
  }, [])

  const { justes, total, avances, retenus, aRevoir } = resultats
  const avancees = [...avances[1], ...avances[2], ...avances[3]]
  const demain = paysEnAttente(suivis, jour + 1)
  // La règle s'explique tant qu'aucun pays n'est arrivé au bout.
  const debutant = ![...suivis.values()].some(({ sens }) => [...sens.values()].some(({ crans }) => crans === 3))
  const suite = useProchaine()
  const fete = avances[3].length > 0
  const titre =
    avancees.length > 0
      ? `${compter(avancees)} ${avancees.length > 1 ? 'ont' : 'a'} avancé`
      : retenus.length > 0
        ? `${compter(retenus)} bien retenu${retenus.length > 1 ? 's' : ''}`
        : 'Partie terminée'
  return (
    <div className="ecran">
      <main className="fin">
        <div className="cadre">
          <div className="affiche bilan">
            <Mascotte humeur={fete ? 'fete' : 'contente'} />
            <h1 ref={annonce} tabIndex={-1}>
              {titre}
            </h1>
            <p>
              {justes} bonne{justes > 1 ? 's' : ''} réponse{justes > 1 ? 's' : ''} sur {total}
            </p>
            <Gains.Resume partie={partie} fete={fete} />
          </div>
          <div className="actions">
            <button type="button" className="bouton bouton--contour" disabled={!pret} onClick={() => aller('')}>
              Accueil
            </button>
            {suite && (
              <button type="button" className="bouton" disabled={!pret} onClick={suite.lancer}>
                <span>
                  {suite.nom === 'Jouer' ? 'Encore une partie' : suite.nom}
                  <small>{suite.detail}</small>
                </span>
              </button>
            )}
          </div>
          <div className="groupes">
            <Gains.Badges partie={partie} />
            {([3, 2, 1] as const).map(
              (n) =>
                avances[n].length > 0 && (
                  <section key={n} className="groupe">
                    <h2>
                      {NOMS_DES_ETATS[n]}
                      <Crans crans={n} />
                    </h2>
                    <Liste codes={avances[n]} />
                  </section>
                ),
            )}
            {retenus.length > 0 && (
              <section className="groupe">
                <h2>
                  Toujours révisé{retenus.length > 1 ? 's' : ''}
                  <Crans crans={3} />
                </h2>
                <Liste codes={retenus} />
              </section>
            )}
            {aRevoir.length > 0 && (
              <section className="groupe">
                <h2>
                  À revoir
                  <Icone nom="revoir" />
                </h2>
                <Liste codes={aRevoir} />
              </section>
            )}
            {demain.size > 0 && (
              <p className="demain">
                Demain, {compter(demain)} {demain.size > 1 ? 'pourront' : 'pourra'} encore avancer.
                {debutant && ' « Révisé », c’est trois bonnes réponses, trois jours différents.'}
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
