import { useMemo, useState } from 'react'
import { lieuDe } from '../../donnees/lieux.ts'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { aller } from '../adresse.ts'
import { CarteConquise } from '../carte/CarteConquise.tsx'
import { Silhouette } from '../carte/Silhouette.tsx'
import { nomDuTerrain } from '../carte/zones.ts'
import { useLancer, usePalmares, useSite } from '../etat.tsx'
import { derniereSelection, nomDe, paysEnAttente, selectionDe } from '../jeux/avancee.ts'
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
  { id: 'decouverte', nom: 'Découverte', icone: 'globe' },
  { id: 'consolidation', nom: 'Consolidation', icone: 'revoir' },
] as const

/** L'interrupteur entre les deux modes. La pastille dit combien de pays et de lieux attendent d'être revus aujourd'hui. */
function Modes({ attente }: { attente: ReadonlySet<string> }) {
  const { mode } = useSite()
  const { changerDeMode } = useLancer()
  return (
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
  )
}

function useAnnonce(attente: ReadonlySet<string>, resteDesRates: boolean): string {
  const { suivis, jour, mode } = useSite()
  return useMemo(() => {
    if (mode === 'consolidation') {
      if (attente.size) return `${compter(attente)} à réviser aujourd’hui`
      if (resteDesRates) return 'Reprends ce qui te résiste'
      return suivis.size ? 'Rien à réviser aujourd’hui' : 'Découvre d’abord quelques pays'
    }
    if (!suivis.size) return `${notionsDe('drapeau').length} pays à découvrir`
    const reste = toutesLesNotions().filter((n) => !suivis.has(n.id))
    if (!reste.length) return 'Tu as tout découvert !'
    if (reste.some((n) => !lieuDe(lireCle(n.id).code))) return 'De nouveaux pays t’attendent'
    return reste.every((n) => lireCle(n.id).jeu === 'france') ? 'La France t’attend' : 'De nouveaux lieux t’attendent'
  }, [suivis, jour, mode, attente, resteDesRates])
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
    <a className="elan" href="#/stats">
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
  const { choisir, consolider } = useLancer()
  const { parties, seance, enregistre } = etat
  const [jeu, setJeu] = useState(() => derniereSelection(parties).jeu)
  const attente = useMemo(() => paysEnAttente(suivis, jour), [suivis, jour])
  const prochaine = useProchaine()
  const annonce = useAnnonce(attente, !!prochaine?.rates)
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
              <button type="button" className="bouton bouton--clair" disabled={!pret || !prochaine} onClick={prochaine?.lancer}>
                <span>
                  {prochaine?.nom ?? 'Réviser'}
                  <small>{prochaine?.detail ?? (suivis.size ? 'Reviens demain, ou passe en Découverte' : 'Passe en Découverte')}</small>
                </span>
              </button>
            )}
          </div>
          <a className="monde" href="#/carte">
            <CarteConquise carte={carte} titre={`Ta carte : ${TOUS_LES_PAYS.length - nouveaux} pays découverts, dont ${conquis} révisés`} />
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
          {/* Le gros bouton est pris par une partie à reprendre, ou par les plus ratés. */}
          {mode === 'consolidation' && attente.size > 0 && (seance || prochaine?.rates) && (
            <button type="button" className="zone zone--tout" disabled={!pret} onClick={consolider}>
              <strong>Tout ce qui attend</strong>
              <span>{compter(attente)} à réviser, tous les jeux mélangés</span>
            </button>
          )}
          <ul className={jeu === 'france' || jeu === 'mers' ? `zones zones--${jeu}` : 'zones'}>
            {terrainsDe(jeu).map((zone) => {
              const { aGagner, enAttente, parCrans, total } = bilan(notionsDe(jeu, zone), suivis, jour)
              const aReviser = mode === 'consolidation'
              const nombre = aReviser ? enAttente : aGagner - enAttente
              const jamaisVu = aReviser && parCrans[0] === total && !enAttente
              return (
                <li key={zone}>
                  <button type="button" className="zone" disabled={!pret || jamaisVu} onClick={() => choisir({ jeu, zone })}>
                    <Silhouette zone={zone} />
                    <strong>{nomDuTerrain(zone)}</strong>
                    {jamaisVu ? (
                      <span>Pas encore découvert</span>
                    ) : nombre > 0 ? (
                      <span>
                        {nombre} à {aReviser ? 'réviser' : 'découvrir'}
                      </span>
                    ) : (
                      <span>
                        <Icone nom="valide" />
                        {aReviser ? 'À jour' : 'Tout découvert'}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      </main>
    </div>
  )
}
