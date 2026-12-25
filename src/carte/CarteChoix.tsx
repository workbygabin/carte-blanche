import { geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import 'd3-transition'
import { zoom as creerZoom, type ZoomBehavior, zoomIdentity } from 'd3-zoom'
import { memo, type MouseEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ANCRES } from '../../donnees/ancres.ts'
import type { Choix } from '../jeux/enonces.ts'
import { Icone } from '../ui/Icone.tsx'
import { useTaille } from '../ui/useTaille.ts'
import { useTouches } from '../ui/useTouches.ts'
import { Chargement } from './Chargement.tsx'
import { projectionDesChoix, REPERE, separes, zoomsDesChoix } from './choix.ts'
import a3 from './codes.ts'
import { useFond } from './fond.ts'
import { kmParPixel } from './projections.ts'
import { aLEcran, type Vue, VUE_ENTIERE } from './viser.ts'

interface Props {
  choix: readonly Choix[]
  /** Code du pays trouvé, une fois la bonne réponse donnée. */
  trouve?: string
  actif: boolean
  surChoix: (rang: number) => void
}

const DUREE_ZOOM = 300
const PAS = 1.7

interface Dessin {
  terres: string
  pointilles: string
  reperes: { code: string; trace: string }[]
}

/** Les pays ne changent pas pendant qu'on zoome : ils ne sont dessinés qu'une fois. */
const Terres = memo(function Terres({ dessin, trouve }: { dessin: Dessin; trouve: string | undefined }) {
  return (
    <>
      <path className="terres" d={dessin.terres} />
      {dessin.reperes.map(({ code, trace }) => (
        <path key={code} className={code === trouve ? 'propose trouve' : 'propose'} d={trace} />
      ))}
      <path className="pointilles" d={dessin.pointilles} />
    </>
  )
})

/** Quatre pays montrés par des lettres : le premier contact avec un pays sur la carte. On peut zoomer et dézoomer. */
export function CarteChoix({ choix, trouve, actif, surChoix }: Props) {
  const fond = useFond('detaillee')
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, hauteur] = useTaille(cadre)
  const [vue, setVue] = useState<Vue>(VUE_ENTIERE)
  const comportement = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null)

  // `choix` est refait à chaque affichage : la carte ne se redessine, et le zoom ne repart, que si les pays changent.
  const pays = choix.map((c) => c.code).join()
  const dessin = useMemo(() => {
    if (!fond || !largeur || !hauteur) return undefined
    const codes = choix.map((c) => c.code)
    const serree = projectionDesChoix(codes, largeur, hauteur)
    const zooms = zoomsDesChoix(codes.map((c) => serree(ANCRES[c]!.lieux[0]!)!), kmParPixel(serree), largeur, hauteur)
    const debord = (1 / zooms.min - 1) / 2
    const projection = projectionDesChoix(codes, largeur, hauteur, debord)
    const chemin = geoPath(projection).digits(2)
    const montres = new Set(codes.map((c) => a3[c]))
    return {
      zooms,
      debord,
      terres: fond.pays.filter((p) => !montres.has(p.properties.a3)).map((p) => chemin(p) ?? '').join(''),
      pointilles: chemin(fond.pointilles) ?? '',
      reperes: choix.map(({ code, texte }) => ({ code, texte, point: projection(ANCRES[code]!.lieux[0]!)!, trace: chemin(fond.parCode.get(a3[code]!)!) ?? '' })),
    }
  }, [fond, pays, largeur, hauteur])

  /** Le zoom de départ, autour du milieu du cadre. */
  const depart = (k: number) => zoomIdentity.translate((largeur * (1 - k)) / 2, (hauteur * (1 - k)) / 2).scale(k)
  const allerA = (action: (zoom: ZoomBehavior<HTMLDivElement, unknown>, selection: ReturnType<typeof select<HTMLDivElement, unknown>>) => void) => {
    if (!cadre.current || !comportement.current) return
    action(comportement.current, select<HTMLDivElement, unknown>(cadre.current).interrupt())
  }
  const duree = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : DUREE_ZOOM)

  useLayoutEffect(() => {
    const element = cadre.current
    if (!element || !dessin) return
    const { zooms, debord } = dessin
    const zoom = creerZoom<HTMLDivElement, unknown>()
      .extent([[0, 0], [largeur, hauteur]])
      .translateExtent([[-debord * largeur, -debord * hauteur], [(1 + debord) * largeur, (1 + debord) * hauteur]])
      .scaleExtent([zooms.min, zooms.max])
      .clickDistance(6)
      .filter((e: MouseEvent) => (!e.ctrlKey || e.type === 'wheel') && !e.button)
      .on('zoom', ({ transform: { k, x, y } }) => setVue({ k, x, y }))
    comportement.current = zoom
    // Un double toucher sur une lettre répond, il ne zoome pas.
    const selection = select<HTMLDivElement, unknown>(element).call(zoom).on('dblclick.zoom', null)
    selection.call(zoom.transform, depart(zooms.depart))
    return () => {
      selection.interrupt().on('.zoom', null)
    }
  }, [dessin])

  const zoomer = (rapport: number) => allerA((zoom, selection) => selection.transition().duration(duree()).call(zoom.scaleBy, rapport))
  useTouches({ '+': () => zoomer(PAS), '=': () => zoomer(PAS), '-': () => zoomer(1 / PAS) })

  const places = dessin?.reperes.map(({ point }) => aLEcran(vue, point)) ?? []
  /** Dézoomées à fond, les lettres se toucheraient : elles rapetissent, et un toucher rapproche la carte au lieu de répondre au hasard. */
  const serrees = !separes(places)

  return (
    <>
      <div className="carte carte--choix" ref={cadre}>
        {dessin ? (
          <>
            <svg viewBox={`0 0 ${largeur} ${hauteur}`} aria-hidden="true">
              <g transform={`translate(${vue.x},${vue.y}) scale(${vue.k})`}>
                <Terres dessin={dessin} trouve={trouve} />
              </g>
            </svg>
            {dessin.reperes.map(({ code, texte }, i) => {
              const [x, y] = places[i]!
              // Un repère sorti du cadre ne doit pas recevoir le focus : le navigateur ferait défiler la carte.
              const dehors = x < 0 || x > largeur || y < 0 || y > hauteur + REPERE.hauteur
              return (
                <button
                  key={code}
                  type="button"
                  className={`lettre${code === trouve ? ' lettre--juste' : ''}${serrees ? ' lettre--serree' : ''}`}
                  style={{ left: x, top: y, ...(dehors ? { visibility: 'hidden' } : {}) }}
                  disabled={!actif}
                  aria-label={`Pays ${texte}`}
                  onClick={(e) => {
                    // Au clavier, la lettre ne prête pas à confusion.
                    if (serrees && e.detail > 0) allerA((zoom, selection) => selection.transition().duration(duree()).call(zoom.transform, depart(dessin.zooms.depart)))
                    else surChoix(i)
                  }}
                >
                  {code === trouve ? <Icone nom="valide" /> : texte}
                </button>
              )
            })}
          </>
        ) : (
          <Chargement />
        )}
      </div>
      <div className="commandes commandes--choix">
        <button type="button" className="bouton bouton--contour bouton--carre" aria-label="Dézoomer" disabled={!dessin || vue.k <= dessin.zooms.min * 1.01} onClick={() => zoomer(1 / PAS)}>
          <Icone nom="moins" />
        </button>
        <button type="button" className="bouton bouton--contour bouton--carre" aria-label="Zoomer" disabled={!dessin || vue.k >= dessin.zooms.max * 0.99} onClick={() => zoomer(PAS)}>
          <Icone nom="plus" />
        </button>
        <p role="status">{serrees ? 'Touche une lettre pour te rapprocher.' : 'Dézoome si tu veux te repérer.'}</p>
      </div>
    </>
  )
}
