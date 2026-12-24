import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import { useEffect, useState } from 'react'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import adresseDetaillee from '../../donnees/carte-monde.json?url'
import adresseLegere from '../../donnees/carte-legere.json?url'

export type Forme = Feature<Polygon | MultiPolygon, { a3: string }>

export interface Fond {
  /** Pays et territoires. */
  pays: Forme[]
  parCode: Map<string, Forme>
}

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
      .then((topo) => {
        const collection = feature(topo, topo.objects.pays as GeometryCollection<{ a3: string }>)
        const pays = (collection as FeatureCollection<Polygon | MultiPolygon, { a3: string }>).features
        return { pays, parCode: new Map(pays.map((p) => [p.properties.a3, p])) }
      })
    // Un échec de réseau ne doit pas être gardé : le prochain essai repart de zéro.
    promesse.catch(() => chargements.delete(precision))
    chargements.set(precision, promesse)
  }
  return promesse
}

export function useFond(precision: Precision): Fond | undefined {
  const [fond, setFond] = useState<Fond>()
  useEffect(() => {
    let actif = true
    chargerFond(precision).then(
      (f) => actif && setFond(f),
      () => {},
    )
    return () => {
      actif = false
    }
  }, [precision])
  return fond
}
