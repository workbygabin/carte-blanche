import { CarteMuette, Silhouette } from '../carte/CarteMuette.tsx'
import { type Zone, ZONES } from '../carte/zones.ts'
import { type Jeu, JEUX } from '../jeux/jeux.ts'
import { Icone } from '../ui/Icone.tsx'
import { Logo } from '../ui/Logo.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'

export interface ChoixDeZone {
  zone: Zone
  /** Nombre d'éléments qui peuvent encore gagner un cran aujourd'hui. */
  aGagner: number
}

interface Props {
  joueur: string
  /** Total, tous jeux confondus. */
  aGagner: number
  /** Ce que lance le gros bouton : le dernier jeu et la dernière zone. */
  suite: { jeu: Jeu; zone: Zone }
  jeu: Jeu
  zones: ChoixDeZone[]
  surJeu: (jeu: Jeu) => void
  surJouer: (jeu: Jeu, zone: Zone) => void
}

export function Accueil({ joueur, aGagner, suite, jeu, zones, surJeu, surJouer }: Props) {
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
            <a className="pastille" href="#/joueurs" aria-label={`Joueur : ${joueur}`}>
              <Icone nom="profil" />
            </a>
          </header>
          <div className="appel">
            <h1>{aGagner} pays à faire avancer aujourd’hui</h1>
            <button type="button" className="bouton bouton--clair" onClick={() => surJouer(suite.jeu, suite.zone)}>
              <span>
                Jouer
                <small>
                  {JEUX[suite.jeu].nom}, {ZONES[suite.zone].nom}
                </small>
              </span>
            </button>
          </div>
          <div className="monde">
            <CarteMuette />
            <Mascotte humeur="neutre" />
          </div>
        </div>

        <section className="choix" aria-labelledby="titre-choix">
          <h2 id="titre-choix">Choisis ta partie</h2>
          <div className="jeux" role="group" aria-label="Jeu">
            {(Object.keys(JEUX) as Jeu[]).map((j) => (
              <button key={j} type="button" aria-pressed={j === jeu} onClick={() => surJeu(j)}>
                <Icone nom={JEUX[j].icone} />
                {JEUX[j].nom}
              </button>
            ))}
          </div>
          <ul className="zones">
            {zones.map(({ zone, aGagner: n }) => (
              <li key={zone}>
                <button type="button" className="zone" onClick={() => surJouer(jeu, zone)}>
                  <Silhouette zone={zone} />
                  <strong>{ZONES[zone].nom}</strong>
                  {n > 0 ? (
                    <span>{n} à gagner</span>
                  ) : (
                    <span>
                      <Icone nom="valide" />
                      Fini, à demain
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}
