/** Tous les moments du jeu qui ont un son (voir `src/sons/LISEZMOI.md`). */
export const SONS = [
  'choisir', 'juste', 'juste-2', 'juste-3', 'presque', 'faux', 'neutre', 'refus',
  'fin', 'fete', 'conquete', 'badge',
  'touche', 'bascule', 'depart', 'bienvenue', 'ami',
] as const
export type Son = (typeof SONS)[number]
