/**
 * Identité du site.
 *
 * `nom` est le seul endroit à modifier pour renommer le site : tous les écrans le lisent ici.
 */
export const SITE = {
  nom: 'Carte Blanche',
  accroche: 'Le monde à conquérir, pays par pays.',

  /** Ce qu'on lit dans un moteur de recherche, et sous l'image d'un lien partagé. */
  titre: 'Carte Blanche : jeux de géographie, drapeaux et capitales',
  presentation: 'Jeux de géographie gratuits en ligne : drapeaux, capitales, carte du monde et départements français. Quelques minutes par jour, sans pub ni compte obligatoire.',

  /** Adresse publique. L'aperçu d'un lien partagé demande des adresses complètes. */
  adresse: 'https://carteblanche.workbygabin.com/',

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
