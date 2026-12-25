/**
 * Drapeaux faciles à confondre.
 *
 * Les phrases décrivent ce qui se voit sur les drapeaux du jeu. Elles nomment
 * toujours tous les pays du groupe, pour servir quelle que soit la confusion.
 */

export interface Jumeaux {
  codes: [string, string]
  /** Indice donné quand il faut écrire le nom, pour ne pas jouer à pile ou face. */
  indices: Record<string, string>
  difference: string
}

/** Presque identiques : jamais ensemble dans un QCM, et une confusion ne coûte rien. */
export const JUMEAUX: readonly Jumeaux[] = [
  {
    codes: ['TD', 'RO'],
    indices: { TD: 'Ce pays est en Afrique.', RO: 'Ce pays est en Europe.' },
    difference: 'Le Tchad et la Roumanie ont presque le même drapeau : le bleu du Tchad est un peu plus foncé.',
  },
  {
    codes: ['ID', 'MC'],
    indices: { ID: 'Ce pays est en Asie.', MC: 'Ce pays est en Europe.' },
    difference: 'L’Indonésie et Monaco ont les mêmes couleurs : le drapeau de Monaco est plus proche du carré, celui de l’Indonésie plus allongé.',
  },
  {
    codes: ['NL', 'LU'],
    indices: { NL: 'Ce pays a une côte sur la mer.', LU: 'Ce pays n’a pas accès à la mer.' },
    difference: 'Les Pays-Bas et le Luxembourg ont les mêmes bandes : le bleu du Luxembourg est plus clair.',
  },
  {
    codes: ['SV', 'NI'],
    indices: {
      SV: 'Ce pays n’a de côtes que sur l’océan Pacifique.',
      NI: 'Ce pays a des côtes sur le Pacifique et sur la mer des Caraïbes.',
    },
    difference: 'Le Salvador et le Nicaragua ont les mêmes bandes : l’emblème du Salvador est entouré de feuilles vertes, pas celui du Nicaragua.',
  },
]

export interface Famille {
  codes: string[]
  difference: string
}

