import { select } from 'd3-selection'
import 'd3-transition'
import { zoom as creerZoom, type ZoomBehavior, zoomIdentity } from 'd3-zoom'
import { type KeyboardEvent, memo, type MouseEvent, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { majuscule } from '../../donnees/pays.ts'
import { Icone } from '../ui/Icone.tsx'
import { surOrdinateur } from '../ui/surOrdinateur.ts'
import { useTaille } from '../ui/useTaille.ts'
import { Chargement } from './Chargement.tsx'
import { Decor } from './Decor.tsx'
import { FormeDuLieu } from './FormeDuLieu.tsx'
import { Redessin } from './Redessin.tsx'
import { pointsDe, rayonDesPoints, rayonDuChoix } from './points.ts'
import type { Lieu, Point, Scene } from './scene.ts'
import { useScene } from './useScene.ts'
import { type Pointeur, reporter, viser, type Vue, VUE_ENTIERE, zoomerSur, zoomMaximal } from './viser.ts'
import type { Terrain } from './zones.ts'

interface Props {
  terrain: Terrain
  /** Change à chaque question : la carte revient alors à la vue entière. */
  rang: number
  choisi: Lieu | undefined
  /** Le pays choisi est le bon : il devient turquoise et son nom s'affiche. */
  trouve: boolean
  actif: boolean
  /** Un pays vient d'être touché. `position` : longitude et latitude du toucher. */
  surChoix: (lieu: Lieu, position: Point | undefined) => void
  /** Le toucher a zoomé, faute de savoir quel pays choisir. */
  surZoom: () => void
  /** Entrée, une fois un pays choisi au clavier. */
  surValider: () => void
  /** Suite de la rangée de boutons, après − et +. */
  children: ReactNode
}

const DUREE_ZOOM = 420
const PAS_DU_VISEUR = 24

const mouvementsReduits = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Les pays ne changent jamais pendant une question : ils ne sont dessinés qu'une fois. `sans` : une mer choisie, dont les deux dégradés s'ajouteraient. */
const Terres = memo(function Terres({ scene, sans }: { scene: Scene; sans?: string | undefined }) {
  return (
    <>
      {scene.decor && <Decor decor={scene.decor} />}
      <g className="hors-jeu">
        {scene.lieux.map((l) => !l.interroge && l.trace && <path key={l.a3} d={l.trace} />)}
      </g>
      <g className="en-jeu">
        {scene.lieux.map((l) => l.interroge && l.a3 !== sans && <FormeDuLieu key={l.a3} lieu={l} etat="en-jeu" classe={undefined} />)}
      </g>
      {scene.decor?.regions && <path className="limites" d={scene.decor.regions} />}
      {scene.pointilles && <path className="pointilles" d={scene.pointilles} />}
    </>
  )
})

const position = ([x, y]: Point) => ({ transform: `translate(${x}px, ${y}px) scale(calc(1 / var(--zoom)))` })

/** Carte muette : on déplace, on zoome, et on touche un pays pour le choisir. */
export function CarteJouable({ terrain, rang, choisi: retenu, trouve, actif, surChoix, surZoom, surValider, children }: Props) {
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, hauteur] = useTaille(cadre)
  const scene = useScene(terrain, largeur, hauteur)

  // Si l'écran a changé de taille, le pays choisi se retrouve sur la nouvelle carte.
  const choisi = retenu && scene?.lieux.find((l) => l.a3 === retenu.a3)

  const svg = useRef<SVGSVGElement>(null)
  const plan = useRef<SVGGElement>(null)
  const comportement = useRef<ZoomBehavior<SVGSVGElement, unknown>>(null)
  const vue = useRef<Vue>(VUE_ENTIERE)
  const pointeur = useRef<Pointeur>('doigt')
  /** La carte zoome toute seule : un toucher tomberait à côté de ce que le joueur a vu, on l'ignore. */
  const enZoom = useRef(false)
  const aIgnorer = useRef(false)
  /** Zoom pour lequel les points sont placés : il suit la carte avec un temps de retard. */
  const [k, setK] = useState(1)
  const [viseur, setViseur] = useState<Point>()

  useEffect(() => {
    const element = svg.current
    if (!element || !scene) return
    const zoom = creerZoom<SVGSVGElement, unknown>()
      .extent([[0, 0], [scene.largeur, scene.hauteur]])
      .translateExtent([[0, 0], [scene.largeur, scene.hauteur]])
      .scaleExtent([1, zoomMaximal(scene)])
      .clickDistance(6)
      .filter((e: MouseEvent) => !enZoom.current && (!e.ctrlKey || e.type === 'wheel') && !e.button)
      .on('zoom', ({ transform: { k, x, y } }) => {
        vue.current = { k, x, y }
        plan.current?.setAttribute('transform', `translate(${x},${y}) scale(${k})`)
        plan.current?.style.setProperty('--zoom', String(k))
      })
      .on('end', () => setK(vue.current.k))
    comportement.current = zoom
    // Un double toucher choisit deux fois, il ne zoome pas.
    const selection = select(element).call(zoom).on('dblclick.zoom', null)
    return () => {
      selection.interrupt().on('.zoom', null)
    }
  }, [scene])

  const allerA = (cible: Vue, anime = true) => {
    if (!svg.current || !comportement.current) return
    const transformation = zoomIdentity.translate(cible.x, cible.y).scale(cible.k)
    const selection = select(svg.current).interrupt()
    // Les points se placent tout de suite pour le zoom d'arrivée.
    setK(cible.k)
    if (!anime || mouvementsReduits()) return void selection.call(comportement.current.transform, transformation)
    enZoom.current = true
    const finir = () => void (enZoom.current = false)
    selection.transition().duration(DUREE_ZOOM).on('end interrupt cancel', finir).call(comportement.current.transform, transformation)
  }

  const montree = useRef<{ scene: Scene; rang: number }>(undefined)
  useEffect(() => {
    if (!scene) return
    const avant = montree.current
    montree.current = { scene, rang }
    // Téléphone tourné, fenêtre agrandie : la même question garde son zoom.
    allerA(avant?.rang === rang ? reporter(avant.scene, vue.current, scene) : VUE_ENTIERE, false)
    setViseur(undefined)
    // Au clavier, on joue tout de suite, sans devoir chercher la carte.
    if (surOrdinateur() && document.activeElement === document.body) svg.current?.focus({ preventScroll: true })
  }, [scene, rang])

  const toucher = (point: Point, avec: Pointeur) => {
    if (!scene || !actif || enZoom.current) return
    const visee = viser(scene, vue.current, point, avec)
    if (visee.type === 'choisir') {
      const { k, x, y } = vue.current
      surChoix(visee.lieu, scene.geographie([(point[0] - x) / k, (point[1] - y) / k]))
    } else if (visee.type === 'zoomer') {
      allerA(visee.vue)
      surZoom()
    }
  }

  const zoomer = (rapport: number) => {
    if (!scene) return
    const vise = zoomerSur(scene, vue.current, viseur ?? [largeur / 2, hauteur / 2], rapport)
    // Presque toute la carte est visible : autant la montrer en entier.
    allerA(rapport < 1 && vise.k < 2.5 ? VUE_ENTIERE : vise)
  }

  const clavier = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !scene) return
    const pas = e.shiftKey ? PAS_DU_VISEUR / 4 : PAS_DU_VISEUR
    const [x, y] = viseur ?? [largeur / 2, hauteur / 2]
    const deplacer = (dx: number, dy: number) => {
      const [nx, ny] = [x + dx, y + dy]
      const borne = (n: number, max: number) => Math.min(max - 16, Math.max(16, n))
      const [bx, by] = [borne(nx, largeur), borne(ny, hauteur)]
      setViseur([bx, by])
      // Au bord du cadre, c'est la carte qui défile.
      if ((bx !== nx || by !== ny) && svg.current && comportement.current)
        select(svg.current).call(comportement.current.translateBy, (bx - nx) / vue.current.k, (by - ny) / vue.current.k)
    }
    const actions: Record<string, () => void> = {
      ArrowLeft: () => deplacer(-pas, 0),
      ArrowRight: () => deplacer(pas, 0),
      ArrowUp: () => deplacer(0, -pas),
      ArrowDown: () => deplacer(0, pas),
      '+': () => zoomer(2.5),
      '=': () => zoomer(2.5),
      '-': () => zoomer(0.25),
      Enter: () => {
        if (e.repeat || enZoom.current) return
        const visee = viser(scene, vue.current, [x, y], 'souris')
        // Un pays choisi à la souris, ou que le viseur désigne déjà : on valide.
        if (choisi && (!viseur || (visee.type === 'choisir' && visee.lieu === choisi))) surValider()
        else toucher([x, y], 'souris')
      },
    }
    const action = actions[e.key]
    if (!action || !actif) return
    e.preventDefault()
    e.stopPropagation()
    action()
  }

  const cliquer = (e: MouseEvent) => {
    if (aIgnorer.current) return
    const bords = e.currentTarget.getBoundingClientRect()
    setViseur(undefined)
    toucher([e.clientX - bords.left, e.clientY - bords.top], pointeur.current)
  }

  const points = useMemo(() => (scene ? pointsDe(scene, k) : []), [scene, k])
  const [ancre] = choisi?.points ?? []
  const rayonChoisi = choisi && rayonDuChoix(choisi, k)
  // Le nom s'écrit au milieu d'un grand pays, et sous un petit : il le cacherait.
  const placeDuNom = choisi && choisi.epaisseur * k < 40 ? Math.max(rayonChoisi ?? 0, (choisi.taille * k) / 2) + 22 : 6

  // Près du bord, il se décale pour rester entier.
  const demiNom = choisi ? choisi.nom.length * 5 + 6 : 0
  const xDuNom = ancre ? ancre[0] * vue.current.k + vue.current.x : 0
  const decalage = Math.min(largeur - demiNom, Math.max(demiNom, xDuNom)) - xDuNom

  return (
    <>
      <div className="carte carte--jouable" ref={cadre}>
        {scene ? (
          <svg
            ref={svg}
            viewBox={`0 0 ${largeur} ${hauteur}`}
            role="application"
            aria-label="Carte muette. Flèches pour déplacer le viseur, plus et moins pour zoomer, Entrée pour choisir puis valider."
            tabIndex={0}
            onPointerDown={(e: PointerEvent) => {
              pointeur.current = e.pointerType === 'mouse' ? 'souris' : 'doigt'
              aIgnorer.current = enZoom.current
            }}
            onClick={cliquer}
            onKeyDown={clavier}
          >
            <Redessin pour={`${choisi?.a3} ${trouve} ${rang}`} />
            <g ref={plan} className={`plan plan--${terrain}`}>
              <Terres scene={scene} sans={choisi?.degrade && choisi.a3} />
              {choisi && <FormeDuLieu lieu={choisi} etat={trouve ? 'trouve' : 'choisi'} classe={trouve ? 'choisi trouve' : 'choisi'} />}
              {scene.terres && <path className="terres" d={scene.terres} />}
              {points.map(
                ({ lieu, point }) =>
                  lieu !== choisi && <circle key={`${lieu.a3}${point[0]}`} className="point" r={rayonDesPoints(scene, k)} style={position(point)} />,
              )}
              {rayonChoisi &&
                choisi.points.map((point) => (
                  <circle key={point[0]} className={trouve ? 'point choisi trouve' : 'point choisi'} r={rayonChoisi} style={position(point)} />
                ))}
              {trouve && choisi && ancre && (
                <text className="etiquette etiquette--juste" style={position(ancre)} x={decalage} y={placeDuNom}>
                  {majuscule(choisi.nom)}
                </text>
              )}
            </g>
            {viseur && (
              <g className="viseur" transform={`translate(${viseur[0]},${viseur[1]})`}>
                <circle r={13} />
                <path d="M-22 0h14M8 0h14M0-22v14M0 8v14" />
              </g>
            )}
          </svg>
        ) : (
          <Chargement />
        )}
      </div>
      <div className="commandes">
        <button type="button" className="bouton bouton--contour bouton--carre" aria-label="Dézoomer" disabled={!scene || k <= 1.01} onClick={() => zoomer(0.25)}>
          <Icone nom="moins" />
        </button>
        <button
          type="button"
          className="bouton bouton--contour bouton--carre"
          aria-label="Zoomer"
          disabled={!scene || k >= zoomMaximal(scene) * 0.99}
          onClick={() => zoomer(2.5)}
        >
          <Icone nom="plus" />
        </button>
        {children}
      </div>
    </>
  )
}
