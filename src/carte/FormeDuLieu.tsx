import type { Lieu } from './scene.ts'

/** Ce qu'une mer peut être sur la carte : à chaque état sa couleur, dans jeu.css. */
type Etat = 'en-jeu' | 'propose' | 'choisi' | 'trouve' | 'cible' | 'montre'

/** La couleur visible sur la couche `k` : rien au bord, presque pleine au centre. */
const force = (k: number, n: number) => (k < 0 ? 0 : 0.96 * Math.sin((((k + 0.5) / n) * Math.PI) / 2) ** 1.25)
/** Les couches s'empilent : chacune n'ajoute que ce qui manque à celles du dessous. */
const opacite = (k: number, n: number) => (1 - (1 - force(k, n)) / (1 - force(k - 1, n))).toFixed(4)

/** Un lieu dessiné par son contour, ou une mer par son dégradé. */
export function FormeDuLieu({ lieu, etat, classe = etat }: { lieu: Pick<Lieu, 'trace' | 'degrade'>; etat: Etat; classe?: string | undefined }) {
  if (!lieu.degrade) return <path className={classe} d={lieu.trace} />
  const { n, couches, place } = lieu.degrade
  return (
    <g className={`mer mer--${etat} ${classe ?? ''}`} transform={place}>
      {couches.map((d, k) => (
        <path key={k} d={d} fillOpacity={opacite(k, n)} />
      ))}
    </g>
  )
}