/** Ressemblants, mais faciles à départager : de bonnes mauvaises réponses de QCM. */
export const FAMILLES: readonly Famille[] = [
  // Même dessin, un emblème change.
  { codes: ['EG', 'IQ', 'YE'], difference: 'Au milieu : un aigle pour l’Égypte, une inscription verte pour l’Irak, rien pour le Yémen.' },
  { codes: ['RU', 'SI', 'SK'], difference: 'Blanc, bleu, rouge pour les trois : aucun blason pour la Russie, un petit pour la Slovénie, un grand pour la Slovaquie.' },
  { codes: ['AU', 'NZ'], difference: 'Six étoiles blanches pour l’Australie, quatre étoiles rouges pour la Nouvelle-Zélande.' },
  { codes: ['FJ', 'TV'], difference: 'Un blason pour les Fidji, neuf étoiles jaunes pour les Tuvalu.' },
  { codes: ['CO', 'EC', 'VE'], difference: 'Jaune, bleu, rouge pour les trois : un blason pour l’Équateur, huit étoiles pour le Venezuela, rien de plus pour la Colombie.' },
  { codes: ['MD', 'AD', 'RO', 'TD'], difference: 'Au milieu : un aigle pour la Moldavie, un blason pour Andorre, rien pour la Roumanie et le Tchad.' },
  { codes: ['HN', 'SV', 'NI'], difference: 'Cinq étoiles pour le Honduras, un emblème au milieu pour le Salvador et le Nicaragua.' },
  { codes: ['JO', 'PS'], difference: 'Le triangle rouge porte une étoile blanche pour la Jordanie, rien pour la Palestine.' },
  { codes: ['SG', 'ID', 'MC'], difference: 'Un croissant et cinq étoiles pour Singapour, rien pour l’Indonésie et Monaco.' },
  { codes: ['PY', 'HR', 'NL', 'LU'], difference: 'Rouge, blanc, bleu : un damier pour la Croatie, un petit emblème rond pour le Paraguay, rien pour les Pays-Bas et le Luxembourg.' },
  { codes: ['IT', 'MX'], difference: 'Vert, blanc, rouge pour les deux : un aigle au milieu pour le Mexique, rien pour l’Italie.' },
  { codes: ['ML', 'SN'], difference: 'Vert, jaune, rouge pour les deux : une étoile verte au milieu pour le Sénégal, rien pour le Mali.' },
  { codes: ['BO', 'GH'], difference: 'Rouge, jaune, vert pour les deux : une étoile noire pour le Ghana, un blason pour la Bolivie.' },
  { codes: ['IN', 'NE'], difference: 'Au milieu : une roue bleue pour l’Inde, un disque orange pour le Niger.' },
  { codes: ['LT', 'MM'], difference: 'Jaune, vert, rouge pour les deux : une grande étoile blanche pour la Birmanie, rien pour la Lituanie.' },
  { codes: ['SD', 'EG', 'IQ', 'YE'], difference: 'Rouge, blanc, noir pour les quatre : un triangle vert côté mât pour le Soudan, un aigle au milieu pour l’Égypte, une inscription verte pour l’Irak, rien pour le Yémen.' },
  { codes: ['CR', 'KP'], difference: 'Bleu, blanc, rouge, blanc, bleu pour les deux : une étoile rouge dans un rond blanc pour la Corée du Nord, rien pour le Costa Rica.' },
  { codes: ['FM', 'SO'], difference: 'Quatre étoiles pour la Micronésie, une seule pour la Somalie.' },
  // Mêmes couleurs, autre ordre ou autre forme.
  { codes: ['IE', 'CI'], difference: 'Mêmes couleurs, ordre inversé : côté mât, c’est vert pour l’Irlande et orange pour la Côte d’Ivoire.' },
  { codes: ['IE', 'IT', 'CI'], difference: 'De gauche à droite : vert, blanc, orange pour l’Irlande ; vert, blanc, rouge pour l’Italie ; orange, blanc, vert pour la Côte d’Ivoire.' },
  { codes: ['BE', 'TD', 'RO'], difference: 'Côté mât, c’est noir pour la Belgique, bleu pour le Tchad et la Roumanie.' },
  { codes: ['AT', 'PE'], difference: 'Rouge, blanc, rouge pour les deux : des bandes horizontales pour l’Autriche, verticales pour le Pérou.' },
  { codes: ['ET', 'BO', 'GH'], difference: 'De haut en bas : vert, jaune, rouge avec un disque bleu pour l’Éthiopie ; rouge, jaune, vert avec un blason pour la Bolivie, avec une étoile noire pour le Ghana.' },
  { codes: ['ML', 'GN'], difference: 'Mêmes couleurs, ordre inversé : côté mât, c’est vert pour le Mali et rouge pour la Guinée.' },
  { codes: ['PL', 'ID', 'MC'], difference: 'Le blanc est en haut pour la Pologne, en bas pour l’Indonésie et Monaco.' },
  { codes: ['TH', 'CR'], difference: 'La large bande du milieu est bleue pour la Thaïlande, rouge pour le Costa Rica.' },
  { codes: ['BH', 'QA'], difference: 'Rouge à cinq pointes pour Bahreïn, bordeaux à neuf pointes pour le Qatar.' },
  { codes: ['AT', 'LV', 'LB'], difference: 'Rouge vif pour l’Autriche, rouge foncé avec une bande blanche plus fine pour la Lettonie, un cèdre vert pour le Liban.' },
  { codes: ['BE', 'DE'], difference: 'Des bandes verticales pour la Belgique, horizontales pour l’Allemagne.' },
  { codes: ['HU', 'BG', 'IR', 'TJ'], difference: 'De haut en bas : rouge, blanc, vert pour la Hongrie, et pour le Tadjikistan avec une couronne dorée ; blanc, vert, rouge pour la Bulgarie ; vert, blanc, rouge avec un emblème pour l’Iran.' },
  { codes: ['GA', 'SL', 'UZ'], difference: 'De haut en bas : vert, jaune, bleu pour le Gabon ; vert, blanc, bleu pour la Sierra Leone ; bleu, blanc, vert avec un croissant pour l’Ouzbékistan.' },
  { codes: ['HT', 'LI'], difference: 'Un blason au milieu pour Haïti, une couronne dorée dans le coin pour le Liechtenstein.' },
  { codes: ['AR', 'GT', 'HN'], difference: 'Un soleil pour l’Argentine, des bandes verticales pour le Guatemala, cinq étoiles pour le Honduras.' },
  { codes: ['AR', 'GT', 'HN', 'SV', 'NI'], difference: 'Bleu clair pour l’Argentine (avec un soleil) et le Guatemala (bandes verticales) ; bleu plus foncé pour le Honduras (cinq étoiles), le Salvador et le Nicaragua (un emblème rond).' },
  { codes: ['RU', 'BG', 'NL', 'LU'], difference: 'De haut en bas : blanc, bleu, rouge pour la Russie ; blanc, vert, rouge pour la Bulgarie ; rouge, blanc, bleu pour les Pays-Bas et le Luxembourg.' },
  { codes: ['RS', 'HR', 'SI', 'SK', 'RU'], difference: 'De haut en bas : rouge, bleu, blanc pour la Serbie ; rouge, blanc, bleu avec un damier pour la Croatie ; blanc, bleu, rouge pour la Slovénie, la Slovaquie et la Russie.' },
  // Familles.
  { codes: ['NO', 'IS', 'DK', 'SE', 'FI'], difference: 'Croix bleue bordée de blanc sur rouge pour la Norvège, rouge bordée de blanc sur bleu pour l’Islande, blanche sur rouge pour le Danemark, jaune sur bleu pour la Suède, bleue sur blanc pour la Finlande.' },
  { codes: ['SY', 'AE', 'KW', 'JO', 'PS', 'SD'], difference: 'Trois étoiles rouges pour la Syrie, une bande rouge côté mât pour les Émirats arabes unis, une forme noire pour le Koweït, un triangle vert pour le Soudan, un triangle rouge pour la Jordanie (avec une étoile) et la Palestine.' },
  { codes: ['KE', 'MW', 'SS'], difference: 'Un bouclier pour le Kenya, un soleil levant pour le Malawi, un triangle bleu avec une étoile pour le Soudan du Sud.' },
  { codes: ['TR', 'TN'], difference: 'Croissant blanc sur fond rouge pour la Turquie, croissant rouge dans un rond blanc pour la Tunisie.' },
  { codes: ['CN', 'VN', 'MA'], difference: 'Cinq étoiles jaunes pour la Chine, une seule pour le Vietnam, une étoile verte pour le Maroc.' },
  { codes: ['DZ', 'PK', 'TM', 'MR'], difference: 'Moitié vert, moitié blanc avec un croissant rouge pour l’Algérie, une bande blanche côté mât pour le Pakistan, une bande de motifs pour le Turkménistan, un croissant jaune couché pour la Mauritanie.' },
  { codes: ['US', 'LR', 'MY'], difference: 'Dans le coin : cinquante étoiles pour les États-Unis, une seule pour le Liberia, un croissant jaune pour la Malaisie.' },
  { codes: ['JP', 'BD', 'PW'], difference: 'Disque rouge sur blanc pour le Japon, rouge sur vert pour le Bangladesh, jaune sur bleu pour les Palaos.' },
  { codes: ['CZ', 'PH'], difference: 'Un triangle bleu pour la Tchéquie, un triangle blanc avec un soleil pour les Philippines.' },
  { codes: ['GR', 'UY'], difference: 'Dans le coin : une croix blanche pour la Grèce, un soleil pour l’Uruguay.' },
  { codes: ['CH', 'DK', 'TO', 'GE'], difference: 'Croix blanche au centre pour la Suisse, décalée vers le mât pour le Danemark ; croix rouge dans le coin pour les Tonga, cinq croix rouges pour la Géorgie.' },
  { codes: ['TZ', 'KN', 'NA', 'TT'], difference: 'Une diagonale pour les quatre : vert et bleu pour la Tanzanie, deux étoiles pour Saint-Christophe-et-Niévès, un soleil pour la Namibie, fond rouge pour Trinité-et-Tobago.' },
  { codes: ['CM', 'SN', 'ML', 'GN'], difference: 'Vert, rouge, jaune avec une étoile jaune pour le Cameroun ; vert, jaune, rouge avec une étoile verte pour le Sénégal, sans étoile pour le Mali ; rouge, jaune, vert pour la Guinée.' },
]

