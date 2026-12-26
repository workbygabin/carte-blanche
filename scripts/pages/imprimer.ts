/**
 * Les cartes vierges en PDF, sur une feuille A4 : `public/cartes/`. À relancer avec `npm run cartes` quand un fond de carte change.
 * `CHROME` : le nom du navigateur installé, si ce n'est pas Chrome Canary.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { CARTES_VIERGES } from './cartes.ts'

const dossier = new URL('../../public/cartes/', import.meta.url)
mkdirSync(dossier, { recursive: true })
const navigateur = await chromium.launch({ channel: process.env.CHROME ?? 'chrome-canary' })
const page = await navigateur.newPage()
for (const { nom, titre, largeur, hauteur, dessin } of CARTES_VIERGES) {
  await page.setContent(`<!doctype html><html lang="fr"><title>${titre}</title><style>
    @page { margin: 8mm } body { margin: 0 } svg { display: block; width: 100%; height: 96vh }
  </style>${dessin}</html>`)
  await page.pdf({ path: new URL(`${nom}.pdf`, dossier).pathname, format: 'A4', landscape: largeur > hauteur, tagged: true })
}
await navigateur.close()
