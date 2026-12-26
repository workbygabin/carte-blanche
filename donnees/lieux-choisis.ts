/**
 * Les listes choisies à la main : océans et mers, grandes villes, massifs et fleuves de France.
 * Pour en retirer ou en ajouter un, modifier ce fichier, puis lancer `node scripts/donnees/construire-france.ts`
 * ou `node scripts/donnees/construire-mers.ts`. Ne jamais changer un `code` déjà en ligne : la progression des joueurs s'y rattache.
 * Un massif qui porte le nom d'un département s'appelle « massif du Jura » : la question reste claire.
 * Dans chaque liste, les plus connus d'abord. `note` : ce qu'on lit après une erreur.
 */
import type { Pays } from './pays.ts'

type Point = [number, number]
/** Longitude et latitude du centre, demi-largeur et demi-hauteur en degrés d'équateur, puis inclinaison en degrés. */
type Ovale = [number, number, number, number, number]
interface Choisi {
  code: string
  nom: string
  article: Pays['article']
  note: string
}

/** `sources` : les noms dans Natural Earth. `reperes` : où montrer cette mer, dans l'eau. Le Pacifique est coupé en deux par le bord de la carte.
    `ovales` : ce qu'on dessine sur les petits globes. Sur la carte, voir `scripts/donnees/degrades-des-mers.ts`. */
