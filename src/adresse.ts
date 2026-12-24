import { useSyncExternalStore } from 'react'

/** Morceaux de l'adresse après `#/`. Vide sur l'accueil. */
export const lireAdresse = (hash: string): string[] => hash.replace(/^#?\/?/, '').split('/').filter(Boolean)

const suivre = (rappel: () => void) => {
  addEventListener('hashchange', rappel)
  return () => removeEventListener('hashchange', rappel)
}

/** GitHub Pages ne sait pas recharger une adresse profonde : tout passe par `#/…`. */
export function useAdresse(): string[] {
  return lireAdresse(useSyncExternalStore(suivre, () => location.hash))
}
