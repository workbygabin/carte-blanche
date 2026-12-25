/**
 * Le jeu a changé d'adresse, et un navigateur garde une sauvegarde par adresse.
 *
 * Une petite page restée à l'ancienne adresse (dossier `transfert/`) lit la sauvegarde et la rapporte
 * ici, après le `#` : cette partie d'une adresse n'est jamais envoyée à un serveur.
 */

/** Ce que la page de transfert répond quand elle n'a rien trouvé. */
const RIEN = 'vide'

/** Le texte de la sauvegarde rapportée. Lance une erreur lisible s'il n'y a rien à reprendre. */
export function lireTransfert(code: string): string {
  if (code === RIEN) throw new Error('Aucune progression trouvée à l’ancienne adresse, dans ce navigateur.')
  try {
    const octets = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(octets)
  } catch {
    throw new Error('La progression n’est pas arrivée en entier. Recommence le transfert.')
  }
}
