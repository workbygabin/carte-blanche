/**
 * Lieux qui ne sont pas des réponses du jeu, mais dont le nom ressemble à une réponse.
 * Sans cette liste, « Guyane » passerait pour une faute de frappe dans « Guyana ».
 */
export const FAUX_AMIS: readonly { nom: string; explication: string }[] = [
  { nom: 'Guyane', explication: 'La Guyane est une région française ; le Guyana est un pays, un peu plus à l’ouest.' },
  { nom: 'Saint-Martin', explication: 'Saint-Martin est une île des Caraïbes ; Saint-Marin est un petit pays entouré par l’Italie.' },
  { nom: 'Tasmanie', explication: 'La Tasmanie est une île d’Australie ; la Tanzanie est un pays d’Afrique.' },
  { nom: 'Bali', explication: 'Bali est une île d’Indonésie ; le Mali est un pays d’Afrique.' },
  { nom: 'Samos', explication: 'Samos est une île grecque ; Samoa est un pays d’Océanie.' },
  { nom: 'Cambridge', explication: 'Cambridge est une ville anglaise ; le Cambodge est un pays d’Asie.' },
  { nom: 'Moravie', explication: 'La Moravie est une région de Tchéquie ; la Moldavie est un pays voisin de la Roumanie.' },
  { nom: 'Amérique du Sud', explication: 'L’Amérique du Sud est un continent ; l’Afrique du Sud est un pays.' },
  { nom: 'Timor occidental', explication: 'Le Timor occidental est une région d’Indonésie ; le Timor oriental est un pays.' },
  { nom: 'Timor-Ouest', explication: 'Le Timor occidental est une région d’Indonésie ; le Timor oriental est un pays.' },
  { nom: 'Macédoine du Sud', explication: 'Le pays s’appelle Macédoine du Nord ; plus au sud, la Macédoine est une région de Grèce.' },
  { nom: 'Maroni', explication: 'Le Maroni est un fleuve d’Amérique du Sud ; Moroni est la capitale des Comores.' },
  { nom: 'Canaries', explication: 'Les Canaries sont des îles espagnoles ; Castries est la capitale de Sainte-Lucie.' },
  { nom: 'San Diego', explication: 'San Diego est une ville des États-Unis ; Santiago est la capitale du Chili.' },
]

/** Réponses incomplètes : on demande de préciser, sans pénalité, seulement si le pays attendu est concerné. */
export const A_PRECISER: readonly { nom: string; pour: readonly string[]; message: string }[] = [
  { nom: 'Congo', pour: ['CD', 'CG'], message: 'Deux pays s’appellent Congo. Précise lequel.' },
  { nom: 'Corée', pour: ['KP', 'KR'], message: 'Il y a deux Corées. Précise laquelle.' },
  { nom: 'Angleterre', pour: ['GB'], message: 'L’Angleterre n’est qu’une partie du pays. On cherche le nom du pays entier.' },
  { nom: 'Grande-Bretagne', pour: ['GB'], message: 'La Grande-Bretagne est la plus grande île du pays. On cherche le nom du pays entier.' },
  { nom: 'GB', pour: ['GB'], message: 'La Grande-Bretagne est la plus grande île du pays. On cherche le nom du pays entier.' },
  { nom: 'Hollande', pour: ['NL'], message: 'La Hollande n’est qu’une région du pays. On cherche le nom du pays entier.' },
  { nom: 'Amérique', pour: ['US'], message: 'L’Amérique est un continent. On cherche le nom du pays.' },
  { nom: 'America', pour: ['US'], message: 'L’Amérique est un continent. On cherche le nom du pays.' },
  { nom: 'Arabie', pour: ['SA'], message: 'Plusieurs pays se partagent l’Arabie. On cherche le nom complet.' },
  { nom: 'Timor', pour: ['TL'], message: 'Deux pays se partagent l’île de Timor. On cherche le nom complet.' },
  { nom: 'Grenadines', pour: ['VC'], message: 'Les Grenadines ne sont qu’une partie du pays. On cherche le nom complet.' },
  { nom: 'Dominicaine', pour: ['DO'], message: 'Il manque le début du nom.' },
  { nom: 'Zaïre', pour: ['CD'], message: 'C’est l’ancien nom du pays, jusqu’en 1997. On cherche le nom actuel.' },
  { nom: 'Haute-Volta', pour: ['BF'], message: 'C’est l’ancien nom du pays, jusqu’en 1984. On cherche le nom actuel.' },
]