/** Tous les groupes de drapeaux à ne pas confondre, jumeaux compris. */
export const GROUPES_RESSEMBLANTS: readonly (readonly string[])[] = [...JUMEAUX, ...FAMILLES].map(({ codes }) => codes)
export const DRAPEAUX_RESSEMBLANTS: ReadonlySet<string> = new Set(GROUPES_RESSEMBLANTS.flat())

export function jumeauDe(code: string): string | undefined {
  const paire = JUMEAUX.find((j) => j.codes.includes(code))
  return paire?.codes.find((c) => c !== code)
}

/** Drapeaux ressemblants, les plus proches d'abord, sans jamais le jumeau. */
export function drapeauxProches(code: string): string[] {
  const jumeau = jumeauDe(code)
  const proches = FAMILLES.filter((f) => f.codes.includes(code)).flatMap((f) => f.codes)
  return [...new Set(proches)].filter((c) => c !== code && c !== jumeau)
}

/** La phrase qui départage deux drapeaux, si on en a une. */
export function differenceEntre(a: string, b: string): string | undefined {
  const jumeaux = JUMEAUX.find((j) => j.codes.includes(a) && j.codes.includes(b))
  if (jumeaux) return jumeaux.difference
  // La famille la plus petite donne la phrase la plus précise.
  return FAMILLES.filter((f) => f.codes.includes(a) && f.codes.includes(b)).sort((x, y) => x.codes.length - y.codes.length)[0]?.difference
}
