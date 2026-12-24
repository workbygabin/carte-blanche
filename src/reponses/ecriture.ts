/** Deux façons de comparer des mots : par les lettres, et par la prononciation. */

const ABREVIATIONS: Record<string, string> = { st: 'saint', ste: 'sainte', rep: 'republique' }
const ARTICLES = new Set(['le', 'la', 'les', 'l'])

/** « L’Île-Maurice » → « ilemaurice » : sans accents, majuscules, tirets, espaces ni articles. */
export function normaliser(texte: string): string {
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
    .join('')
}

/**
 * Règles appliquées dans l'ordre. Les majuscules notent des sons : S pour « ch », A, I et O
 * pour « an », « in » et « on ». « ou », « u » et « w » se valent : on écrit Burundi et on dit
 * « bouroundi ».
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
  [/(?<=[aeiouy])s(?=[aeiouy])/g, 'z'],
  [/t(?=i[aeo])/g, 's'],
  [/(.)\1/g, '$1'],
  [/ou|w/g, 'u'],
  [/y/g, 'i'],
  [/(?:ai|ei|i)[nm](?![aeiounmAIO])/g, 'I'],
  [/[ae][nm](?![aeiounmAIO])/g, 'A'],
  [/o[nm](?![aeiounmAIO])/g, 'O'],
  [/eau|au/g, 'o'],
  [/ai|ei/g, 'e'],
  [/(?<=..)[es]+$/, ''],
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
}

export function ecrire(texte: string): Ecriture {
  const normalise = normaliser(texte)
  return { texte: normalise, sons: prononcer(normalise) }
}

/** 0 : même mot. 0,5 : se prononce pareil. Ensuite, le nombre de fautes. */
export function ecart(a: Ecriture, b: Ecriture): number {
  if (a.texte === b.texte) return 0
  const lettres = distance(a.texte, b.texte)
  // Un sigle ne s'écrit pas à l'oreille : « russe » n'est pas « R.-U. ».
  return b.texte.length <= 3 ? lettres : Math.min(lettres, distance(a.sons, b.sons) + 0.5)
}

/** Écart minimal d'après les seules longueurs, pour éviter des comparaisons inutiles. */
export const ecartMinimal = (a: Ecriture, b: Ecriture): number =>
  Math.min(Math.abs(a.texte.length - b.texte.length), Math.abs(a.sons.length - b.sons.length) + 0.5)

/** Fautes tolérées selon la longueur du mot attendu. */
export const tolerance = ({ texte: { length } }: Ecriture): number => (length <= 3 ? 0 : length <= 7 ? 1 : length <= 12 ? 2 : 3)
