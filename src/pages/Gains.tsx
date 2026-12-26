import { useEffect, useMemo } from 'react'
import { useSite } from '../etat.tsx'
import { niveauxDe, nouveauxBadges } from '../jeux/badges.ts'
import { type Palmares, palmaresDe } from '../jeux/palmares.ts'
import type { Partie } from '../moteur/journal.ts'
import { lireFaits } from '../stockage/faits.ts'
import { Icone } from '../ui/Icone.tsx'
import { enKm } from '../ui/km.ts'
import { Medaille, niveauDit } from '../ui/Medaille.tsx'
import { jouer } from '../ui/sons.ts'

/** Relire toutes les parties est long après des mois de jeu : le résumé et les badges partagent le même calcul. */
let dernier: { parties: readonly Partie[]; id: string; avant: Palmares; apres: Palmares } | undefined
function avantEtApres(partie: Partie, parties: readonly Partie[]) {
  if (dernier?.parties !== parties || dernier.id !== partie.id) {
    const maintenant = Date.now()
    const jusquIci = parties.filter((p) => p.debut <= partie.debut)
    dernier = { parties, id: partie.id, avant: palmaresDe(jusquIci.filter((p) => p.id !== partie.id), maintenant), apres: palmaresDe(jusquIci, maintenant) }
  }
  return dernier
}

/** Ce qu'une partie a rapporté : on compare le joueur avant et après elle. */
function useGains(partie: Partie) {
  const { stockage, etat } = useSite()
  return useMemo(() => {
    const { avant, apres } = avantEtApres(partie, etat.parties)
    const faits = lireFaits(stockage, etat.joueur?.id)
    return {
      xp: Math.max(0, apres.xp - avant.xp),
      serie: apres.serie.actuelle > avant.serie.actuelle ? apres.serie.actuelle : 0,
      conquete: apres.conquis > avant.conquis,
      badges: nouveauxBadges(niveauxDe(avant, faits), niveauxDe(apres, faits)),
    }
  }, [etat.parties, etat.joueur, partie, stockage])
}

/** Le bilan peut se rouvrir plus tard : seule une partie qui vient de finir se fête. */
const RECENTE = 10_000
/** Le badge arrive avant la fin de la résonance du premier son. */
const AVANT_LE_BADGE = 0.7
const fetees = new Set<string>()

/** `fete` : la partie finit en fête, sur l'image comme à l'oreille. */
function Resume({ partie, fete }: { partie: Partie; fete: boolean }) {
  const { xp, serie, conquete, badges } = useGains(partie)
  useEffect(() => {
    if (fetees.has(partie.id) || Date.now() - (partie.reponses.at(-1)?.heure ?? 0) > RECENTE) return
    fetees.add(partie.id)
    jouer(conquete ? 'conquete' : fete ? 'fete' : 'fin')
    if (badges.length) jouer('badge', AVANT_LE_BADGE)
  }, [partie.id])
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
