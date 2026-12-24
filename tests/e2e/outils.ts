import type { Page } from '@playwright/test'

/**
 * Messages sans conséquence. Safari ignore `interactive-widget`, un réglage du
 * clavier virtuel que seul Chrome comprend, mais le signale comme une erreur.
 */
const SANS_CONSEQUENCE = [/Viewport argument key "interactive-widget" not recognized/]

/** Note toutes les erreurs de la page ; le test vérifie ensuite que la liste est vide. */
export function surveillerErreurs(page: Page): string[] {
  const erreurs: string[] = []
  const noter = (texte: string) => {
    if (!SANS_CONSEQUENCE.some((m) => m.test(texte))) erreurs.push(texte)
  }
  page.on('pageerror', (e) => noter(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') noter(m.text())
  })
  return erreurs
}
