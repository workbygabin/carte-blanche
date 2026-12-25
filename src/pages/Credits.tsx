import { EDITEUR } from '../config/editeur.ts'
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
          <p><strong>Sans compte</strong>, ton pseudo, tes réponses et tes réglages restent dans ton navigateur, sur ton appareil. Le jeu ne les envoie à personne.</p>
          <p>
            <strong>Avec un compte</strong>, le jeu garde aussi en ligne ton adresse e-mail, ton pseudo, tes parties, tes amis et, avant 15 ans, l’accord de ton parent. Ton mot de passe est gardé brouillé : personne ne
            peut le lire. L’adresse sert seulement à te connecter et à changer de mot de passe.
          </p>
          <p>Tes amis voient ton pseudo, ton nombre de parties du jour, tes kilomètres de la semaine et de la précédente, ta série, tes badges, ton score au défi du jour et ta progression par continent. Ils ne voient ni ton adresse e-mail, ni tes erreurs.</p>
          <p>
            Ces données sont chez Firebase, un service de Google : la progression à Paris, la connexion aux États-Unis, avec ton adresse IP pendant quelques semaines. L’auteur du jeu peut y accéder, pour réparer un
            problème, et ne les donne ni ne les vend à personne. <a href="https://firebase.google.com/support/privacy">Les règles de Firebase</a>
          </p>
          <p>
            Tu peux tout effacer quand tu veux : ouvre <a href="#/compte">ton compte</a>, puis « Supprimer mon compte ». Un parent peut le faire aussi, avec le mot de passe. Pour une question sur tes données, écris à{' '}
            <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>. En cas de problème, tu peux aussi prévenir la{' '}
            <a href="https://www.cnil.fr/fr/plaintes">CNIL</a>.
          </p>
          <p>Il n’y a ni publicité, ni suivi.</p>
          <p>Pour effacer ce qui est sur cet appareil, supprime les données de ce site dans les réglages de ton navigateur.</p>
          <p>
            Quand tu ouvres le site, son hébergeur, GitHub, enregistre ton adresse IP (le numéro de ta connexion à Internet), pour la sécurité.{' '}
            <a href="https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement">Les règles de GitHub</a>
          </p>
        </section>
        <section>
          <h2>Mentions légales</h2>
          <p>
            Éditeur et directeur de la publication : {EDITEUR.nom}. <a href={EDITEUR.site}>Son site, work by Gabin</a>
          </p>
          <p>SIREN : {EDITEUR.siren}</p>
          <p>Adresse : {EDITEUR.adresse}</p>
          <p>
            E-mail : <a href={`mailto:${EDITEUR.email}`}>{EDITEUR.email}</a>
          </p>
          <p>
            Téléphone : <a href={`tel:${EDITEUR.telephone.replaceAll(' ', '')}`}>{EDITEUR.telephone}</a>
          </p>
          <p>Hébergeur : GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, États-Unis. Téléphone : +1 877 448 4820.</p>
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
