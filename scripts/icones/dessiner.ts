/**
 * Dessine les icônes PNG de l'écran d'accueil à partir de `public/icone.svg`.
 * À relancer après avoir changé l'icône : `npm run icones`.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const chemin = (nom: string) => fileURLToPath(new URL(`../../public/${nom}`, import.meta.url))
// Le téléphone arrondit lui-même les coins : l'image doit être pleine.
const pleine = readFileSync(chemin('icone.svg'), 'utf8').replace(/ rx="\d+"/, '')

const navigateur = await chromium.launch(process.env.CI ? {} : { channel: 'chrome-canary' })
for (const [nom, taille] of [['iphone', 180], ['petite', 192], ['grande', 512]] as const) {
  const page = await navigateur.newPage({ viewport: { width: taille, height: taille } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${taille}px}</style>${pleine}`)
  await page.screenshot({ path: chemin(`icones/${nom}.png`) })
  await page.close()
}
await navigateur.close()
