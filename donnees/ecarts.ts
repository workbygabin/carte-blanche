/**
 * Différences assumées entre nos données et les sources, avec leur raison.
 * `npm run donnees` refuse toute différence qui ne figure pas ici, et toute
 * raison devenue inutile.
 */
type Raisons = Record<string, string>

export const ECARTS: Record<'noms' | 'fiches' | 'articles' | 'capitales' | 'wikidata', Raisons> = {
  noms: {
    CG: '« Congo » seul désigne aussi la République démocratique du Congo : le jeu demande de préciser.',
    MM: 'CLDR réunit les deux noms dans une même étiquette ; le jeu accepte chacun des deux.',
  },
  fiches: {
    FR: 'Le ministère ne publie pas de fiche sur la France.',
  },
  articles: {
    FM: 'La fiche porte le nom long, « États fédérés de Micronésie » ; le jeu affiche le nom court.',
  },
  capitales: {
    BI: 'Le ministère ne cite que Gitega ; Bujumbura est la capitale économique. Réponse acceptée, jamais demandée.',
    TN: 'La fiche cite Tunis dans les villes principales, sans ligne « Capitale ». Wikidata confirme Tunis.',
  },
  wikidata: {
    NO: 'Wikidata ne renvoie rien à cause d’une donnée mal rangée. Le ministère confirme Oslo.',
  },
}

/** Fiches du ministère dont l'adresse ne reprend pas le nom affiché dans le jeu. */
export const FICHES: Record<string, string> = {
  CG: 'presentation-du-congo',
  RS: 'presentation-de-la-republique-de-serbie',
  TO: 'presentation-du-royaume-des-tonga',
}
