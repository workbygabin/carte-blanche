import { useMemo, useState } from 'react'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { VERSIONS } from '../../donnees/versions.ts'
import { aller } from '../adresse.ts'
import { CarteConquise } from '../carte/CarteConquise.tsx'
import { Silhouette } from '../carte/Silhouette.tsx'
import { ORDRE_DES_ZONES, ZONES } from '../carte/zones.ts'
import { useCompte } from '../compte/contexte.tsx'
import { useLancer, useSite } from '../etat.tsx'
import { nomDe, partieARelancer, paysEnAttente, selectionDe } from '../jeux/avancee.ts'
import { compterEtapes, conquetes } from '../jeux/conquete.ts'
import { JEUX, notionsDe, ORDRE_DES_JEUX, toutesLesNotions } from '../jeux/jeux.ts'
import { bilan } from '../moteur/bilan.ts'
import type { Suivis } from '../moteur/suivi.ts'
import { Icone } from '../ui/Icone.tsx'
import { Logo } from '../ui/Logo.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { usePret } from '../ui/usePret.ts'

function annoncer(suivis: Suivis, jour: number): string {
  const attente = paysEnAttente(suivis, jour).size
  if (attente) return `${attente} pays à faire avancer aujourd’hui`
  const notions = toutesLesNotions()
  if (!suivis.size) return `${notionsDe('drapeau').length} pays à découvrir`
  return bilan(notions, suivis, jour).aGagner ? 'De nouveaux pays t’attendent' : 'Tout est fait pour aujourd’hui !'
}

export function Accueil() {
  const { etat, suivis, jour } = useSite()
  const { choisir, jouer } = useLancer()
  const { etat: compte } = useCompte()
  const { joueur, parties, seance, enregistre } = etat
  const suite = partieARelancer(parties, suivis, jour)
  const [jeu, setJeu] = useState(suite.jeu)
  // Un double toucher en fin de partie tomberait sur une zone, ou sur « Jouer » après « Qui joue ? ».
  const pret = usePret('accueil')

  const carte = useMemo(() => conquetes(suivis), [suivis])
  const [nouveaux, , , conquis] = compterEtapes(TOUS_LES_PAYS, carte)
  const enCours = seance && selectionDe(seance.partie)
  return (
    <div className="ecran">
      <main className="accueil">
        <div className="affiche">
          <header className="entete">
            <Logo />
            <a className="pastille" href="#/progres">
              <Icone nom="progres" />
              Progrès
            </a>
            <a className="pastille" href="#/joueurs" aria-label={`Joueur : ${joueur?.pseudo}`}>
              <Icone nom="profil" />
              <span className="pseudo">{joueur?.pseudo}</span>
            </a>
          </header>
          <div className="appel">
            <h1>{seance ? 'Ta partie t’attend' : annoncer(suivis, jour)}</h1>
            {seance ? (
              <button type="button" className="bouton bouton--clair" disabled={!pret} onClick={() => aller('partie')}>
                <span>
                  Reprendre
                  <small>
                    {enCours ? nomDe(enCours) : 'Entraînement'}, question {seance.partie.reponses.length + 1} sur {seance.questions.length}
                  </small>
                </span>
              </button>
            ) : (
              <button type="button" className="bouton bouton--clair" disabled={!pret} onClick={() => jouer(suite)}>
                <span>
                  Jouer
                  <small>{nomDe(suite)}</small>
                </span>
              </button>
            )}
          </div>
          <a className="monde" href="#/carte">
            <CarteConquise carte={carte} titre={`Ta carte : ${TOUS_LES_PAYS.length - nouveaux} pays découverts, dont ${conquis} conquis`} />
            <Mascotte humeur="neutre" />
          </a>
        </div>

        {!enregistre && (
          <p className="alerte" role="alert">
            Ta progression ne s’enregistre pas sur cet appareil. Recharge la page. Si ça continue, quitte la navigation privée.
          </p>
        )}

        <a className="vers-amis" href="#/amis">
          <Icone nom="amis" />
          {compte.statut === 'connecte' ? 'Voir où en sont mes amis' : 'Jouer avec des amis'}
        </a>

        <section className="choix" aria-labelledby="titre-choix">
          <h2 id="titre-choix">Choisis ta partie</h2>
          <div className="jeux" role="group" aria-label="Jeu">
            {ORDRE_DES_JEUX.map((j) => (
              <button key={j} type="button" aria-pressed={j === jeu} onClick={() => setJeu(j)}>
                <Icone nom={JEUX[j].icone} />
                {JEUX[j].nom}
              </button>
            ))}
          </div>
          <ul className="zones">
            {ORDRE_DES_ZONES.map((zone) => {
              const { aGagner } = bilan(notionsDe(jeu, zone), suivis, jour)
              return (
                <li key={zone}>
                  <button type="button" className="zone" disabled={!pret} onClick={() => choisir({ jeu, zone })}>
                    <Silhouette zone={zone} />
                    <strong>{ZONES[zone].nom}</strong>
                    {aGagner > 0 ? (
                      <span>{aGagner} à gagner</span>
                    ) : (
                      <span>
                        <Icone nom="valide" />
                        À jour
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
        <footer className="pied">
          <a href="#/nouveautes">Nouveautés de la V{VERSIONS[0].numero}</a>
          <a href="#/credits">Crédits et mentions légales</a>
        </footer>
      </main>
    </div>
  )
}
