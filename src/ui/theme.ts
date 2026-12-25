/** Clair ou sombre. Le choix reste sur l'appareil, quel que soit le joueur ; sans choix, on suit le téléphone. */
import { SITE } from '../config/site.ts'

export const THEMES = { auto: 'Automatique', clair: 'Clair', sombre: 'Sombre' } as const
export type Theme = keyof typeof THEMES

const CLE = `${SITE.cleDeStockage}-theme`
const nuit = matchMedia('(prefers-color-scheme: dark)')

let choisi: Theme = lire()

function lire(): Theme {
  try {
    const garde = localStorage.getItem(CLE)
    return garde === 'clair' || garde === 'sombre' ? garde : 'auto'
  } catch {
    return 'auto'
  }
}

function appliquer() {
  const theme = choisi === 'auto' ? (nuit.matches ? 'sombre' : 'clair') : choisi
  const racine = document.documentElement
  racine.dataset.theme = theme
  // La barre du navigateur prend la couleur du haut de la page.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(racine).getPropertyValue('--principal').trim())
}

export const themeChoisi = () => choisi

export function choisirTheme(theme: Theme) {
  choisi = theme
  try {
    if (theme === 'auto') localStorage.removeItem(CLE)
    else localStorage.setItem(CLE, theme)
  } catch {
    // L'appareil refuse d'enregistrer : le choix vaut jusqu'à la fermeture.
  }
  appliquer()
}

export function demarrerTheme() {
  appliquer()
  nuit.addEventListener('change', appliquer)
}