export const MERS: readonly (Choisi & { sources: readonly string[]; reperes: readonly Point[]; ovales: readonly Ovale[] })[] = [
  { code: 'Opacifique', nom: 'océan Pacifique', article: 'l’', note: 'le plus vaste des océans, entre l’Asie, l’Océanie et l’Amérique.', reperes: [[-135, 0], [170, 25]], ovales: [[-120, -5, 50, 62, 0], [170, 4, 27, 60, 0]], sources: ['North Pacific Ocean', 'South Pacific Ocean', 'Gulf of Alaska', 'Cook Inlet', 'Golfo de Panamá', 'Columbia River', 'Bay of Plenty'] },
  { code: 'Oatlantique', nom: 'océan Atlantique', article: 'l’', note: 'entre l’Amérique, l’Europe et l’Afrique.', reperes: [[-35, 25]], ovales: [[-31, 4, 35, 72, -20]], sources: ['North Atlantic Ocean', 'South Atlantic Ocean', 'Bay of Biscay', 'Gulf of Guinea', 'Sargasso Sea', 'Gulf of Maine', 'Bay of Fundy', 'Chesapeake Bay', 'Río de la Plata', 'Golfo San Jorge', 'Amazon River'] },
  { code: 'Oindien', nom: 'océan Indien', article: 'l’', note: 'entre l’Afrique, l’Asie et l’Australie.', reperes: [[78, -22]], ovales: [[78, -20, 39, 38, 0]], sources: ['INDIAN OCEAN', 'Mozambique Channel', 'Great Australian Bight'] },
  { code: 'Oarctique', nom: 'océan Arctique', article: 'l’', note: 'autour du pôle Nord.', reperes: [[5, 84]], ovales: [[5, 81, 90, 12, 0]], sources: ['Arctic Ocean', 'Beaufort Sea', 'Chukchi Sea', 'Barents Sea', 'Kara Sea', 'Laptev Sea', 'White Sea'] },
  { code: 'Oaustral', nom: 'océan Austral', article: 'l’', note: 'autour de l’Antarctique, au sud du 60e parallèle.', reperes: [[20, -64]], ovales: [[11, -65, 120, 10, 0]], sources: ['SOUTHERN OCEAN', 'Weddell Sea', 'Ross Sea', 'Bellingshausen Sea', 'Amundsen Sea'] },
  { code: 'Omediterranee', nom: 'mer Méditerranée', article: 'la', note: 'entre l’Europe, l’Afrique et l’Asie.', reperes: [[18, 35]], ovales: [[17, 36.5, 22, 9, 3]], sources: ['Mediterranean Sea', 'Tyrrhenian Sea', 'Adriatic Sea', 'Ionian Sea', 'Golfe du Lion', 'Balearic Sea', 'Aegean Sea'] },
  { code: 'Omanche', nom: 'Manche', article: 'la', note: 'entre la France et le Royaume-Uni.', reperes: [[-2.6, 49.9]], ovales: [[-2.6, 49.9, 5, 2.6, -20]], sources: ['English Channel'] },
  { code: 'Onord', nom: 'mer du Nord', article: 'la', note: 'entre le Royaume-Uni, la Norvège et le Danemark. La France y touche près de Dunkerque.', reperes: [[3, 56.3]], ovales: [[3, 56.5, 6.5, 8, 0]], sources: ['North Sea'] },
  { code: 'Onoire', nom: 'mer Noire', article: 'la', note: 'au nord de la Turquie. Le Danube s’y jette.', reperes: [[34, 43.2]], ovales: [[34.5, 43.3, 8, 5, 0]], sources: ['Black Sea'] },
  { code: 'Orouge', nom: 'mer Rouge', article: 'la', note: 'entre l’Afrique et l’Arabie, reliée à la Méditerranée par le canal de Suez.', reperes: [[38, 20.5]], ovales: [[38, 20.5, 4.5, 13, -28]], sources: ['Red Sea'] },
  { code: 'Ocaraibes', nom: 'mer des Caraïbes', article: 'la', note: 'entre les Antilles, l’Amérique centrale et l’Amérique du Sud.', reperes: [[-74, 14.8]], ovales: [[-75, 15, 15, 8, 0]], sources: ['Caribbean Sea', 'Gulf of Honduras'] },
  { code: 'Obaltique', nom: 'mer Baltique', article: 'la', note: 'entre la Suède, la Finlande, les pays baltes et la Pologne.', reperes: [[19.6, 57.2]], ovales: [[20, 59.5, 7, 10, 20]], sources: ['Baltic Sea', 'Gulf of Bothnia', 'Gulf of Finland'] },
  { code: 'Ocaspienne', nom: 'mer Caspienne', article: 'la', note: 'fermée, entre l’Europe et l’Asie. La Volga s’y jette.', reperes: [[50.6, 42]], ovales: [[50.8, 42, 5, 8.5, -15]], sources: ['Caspian Sea'] },
  { code: 'Ochinemeridionale', nom: 'mer de Chine méridionale', article: 'la', note: 'entre la Chine, le Vietnam et les Philippines.', reperes: [[114.5, 14]], ovales: [[113.5, 13, 10, 14, 20]], sources: ['South China Sea', 'Gulf of Thailand', 'Gulf of Tonkin'] },
  { code: 'Ojapon', nom: 'mer du Japon', article: 'la', note: 'entre le Japon, la Corée et la Russie.', reperes: [[134.5, 40]], ovales: [[135, 40, 8, 10, 30]], sources: ['Sea of Japan', 'Korea Strait'] },
  { code: 'Oarabie', nom: 'mer d’Arabie', article: 'la', note: 'entre l’Arabie et l’Inde. On dit aussi mer d’Oman.', reperes: [[64.5, 15]], ovales: [[64, 14, 13, 12, 0]], sources: ['Arabian Sea'] },
  { code: 'Ocorail', nom: 'mer de Corail', article: 'la', note: 'entre l’Australie, la Nouvelle-Calédonie et le Vanuatu.', reperes: [[156, -17]], ovales: [[155, -17, 12, 11, 0]], sources: ['Coral Sea', 'Great Barrier Reef'] },
  { code: 'Ochineorientale', nom: 'mer de Chine orientale', article: 'la', note: 'entre la Chine, Taïwan et le sud du Japon.', reperes: [[125, 29.5]], ovales: [[125, 29.5, 6.5, 7.5, 20]], sources: ['East China Sea'] },
  { code: 'Obering', nom: 'mer de Béring', article: 'la', note: 'entre la Russie et l’Alaska.', reperes: [[178, 57]], ovales: [[179, 58, 12, 7, 0]], sources: ['Bering Sea', 'Bristol Bay'] },
  { code: 'Otasman', nom: 'mer de Tasman', article: 'la', note: 'entre l’Australie et la Nouvelle-Zélande.', reperes: [[160.5, -38]], ovales: [[161, -38, 11, 10, 0]], sources: ['Tasman Sea'] },
]

