import { geoPath } from 'd3-geo'
import { useMemo } from 'react'
import { ANCRES } from '../../donnees/ancres.ts'
import type { Conquete } from '../jeux/conquete.ts'
import { paysDe } from '../jeux/conquete.ts'
import a3 from './codes.ts'
import { useFond } from './fond.ts'
import { kmParPixel, projectionDeZone } from './projections.ts'
import { Redessin } from './Redessin.tsx'
import type { Zone } from './zones.ts'

const LARGEUR = 1000
const ETAPES = [0, 1, 2, 3] as const

interface Props {
  carte: ReadonlyMap<string, Conquete>
  zone?: Zone
  /** Ce que la carte montre, pour les lecteurs d'écran. */
  titre: string
}

/** Le monde, ou un continent, à la couleur de ce que le joueur en connaît. */
export function CarteConquise({ carte, zone = 'monde', titre }: Props) {
  const fond = useFond('legere')
  const hauteur = zone === 'monde' ? 472 : 820
  const dessin = useMemo(() => {
    if (!fond) return
    const projection = projectionDeZone(zone, LARGEUR, hauteur, zone === 'monde' ? 0 : 20).clipExtent([[0, 0], [LARGEUR, hauteur]])
    const chemin = geoPath(projection).digits(1)
    const codes = paysDe(zone)
    const demandes = new Set(codes.map((code) => a3[code]))
    // Un pays plus fin que son point se verrait à peine : le point prend sa couleur.
    const rayon = zone === 'monde' ? 5 : 11
    const petits = codes.filter((code) => ANCRES[code]!.epaisseur / kmParPixel(projection) < 1.5 * rayon)
    return {
      rayon,
      // Territoires, et pays voisins du continent montré. L'Antarctique n'a aucun pays à trouver.
      reste: fond.pays.filter(({ properties: { a3: code } }) => code !== 'ATA' && !demandes.has(code)).map((p) => chemin(p) ?? '').join(''),
      traces: new Map(codes.map((code) => [code, chemin(fond.parCode.get(a3[code]!)!) ?? ''])),
      points: petits.flatMap((code) => {
        const place = projection(ANCRES[code]!.lieux[0]!)
        return place ? [{ code, x: place[0], y: place[1] }] : []
      }),
    }
  }, [fond, zone, hauteur])

  return (
    <svg className="conquise" viewBox={`0 0 ${LARGEUR} ${hauteur}`} role="img" aria-label={titre}>
      {dessin && (
        <>
          <Redessin pour={dessin.reste} />
          <path className={zone === 'monde' ? 'pays-0' : 'voisins'} d={dessin.reste} />
          {ETAPES.map((n) => (
            <path key={n} className={`pays-${n}`} d={[...dessin.traces].filter(([code]) => carte.get(code)!.etape === n).map(([, d]) => d).join('')} />
          ))}
          <path className="dore" d={[...dessin.traces].filter(([code]) => carte.get(code)!.dore).map(([, d]) => d).join('')} />
          {/* Sur le monde entier, seuls les petits pays déjà découverts ont un point : les Caraïbes en seraient couvertes. */}
          {dessin.points
            .filter(({ code }) => zone !== 'monde' || carte.get(code)!.etape > 0)
            .map(({ code, x, y }) => (
              <circle key={code} className={`pays-${carte.get(code)!.etape}${carte.get(code)!.dore ? ' dore' : ''}`} cx={x.toFixed(1)} cy={y.toFixed(1)} r={dessin.rayon} />
            ))}
        </>
      )}
    </svg>
  )
}
