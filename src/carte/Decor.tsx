import type { Decor as Trace } from './scene.ts'

/** Autour de la France : les pays voisins, et l'outre-mer dans ses cadres. */
export function Decor({ decor: { voisins, frontieres, raccord, cartouches, socle } }: { decor: Trace }) {
  return (
    <g className="decor">
      <path className="voisins" d={voisins} strokeWidth={raccord} />
      <path className="frontieres" d={frontieres} />
      {cartouches.map(({ nom, x, y, largeur, hauteur, voisins }) => (
        <g key={x + y}>
          <rect x={x} y={y} width={largeur} height={hauteur} rx={4} />
          <path className="voisins" d={voisins} />
          <rect className="bord" x={x} y={y} width={largeur} height={hauteur} rx={4} />
          <text style={{ transform: `translate(${x + 7}px, ${y + 13}px) scale(calc(1 / var(--zoom, 1)))` }}>{nom}</text>
        </g>
      ))}
      {socle && <path className="socle" d={socle} />}
    </g>
  )
}
