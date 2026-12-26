import { useMemo } from 'react'
import { usePalmares, useSite } from '../etat.tsx'
import { type Badge, BADGES, FAMILLES, type Famille, type Faits, niveauxDe } from '../jeux/badges.ts'
import type { Palmares } from '../jeux/palmares.ts'
import { lireFaits } from '../stockage/faits.ts'
import { Icone } from '../ui/Icone.tsx'
import { Echelle, Medaille, niveauDit } from '../ui/Medaille.tsx'
import { Retour } from '../ui/Retour.tsx'

/** Les badges du joueur : ce qu'il a gagné, et de quoi calculer la suite. */
export function useBadges() {
  const { stockage, etat } = useSite()
  const palmares = usePalmares()
  const faits = lireFaits(stockage, etat.joueur?.id)
  const niveaux = useMemo(() => niveauxDe(palmares, faits), [palmares, JSON.stringify(faits)])
  return { palmares, faits, niveaux }
}

export function LigneDeBadge({ badge, niveau, valeur }: { badge: Badge; niveau: number; valeur: number }) {
  const { nom, paliers, but } = badge
  const suivant = paliers[niveau]
  const detail = niveauDit(badge, niveau)
  return (
    <li>
      <Medaille badge={badge} niveau={niveau} />
      <div>
        <h3>{nom}</h3>
        <p>{but(suivant ?? paliers.at(-1)!)}</p>
        <p className="avancee">
          {suivant === undefined ? (
            <strong>Gagné</strong>
          ) : (
            <>
              <progress max={suivant} value={Math.min(valeur, suivant)} aria-label={`${nom}, prochain palier`} />
              {valeur.toLocaleString('fr-FR')} sur {suivant.toLocaleString('fr-FR')}
            </>
          )}
        </p>
        {detail && (
          <p className="avancee">
            <Echelle badge={badge} niveau={niveau} />
            {detail}
          </p>
        )}
      </div>
    </li>
  )
}

function Famille({ famille, palmares, faits, niveaux }: { famille: Famille; palmares: Palmares; faits: Faits; niveaux: ReadonlyMap<string, number> }) {
  const badges = BADGES.filter((b) => b.famille === famille)
  return (
    <details className="famille">
      <summary>
        <h2>{FAMILLES[famille]}</h2>
        <small>
          {badges.filter((b) => niveaux.has(b.id)).length} sur {badges.length}
        </small>
        <Icone nom="retour" />
      </summary>
      <ul className="badges">
        {badges.map((badge) => (
          <LigneDeBadge key={badge.id} badge={badge} niveau={niveaux.get(badge.id) ?? 0} valeur={badge.valeur(palmares, faits)} />
        ))}
      </ul>
    </details>
  )
}

/** Toute la collection, rangée par famille. */
export function Badges() {
  const { palmares, faits, niveaux } = useBadges()
  return (
    <div className="ecran">
      <main className="page recompenses">
        <Retour vers="stats" nom="Stats" />
        <h1>Tes badges</h1>
        <p>
          {niveaux.size} sur {BADGES.length} gagnés
        </p>
        {(Object.keys(FAMILLES) as Famille[]).map((famille) => (
          <Famille key={famille} famille={famille} palmares={palmares} faits={faits} niveaux={niveaux} />
        ))}
      </main>
    </div>
  )
}
