import { useMemo } from 'react'
import { useSite } from '../etat.tsx'
import { niveauxDe, nouveauxBadges } from '../jeux/badges.ts'
import { palmaresDe } from '../jeux/palmares.ts'
import type { Partie } from '../moteur/journal.ts'
import { lireFaits } from '../stockage/faits.ts'
import { Icone } from '../ui/Icone.tsx'
import { enKm } from '../ui/km.ts'
import { Medaille, niveauDit } from '../ui/Medaille.tsx'

/** Ce qu'une partie a rapporté : on compare le joueur avant et après elle. */
function useGains(partie: Partie) {
  const { stockage, etat } = useSite()
  return useMemo(() => {
    const maintenant = Date.now()
    const jusquIci = etat.parties.filter((p) => p.debut <= partie.debut)
    const avant = palmaresDe(jusquIci.filter((p) => p.id !== partie.id), maintenant)
    const apres = palmaresDe(jusquIci, maintenant)
    const faits = lireFaits(stockage, etat.joueur?.id)
    return {
      xp: Math.max(0, apres.xp - avant.xp),
      serie: apres.serie.actuelle > avant.serie.actuelle ? apres.serie.actuelle : 0,
      badges: nouveauxBadges(niveauxDe(avant, faits), niveauxDe(apres, faits)),
    }
  }, [etat.parties, etat.joueur, partie, stockage])
}

function Resume({ partie }: { partie: Partie }) {
  const { xp, serie } = useGains(partie)
  if (!xp && !serie) return null
  return (
    <ul className="gagne">
      {xp > 0 && (
        <li>
          <Icone nom="trajet" />+{enKm(xp)}
        </li>
      )}
      {serie > 1 && (
        <li>
          <Icone nom="flamme" />
          {serie} jours d’affilée
        </li>
      )}
    </ul>
  )
}

function Badges({ partie }: { partie: Partie }) {
  const { badges } = useGains(partie)
  if (!badges.length) return null
  return (
    <section className="groupe">
      <h2>Nouveau{badges.length > 1 ? 'x' : ''} badge{badges.length > 1 ? 's' : ''}</h2>
      <ul className="badges">
        {badges.map(({ badge, niveau }) => (
          <li key={badge.id}>
            <Medaille badge={badge} niveau={niveau} />
            <div>
              <h3>{badge.nom}</h3>
              <p>{badge.but(badge.paliers[niveau - 1]!)}</p>
              {niveauDit(badge, niveau) && <p className="avancee">{niveauDit(badge, niveau)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export const Gains = { Resume, Badges }
