import { useLancer, useSite } from '../etat.tsx'
import { nomDe, partieARelancer, partieSuivante, paysEnAttente, type Selection } from './avancee.ts'

/** Ce que propose le gros bouton, sur l'accueil et en fin de partie. Il suit l'interrupteur, tant qu'il reste à consolider. */
export function useProchaine(jouee?: Selection) {
  const { etat, suivis, jour, mode } = useSite()
  const { consolider, decouvrir } = useLancer()
  if (mode === 'consolidation' && paysEnAttente(suivis, jour).size) {
    return { nom: 'Consolider', detail: 'Tous les jeux mélangés', lancer: consolider }
  }
  const suite = jouee ? partieSuivante(jouee, suivis, jour) : partieARelancer(etat.parties, suivis, jour)
  return { nom: mode === 'consolidation' ? 'Découvrir' : 'Jouer', detail: nomDe(suite), lancer: () => decouvrir(suite) }
}
