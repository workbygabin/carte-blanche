import { geoPath } from 'd3-geo'
import { useMemo, useRef } from 'react'
import { ANCRES } from '../../donnees/ancres.ts'
import type { Choix } from '../jeux/enonces.ts'
import { Icone } from '../ui/Icone.tsx'
import { useTaille } from '../ui/useTaille.ts'
import { Chargement } from './Chargement.tsx'
import { projectionDesChoix } from './choix.ts'
import a3 from './codes.ts'
import { useFond } from './fond.ts'

interface Props {
  choix: readonly Choix[]
  /** Code du pays trouvé, une fois la bonne réponse donnée. */
  trouve?: string
  actif: boolean
  surChoix: (rang: number) => void
}

/** Quatre pays montrés par des lettres : le premier contact avec un pays sur la carte. */
export function CarteChoix({ choix, trouve, actif, surChoix }: Props) {
  const fond = useFond('detaillee')
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, hauteur] = useTaille(cadre)

  const dessin = useMemo(() => {
    if (!fond || !largeur || !hauteur) return undefined
    const codes = choix.map((c) => c.code)
    const projection = projectionDesChoix(codes, largeur, hauteur)
    const chemin = geoPath(projection).digits(1)
    const montres = new Set(codes.map((c) => a3[c]))
    return {
      terres: fond.pays.filter((p) => !montres.has(p.properties.a3)).map((p) => chemin(p) ?? '').join(''),
      pointilles: chemin(fond.pointilles) ?? '',
      reperes: choix.map(({ code, texte }) => {
        const [x, y] = projection(ANCRES[code]!.lieux[0]!)!
        return { code, texte, x, y, trace: chemin(fond.parCode.get(a3[code]!)!) ?? '' }
      }),
    }
  }, [fond, choix, largeur, hauteur])

  return (
    <div className="carte carte--choix" ref={cadre}>
      {dessin ? (
        <>
          <svg viewBox={`0 0 ${largeur} ${hauteur}`} aria-hidden="true">
            <path className="terres" d={dessin.terres} />
            {dessin.reperes.map(({ code, trace }) => (
              <path key={code} className={code === trouve ? 'propose trouve' : 'propose'} d={trace} />
            ))}
            <path className="pointilles" d={dessin.pointilles} />
          </svg>
          {dessin.reperes.map(({ code, texte, x, y }, i) => (
            <button
              key={code}
              type="button"
              className={code === trouve ? 'lettre lettre--juste' : 'lettre'}
              style={{ left: x, top: y }}
              disabled={!actif}
              aria-label={`Pays ${texte}`}
              onClick={() => surChoix(i)}
            >
              {code === trouve ? <Icone nom="valide" /> : texte}
            </button>
          ))}
        </>
      ) : (
        <Chargement />
      )}
    </div>
  )
}
