import { SITE } from '../config/site.ts'

const HEURE = 3_600_000
const format = new Intl.DateTimeFormat('fr-FR', { timeZone: SITE.fuseau, year: 'numeric', month: 'numeric', day: 'numeric' })
const dejaVus = new Map<number, number>()

/** Numéro du jour de calendrier, à Paris. Demain vaut toujours aujourd'hui + 1. */
export function jourDe(instant: number): number {
  // À Paris, minuit tombe toujours à une heure ronde : un calcul par heure suffit.
  const heure = Math.floor(instant / HEURE)
  let jour = dejaVus.get(heure)
  if (jour === undefined) {
    const parts = Object.fromEntries(format.formatToParts(instant).map((p) => [p.type, Number(p.value)]))
    jour = Date.UTC(parts.year!, parts.month! - 1, parts.day!) / (24 * HEURE)
    dejaVus.set(heure, jour)
  }
  return jour
}
