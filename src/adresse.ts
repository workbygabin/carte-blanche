import { useSyncExternalStore } from 'react'

const abonnes = new Set<() => void>()

/** Morceaux de l'adresse après `#/`. Vide sur l'accueil. */
export const lireAdresse = (hash: string): string[] => hash.replace(/^#?\/?/, '').split('/').filter(Boolean)

const suivre = (rappel: () => void) => {
  abonnes.add(rappel)
  addEventListener('hashchange', rappel)
  return () => {
    abonnes.delete(rappel)
    removeEventListener('hashchange', rappel)
  }
}

/** GitHub Pages ne sait pas recharger une adresse profonde : tout passe par `#/…`. */
export function useAdresse(): string[] {
  return lireAdresse(useSyncExternalStore(suivre, () => location.hash))
}

/**
 * Ouvre une page, tout de suite : sur iPhone, le clavier ne s'ouvre que si le champ
 * apparaît pendant le toucher lui-même. `remplacer` : le bouton Retour saute la page quittée.
 */
export function aller(page: string, { remplacer = false } = {}) {
  history[remplacer ? 'replaceState' : 'pushState'](null, '', `#/${page}`)
  scrollTo(0, 0)
  for (const rappel of [...abonnes]) rappel()
}