/**
 * Les 25 communes les plus peuplées de métropole, sans les banlieues de Paris et de Lyon, puis les trois capitales
 * de région qui n'y sont pas, puis le chef-lieu de chaque région d'outre-mer. Codes de l'Insee.
 */
export const VILLES: readonly string[] = [
  '75056', '13055', '31555', '69123', '06088', '44109', '34172', '67482', '33063', '59350', '35238', '51454', '83137', '42218', '76351',
  '49007', '21231', '38185', '13001', '30189', '72181', '63113', '29019', '80021', '37261', '45234', '76540', '2A004',
  '97411', '97611', '97209', '97302', '97105',
]

/** `source` : le nom dans Natural Earth, ou un contour simplifié. `repere` : où le montrer. */
export const MASSIFS: readonly (Choisi & { source: string | readonly Point[]; repere: Point })[] = [
  { code: 'Malpes', nom: 'Alpes', article: 'les', note: 'le mont Blanc y culmine à environ 4 807 m.', source: 'ALPS', repere: [6.95, 44.5] },
  { code: 'Mpyrenees', nom: 'Pyrénées', article: 'les', note: 'entre la France et l’Espagne. Côté français, le Vignemale atteint 3 298 m.', source: 'PYRENEES', repere: [0.6, 42.75] },
  { code: 'Mcentral', nom: 'Massif central', article: 'le', note: 'le plus vaste de France. Le puy de Sancy y culmine à 1 885 m.', source: 'Massif Central', repere: [2.3, 45] },
  { code: 'Mjura', nom: 'massif du Jura', article: 'le', note: 'entre la France et la Suisse. Son point culminant est le crêt de la Neige.', source: 'Jura', repere: [6.3, 46.85] },
  { code: 'Mvosges', nom: 'massif des Vosges', article: 'le', note: 'entre la Lorraine et l’Alsace. Le Grand Ballon y culmine à 1 424 m.', source: 'Vosges', repere: [7.15, 48.3] },
  { code: 'Mcorse', nom: 'massif corse', article: 'le', note: 'le Monte Cinto y culmine à 2 706 m.', repere: [9.03, 42.12], source: [[8.72, 42.5], [8.98, 42.58], [9.22, 42.47], [9.36, 42.25], [9.33, 41.95], [9.24, 41.65], [9.06, 41.6], [8.9, 41.8], [8.82, 42.05], [8.7, 42.27]] },
  { code: 'Marmoricain', nom: 'Massif armoricain', article: 'le', note: 'ancien et usé, de la Bretagne à l’ouest de la Normandie. Il ne dépasse pas 416 m, au mont des Avaloirs.', repere: [-2.6, 48.15], source: [[-4.6, 48.45], [-3.9, 48.62], [-3.1, 48.77], [-2.6, 48.52], [-1.75, 48.62], [-1.5, 48.85], [-1.72, 49.55], [-1.3, 49.5], [-1.0, 49.15], [-0.35, 48.95], [0.0, 48.6], [-0.05, 48.35], [-0.35, 47.95], [-0.6, 47.4], [-0.35, 46.9], [-0.55, 46.55], [-0.95, 46.55], [-1.6, 46.65], [-1.75, 47.05], [-1.95, 47.4], [-2.7, 47.65], [-3.4, 47.85], [-4.25, 47.95], [-4.1, 48.2]] },
  { code: 'Mardennes', nom: 'massif des Ardennes', article: 'le', note: 'des montagnes basses, surtout en Belgique.', source: 'Ardennes', repere: [4.75, 49.95] },
]

