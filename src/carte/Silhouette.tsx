import { geoPath } from 'd3-geo'
import { useMemo } from 'react'
import { enFrance, type Terrain } from './zones.ts'
import { COTE as COTE_DU_CONTOUR, tracer } from './contour.ts'
import { projectionDeZone } from './projections.ts'
import { useFond } from './fond.ts'
import { PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import a3 from './codes.ts'

const COTE = 120

/** Forme d'une zone, en fond de son bouton. */
export function Silhouette({ zone }: { zone: Terrain }) {
  const fond = useFond('legere')
  const largeur = zone === 'monde' || zone === 'mers' ? COTE * 2.12 : COTE
  const trace = useMemo(() => {
    if (!fond) return ''
    if (enFrance(zone)) return tracer('FR', fond.parCode.get('FRA')!)
    const monde = zone === 'monde' || zone === 'mers'
    const chemin = geoPath(projectionDeZone(monde ? 'monde' : zone, largeur, COTE, monde ? 6 : 10).clipExtent([[0, 0], [largeur, COTE]])).digits(1)
    const codes = monde ? fond.pays.map((p) => p.properties.a3).filter((c) => c !== 'ATA') : PAYS_INTERROGES[zone].map((c) => a3[c]!)
    return codes.map((c) => chemin(fond.parCode.get(c)!) ?? '').join('')
  }, [fond, zone, largeur])
  return (
    <svg className="silhouette" viewBox={enFrance(zone) ? `0 0 ${COTE_DU_CONTOUR} ${COTE_DU_CONTOUR}` : `0 0 ${largeur} ${COTE}`} aria-hidden="true">
      <path d={trace} />
    </svg>
  )
}
