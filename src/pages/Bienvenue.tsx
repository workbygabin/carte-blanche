import { SITE } from '../config/site.ts'
import { aller } from '../adresse.ts'
import { Logo } from '../ui/Logo.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { surOrdinateur } from '../ui/surOrdinateur.ts'
import { FormulaireJoueur } from './FormulaireJoueur.tsx'

/** Safari sur iPhone et iPad, hors écran d'accueil : la progression peut y être effacée. Safari sur Mac a aussi `standalone`. */
const dansSafariMobile = () => (navigator as { standalone?: boolean }).standalone === false && !surOrdinateur()

/** Sous le formulaire : on peut d'abord essayer le jeu. Les mots sont ceux d'iOS. */
function Installer() {
  return (
    <div className="conseil">
      <p>
        <strong>Pour garder ta progression, ajoute le jeu à ton écran d’accueil :</strong>
      </p>
      <ol>
        <li>Touche « Partager ». Sur un iPhone récent, c’est dans le menu à côté de l’adresse.</li>
        <li>Choisis « Sur l’écran d’accueil ». Il est parfois caché sous « En voir plus ».</li>
        <li>Joue depuis la nouvelle icône.</li>
      </ol>
      <p>Fais-le avant de jouer : ta progression ne passe pas de Safari à l’icône, et Safari peut l’effacer après une semaine sans jouer.</p>
    </div>
  )
}

/** Pour un inconnu, et pour les moteurs de recherche, qui ne voient que cette page. */
function Presentation() {
  return (
    <section className="presentation">
      <h2>Trois jeux</h2>
      <ul>
        <li>
          <strong>Drapeaux</strong> : à quel pays appartient ce drapeau ?
        </li>
        <li>
          <strong>Capitales</strong> : quelle est la capitale de ce pays ? Et cette ville, de quel pays est-elle la capitale ?
        </li>
        <li>
          <strong>Localisation</strong> : où se trouve ce pays sur la carte du monde ?
        </li>
      </ul>
      <p>Chaque partie est un quiz de quelques minutes, sur le monde entier ou un seul continent. Sans publicité.</p>
    </section>
  )
}

/** Les deux façons de jouer, et ce que chacune fait des données. Le détail est dans la page Crédits. */
function Choix() {
  return (
    <div className="facons">
      <section>
        <h2>Jouer sans compte</h2>
        <ul>
          <li>Tout le jeu, et rien n’est envoyé : ta progression reste dans ton navigateur.</li>
          <li>Pour changer d’appareil, il faut copier une sauvegarde à la main, à chaque fois.</li>
        </ul>
        <FormulaireJoueur question="Choisis un pseudo" bouton="C’est parti" surFait={() => aller('')} />
      </section>
      <section>
        <h2>Jouer avec un compte</h2>
        <ul>
          <li>Ta progression te suit sur tous tes appareils, et tu peux ajouter des amis.</li>
          <li>Ton e-mail, ton pseudo, tes parties et tes amis sont gardés en ligne. Tu peux tout effacer.</li>
        </ul>
        <div className="boutons">
          <a className="bouton bouton--contour" href="#/compte">
            Créer un compte
          </a>
          <a className="lien" href="#/compte/connexion">
            J’ai déjà un compte
          </a>
        </div>
      </section>
    </div>
  )
}

/** Première visite : un pseudo et c'est parti, ou un compte. */
export function Bienvenue() {
  return (
    <div className="ecran">
      <main className="bienvenue">
        <div className="affiche">
          <Logo />
          <Mascotte humeur="contente" />
          <h1>{SITE.accroche}</h1>
          <p>Un jeu de géographie gratuit : les drapeaux, les capitales et la carte des 195 pays du monde.</p>
        </div>
        <div className="corps">
          <Choix />
          {dansSafariMobile() && <Installer />}
          <Presentation />
          <p className="liens">
            <a href="#/joueurs">J’ai déjà une sauvegarde</a>
            <a href={SITE.transfert}>J’ai joué à l’ancienne adresse</a>
            <a href="#/credits">Crédits et mentions légales</a>
          </p>
        </div>
      </main>
    </div>
  )
}
