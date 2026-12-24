import { useEffect, useState } from 'react'
import type { Topology } from 'topojson-specification'
import adresseDetaillee from '../../donnees/carte-monde.json?url'
import adresseLegere from '../../donnees/carte-legere.json?url'
import { type Fond, lireFond } from './lire.ts'

type Precision = 'legere' | 'detaillee'

const ADRESSES: Record<Precision, string> = { legere: adresseLegere, detaillee: adresseDetaillee }
const chargements = new Map<Precision, Promise<Fond>>()

/** Charge une seule fois chaque fond de carte. */
export function chargerFond(precision: Precision): Promise<Fond> {
  let promesse = chargements.get(precision)
  if (!promesse) {
    promesse = fetch(ADRESSES[precision])
      .then((r) => {
        if (!r.ok) throw new Error(`Carte introuvable (${r.status})`)
        return r.json() as Promise<Topology>
      })
      .then(lireFond)
    // Un échec de réseau ne doit pas être gardé : le prochain essai repart de zéro.
    promesse.catch(() => chargements.delete(precision))
    chargements.set(precision, promesse)
  }
  return promesse
}

/** Le fond de carte, dès qu'il est là. Si le réseau manque, un nouvel essai a lieu toutes les trois secondes. */
export function useFond(precision: Precision): Fond | undefined {
  const [fond, setFond] = useState<Fond>()
  useEffect(() => {
    let actif = true
    let minuteur: ReturnType<typeof setTimeout> | undefined
    const essayer = () =>
      chargerFond(precision).then(
        (f) => actif && setFond(f),
        () => {
          if (actif) minuteur = setTimeout(essayer, 3000)
        },
      )
    essayer()
    return () => {
      actif = false
      clearTimeout(minuteur)
    }
  }, [precision])
  return fond
}
