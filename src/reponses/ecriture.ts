/** Deux façons de comparer des mots : par les lettres, et par la prononciation. */

const ABREVIATIONS: Record<string, string> = { st: 'saint', ste: 'sainte', rep: 'republique', dem: 'democratique', pop: 'populaire' }
const ARTICLES = new Set(['le', 'la', 'les', 'l'])
const TITRES = new Set(['republique', 'royaume', 'etat', 'etats', 'principaute', 'grand', 'sultanat', 'federation', 'union', 'commonwealth'])
/** « République du Togo », « Ville de Panama ». */
export const DE = new Set(['de', 'du', 'des', 'd'])

/** « La Côte-d’Ivoire » → « cote », « d », « ivoire » : les mots sans accents, majuscules ni articles. */
export function motsDe(texte: string): string[] {
  return texte
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .replaceAll('&', ' et ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^a-z0-9]+/)
    .filter((mot) => mot && !ARTICLES.has(mot))
    .map((mot) => ABREVIATIONS[mot] ?? mot)
}

/** « L’Île-Maurice » → « ilemaurice ». */
export const normaliser = (texte: string): string => motsDe(texte).join('')

/**
 * Règles appliquées dans l'ordre. Les majuscules notent des sons : S pour « ch », A, I et O
 * pour « an », « in » et « on ». « ou », « u » et « w » se valent : on écrit Burundi et on dit
 * « bouroundi ».
 *
 * Pas de `(?<=…)` ici : avant la version 16.4, Safari refuserait de lire tout le jeu.
 */
const SONS: readonly [RegExp, string][] = [
  [/ph/g, 'f'],
  [/chr/g, 'kr'],
  [/sch|sh|ch/g, 'S'],
  [/ck|cq|qu|q/g, 'k'],
  [/x/g, 'ks'],
  [/c(?=[eiy])/g, 'ss'],
  [/c/g, 'k'],
  [/gu(?=[eiy])/g, 'G'],
  [/ge(?=[ao])|g(?=[eiy])/g, 'j'],
  [/g/g, 'G'],
  [/h/g, ''],
  [/([aeiouy])s(?=[aeiouy])/g, '$1z'],
  [/t(?=i[aeo])/g, 's'],
  [/(.)\1/g, '$1'],
  [/ou|w/g, 'u'],
  [/y/g, 'i'],
  [/(?:ai|ei|i)[nm](?![aeiounmAIO])/g, 'I'],
  [/[ae][nm](?![aeiounmAIO])/g, 'A'],
  [/o[nm](?![aeiounmAIO])/g, 'O'],
  [/eau|au/g, 'o'],
  [/ai|ei/g, 'e'],
  [/^(..+?)[es]+$/, '$1'],
  [/(.)\1/g, '$1'],
]

/** Prononciation approchée d'un texte normalisé : « lybie » et « libye » donnent « libi ». */
export const prononcer = (normalise: string): string => SONS.reduce((s, [son, signe]) => s.replace(son, signe), normalise)

/** Nombre de fautes entre deux mots : lettre en trop, oubliée, changée, ou deux voisines inversées. */
export function distance(a: string, b: string): number {
  let avant: number[] = []
  let ligne = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const suivante = [i]
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1
      let cout = Math.min(ligne[j]! + 1, suivante[j - 1]! + 1, ligne[j - 1]! + change)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cout = Math.min(cout, avant[j - 2]! + 1)
      suivante.push(cout)
    }
    avant = ligne
    ligne = suivante
  }
  return ligne[b.length]!
}

export interface Ecriture {
  texte: string
  sons: string
  /** Après un titre, ce qui compte vraiment : « togo » dans « République du Togo ». */
  fin?: Ecriture
}

export function ecrire(texte: string): Ecriture {
  const mots = motsDe(texte)
  const normalise = mots.join('')
  const de = TITRES.has(mots[0] ?? '') ? mots.findIndex((mot) => DE.has(mot)) : -1
  const fin = de > 0 ? mots.slice(de + 1).join(' ') : ''
  return { texte: normalise, sons: prononcer(normalise), ...(fin ? { fin: ecrire(fin) } : {}) }
}

/** 0 : même mot. 0,5 : se prononce pareil. Ensuite, le nombre de fautes. */
export function ecart(a: Ecriture, b: Ecriture): number {
  if (a.texte === b.texte) return 0
  // « République du Togo » n'est pas « République du Congo » mal écrit.
  if (a.fin && b.fin && ecart(a.fin, b.fin) > tolerance(b.fin)) return Infinity
  const lettres = distance(a.texte, b.texte)
  // Un sigle ne s'écrit pas à l'oreille : « russe » n'est pas « R.-U. ».
  return b.texte.length <= 3 ? lettres : Math.min(lettres, distance(a.sons, b.sons) + 0.5)
}

/** Écart minimal d'après les seules longueurs, pour éviter des comparaisons inutiles. */
export const ecartMinimal = (a: Ecriture, b: Ecriture): number =>
  Math.min(Math.abs(a.texte.length - b.texte.length), Math.abs(a.sons.length - b.sons.length) + 0.5)

/** Fautes tolérées selon la longueur du mot attendu. */
export const tolerance = ({ texte: { length } }: Ecriture): number => (length <= 3 ? 0 : length <= 7 ? 1 : length <= 12 ? 2 : 3)
