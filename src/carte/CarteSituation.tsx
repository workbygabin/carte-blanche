import { geoPath } from 'd3-geo'
import { useMemo, useRef } from 'react'
import { ANCRES } from '../../donnees/ancres.ts'
import { useTaille } from '../ui/useTaille.ts'
import { Chargement } from './Chargement.tsx'
import a3 from './codes.ts'
import { useFond } from './fond.ts'
import type { Fond } from './lire.ts'
import { partiePrincipale, projectionAutour } from './projections.ts'

interface Pays {
  code: string
  nom: string
}

interface Props extends Pays {
  /** Le pays montré à tort par le joueur : il apparaît aussi, s'il n'est pas trop loin. */
  montre?: Pays
}

/** Place du nom sous un pays. */
const HAUTEUR_DU_NOM = 20
/** Largeur moyenne d'une lettre du nom, un peu surestimée. */
const LARGEUR_DE_LETTRE = 9

function dessiner(fond: Fond, { code, nom, montre }: Props, largeur: number, hauteur: number) {
  const formeDe = (c: string) => fond.parCode.get(a3[c] ?? '')
  const forme = formeDe(code)
  if (!forme) return undefined
  const { projection, avecAutre } = projectionAutour(code, forme, largeur, hauteur, montre?.code)
  projection.clipExtent([[-3, -3], [largeur + 3, hauteur + 3]])
  const chemin = geoPath(projection).digits(1)

  const placer = (c: string, nom: string) => {
    const f = formeDe(c)!
    const [[x0, y0], [x1, y1]] = chemin.bounds(partiePrincipale(f))
    // Un pays minuscule est entouré d'un cercle pour rester visible.
    const petit = Math.max(x1 - x0, y1 - y0) < 26
    const [x, y] = petit ? projection(ANCRES[c]!.lieux[0]!)! : [(x0 + x1) / 2, (y0 + y1) / 2]
    const bas = Math.min(hauteur - 10, (petit ? y + 20 : y1) + HAUTEUR_DU_NOM)
    // Un nom long près du bord se décale pour rester entier.
    const demi = Math.min(largeur / 2, (nom.length * LARGEUR_DE_LETTRE) / 2 + 6)
    return { trace: chemin(f) ?? '', petit, x, y, bas, milieu: Math.min(largeur - demi, Math.max(demi, x)) }
  }
  const cible = placer(code, nom)
  const autre = avecAutre && montre ? placer(montre.code, montre.nom) : undefined
  // Deux noms ne se recouvrent jamais : celui du pays montré à tort passe au-dessus de lui.
  if (autre && Math.abs(autre.bas - cible.bas) < 24) {
    const plusHaut = autre.y <= cible.y ? autre : cible
    plusHaut.bas = Math.max(22, plusHaut.y - (plusHaut.petit ? 28 : 22))
  }
  const montres = new Set([forme, ...(autre ? [formeDe(montre!.code)] : [])])
  return { terres: fond.pays.filter((p) => !montres.has(p)).map((p) => chemin(p) ?? '').join(''), cible, autre }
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
          {dessin.autre?.petit && <circle className="repere repere--montre" cx={dessin.autre.x} cy={dessin.autre.y} r={16} />}
          {dessin.cible.petit && <circle className="repere" cx={dessin.cible.x} cy={dessin.cible.y} r={20} />}
          {dessin.autre && (
            <text className="etiquette etiquette--montre" x={dessin.autre.milieu} y={dessin.autre.bas}>
              {montre!.nom}
            </text>
          )}
          <text className="etiquette" x={dessin.cible.milieu} y={dessin.cible.bas}>
            {nom}
          </text>
        </svg>
      ) : (
        <Chargement />
      )}
    </div>
  )
}
