import { cransDe, type Notion, situer, type Suivis } from './suivi.ts'

export interface Bilan {
  total: number
  /** Nombre de notions Nouveau, En cours, Presque et Connu. */
  parCrans: [number, number, number, number]
  /** Révisions à faire aujourd'hui. */
  aReviser: number
  /** Notions déjà commencées qui peuvent avancer aujourd'hui, révisions comprises. */
  enAttente: number
  /** Notions qui peuvent encore avancer aujourd'hui, nouveautés comprises. */
  aGagner: number
}

export function bilan(notions: readonly Notion[], suivis: Suivis, jour: number): Bilan {
  const b: Bilan = { total: notions.length, parCrans: [0, 0, 0, 0], aReviser: 0, enAttente: 0, aGagner: 0 }
  for (const n of notions) {
    const suivi = suivis.get(n.id)
    b.parCrans[cransDe(n, suivi)]++
    const { etat } = situer(n, suivi, jour)
    if (etat === 'revision') b.aReviser++
    if (etat === 'revision' || etat === 'encours') b.enAttente++
    if (etat !== 'fini') b.aGagner++
  }
  return b
}

/** Notions les plus souvent ratées et pas encore « Connues », de la plus ratée à la moins ratée. */
export function plusRatees(notions: readonly Notion[], suivis: Suivis, nombre: number): { notion: Notion; rates: number }[] {
  return notions
    .map((notion) => {
      const suivi = suivis.get(notion.id)
      const rates = [...(suivi?.sens.values() ?? [])].reduce((somme, s) => somme + s.rates, 0)
      return { notion, rates, connu: cransDe(notion, suivi) === 3 }
    })
    .filter(({ rates, connu }) => rates > 0 && !connu)
    .sort((a, b) => b.rates - a.rates)
    .slice(0, nombre)
    .map(({ notion, rates }) => ({ notion, rates }))
}
