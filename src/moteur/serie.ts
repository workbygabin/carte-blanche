/**
 * La série : les jours joués d'affilée. Un jour manqué par semaine est pardonné, du lundi au dimanche,
 * sans rien demander au joueur. Ce jour-là n'allonge pas la série, il ne la casse pas non plus.
 */

/** Numéro de la semaine, du lundi au dimanche. Le jour 0, le 1er janvier 1970, était un jeudi. */
export const semaineDe = (jour: number): number => Math.floor((jour + 3) / 7)

export interface Serie {
  /** Jours joués d'affilée. Tant que la journée n'est pas finie, ne pas avoir joué aujourd'hui ne casse rien. */
  actuelle: number
  record: number
  joueAujourdhui: boolean
  /** Vrai si le jour pardonné de cette semaine est encore disponible. */
  joker: boolean
  /** Dernier jour où la série vit encore, sans rejouer d'ici là. Un ami le lit sans connaître les jours joués. */
  jusqua: number
}

export function serieDe(joursJoues: ReadonlySet<number>, aujourdhui: number): Serie {
  let actuelle = 0
  let record = 0
  let semaineDuJoker = -Infinity
  /** Un jour sans jouer : pardonné une fois par semaine. */
  const manquer = (jour: number) => {
    if (actuelle > 0 && semaineDuJoker !== semaineDe(jour)) semaineDuJoker = semaineDe(jour)
    else actuelle = 0
  }
  for (let jour = Math.min(aujourdhui, ...joursJoues); jour <= aujourdhui; jour++) {
    if (joursJoues.has(jour)) record = Math.max(record, ++actuelle)
    else if (jour < aujourdhui) manquer(jour)
  }
  const serie = { actuelle, record, joueAujourdhui: joursJoues.has(aujourdhui), joker: semaineDuJoker !== semaineDe(aujourdhui) }
  // La série s'éteint au début du jour où elle ne vaut plus rien.
  let jusqua = aujourdhui - 1
  for (let jour = aujourdhui; actuelle > 0; jour++) {
    jusqua = jour
    if (!joursJoues.has(jour)) manquer(jour)
  }
  return { ...serie, jusqua }
}
