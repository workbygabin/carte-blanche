import { geoPath } from 'd3-geo'
import { useMemo, useRef } from 'react'
import { useTaille } from '../ui/useTaille.ts'
import { Chargement } from './Chargement.tsx'
import { useFond } from './fond.ts'
import type { Fond, Forme } from './lire.ts'
import { type PaysNomme, situerSurLaCarte } from './situation.ts'

interface Props extends PaysNomme {
  /** Le pays montré à tort par le joueur : il apparaît aussi, s'il n'est pas trop loin. */
  montre?: PaysNomme
}

function dessiner(fond: Fond, { montre, ...pays }: Props, largeur: number, hauteur: number) {
  const situation = situerSurLaCarte(fond, pays, montre, largeur, hauteur)
  if (!situation) return undefined
  const { projection, cible, autre } = situation
  const chemin = geoPath(projection).digits(1)
  const tracer = (...formes: Forme[]) => formes.map((f) => chemin(f) ?? '').join('')
  return {
    terres: tracer(...fond.pays.filter((p) => p !== cible.forme && p !== autre?.forme)),
    cible: { ...cible, trace: tracer(cible.forme) },
    autre: autre && { ...autre, trace: tracer(autre.forme) },
  }
}

/** Montre où se trouve un pays, avec ses voisins. */
export function CarteSituation(props: Props) {
  const { code, nom, montre } = props
  const fond = useFond('detaillee')
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, hauteur] = useTaille(cadre)
  const dessin = useMemo(
    () => (fond && largeur && hauteur ? dessiner(fond, props, largeur, hauteur) : undefined),
    [fond, code, montre?.code, largeur, hauteur],
  )

  return (
    <div className="carte" ref={cadre}>
      {dessin ? (
        <svg viewBox={`0 0 ${largeur} ${hauteur}`} role="img" aria-label={`Carte : ${nom} et ses voisins`}>
          <path className="terres" d={dessin.terres} />
          {dessin.autre && <path className="montre" d={dessin.autre.trace} />}
          <path className="cible" d={dessin.cible.trace} />
          {dessin.autre?.minuscule && <circle className="point point--montre" cx={dessin.autre.x} cy={dessin.autre.y} r={3.5} />}
          {dessin.cible.minuscule && <circle className="point" cx={dessin.cible.x} cy={dessin.cible.y} r={3.5} />}
          {dessin.autre?.petit && <circle className="repere repere--montre" cx={dessin.autre.x} cy={dessin.autre.y} r={16} />}
          {dessin.cible.petit && <circle className="repere" cx={dessin.cible.x} cy={dessin.cible.y} r={20} />}
          {dessin.autre && (
            <text className="etiquette etiquette--montre" x={dessin.autre.milieu} y={dessin.autre.ligne}>
              {montre!.nom}
            </text>
          )}
          <text className="etiquette" x={dessin.cible.milieu} y={dessin.cible.ligne}>
            {nom}
          </text>
        </svg>
      ) : (
        <Chargement />
      )}
    </div>
  )
}
