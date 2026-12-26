import { useEffect, useRef } from 'react'
import { aller } from '../adresse.ts'
import { FICHES } from '../config/fiches.ts'
import { SITE } from '../config/site.ts'
import { Icone } from '../ui/Icone.tsx'
import { Logo } from '../ui/Logo.tsx'
import { type Humeur, Mascotte } from '../ui/Mascotte.tsx'
import { prendreLeFocus } from '../ui/prendreLeFocus.ts'
import { surOrdinateur } from '../ui/surOrdinateur.ts'
import { FormulaireJoueur } from './FormulaireJoueur.tsx'

/** `standalone` n'existe que chez Apple. Safari sur Mac l'a aussi. */
const surIphone = () => 'standalone' in navigator
const dejaInstalle = () => (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches

type Etape = 'jeu' | 'installer' | 'compte' | 'pseudo'

/** Sur ordinateur, ou depuis l'icône, il n'y a rien à installer. */
const etapesUtiles = (): Etape[] => ['jeu', ...(surOrdinateur() || dejaInstalle() ? [] : ['installer' as const]), 'compte', 'pseudo']

/** Pour un inconnu, et pour les moteurs de recherche, qui ne voient que cette page. */
function Presentation() {
  return (
      <section className="presentation">
        <h2>Six jeux de géographie</h2>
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
          <li>
            <strong>Silhouettes</strong> : quel pays a cette forme ?
          </li>
          <li>
            <strong>Océans et mers</strong> : où sont-ils sur la carte du monde ?
          </li>
          <li>
            <strong>France</strong> : où sont les grandes villes, les régions, les départements, les massifs et les fleuves ?
          </li>
        </ul>
        <p>Chaque partie est un quiz de quelques minutes, sur le monde entier, un seul continent ou la France. Sans publicité.</p>
      </section>
  )
}

/** Les pages qui se lisent sans jouer. Ces liens les font aussi connaître aux moteurs de recherche. */
function ALire() {
  return (
    <nav className="a-lire" aria-labelledby="a-lire">
      <h2 id="a-lire">Pour réviser en lisant</h2>
      <ul>
        {Object.values(FICHES).map(({ adresse, nom }) => (
          <li key={adresse}>
            <a href={adresse}>{nom}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Avant de choisir un pseudo : la progression ne passe pas du navigateur à l'icône. Les mots sont ceux du téléphone. */
function Installer() {
  return (
    <div className="conseil">
      <ol>
        {surIphone() ? (
          <>
            <li>Touche « Partager ». Sur un iPhone récent, c’est dans le menu à côté de l’adresse.</li>
            <li>Choisis « Sur l’écran d’accueil ». Il est parfois caché sous « En voir plus ».</li>
          </>
        ) : (
          <>
            <li>Ouvre le menu de ton navigateur : trois points ou trois traits, à côté de l’adresse.</li>
            <li>Choisis « Ajouter à l’écran d’accueil » ou « Installer l’application ».</li>
          </>
        )}
        <li>Ferme cette page, et joue depuis la nouvelle icône.</li>
      </ol>
      <p>
        <strong>Fais-le avant de jouer.</strong>{' '}
        {surIphone()
          ? 'Ta progression ne passe pas de Safari à l’icône, et Safari peut l’effacer après une semaine sans jouer.'
          : 'Tu joueras en plein écran, et ta progression sera mieux gardée.'}
      </p>
    </div>
  )
}

/** Les deux façons de jouer, et ce que chacune fait des données. Le détail est dans la page Crédits. */
function Choix({ suivante }: { suivante: string }) {
  return (
    <div className="facons">
      <section>
        <h2>Sans compte</h2>
        <ul>
          <li>Tout le jeu, et rien n’est envoyé : ta progression reste sur cet appareil.</li>
          <li>Pour changer d’appareil, il faut copier une sauvegarde à la main, à chaque fois.</li>
          <li>Pas d’amis ni de classement.</li>
        </ul>
        <div className="boutons">
          <a className="bouton" href={suivante}>
            Jouer sans compte
          </a>
        </div>
      </section>
      <section>
        <h2>Avec un compte</h2>
        <ul>
          <li>Ta progression te suit sur tous tes appareils.</li>
          <li>Tu peux ajouter des amis et te mesurer à eux.</li>
          <li>Ton e-mail, ton pseudo, tes parties et tes amis sont gardés en ligne. Tu peux tout effacer.</li>
        </ul>
        <div className="boutons">
          <a className="bouton" href="#/compte">
            Créer un compte
          </a>
          <a className="lien" href="#/compte/connexion">
            J’ai déjà un compte
          </a>
        </div>
      </section>
      <p className="aide">Tu pourras créer un compte plus tard : ta progression te suivra.</p>
    </div>
  )
}

const TITRES: Record<Etape, { titre: string; phrase: string; humeur: Humeur }> = {
  jeu: { titre: SITE.accroche, phrase: 'Un jeu de géographie gratuit : les drapeaux, les capitales et la carte des 195 pays du monde.', humeur: 'contente' },
  installer: { titre: 'Ajoute le jeu à ton écran d’accueil', phrase: 'Il s’ouvrira comme une application, sans passer par un magasin.', humeur: 'encourage' },
  compte: { titre: 'Avec ou sans compte ?', phrase: 'Le jeu est le même, et gratuit dans les deux cas.', humeur: 'neutre' },
  pseudo: { titre: 'Comment on t’appelle ?', phrase: 'Dernière étape avant ta première partie.', humeur: 'fete' },
}

/** Première visite : une chose à lire à la fois. Chaque étape a son adresse, pour que « Retour » marche. */
export function Bienvenue({ etape: demandee }: { etape: string }) {
  const etapes = etapesUtiles()
  const rang = Math.max(0, etapes.indexOf(demandee as Etape))
  const etape = etapes[rang]!
  const adresse = (n: number) => `#/${n > 0 ? `bienvenue/${etapes[n]}` : ''}`
  const { titre, phrase, humeur } = TITRES[etape]
  const annonce = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    scrollTo(0, 0)
    if (rang) prendreLeFocus(annonce.current)
  }, [rang])

  return (
    <div className="ecran">
      <main className={`bienvenue bienvenue--${etape}`}>
        <div className="affiche">
          {rang > 0 && (
            <a className="bouton-rond" href={adresse(rang - 1)} aria-label="Étape précédente">
              <Icone nom="retour" />
            </a>
          )}
          <Logo />
          <Mascotte humeur={humeur} />
          <h1 ref={annonce} tabIndex={-1}>
            {titre}
          </h1>
          <p>{phrase}</p>
        </div>
        <div className="corps">
          <p className="etapes">
            <span className="discret">
              Étape {rang + 1} sur {etapes.length}
            </span>
            {etapes.map((e, i) => (
              <i key={e} className={i <= rang ? 'faite' : undefined} />
            ))}
          </p>
          {etape === 'jeu' && <Presentation />}
          {etape === 'installer' && <Installer />}
          {etape === 'compte' && <Choix suivante={adresse(rang + 1)} />}
          {etape === 'pseudo' && <FormulaireJoueur question="Choisis un pseudo" bouton="C’est parti" surFait={() => aller('', { remplacer: true })} />}
          {(etape === 'jeu' || etape === 'installer') && (
            <a className={etape === 'jeu' ? 'bouton' : 'bouton bouton--contour'} href={adresse(rang + 1)}>
              {etape === 'jeu' ? 'Continuer' : 'Continuer sans l’icône'}
            </a>
          )}
          {etape === 'jeu' && (
            <p className="liens">
              <a href="#/compte/connexion">J’ai déjà un compte</a>
              <a href="#/parametres">J’ai déjà une sauvegarde</a>
              <a href="#/credits">Crédits et mentions légales</a>
            </p>
          )}
          {etape === 'jeu' && <ALire />}
        </div>
      </main>
    </div>
  )
}
