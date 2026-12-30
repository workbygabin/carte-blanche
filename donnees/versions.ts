/**
 * L'historique du site, de la version la plus récente à la plus ancienne.
 *
 * Une mise à jour en ligne = une version. Le premier numéro change avec une grande étape (un nouveau jeu, les comptes),
 * le second avec chaque mise à jour. La page Nouveautés et les fiches publiques de GitHub se lisent ici.
 */
export interface Version {
  /** « 1 », « 1.1 », « 1.2 », puis « 2 ». */
  numero: string
  /** Jour de la mise en ligne. */
  date: string
  titre: string
  changements: string[]
}

export const VERSIONS: readonly [Version, ...Version[]] = [
  {
    numero: '5.1',
    date: '2026-12-30',
    titre: 'Les départements et leurs numéros',
    changements: [
      'Chaque département se présente avec son numéro : « Où est le Var (83) ? ». Le numéro reste sur la carte et dans le bilan.',
      'Sur la carte des départements, un trait plus épais délimite les régions.',
      'La page Jeu s’ouvre sur le jeu de ta dernière leçon, ou sur Drapeaux.',
    ],
  },
  {
    numero: '5',
    date: '2026-12-26',
    titre: 'Même sans Internet',
    changements: [
      'Le jeu se télécharge tout seul, environ 4 Mo : il s’ouvre et se joue ensuite sans connexion, dans le train ou en avion. Paramètres dit quand il est prêt.',
      'Avec un compte, les parties jouées hors ligne s’envoient au retour de la connexion.',
      'Le bilan d’une partie s’affiche plus vite, surtout après des mois de jeu.',
      'Quatorze pages à lire, sans jouer : les drapeaux qui se ressemblent, les capitales, les départements… et neuf cartes vierges à imprimer.',
      'Pour ceux qui jouent avec un lecteur d’écran ou au clavier : chaque page s’annonce en s’ouvrant. Le jeu suit aussi le réglage « Augmenter le contraste » du téléphone.',
    ],
  },
  {
    numero: '4.4',
    date: '2026-12-26',
    titre: 'Une nouvelle organisation',
    changements: [
      'Un menu en bas de l’écran : Jeu, Stats, Amis et Paramètres.',
      'Stats réunit tes progrès et tes badges sur une seule page, plus courte. Les badges que tu vas bientôt gagner y sont en premier.',
      'Les mêmes stades partout : Inconnu, Découvert, Appris, Révisé. Rien n’est perdu, seuls les noms changent.',
      'En Découverte, « Jouer » relance ta dernière partie. En Consolidation, « Réviser » reprend ce que tu rates le plus, et le défi du jour laisse la place.',
      'Le compte, le mode sombre, les sauvegardes, les nouveautés et les crédits sont dans Paramètres.',
    ],
  },
  {
    numero: '4.3',
    date: '2026-12-26',
    titre: 'Quinze nouveaux badges',
    changements: [
      'Silhouettes, océans et mers, France : les trois derniers jeux ont enfin leurs badges, tous modélisés en 3D.',
      'Une girafe, un bison, une baleine, une péniche, un coq… Beaucoup ont cinq niveaux, du bronze au diamant.',
      'Tes parties déjà jouées comptent.',
      'La page des badges est rangée par famille : touche un titre pour l’ouvrir.',
    ],
  },
  {
    numero: '4.2',
    date: '2026-12-26',
    titre: 'Le clavier reste ouvert',
    changements: [
      'Sur iPhone, le clavier reste ouvert d’une réponse écrite à la suivante, même quand tu touches « Valider ».',
      'S’il s’est fermé, touche n’importe où sur la question pour le rouvrir.',
    ],
  },
  {
    numero: '4.1',
    date: '2026-12-26',
    titre: 'Des cartes plus nettes',
    changements: [
      'Océans et mers : fini les frontières dans l’eau. Chaque mer est un dégradé arrondi, qui suit les côtes de loin.',
      'Sur iPhone, un pays, une mer ou un massif choisi se colore en entier.',
      'Le clavier s’ouvre tout seul dès que la question suivante est à écrire.',
      'Plus de plafond dans le classement entre amis : tous les kilomètres de ta semaine comptent.',
      'À la fin d’une partie ou du défi du jour, les boutons sont juste sous ton résultat.',
    ],
  },
  {
    numero: '4',
    date: '2026-12-26',
    titre: 'Trois nouveaux jeux',
    changements: [
      'Silhouettes : reconnais un pays à sa seule forme.',
      'Océans et mers : place les 5 océans et 15 grandes mers sur la carte du monde.',
      'France : place les grandes villes, les régions, les départements, les massifs et les fleuves, outre-mer compris.',
      'Après une erreur, une phrase t’aide à situer le lieu : le numéro et la région d’un département, le trajet d’un fleuve, les pays autour d’une mer.',
      'Ces trois jeux font gagner des kilomètres. La carte à conquérir, elle, dépend toujours des drapeaux, des capitales et de la localisation.',
    ],
  },
  {
    numero: '3.1',
    date: '2026-12-25',
    titre: 'Découvrir ou consolider',
    changements: [
      'Un interrupteur sur l’accueil. Découverte apporte du nouveau, Consolidation ne reprend que ce que tu as déjà vu. Une pastille dit combien de pays t’attendent.',
      'En Découverte, une partie apporte cinq nouveautés au plus, au lieu de huit : tu retiens mieux.',
      'Le mode sombre est là. Il suit ton appareil, ou tu choisis dans ta page de joueur.',
      'L’XP devient des kilomètres. Rien ne change dans ce que tu gagnes, et tu gardes tout.',
      'Un nouveau badge, « Œil de lynx », pour qui sait départager les drapeaux qui se ressemblent.',
      'La page Progrès montre les mêmes chiffres sur toi que ceux que voient tes amis : tes parties du jour, ta série, ton défi, tes kilomètres.',
      'La page Amis tient en une ligne par ami. Touche un ami pour voir le détail.',
      'La première visite se lit en plusieurs écrans, un sujet à la fois.',
    ],
  },
  {
    numero: '3',
    date: '2026-12-25',
    titre: 'Une carte à conquérir',
    changements: [
      'La carte de l’accueil se colore avec ce que tu apprends. Touche-la pour voir chaque continent, et les pays bientôt conquis.',
      'Tu gagnes de l’XP quand tu avances, tu en perds un peu quand tu te trompes, et ta série compte les jours joués d’affilée. Tu peux sauter un jour par semaine sans la perdre.',
      'Il y a 31 badges en 3D à gagner. Beaucoup ont plusieurs niveaux, du bronze au diamant. Tes anciennes parties comptent déjà.',
      'Chaque jour, un défi de dix questions, les mêmes pour tout le monde. Tu n’as qu’un essai.',
      'Avec un compte, un classement entre amis repart de zéro chaque lundi. Vous voyez aussi vos séries, vos badges et vos scores au défi.',
      'En Localisation, quand quatre pays sont proposés, tu peux enfin zoomer, dézoomer et déplacer la carte pour te repérer.',
    ],
  },
  {
    numero: '2.1',
    date: '2026-12-25',
    titre: 'Tes progrès dès le premier jour',
    changements: [
      'La page Progrès montre d’abord ce que tu as découvert, puis ce qui est presque connu et connu. Fini le « 0 % » du début.',
      'Pareil pour tes amis : tu vois combien de pays ils ont découverts.',
      'La première page explique la différence entre jouer sans compte et avec un compte.',
      'Sur iPhone, les drapeaux n’ont plus de fines lignes là où deux couleurs se touchent.',
      'Le drapeau du Cap-Vert a retrouvé ses vraies proportions.',
    ],
  },
  {
    numero: '2',
    date: '2026-12-25',
    titre: 'Les comptes et les amis',
    changements: [
      'Tu peux créer un compte, avec un pseudo, une adresse e-mail et un mot de passe. Le jeu reste complet sans compte.',
      'Avec un compte, ta progression te suit sur tous tes appareils.',
      'Un lien suffit pour ajouter un ami : vous voyez vos parties du jour, vos pays connus et votre avancée par continent.',
      'Avant 15 ans, il faut l’accord d’un parent.',
      'Un compte s’efface quand tu veux, avec tout ce qu’il contient.',
      'Chacun joue sur son appareil : on n’y ajoute plus de joueurs, mais ceux qui y sont restent.',
      'La page Crédits dit ce que deviennent tes données, et comment écrire à l’auteur.',
    ],
  },
  {
    numero: '1.3',
    date: '2026-12-25',
    titre: 'Une nouvelle adresse',
    changements: [
      'Le jeu a sa propre adresse : carteblanche.workbygabin.com.',
      'Ta progression te suit : sur la première page, touche « J’ai joué à l’ancienne adresse ».',
      'Les mentions légales disent qui a créé le jeu.',
    ],
  },
  {
    numero: '1.2',
    date: '2026-12-25',
    titre: 'Ouvert à tout le monde',
    changements: [
      'Le jeu n’est plus caché aux moteurs de recherche.',
      'Un lien partagé montre une image et une phrase qui présentent le jeu.',
      'La première page dit ce qu’est le jeu, et on peut jouer tout de suite.',
      'La fin de partie rappelle comment un pays devient « Connu ».',
      'La page Crédits explique ce que deviennent tes données.',
    ],
  },
  {
    numero: '1.1',
    date: '2026-12-25',
    titre: 'Les premiers retours',
    changements: [
      'Sur téléphone, le clavier s’ouvre tout seul quand il faut écrire.',
      'Un autre nom juste reste tel que tu l’as écrit : « Beijing » n’est plus remplacé par « Pékin ».',
      'Les pays à écrire n’arrivent plus dans l’ordre où tu viens de les choisir.',
      'Le nombre de questions s’adapte à ton rythme : de 12 à 25 par partie.',
      'Sur la carte, les points des petits pays restent en place quand tu zoomes.',
      'Le marqueur d’une bonne réponse se détache du pays trouvé, et son nom ne le cache plus.',
      'Dans Progrès, chaque étape a sa couleur.',
      'Dans la barre d’une partie, une erreur est un triangle rouge plein.',
    ],
  },
  {
    numero: '1',
    date: '2026-12-25',
    titre: 'La première version jouable',
    changements: [
      'Trois jeux : Drapeaux, Capitales et Localisation, sur le monde entier ou un seul continent.',
      '195 pays, et une carte où même les plus petits se touchent du doigt.',
      'Un pays est « Connu » après trois bonnes réponses, trois jours différents. Ensuite, il revient en révision.',
      'Une page Progrès, et plusieurs joueurs sur le même appareil.',
      'Une copie de ta progression, à garder ou à ouvrir sur un autre appareil.',
    ],
  },
]

const jourEntier = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })

/** « 25 décembre 2026 ». */
export const dateDe = ({ date }: Version) => jourEntier.format(new Date(date))
