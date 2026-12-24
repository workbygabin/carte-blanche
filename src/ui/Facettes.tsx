/** Une facette de la bande : à venir, en cours, juste, à revoir… */
export type EtatFacette = 'avenir' | 'encours' | 'juste' | 'faux' | 'neutre' | 'acquis' | 'gagne'

const LARGEUR = 25
const HAUTEUR = 19

/** Triangles emboîtés, comme les facettes de la carapace de la mascotte. */
export function Facettes({ etats, titre }: { etats: EtatFacette[]; titre?: string }) {
  const demi = LARGEUR / 2
  const largeur = demi * (etats.length + 1) + 3
  return (
    <svg
      className="facettes"
      viewBox={`-1.5 -1.5 ${largeur} ${HAUTEUR + 3}`}
      role={titre ? 'img' : undefined}
      aria-label={titre}
      aria-hidden={titre ? undefined : true}
    >
      {etats.map((etat, i) => {
        const x = i * demi
        const pointe = i % 2 === 0
        // Un léger retrait laisse un filet de fond entre deux facettes.
        const points = pointe
          ? `${x + 2.6},${HAUTEUR} ${x + LARGEUR - 2.6},${HAUTEUR} ${x + demi},2`
          : `${x + 2.6},0 ${x + LARGEUR - 2.6},0 ${x + demi},${HAUTEUR - 2}`
        return <polygon key={i} className={etat} points={points} />
      })}
    </svg>
  )
}
