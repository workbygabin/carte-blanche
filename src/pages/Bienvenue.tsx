import { SITE } from '../config/site.ts'
import { aller } from '../adresse.ts'
import { Logo } from '../ui/Logo.tsx'
import { Mascotte } from '../ui/Mascotte.tsx'
import { FormulaireJoueur } from './FormulaireJoueur.tsx'

/** Safari sur iPhone et iPad, hors écran d'accueil : la progression peut y être effacée. */
const dansSafariMobile = () => (navigator as { standalone?: boolean }).standalone === false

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
          <FormulaireJoueur question="Comment on t’appelle ?" bouton="C’est parti" surFait={() => aller('')} />
          {dansSafariMobile() && (
            <p className="conseil">
              <strong>Sur iPhone et iPad, fais d’abord ceci :</strong> touche Partager, puis « Sur l’écran d’accueil », et joue depuis
              la nouvelle icône. Sinon, Safari peut effacer ta progression après une semaine sans jouer.
            </p>
          )}
          <p className="liens">
            <a href="#/joueurs">J’ai déjà une sauvegarde</a>
            <a href="#/credits">Crédits</a>
          </p>
        </div>
      </main>
    </div>
  )
}
