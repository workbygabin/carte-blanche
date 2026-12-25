import { SITE } from '../config/site.ts'
import { aller } from '../adresse.ts'
import { Logo } from '../ui/Logo.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { FormulaireJoueur } from './FormulaireJoueur.tsx'

/** Safari sur iPhone et iPad, hors écran d'accueil : la progression peut y être effacée. */
const dansSafariMobile = () => (navigator as { standalone?: boolean }).standalone === false

/** À faire avant de jouer : la version de l'écran d'accueil a sa propre sauvegarde. Les mots sont ceux d'iOS. */
function Installer() {
  return (
    <div className="conseil">
      <p>
        <strong>Sur iPhone et iPad, commence par là :</strong>
      </p>
      <ol>
        <li>Touche « Partager ». Sur un iPhone récent, c’est dans le menu à côté de l’adresse.</li>
        <li>Choisis « Sur l’écran d’accueil ». Il est parfois caché sous « En voir plus ».</li>
        <li>Joue depuis la nouvelle icône.</li>
      </ol>
      <p>Sinon, Safari peut effacer ta progression après une semaine sans jouer.</p>
    </div>
  )
}

/** Première visite : un pseudo, et c'est parti. */
export function Bienvenue() {
  return (
    <div className="ecran">
      <main className="bienvenue">
        <div className="affiche">
          <Logo />
          <Mascotte humeur="contente" />
          <h1>{SITE.accroche}</h1>
        </div>
        <div className="corps">
          {dansSafariMobile() && <Installer />}
          <FormulaireJoueur question="Comment on t’appelle ?" bouton="C’est parti" surFait={() => aller('')} />
          <p className="liens">
            <a href="#/joueurs">J’ai déjà une sauvegarde</a>
            <a href="#/credits">Crédits</a>
          </p>
        </div>
      </main>
    </div>
  )
}
