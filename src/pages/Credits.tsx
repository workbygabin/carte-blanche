import { SITE } from '../config/site.ts'
import { CREDITS } from '../../donnees/credits.ts'
import { Icone } from '../ui/Icone.tsx'

export function Credits() {
  return (
    <div className="ecran">
      <main className="credits">
        <a className="bouton-rond" href="#/" aria-label="Accueil">
          <Icone nom="retour" />
        </a>
        <h1>Crédits</h1>
        <p>{SITE.nom} est un jeu gratuit, sans publicité. Ses données viennent de sources libres, copiées dans le site.</p>
        {CREDITS.map(({ sujet, sources }) => (
          <section key={sujet}>
            <h2>{sujet}</h2>
            <ul>
              {sources.map(({ nom, adresse, licence, texte, precision }) => (
                <li key={nom}>
                  <a href={adresse}>{nom}</a>
                  <span>{texte ? <a href={texte}>{licence}</a> : licence}</span>
                  {precision && <small>{precision}</small>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