/** `source` : la source du tracé, puis son nom. `de` et `a` : où le fleuve commence et finit dans ce tracé. `repere` : où poser sa lettre, assez loin de celles des autres. `suite` : l'estuaire, s'il y manque. */
export const FLEUVES: readonly (Choisi & { source: 'metropole' | 'guyane'; id: string; de: Point; a: Point; repere: Point; suite?: readonly Point[] })[] = [
  { code: 'Floire', nom: 'Loire', article: 'la', note: 'du Massif central à l’Atlantique, par Orléans, Tours et Nantes.', source: 'metropole', id: '04C0000002000808543', de: [4.22, 44.84], a: [-2.17, 47.27], repere: [-0.28, 47.39] },
  { code: 'Fseine', nom: 'Seine', article: 'la', note: 'du plateau de Langres à la Manche, par Paris et Rouen.', source: 'metropole', id: '03C0000002000844903', de: [4.71, 47.49], a: [0.15, 49.43], repere: [3.65, 48.54] },
  { code: 'Frhone', nom: 'Rhône', article: 'le', note: 'des Alpes suisses à la Méditerranée, par Genève et Lyon.', source: 'metropole', id: '06C0000002000804457', de: [6.1, 46.2], a: [4.85, 43.35], repere: [4.67, 44.22] },
  { code: 'Fgaronne', nom: 'Garonne', article: 'la', note: 'des Pyrénées espagnoles à l’Atlantique, par Toulouse et Bordeaux.', source: 'metropole', id: '05C0000002000894629', de: [0.9, 42.61], a: [-0.55, 45.05], repere: [0.63, 43], suite: [[-0.65, 45.15], [-0.73, 45.28], [-0.82, 45.42], [-0.98, 45.53], [-1.12, 45.6]] },
  { code: 'Frhin', nom: 'Rhin', article: 'le', note: 'des Alpes suisses à la mer du Nord, par Strasbourg. Il sert de frontière avec l’Allemagne.', source: 'metropole', id: '02C0000002000786588', de: [7.59, 47.59], a: [8.27, 48.99], repere: [7.74, 48.32] },
  { code: 'Fmeuse', nom: 'Meuse', article: 'la', note: 'de la Haute-Marne à la mer du Nord, par la Belgique et les Pays-Bas.', source: 'metropole', id: '02C0000002000797618', de: [5.6, 47.97], a: [4.82, 50.17], repere: [5.35, 49.22] },
  { code: 'Fsomme', nom: 'Somme', article: 'la', note: 'de l’Aisne à la Manche, par Amiens.', source: 'metropole', id: '01C0000002000824194', de: [3.16, 49.8], a: [1.5, 50.22], repere: [2.4, 49.88] },
  { code: 'Fcharente', nom: 'Charente', article: 'la', note: 'de la Haute-Vienne à l’Atlantique, par Angoulême.', source: 'metropole', id: '05C0000002000863964', de: [0.77, 45.7], a: [-1.08, 45.96], repere: [-0.19, 45.68] },
  { code: 'Fadour', nom: 'Adour', article: 'l’', note: 'des Pyrénées à l’Atlantique, par Bayonne.', source: 'metropole', id: '05C0000002000898951', de: [0.17, 42.93], a: [-1.52, 43.53], repere: [-0.41, 43.77] },
  { code: 'Fvilaine', nom: 'Vilaine', article: 'la', note: 'de la Mayenne à l’Atlantique, par Rennes.', source: 'metropole', id: '04C0000002000866869', de: [-1.0, 48.15], a: [-2.38, 47.5], repere: [-1.75, 47.92] },
  { code: 'Faude', nom: 'Aude', article: 'l’', note: 'des Pyrénées à la Méditerranée, par Carcassonne.', source: 'metropole', id: '06C0000002000839758', de: [2.1, 42.55], a: [3.24, 43.21], repere: [2.1, 42.73] },
  { code: 'Fvar', nom: 'Var', article: 'le', note: 'des Alpes à la Méditerranée. Il ne coule pas dans le département du Var.', source: 'metropole', id: '06C0000002000789272', de: [6.75, 44.24], a: [7.2, 43.65], repere: [6.94, 43.95] },
  { code: 'Fmaroni', nom: 'Maroni', article: 'le', note: 'il sert en partie de frontière entre la Guyane et le Suriname.', source: 'guyane', id: '5---0000', de: [-54.6, 2.43], a: [-53.97, 5.74], repere: [-54.18, 3.8] },
  { code: 'Foyapock', nom: 'Oyapock', article: 'l’', note: 'il marque la frontière entre la Guyane et le Brésil.', source: 'guyane', id: '6---0000', de: [-53.2, 2.2], a: [-51.62, 4.24], repere: [-52.38, 2.96] },
]
