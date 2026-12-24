/**
 * Identité du site.
 *
 * `nom` est le seul endroit à modifier pour renommer le site : le titre de
 * l'onglet et tous les écrans le lisent ici.
 */
export const SITE = {
  nom: 'Carte Blanche',
  accroche: 'Le monde à conquérir, pays par pays.',

  /**
   * Nom technique de la sauvegarde sur l'appareil. À ne JAMAIS changer, même si
   * le site change de nom : la progression déjà enregistrée deviendrait
   * introuvable. Il sert aussi de préfixe, car les autres sites du même compte
   * GitHub partagent le stockage du navigateur.
   */
  cleDeStockage: 'carte-blanche',

  /** Fuseau qui décide du changement de jour, pour tous les joueurs. */
  fuseau: 'Europe/Paris',
} as const
