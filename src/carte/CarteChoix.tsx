import { geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import 'd3-transition'
import { zoom as creerZoom, type ZoomBehavior, zoomIdentity } from 'd3-zoom'
import { type CSSProperties, memo, type MouseEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ANCRES } from '../../donnees/ancres.ts'
import type { Choix } from '../jeux/enonces.ts'
import { Icone } from '../ui/Icone.tsx'
import { useTaille } from '../ui/useTaille.ts'
import { useTouches } from '../ui/useTouches.ts'
import { Chargement } from './Chargement.tsx'
import { projectionDesChoix, rassembler, REPERE, separes, type Zooms, zoomsDesChoix } from './choix.ts'
import a3 from './codes.ts'
import { Decor } from './Decor.tsx'
import { FormeDuLieu } from './FormeDuLieu.tsx'
import { Redessin } from './Redessin.tsx'
import { useFond } from './fond.ts'
import { TERRAIN_EN_FRANCE } from './france.ts'
import { TERRAIN_DES_MERS } from './mers.ts'
import { kmParPixel } from './projections.ts'
import type { Fond } from './lire.ts'
import type { Decor as Autour, Degrade, Point, Scene } from './scene.ts'
import { useScene } from './useScene.ts'
import { aLEcran, type Vue, VUE_ENTIERE, zoomMaximal } from './viser.ts'
import { enFrance, estTypeDeLieu, type Terrain } from './zones.ts'

interface Props {
  terrain: Terrain
  /** « Pays A », « Région A ». */
  quoi: string
  choix: readonly Choix[]
  /** Code du pays trouvé, une fois la bonne réponse donnée. */
  trouve?: string
  actif: boolean
  surChoix: (rang: number) => void
}

const DUREE_ZOOM = 300
const PAS = 1.7

interface Dessin {
  decor?: Autour
  /** Ce qu'on ne propose pas : les autres pays, ou les autres lieux. */
  terres: string
  /** Les terres posées sur les mers. */
  dessus?: string
  /** La vue de départ, si elle n'est pas centrée. */
  vue?: Vue
  pointilles: string
  reperes: { code: string; texte: string; point: Point; trace: string; degrade?: Degrade | undefined }[]
  zooms: Zooms
  /** Ce qui est dessiné au-delà du cadre, en nombre de cadres. */
  debord: number
}

/** Quatre pays, avec un bout de continent autour. */
function dessinerLeMonde(fond: Fond, choix: readonly Choix[], largeur: number, hauteur: number): Dessin {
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
}

/** La carte entière, d'où l'on peut se rapprocher. Avec des cartouches, elle se montre d'abord entière, sinon à la distance qui sépare les lettres. */
function dessinerLaScene(scene: Scene, choix: readonly Choix[]): Dessin {
  const points = choix.map((c) => scene.parCode.get(c.code)!.points[0]!)
  const terrain = scene.terres ? TERRAIN_DES_MERS : TERRAIN_EN_FRANCE
  const vue = scene.decor?.cartouches.length ? VUE_ENTIERE : rassembler(points, scene.km, scene.largeur, scene.hauteur, terrain)
  const montres = new Set(choix.map((c) => c.code))
  return {
    zooms: { min: 1, max: zoomMaximal(scene), depart: vue.k },
    vue,
    debord: 0,
    ...(scene.decor ? { decor: scene.decor } : {}),
    ...(scene.terres ? { dessus: scene.terres } : {}),
    terres: scene.lieux.filter((l) => !montres.has(l.a3)).map((l) => l.trace).join(''),
    pointilles: '',
    reperes: choix.map(({ code, texte }) => {
      const { points, trace, degrade } = scene.parCode.get(code)!
      return { code, texte, point: points[0]!, trace, degrade }
    }),
  }
}

/** Les pays ne changent pas pendant qu'on zoome : ils ne sont dessinés qu'une fois. */
const Terres = memo(function Terres({ dessin, terrain, trouve }: { dessin: Dessin; terrain: Terrain; trouve: string | undefined }) {
  return (
    <g className={`plan--${terrain}`}>
      {dessin.decor && <Decor decor={dessin.decor} />}
      {!dessin.dessus && <path className="terres" d={dessin.terres} />}
      {dessin.reperes.map(({ code, trace, degrade }) => (
        <FormeDuLieu key={code} lieu={{ trace, ...(degrade ? { degrade } : {}) }} etat={code === trouve ? 'trouve' : 'propose'} classe={code === trouve ? 'propose trouve' : 'propose'} />
      ))}
      {dessin.decor?.regions && <path className="limites" d={dessin.decor.regions} />}
      {dessin.dessus && <path className="terres" d={dessin.dessus} />}
      <path className="pointilles" d={dessin.pointilles} />
    </g>
  )
})

/** Quatre pays montrés par des lettres : le premier contact avec un pays sur la carte. On peut zoomer et dézoomer. */
export function CarteChoix({ terrain, quoi, choix, trouve, actif, surChoix }: Props) {
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, hauteur] = useTaille(cadre)
  const fond = useFond('detaillee')
  const entiere = estTypeDeLieu(terrain)
  const [vue, setVue] = useState<Vue>(VUE_ENTIERE)
  const comportement = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null)

  // `choix` est refait à chaque affichage : la carte ne se redessine, et le zoom ne repart, que si les pays changent.
  const pays = choix.map((c) => c.code).join()
  const scene = useScene(entiere ? terrain : undefined, largeur, hauteur, true)
  const dessin = useMemo(() => {
    if (!largeur || !hauteur) return undefined
    if (entiere) return scene && dessinerLaScene(scene, choix)
    return fond && dessinerLeMonde(fond, choix, largeur, hauteur)
  }, [entiere ? scene : fond, pays, largeur, hauteur])

  /** Le zoom de départ, autour du milieu du cadre. */
  const depart = ({ vue, zooms: { depart: k } }: Dessin) => (vue ? zoomIdentity.translate(vue.x, vue.y).scale(vue.k) : zoomIdentity.translate((largeur * (1 - k)) / 2, (hauteur * (1 - k)) / 2).scale(k))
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
    selection.call(zoom.transform, depart(dessin))
    return () => {
      selection.interrupt().on('.zoom', null)
    }
  }, [dessin])

  const zoomer = (rapport: number) => allerA((zoom, selection) => selection.transition().duration(duree()).call(zoom.scaleBy, rapport))
  useTouches({ '+': () => zoomer(PAS), '=': () => zoomer(PAS), '-': () => zoomer(1 / PAS) })

  const places = dessin?.reperes.map(({ point }) => aLEcran(vue, point)) ?? []
  /** Dézoomées à fond, les lettres se toucheraient : elles rapetissent, et un toucher rapproche la carte au lieu de répondre au hasard. */
  const serrees = !!dessin && vue.k < dessin.zooms.depart * 0.99 && !separes(places)

  return (
    <>
      <div className="carte carte--choix" ref={cadre}>
        {dessin ? (
          <>
            <svg viewBox={`0 0 ${largeur} ${hauteur}`} aria-hidden="true">
              <Redessin pour={`${pays} ${trouve}`} />
              <g transform={`translate(${vue.x},${vue.y}) scale(${vue.k})`} style={{ '--zoom': vue.k } as CSSProperties}>
                <Terres dessin={dessin} terrain={terrain} trouve={trouve} />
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
                  aria-label={`${quoi} ${texte}`}
                  onClick={(e) => {
                    // Au clavier, la lettre ne prête pas à confusion.
                    if (serrees && e.detail > 0) allerA((zoom, selection) => selection.transition().duration(duree()).call(zoom.transform, depart(dessin)))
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
        <p role="status">{serrees ? 'Touche une lettre pour te rapprocher.' : enFrance(terrain) ? 'Zoome si tu veux voir de plus près.' : 'Dézoome si tu veux te repérer.'}</p>
      </div>
    </>
  )
}
