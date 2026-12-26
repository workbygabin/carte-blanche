/** Les badges. Presque tous se recalculent depuis les parties ; les autres viennent des `Faits`, gardés à part. */
import { CONTINENTS, type Continent, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { DRAPEAUX_RESSEMBLANTS } from '../../donnees/drapeaux-proches.ts'
import { type Jeu, JEUX, JEUX_DE_CONQUETE, type JeuDeConquete, notionsDe, ORDRE_DES_JEUX } from './jeux.ts'
import { type GroupeDeLieux, GROUPES_DE_LIEUX, type Palmares } from './palmares.ts'

/** Ce que les parties ne disent pas. Une fois vrai, c'est pour toujours : perdre un ami ne retire pas un badge. */
export interface Faits {
  compte: boolean
  /** Le plus d'amis à la fois. */
  amis: number
  /** A déjà fini une semaine en tête de ses amis. */
  premier: boolean
}
export const AUCUN_FAIT: Faits = { compte: false, amis: 0, premier: false }

/** Les jeux qui ont un badge par continent. Les silhouettes en sont, sans compter dans la conquête. */
type JeuParContinent = JeuDeConquete | 'silhouette'
const JEUX_PAR_CONTINENT: readonly JeuParContinent[] = [...JEUX_DE_CONQUETE, 'silhouette']

export type Famille = 'regularite' | 'conquete' | 'amis' | Jeu
export const FAMILLES: Record<Famille, string> = {
  regularite: 'Au fil des jours',
  conquete: 'Conquête',
  ...(Object.fromEntries(ORDRE_DES_JEUX.map((jeu) => [jeu, JEUX[jeu].nom])) as Record<Jeu, string>),
  amis: 'Entre amis',
}

export interface Badge {
  id: string
  famille: Famille
  nom: string
  /** Ce qu'il faut faire pour atteindre ce palier. */
  but: (palier: number) => string
  /** Un palier par niveau, du plus facile au plus difficile. */
  paliers: readonly number[]
  valeur: (palmares: Palmares, faits: Faits) => number
}

const POURCENTS = [10, 25, 50, 75, 100]

const NOMS: Record<JeuParContinent, Record<Continent | 'monde', string>> = {
  drapeau: {
    afrique: 'Crinière au vent',
    'amerique-nord': 'Plumes et étoiles',
    'amerique-sud': 'Couleurs des Andes',
    asie: 'Soies et dragons',
    europe: 'Croix et rayures',
    oceanie: 'Voiles du Pacifique',
    monde: 'Porte-drapeau du monde',
  },
  capitale: {
    afrique: 'Cités du soleil',
    'amerique-nord': 'Gratte-ciel',
    'amerique-sud': 'Villes d’altitude',
    asie: 'Mille lanternes',
    europe: 'Vieilles pierres',
    oceanie: 'Ports du bout du monde',
    monde: 'Carnet d’adresses du monde',
  },
  localisation: {
    afrique: 'Piste des dunes',
    'amerique-nord': 'Route des grands lacs',
    'amerique-sud': 'Fil de l’Amazone',
    asie: 'Route de la soie',
    europe: 'Tour d’Europe',
    oceanie: 'D’île en île',
    monde: 'Boussole vivante',
  },
  silhouette: {
    afrique: 'Ombres de la savane',
    'amerique-nord': 'Grandes plaines',
    'amerique-sud': 'Pas de jaguar',
    asie: 'Ombre de bambou',
    europe: 'Bois de cerf',
    oceanie: 'Grand bond',
    monde: 'Pièce par pièce',
  },
}

const DANS: Record<Continent | 'monde', string> = {
  afrique: 'd’Afrique',
  'amerique-nord': 'd’Amérique du Nord et centrale',
  'amerique-sud': 'd’Amérique du Sud',
  asie: 'd’Asie',
  europe: 'd’Europe',
  oceanie: 'd’Océanie',
  monde: 'du monde',
}

const enPart = (total: number) => POURCENTS.map((p) => Math.ceil((total * p) / 100))

/** « 14 drapeaux d'Afrique » : un nombre se compte, un pourcentage non. */
const buts: Record<JeuParContinent, (n: number | string, ou: string) => string> = {
  drapeau: (n, ou) => `Amener ${n} drapeau${n === 1 ? '' : 'x'} ${ou} à « Révisé »`,
  capitale: (n, ou) => `Amener ${n} capitale${n === 1 ? '' : 's'} ${ou} à « Révisé »`,
  localisation: (n, ou) => `Amener la place de ${n} pays ${ou} à « Révisé »`,
  silhouette: (n, ou) => `Amener la silhouette de ${n} pays ${ou} à « Révisé »`,
}

const pays = JEUX_PAR_CONTINENT.flatMap((jeu): Badge[] => [
  ...CONTINENTS.map(({ id }): Badge => {
    const total = notionsDe(jeu, id).length
    return {
      id: `${jeu}-${id}`,
      famille: jeu,
      nom: NOMS[jeu][id],
      but: (n) => buts[jeu](n, DANS[id]),
      paliers: enPart(total),
      valeur: ({ connus }) => connus[jeu][id],
    }
  }),
  {
    id: `${jeu}-monde`,
    famille: jeu,
    nom: NOMS[jeu].monde,
    but: (n) => buts[jeu](jeu === 'localisation' || jeu === 'silhouette' ? `${n}` : `les ${n}`, DANS.monde),
    paliers: [notionsDe(jeu).length],
    valeur: ({ connusDuMonde }) => connusDuMonde[jeu],
  },
])

/** Un badge par groupe de lieux : son nom, puis comment ils se comptent. */
const lieux = ([
  ['oceans', 'mers', 'Souffle du large', 'océan', 'océans'],
  ['mers', 'mers', 'Loup de mer', 'mer', 'mers'],
  ['villes', 'france', 'Grandes lignes', 'grande ville de France', 'grandes villes de France'],
  ['regions', 'france', 'Plateau de fromages', 'région', 'régions'],
  ['departements', 'france', 'Plaque par plaque', 'département', 'départements'],
  ['massifs', 'france', 'Grand air', 'massif de France', 'massifs de France'],
  ['fleuves', 'france', 'Vogue la péniche', 'fleuve de France', 'fleuves de France'],
] as const satisfies readonly (readonly [GroupeDeLieux, Jeu, string, string, string])[]).map(
  ([id, famille, nom, un, plusieurs]): Badge => ({
    id,
    famille,
    nom,
    but: (n) => `Amener ${n} ${n === 1 ? un : plusieurs} à « Révisé »`,
    paliers: enPart(GROUPES_DE_LIEUX[id].size),
    valeur: ({ lieuxConnus }) => lieuxConnus[id],
  }),
)

const enChiffres = (n: number) => n.toLocaleString('fr-FR')
const lecons = (n: number) => `${enChiffres(n)} partie${n > 1 ? 's' : ''}`

/** Ne jamais changer un `id` : il est gardé en ligne. */
export const BADGES: readonly Badge[] = [
  { id: 'serie', famille: 'regularite', nom: 'Au long cours', but: (n) => `Jouer ${n} jours d’affilée`, paliers: [7, 15, 30, 50, 75, 100, 200, 300, 365, 1000], valeur: (p) => p.serie.record },
  { id: 'journee', famille: 'regularite', nom: 'Grande étape', but: (n) => `Faire ${lecons(n)} en une journée`, paliers: [1, 3, 5, 10, 25, 50], valeur: (p) => p.leconsEnUnJour },
  { id: 'lecons', famille: 'regularite', nom: 'Globe-trotteur', but: (n) => `Faire ${lecons(n)} en tout`, paliers: [1, 10, 100, 1000], valeur: (p) => p.lecons },
  { id: 'xp', famille: 'regularite', nom: 'Soif d’horizons', but: (n) => `Parcourir ${enChiffres(n)} km en tout`, paliers: [10, 100, 1000, 10_000, 100_000, 1_000_000], valeur: (p) => p.xp },
  { id: 'pays', famille: 'conquete', nom: 'Première conquête', but: () => 'Amener un pays entier à « Révisé » : drapeau, capitale et place', paliers: [1], valeur: (p) => p.conquis },
  { id: 'continents', famille: 'conquete', nom: 'Un pied partout', but: () => 'Amener un pays entier à « Révisé » dans chaque continent', paliers: [CONTINENTS.length], valeur: (p) => p.continentsConquis },
  { id: 'tout', famille: 'conquete', nom: 'Carte blanche', but: (n) => `Amener les ${n} pays du monde entiers à « Révisé »`, paliers: [TOUS_LES_PAYS.length], valeur: (p) => p.conquis },
  ...pays,
  { id: 'sosies', famille: 'drapeau', nom: 'Œil de lynx', but: (n) => `Amener à « Révisé » ${n} drapeaux qui se ressemblent`, paliers: enPart(DRAPEAUX_RESSEMBLANTS.size), valeur: (p) => p.sosies },
  ...lieux,
  { id: 'france', famille: 'france', nom: 'Cocorico', but: (n) => `Amener les ${n} lieux de France à « Révisé » : villes, régions, départements, massifs et fleuves`, paliers: [notionsDe('france').length], valeur: (p) => p.franceConnue },
  { id: 'compte', famille: 'amis', nom: 'Passeport', but: () => 'Créer un compte', paliers: [1], valeur: (_, f) => Number(f.compte) },
  { id: 'amis', famille: 'amis', nom: 'Compagnons de route', but: (n) => `Ajouter ${n} ami${n > 1 ? 's' : ''}`, paliers: [1, 3, 5, 10], valeur: (_, f) => f.amis },
  { id: 'premier', famille: 'amis', nom: 'Tête de cordée', but: () => 'Finir une semaine premier du classement entre amis', paliers: [1], valeur: (_, f) => Number(f.premier) },
]

/** Les matières des badges, de la plus simple à la plus rare. */
export const MATIERES = {
  bronze: 'bronze',
  argent: 'argent',
  or: 'or',
  emeraude: 'émeraude',
  saphir: 'saphir',
  rubis: 'rubis',
  amethyste: 'améthyste',
  obsidienne: 'obsidienne',
  opale: 'opale',
  diamant: 'diamant',
} as const
export type Matiere = keyof typeof MATIERES

/** Selon le nombre de niveaux. Le dernier est toujours en diamant. */
const ECHELLES: Record<number, readonly Matiere[]> = {
  1: ['diamant'],
  4: ['bronze', 'argent', 'or', 'diamant'],
  5: ['bronze', 'argent', 'or', 'saphir', 'diamant'],
  6: ['bronze', 'argent', 'or', 'saphir', 'rubis', 'diamant'],
  10: Object.keys(MATIERES) as Matiere[],
}
/** Les badges d'un seul niveau qui se gagnent vite. */
const FACILES: Partial<Record<string, Matiere>> = { compte: 'argent', pays: 'argent', continents: 'or' }

/** Une matière par niveau. */
export const matieresDe = ({ id, paliers }: Badge): readonly Matiere[] => (FACILES[id] ? [FACILES[id]] : ECHELLES[paliers.length]!)

/** Le niveau atteint pour chaque badge gagné. */
export type Niveaux = ReadonlyMap<string, number>

export function niveauxDe(palmares: Palmares, faits: Faits): Niveaux {
  const niveaux = new Map<string, number>()
  for (const { id, paliers, valeur } of BADGES) {
    const atteinte = valeur(palmares, faits)
    const niveau = paliers.filter((palier) => atteinte >= palier).length
    if (niveau) niveaux.set(id, niveau)
  }
  return niveaux
}

/** Les badges gagnés, ou montés d'un niveau, entre les deux. */
export const nouveauxBadges = (avant: Niveaux, apres: Niveaux) =>
  BADGES.flatMap((badge) => ((apres.get(badge.id) ?? 0) > (avant.get(badge.id) ?? 0) ? [{ badge, niveau: apres.get(badge.id)! }] : []))

/** « serie:2 compte:1 » : ce qui part en ligne. */
export const ecrireNiveaux = (niveaux: Niveaux): string => [...niveaux].map(([id, n]) => `${id}:${n}`).join(' ')

/** Un badge inconnu ou un niveau impossible est ignoré : le texte vient du serveur. */
export function lireNiveaux(texte: unknown): Niveaux {
  const lus = new Map(typeof texte === 'string' ? texte.split(' ').map((mot) => [mot.split(':')[0]!, Number(mot.split(':')[1])]) : [])
  return new Map(BADGES.flatMap(({ id, paliers }) => (lus.get(id)! >= 1 ? [[id, Math.min(paliers.length, Math.floor(lus.get(id)!))] as const] : [])))
}

/** Ce que des badges déjà gagnés prouvent : un autre appareil du joueur a pu les gagner. */
export function faitsProuves(niveaux: Niveaux): Faits {
  const amis = BADGES.find((b) => b.id === 'amis')!
  return { compte: niveaux.has('compte'), amis: amis.paliers[(niveaux.get('amis') ?? 0) - 1] ?? 0, premier: niveaux.has('premier') }
}

export const reunirFaits = (a: Faits, b: Partial<Faits>): Faits => ({
  compte: a.compte || !!b.compte,
  amis: Math.max(a.amis, b.amis ?? 0),
  premier: a.premier || !!b.premier,
})
