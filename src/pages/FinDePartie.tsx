import { type Zone, ZONES } from '../carte/zones.ts'
import { type Jeu, JEUX } from '../jeux/jeux.ts'
import { Crans, NOMS_DES_ETATS } from '../ui/Crans.tsx'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'

interface Pays {
  code: string
  nom: string
}

interface Props {
  justes: number
  total: number
  /** Les pays qui ont gagné un cran, rangés par nouvel état. */
  avances: Record<1 | 2 | 3, Pays[]>
  aRevoir: Pays[]
  demain: number
  suite: { jeu: Jeu; zone: Zone }
  surSuite: () => void
  surAccueil: () => void
}

function Liste({ pays }: { pays: Pays[] }) {
  return (
    <ul className="pays">
      {pays.map(({ code, nom }) => (
        <li key={code}>
          <Drapeau code={code} />
          {nom}
        </li>
      ))}
    </ul>
  )
}

export function FinDePartie({ justes, total, avances, aRevoir, demain, suite, surSuite, surAccueil }: Props) {
  const nombre = avances[1].length + avances[2].length + avances[3].length
  return (
    <div className="ecran">
      <main className="fin">
        <div className="cadre">
          <div className="bilan">
            <Mascotte humeur={avances[3].length > 0 ? 'fete' : 'contente'} />
            <h1>{nombre} pays ont avancé</h1>
            <p>
              {justes} bonnes réponses sur {total}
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
                    <Liste pays={avances[n]} />
                  </section>
                ),
            )}
            {aRevoir.length > 0 && (
              <section className="groupe">
                <h2>
                  À revoir demain
                  <Icone nom="revoir" />
                </h2>
                <Liste pays={aRevoir} />
              </section>
            )}
            <p className="demain">Demain, {demain} pays pourront encore avancer.</p>
          </div>
          <div className="actions">
            <button type="button" className="bouton bouton--contour" onClick={surAccueil}>
              Accueil
            </button>
            <button type="button" className="bouton" onClick={surSuite}>
              <span>
                Encore une partie
                <small>
                  {JEUX[suite.jeu].nom}, {ZONES[suite.zone].nom}
                </small>
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
