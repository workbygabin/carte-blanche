import { useEffect, useMemo, useRef } from 'react'
import { paysDeCode } from '../../donnees/pays.ts'
import { aller } from '../adresse.ts'
import { useLancer, useSite } from '../etat.tsx'
import { nomDe, partieARelancer, partieSuivante, paysEnAttente, resultatsDe, selectionDe } from '../jeux/avancee.ts'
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
          <Drapeau code={code} />
          {paysDeCode(code).nom}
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
  const { jouer } = useLancer()
  const resultats = useMemo(() => resultatsDe(partie, etat.parties, Date.now()), [partie, etat.parties])
  // Un double toucher sur le dernier « Continuer » lancerait une autre partie, sans avoir vu ce bilan.
  const pret = usePret('fin')
  // Pour les lecteurs d'écran : le résultat est annoncé en arrivant.
  const annonce = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    prendreLeFocus(annonce.current)
  }, [])

  const { justes, total, avances, retenus, aRevoir } = resultats
  const nombre = avances[1].length + avances[2].length + avances[3].length
  const demain = paysEnAttente(suivis, jour + 1).size
  // La règle s'explique tant qu'aucun pays n'est arrivé au bout.
  const debutant = ![...suivis.values()].some(({ sens }) => [...sens.values()].some(({ crans }) => crans === 3))
  const jouee = selectionDe(partie)
  const suite = jouee ? partieSuivante(jouee, suivis, jour) : partieARelancer(etat.parties, suivis, jour)
  const titre =
    nombre > 0
      ? `${nombre} pays ${nombre > 1 ? 'ont' : 'a'} avancé`
      : retenus.length > 0
        ? `${retenus.length} pays bien retenu${retenus.length > 1 ? 's' : ''}`
        : 'Partie terminée'
  return (
    <div className="ecran">
      <main className="fin">
        <div className="cadre">
          <div className="affiche bilan">
            <Mascotte humeur={avances[3].length > 0 ? 'fete' : 'contente'} />
            <h1 ref={annonce} tabIndex={-1}>
              {titre}
            </h1>
            <p>
              {justes} bonne{justes > 1 ? 's' : ''} réponse{justes > 1 ? 's' : ''} sur {total}
            </p>
            <Gains.Resume partie={partie} />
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
                  Toujours connu{retenus.length > 1 ? 's' : ''}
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
            {demain > 0 && (
              <p className="demain">
                Demain, {demain > 1 ? `${demain} pays pourront` : '1 pays pourra'} encore avancer.
                {debutant && ' Un pays est « Connu » après trois bonnes réponses, trois jours différents.'}
              </p>
            )}
          </div>
          <div className="actions">
            <button type="button" className="bouton bouton--contour" disabled={!pret} onClick={() => aller('')}>
              Accueil
            </button>
            <button type="button" className="bouton" disabled={!pret} onClick={() => jouer(suite)}>
              <span>
                Encore une partie
                <small>{nomDe(suite)}</small>
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
