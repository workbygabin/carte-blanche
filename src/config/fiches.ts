import type { Continent } from '../../donnees/perimetre.ts'

/**
 * Les pages à lire, en dehors du jeu : ce sont elles qu'un moteur de recherche ou une IA peut montrer.
 * `scripts/pages/` les écrit à la construction du site. Ne pas changer une adresse déjà en ligne : les liens des autres sites s'y rattachent.
 */
export const FICHES = {
  drapeaux: { adresse: 'drapeaux-du-monde/', nom: 'Drapeaux du monde' },
  ressemblants: { adresse: 'drapeaux-qui-se-ressemblent/', nom: 'Drapeaux qui se ressemblent' },
  capitales: { adresse: 'capitales-du-monde/', nom: 'Capitales du monde' },
  silhouettes: { adresse: 'silhouettes-des-pays/', nom: 'Silhouettes des pays' },
  mers: { adresse: 'oceans-et-mers/', nom: 'Océans et mers' },
  cartes: { adresse: 'cartes-vierges-a-imprimer/', nom: 'Cartes vierges à imprimer' },
  departements: { adresse: 'departements-et-regions-de-france/', nom: 'Départements et régions de France' },
  relief: { adresse: 'fleuves-et-montagnes-de-france/', nom: 'Fleuves et montagnes de France' },
  afrique: { adresse: 'pays-d-afrique/', nom: 'Pays d’Afrique' },
  'amerique-nord': { adresse: 'pays-d-amerique-du-nord/', nom: 'Pays d’Amérique du Nord et centrale' },
  'amerique-sud': { adresse: 'pays-d-amerique-du-sud/', nom: 'Pays d’Amérique du Sud' },
  asie: { adresse: 'pays-d-asie/', nom: 'Pays d’Asie' },
  europe: { adresse: 'pays-d-europe/', nom: 'Pays d’Europe' },
  oceanie: { adresse: 'pays-d-oceanie/', nom: 'Pays d’Océanie' },
} as const satisfies Record<Continent, unknown> & Record<string, { adresse: string; nom: string }>

export type Fiche = keyof typeof FICHES
