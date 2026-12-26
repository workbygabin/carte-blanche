import { useMemo, useState } from 'react'
import { lieuDe } from '../../donnees/lieux.ts'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { VERSIONS } from '../../donnees/versions.ts'
import { aller } from '../adresse.ts'
import { CarteConquise } from '../carte/CarteConquise.tsx'
import { Silhouette } from '../carte/Silhouette.tsx'
import { nomDuTerrain } from '../carte/zones.ts'
import { useCompte } from '../compte/contexte.tsx'
import { useLancer, usePalmares, useSite } from '../etat.tsx'
import { nomDe, partieARelancer, paysEnAttente, selectionDe } from '../jeux/avancee.ts'
import { niveauxDe } from '../jeux/badges.ts'
import { compterEtapes, conquetes } from '../jeux/conquete.ts'
import { defiDuJour, QUESTIONS_DU_DEFI, scoreDe } from '../jeux/defi.ts'
import { compter, JEUX, lireCle, notionsDe, ORDRE_DES_JEUX, terrainsDe, toutesLesNotions } from '../jeux/jeux.ts'
import { XP_DU_DEFI } from '../jeux/palmares.ts'
import { useProchaine } from '../jeux/useProchaine.ts'
import { bilan } from '../moteur/bilan.ts'
import { lireFaits } from '../stockage/faits.ts'
import { Icone } from '../ui/Icone.tsx'
import { enKm } from '../ui/km.ts'
import { Logo } from '../ui/Logo.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { usePret } from '../ui/usePret.ts'

const MODES = [
  { id: 'decouverte', nom: 'Découverte', icone: 'globe', quoi: 'Quelques nouveautés à chaque partie, et ce que tu apprends déjà.' },
  { id: 'consolidation', nom: 'Consolidation', icone: 'revoir', quoi: 'Seulement ce que tu as déjà vu, pour ne pas l’oublier.' },
] as const

/** L'interrupteur entre les deux modes. La pastille dit combien de pays et de lieux attendent d'être revus aujourd'hui. */
function Modes({ attente }: { attente: ReadonlySet<string> }) {
  const { mode } = useSite()
  const { changerDeMode } = useLancer()
  return (
    <>
      <div className="modes" role="group" aria-label="Mode">
        {MODES.map(({ id, nom, icone }) => (
          <button key={id} type="button" aria-pressed={id === mode} onClick={() => changerDeMode(id)}>
            <Icone nom={icone} />
            {nom}
            {id === 'consolidation' && attente.size > 0 && (
              <span className="attente">
                {attente.size}
                <span className="discret"> {compter(attente).replace(/^\d+ /, '')} en attente</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="mode">{MODES.find(({ id }) => id === mode)!.quoi}</p>
    </>
  )
}

function useAnnonce(attente: ReadonlySet<string>): string {
  const { suivis, jour, mode } = useSite()
  return useMemo(() => {
    if (mode === 'consolidation') {
      if (attente.size) return `${compter(attente)} à consolider aujourd’hui`
      return suivis.size ? 'Tout est consolidé pour aujourd’hui !' : 'Découvre d’abord quelques pays'
    }
    if (!suivis.size) return `${notionsDe('drapeau').length} pays à découvrir`
    const reste = toutesLesNotions().filter((n) => !suivis.has(n.id))
    if (!reste.length) return 'Tu as tout découvert !'
    if (reste.some((n) => !lieuDe(lireCle(n.id).code))) return 'De nouveaux pays t’attendent'
    return reste.every((n) => lireCle(n.id).jeu === 'france') ? 'La France t’attend' : 'De nouveaux lieux t’attendent'
  }, [suivis, jour, mode, attente])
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
      {!defi?.close && <em>+{enKm(XP_DU_DEFI)}</em>}
    </button>
  )
}

/** Série, kilomètres et badges, d'un coup d'œil. */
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
        <Icone nom="trajet" />
        <strong>{palmares.xp.toLocaleString('fr-FR')}</strong> km
      </span>
      <span>
        <Icone nom="medaille" />
        <strong>{badges}</strong> badge{badges > 1 ? 's' : ''}
      </span>
    </a>
  )
}

export function Accueil() {
  const { etat, suivis, jour, mode } = useSite()
  const { choisir } = useLancer()
  const { etat: compte } = useCompte()
  const { joueur, parties, seance, enregistre } = etat
  const [jeu, setJeu] = useState(() => partieARelancer(parties, suivis, jour).jeu)
  const attente = useMemo(() => paysEnAttente(suivis, jour), [suivis, jour])
  const annonce = useAnnonce(attente)
  const prochaine = useProchaine()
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
            <Modes attente={attente} />
            <h1>{seance ? 'Ta partie t’attend' : annonce}</h1>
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
              <button type="button" className="bouton bouton--clair" disabled={!pret} onClick={prochaine.lancer}>
                <span>
                  {prochaine.nom}
                  <small>{prochaine.detail}</small>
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
          <ul className={jeu === 'france' || jeu === 'mers' ? `zones zones--${jeu}` : 'zones'}>
            {terrainsDe(jeu).map((zone) => {
              const { aGagner, enAttente, parCrans, total } = bilan(notionsDe(jeu, zone), suivis, jour)
              const consolider = mode === 'consolidation'
              const nombre = consolider ? enAttente : aGagner - enAttente
              const jamaisVu = consolider && parCrans[0] === total && !enAttente
              return (
                <li key={zone}>
                  <button type="button" className="zone" disabled={!pret || jamaisVu} onClick={() => choisir({ jeu, zone })}>
                    <Silhouette zone={zone} />
                    <strong>{nomDuTerrain(zone)}</strong>
                    {jamaisVu ? (
                      <span>Pas encore découvert</span>
                    ) : nombre > 0 ? (
                      <span>
                        {nombre} à {consolider ? 'consolider' : 'découvrir'}
                      </span>
                    ) : (
                      <span>
                        <Icone nom="valide" />
                        {consolider ? 'À jour' : 'Tout découvert'}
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
