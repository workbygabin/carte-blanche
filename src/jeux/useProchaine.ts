import { useMemo } from 'react'
import { useLancer, useSite } from '../etat.tsx'
import { plusRatees } from '../moteur/bilan.ts'
import { derniereSelection, nomDe, paysEnAttente } from './avancee.ts'
import { toutesLesNotions } from './jeux.ts'

/** Assez pour remplir une partie, assez peu pour revoir chacun plusieurs fois. */
const NOMBRE_DE_RATES = 8

export interface Prochaine {
  nom: string
  detail: string
  lancer: () => void
  /** Vrai si elle reprend les plus ratés : le reste de ce qui attend se lance à part. */
  rates?: true
}

/**
 * Ce que lance le gros bouton, sur l'accueil et en fin de partie.
 * En Découverte : le même jeu et la même zone que la dernière partie. En Consolidation : les plus ratés,
 * ou ce qui attend s'il n'y en a pas. Rien si tout est à jour.
 */
export function useProchaine(): Prochaine | undefined {
  const { etat, suivis, jour, mode } = useSite()
  const { choisir, consolider, entrainer } = useLancer()
  const rates = useMemo(() => plusRatees(toutesLesNotions(), suivis, jour, NOMBRE_DE_RATES), [suivis, jour])
  if (mode === 'decouverte') {
    const derniere = derniereSelection(etat.parties)
    return { nom: 'Jouer', detail: nomDe(derniere), lancer: () => choisir(derniere) }
  }
  if (rates.length) return { nom: 'Réviser', detail: rates.length > 1 ? `Tes ${rates.length} plus ratés` : 'Ce que tu as raté', lancer: () => entrainer(rates), rates: true }
  if (paysEnAttente(suivis, jour).size) return { nom: 'Réviser', detail: 'Tous les jeux mélangés', lancer: consolider }
  return undefined
}
