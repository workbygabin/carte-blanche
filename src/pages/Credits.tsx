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
        <section>
          <h2>Tes données</h2>
          <p>Ton pseudo et tes réponses restent dans ton navigateur, sur ton appareil. Ils servent seulement à garder ta progression. Le jeu ne les envoie à personne : même son auteur ne peut pas les voir. Il n’y a ni cookie, ni publicité, ni suivi.</p>
          <p>Pour tout effacer, supprime les données de ce site dans les réglages de ton navigateur.</p>
          <p>
            Quand tu ouvres le site, son hébergeur, GitHub, enregistre ton adresse IP (le numéro de ta connexion à Internet), pour la sécurité.{' '}
            <a href="https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement">Les règles de GitHub</a>
          </p>
        </section>
        <section>
          <h2>Mentions légales</h2>
          <p>
            {SITE.nom} est créé et édité par Gabin Stiff Tartereau. <a href="https://workbygabin.com/">Son site, work by Gabin</a>
          </p>
          <p>Hébergeur : GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, États-Unis.</p>
        </section>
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
