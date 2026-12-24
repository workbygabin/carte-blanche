import type { NomIcone } from '../ui/Icone.tsx'

export type Jeu = 'drapeau' | 'capitale' | 'localisation'

/** Les jeux, dans l'ordre où l'accueil les présente. */
export const JEUX: Record<Jeu, { nom: string; icone: NomIcone }> = {
  drapeau: { nom: 'Drapeaux', icone: 'drapeau' },
  capitale: { nom: 'Capitales', icone: 'capitale' },
  localisation: { nom: 'Localisation', icone: 'localisation' },
}
