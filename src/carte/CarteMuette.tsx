import { geoPath } from 'd3-geo'
import { useMemo } from 'react'
import { type Zone } from './zones.ts'
import { projectionDeZone } from './projections.ts'
import { useFond } from './fond.ts'
import { PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import a3 from './codes.ts'

const LARGEUR = 1000
const HAUTEUR = 472

/** Le monde en blanc, sur l'accueil. C'est la place de la carte à conquérir. */
export function CarteMuette() {
  const fond = useFond('legere')
  const trace = useMemo(() => {
    if (!fond) return ''
    const chemin = geoPath(projectionDeZone('monde', LARGEUR, HAUTEUR)).digits(1)
    // L'Antarctique n'a aucun pays à trouver.
    return fond.pays.filter((p) => p.properties.a3 !== 'ATA').map((p) => chemin(p) ?? '').join('')
  }, [fond])
  return (
    <svg viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} aria-hidden="true">
      <path d={trace} />
    </svg>
  )
}

const COTE = 120

/** Forme d'une zone, en fond de son bouton. */
export function Silhouette({ zone }: { zone: Zone }) {
  const fond = useFond('legere')
  const largeur = zone === 'monde' ? COTE * 2.12 : COTE
  const trace = useMemo(() => {
    if (!fond) return ''
    const chemin = geoPath(projectionDeZone(zone, largeur, COTE, zone === 'monde' ? 6 : 10).clipExtent([[0, 0], [largeur, COTE]])).digits(1)
    const codes = zone === 'monde' ? fond.pays.map((p) => p.properties.a3).filter((c) => c !== 'ATA') : PAYS_INTERROGES[zone].map((c) => a3[c]!)
    return codes.map((c) => chemin(fond.parCode.get(c)!) ?? '').join('')
  }, [fond, zone, largeur])
  return (
    <svg className="silhouette" viewBox={`0 0 ${largeur} ${COTE}`} aria-hidden="true">
      <path d={trace} />
    </svg>
  )
}
