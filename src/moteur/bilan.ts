import { cransDe, type Notion, situer, type Suivis } from './suivi.ts'

export interface Bilan {
  total: number
  /** Nombre de notions Inconnu, Découvert, Appris et Révisé. */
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

/**
 * Notions les plus souvent ratées et pas encore « Révisées », de la plus ratée à la moins ratée.
 * Celles déjà jouées aujourd'hui passent après : elles ne peuvent plus avancer avant demain.
 */
export function plusRatees(notions: readonly Notion[], suivis: Suivis, jour: number, nombre: number): Notion[] {
  return notions
    .map((notion) => {
      const suivi = suivis.get(notion.id)
      const rates = [...(suivi?.sens.values() ?? [])].reduce((somme, s) => somme + s.rates, 0)
      return { notion, rates, revise: cransDe(notion, suivi) === 3, faite: Number(situer(notion, suivi, jour).etat === 'fini') }
    })
    .filter(({ rates, revise }) => rates > 0 && !revise)
    .sort((a, b) => a.faite - b.faite || b.rates - a.rates)
    .slice(0, nombre)
    .map(({ notion }) => notion)
}
