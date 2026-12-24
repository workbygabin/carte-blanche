import { geoPath } from 'd3-geo'
import { useEffect, useMemo, useRef, useState } from 'react'
import a3 from './codes.ts'
import { useFond } from './fond.ts'
import { partiePrincipale, projectionAutour } from './projections.ts'

interface Props {
  code: string
  nom: string
}

/** Montre où se trouve un pays, avec ses voisins. */
export function CarteSituation({ code, nom }: Props) {
  const fond = useFond('detaillee')
  const cadre = useRef<HTMLDivElement>(null)
  const [taille, setTaille] = useState<[number, number]>([328, 190])

  useEffect(() => {
    const element = cadre.current
    if (!element) return
    const observateur = new ResizeObserver(() => {
      if (element.clientWidth && element.clientHeight) setTaille([element.clientWidth, element.clientHeight])
    })
    observateur.observe(element)
    return () => observateur.disconnect()
  }, [])

  const [largeur, hauteur] = taille
  const dessin = useMemo(() => {
    const forme = fond?.parCode.get(a3[code] ?? '')
    if (!fond || !forme) return undefined
    const projection = projectionAutour(forme, largeur, hauteur).clipExtent([[-2, -2], [largeur + 2, hauteur + 2]])
    const chemin = geoPath(projection).digits(1)
    const [[x0, y0], [x1, y1]] = chemin.bounds(partiePrincipale(forme))
    return {
      terres: fond.pays.filter((p) => p !== forme).map((p) => chemin(p) ?? '').join(''),
      cible: chemin(forme) ?? '',
      x: (x0 + x1) / 2,
      y: (y0 + y1) / 2,
      bas: y1,
      // Un pays minuscule est entouré d'un cercle pour rester visible.
      petit: Math.max(x1 - x0, y1 - y0) < 26,
    }
  }, [fond, code, largeur, hauteur])

  return (
    <div className="carte" ref={cadre}>
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} role="img" aria-label={`Carte : ${nom} et ses voisins`}>
        {dessin && (
          <>
            <path className="terres" d={dessin.terres} />
            <path className="cible" d={dessin.cible} />
            {dessin.petit && <circle className="repere" cx={dessin.x} cy={dessin.y} r={20} />}
            <text className="etiquette" x={dessin.x} y={Math.min(hauteur - 10, (dessin.petit ? dessin.y + 20 : dessin.bas) + 20)}>
              {nom}
            </text>
          </>
        )}
      </svg>
    </div>
  )
}
