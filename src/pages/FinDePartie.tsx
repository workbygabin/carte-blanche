import { useEffect, useMemo } from 'react'
import { paysDeCode } from '../../donnees/pays.ts'
import { aller } from '../adresse.ts'
import { useLancer, useSite } from '../etat.tsx'
import { derniereSelection, nomDe, partieARelancer, partieSuivante, paysEnAttente, resultatsDe, selectionDe } from '../jeux/avancee.ts'
import { Crans, NOMS_DES_ETATS } from '../ui/Crans.tsx'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'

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
  const { etat, suivis, jour } = useSite()
  const { jouer } = useLancer()
  const partie = etat.parties.find((p) => p.id === id)
  const resultats = useMemo(() => partie && resultatsDe(partie, etat.parties, Date.now()), [partie, etat.parties])
  useEffect(() => {
    if (!partie) aller('', { remplacer: true })
  }, [partie])
  if (!partie || !resultats) return null

  const { justes, total, avances, retenus, aRevoir } = resultats
  const nombre = avances[1].length + avances[2].length + avances[3].length
  const demain = paysEnAttente(suivis, jour + 1).size
  const jouee = selectionDe(partie)
  const suite = jouee ? partieSuivante(jouee, suivis, jour) : partieARelancer(derniereSelection(etat.parties), suivis, jour)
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
            <h1>{titre}</h1>
            <p>
              {justes} bonne{justes > 1 ? 's' : ''} réponse{justes > 1 ? 's' : ''} sur {total}
            </p>
          </div>
          <div className="groupes">
            {([3, 2, 1] as const).map(
              (n) =>
                avances[n].length > 0 && (
                  <section key={n} className="groupe">
                    <h2>
                      {NOMS_DES_ETATS[n]}
                      <Crans crans={n} gagne />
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
                  À revoir demain
                  <Icone nom="revoir" />
                </h2>
                <Liste codes={aRevoir} />
              </section>
            )}
            {demain > 0 && <p className="demain">Demain, {demain > 1 ? `${demain} pays pourront` : '1 pays pourra'} encore avancer.</p>}
          </div>
          <div className="actions">
            <button type="button" className="bouton bouton--contour" onClick={() => aller('')}>
              Accueil
            </button>
            <button type="button" className="bouton" onClick={() => jouer(suite)}>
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
