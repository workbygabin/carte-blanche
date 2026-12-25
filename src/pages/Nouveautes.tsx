import { dateDe, VERSIONS } from '../../donnees/versions.ts'
import { Icone } from '../ui/Icone.tsx'

/** Ce qui a changé à chaque version, de la plus récente à la première. */
export function Nouveautes() {
  return (
    <div className="ecran">
      <main className="page nouveautes">
        <a className="bouton-rond" href="#/" aria-label="Accueil">
          <Icone nom="retour" />
        </a>
        <h1>Nouveautés</h1>
        {VERSIONS.map((version) => (
          <section key={version.numero}>
            <h2>
              V{version.numero} <span>{version.titre}</span>
            </h2>
            <time dateTime={version.date}>{dateDe(version)}</time>
            <ul>
              {version.changements.map((changement) => (
                <li key={changement}>{changement}</li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
