import type { Lieu } from './scene.ts'

/** Ce qu'une mer peut être sur la carte : à chaque état son dégradé. */
const ETATS = ['en-jeu', 'propose', 'choisi', 'trouve', 'cible', 'montre'] as const
export type Etat = (typeof ETATS)[number]

/** Les dégradés des mers : pleins au centre, transparents au bord. Leurs couleurs sont dans jeu.css. */
export function Degrades() {
  return (
    <defs>
      {ETATS.map((etat) => (
        <radialGradient key={etat} id={`mer-${etat}`} className={`degrade degrade--${etat}`}>
          <stop offset="0" />
          <stop offset="0.45" stopOpacity="0.9" />
          <stop offset="0.75" stopOpacity="0.5" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
      ))}
    </defs>
  )
}

/** Un lieu dessiné par son contour, ou une mer par ses ovales en dégradé. */
export function FormeDuLieu({ lieu, etat, classe = etat }: { lieu: Pick<Lieu, 'trace' | 'ovales'>; etat: Etat; classe?: string | undefined }) {
  if (!lieu.ovales) return <path className={classe} d={lieu.trace} />
  return (
    <g className={classe ? `mer ${classe}` : 'mer'}>
      {lieu.ovales.map(({ x, y, rx, ry, angle }) => (
        <ellipse key={x} rx={rx} ry={ry} transform={`translate(${x},${y}) rotate(${angle})`} style={{ fill: `url(#mer-${etat})` }} />
      ))}
    </g>
  )
}
