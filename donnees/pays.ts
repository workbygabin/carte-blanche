/**
 * Les 195 pays du jeu.
 *
 * `pays.json` se modifie à la main, un pays par ligne. L'ordre des lignes est
 * l'ordre de découverte : les premiers sont proposés en premier au joueur.
 * Après une modification, `npm run donnees` vérifie l'ensemble.
 */
import brut from './pays.json' with { type: 'json' }

export interface Capitale {
  nom: string
  /** Pour « la Cité du Vatican ». Les autres noms n'en ont pas besoin, ou l'ont déjà : « Le Caire ». */
  article?: 'la'
  /** Autres noms acceptés. */
  variantes?: string[]
  /** Fautes acceptées : le nom bien écrit les remplace. */
  fautes?: string[]
  /** `false` : réponse acceptée, mais on ne demande jamais « Bujumbura est la capitale de quel pays ? ». */
  demandee?: false
}

export interface Pays {
  /** Code ISO à deux lettres. */
  code: string
  nom: string
  article: 'le' | 'la' | 'l’' | 'les' | ''
  /** Sous-région de l'ONU (code M49), pour choisir des mauvaises réponses crédibles. */
  region: string
  /** Autres noms acceptés. */
  variantes?: string[]
  /** Plusieurs capitales si chacune est légitime. Vide si la capitale est disputée. */
  capitales: Capitale[]
  /** Explication affichée après une question sur la capitale. */
  noteCapitale?: string
  /** Réponses qui ne font ni gagner ni perdre, avec leur explication. */
  neutres?: Record<string, string>
  /** Mauvaises réponses courantes, avec leur explication. */
  refus?: Record<string, string>
  /** Villes connues du pays qui ne sont pas la capitale. */
  villes?: string[]
  /** Précision sur le nom ou le drapeau. */
  note?: string
  sources?: string[]
}

export const PAYS = brut as readonly Pays[]

const parCode = new Map(PAYS.map((p) => [p.code, p]))

export function paysDeCode(code: string): Pays {
  const pays = parCode.get(code)
  if (!pays) throw new Error(`Pays inconnu : ${code}`)
  return pays
}

const VOYELLE = /^[aeiouyàâäéèêëîïôöùûühœ]/i

/** « la Côte d’Ivoire », « l’Inde », « Cuba ». */
export function avecArticle({ nom, article }: Pick<Pays, 'nom' | 'article'>): string {
  if (!article) return nom
  // « les Îles Marshall » s'écrit avec une minuscule après l'article.
  const suite = nom.replace(/^Îles /, 'îles ')
  return article === 'l’' ? `l’${suite}` : `${article} ${suite}`
}

/** « de la Côte d’Ivoire », « du Japon », « des États-Unis », « d’Haïti ». */
export function deArticle({ nom, article }: Pick<Pays, 'nom' | 'article'>): string {
  const suite = nom.replace(/^Îles /, 'îles ')
  switch (article) {
    case 'le':
      return `du ${suite}`
    case 'les':
      return `des ${suite}`
    case 'la':
      return `de la ${suite}`
    case 'l’':
      return `de l’${suite}`
    case '':
      return VOYELLE.test(nom) ? `d’${nom}` : `de ${nom}`
  }
}

export const majuscule = (texte: string): string => texte.charAt(0).toUpperCase() + texte.slice(1)

/** « Pretoria, Le Cap et Bloemfontein ». */
export const enumerer = (noms: readonly string[]): string =>
  noms.length < 2 ? (noms[0] ?? '') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`

export const nomsDesCapitales = ({ capitales }: Pick<Pays, 'capitales'>): string => enumerer(capitales.map((c) => c.nom))
