import { useMemo, useState } from 'react'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { VERSIONS } from '../../donnees/versions.ts'
import { aller } from '../adresse.ts'
import { CarteConquise } from '../carte/CarteConquise.tsx'
import { Silhouette } from '../carte/Silhouette.tsx'
import { ORDRE_DES_ZONES, ZONES } from '../carte/zones.ts'
import { useCompte } from '../compte/contexte.tsx'
import { useLancer, usePalmares, useSite } from '../etat.tsx'
import { nomDe, partieARelancer, paysEnAttente, selectionDe } from '../jeux/avancee.ts'
import { niveauxDe } from '../jeux/badges.ts'
import { compterEtapes, conquetes } from '../jeux/conquete.ts'
import { defiDuJour, QUESTIONS_DU_DEFI, scoreDe } from '../jeux/defi.ts'
import { JEUX, notionsDe, ORDRE_DES_JEUX, toutesLesNotions } from '../jeux/jeux.ts'
import { XP_DU_DEFI } from '../jeux/palmares.ts'
import { bilan } from '../moteur/bilan.ts'
import type { Suivis } from '../moteur/suivi.ts'
import { lireFaits } from '../stockage/faits.ts'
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

/** Dix questions, les mêmes pour tout le monde. */
function Defi({ pret }: { pret: boolean }) {
  const { etat, jour } = useSite()
  const { defier } = useLancer()
  const defi = defiDuJour(etat.parties, jour)
  return (
    <button type="button" className="defi" disabled={!pret} onClick={defier}>
      <Icone nom={defi?.close ? 'valide' : 'defi'} />
      <span>
        <strong>Défi du jour</strong>
        {defi?.close
          ? `${scoreDe(defi)} sur ${QUESTIONS_DU_DEFI}. Le prochain arrive demain.`
          : defi
            ? `Reprends à la question ${defi.reponses.length + 1} sur ${QUESTIONS_DU_DEFI}`
            : `${QUESTIONS_DU_DEFI} questions, les mêmes pour tout le monde`}
      </span>
      {!defi?.close && <em>+{XP_DU_DEFI}&nbsp;XP</em>}
    </button>
  )
}

/** Série, XP et badges, d'un coup d'œil. */
function Elan() {
  const { stockage, etat } = useSite()
  const palmares = usePalmares()
  const badges = niveauxDe(palmares, lireFaits(stockage, etat.joueur?.id)).size
  const { actuelle } = palmares.serie
  return (
    <a className="elan" href="#/badges">
      <span>
        <Icone nom="flamme" />
        <strong>{actuelle}</strong> jour{actuelle > 1 ? 's' : ''}
      </span>
      <span>
        <Icone nom="eclair" />
        <strong>{palmares.xp.toLocaleString('fr-FR')}</strong> XP
      </span>
      <span>
        <Icone nom="medaille" />
        <strong>{badges}</strong> badge{badges > 1 ? 's' : ''}
      </span>
    </a>
  )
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
                    {enCours ? nomDe(enCours) : seance.partie.type === 'defi' ? 'Défi du jour' : 'Entraînement'}, question {seance.partie.reponses.length + 1} sur {seance.questions.length}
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

        <div className="motivation">
          <Defi pret={pret} />
          <Elan />
          <a className="vers-amis" href="#/amis">
            <Icone nom="amis" />
            {compte.statut === 'connecte' ? 'Le classement entre amis' : 'Jouer avec des amis'}
          </a>
        </div>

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
