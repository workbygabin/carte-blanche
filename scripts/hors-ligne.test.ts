import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { empreinteDe, trier } from './hors-ligne.ts'

const lire = (fichier: string) => new TextEncoder().encode(fichier)

it('sépare ce qu’il faut pour démarrer, les images, et ce que le jeu ne lit pas', () => {
  const { essentiels, images } = trier(['index.html', 'assets/index.js', 'mascotte/fete.png', 'drapeaux/fr.webp', 'badges/xp.webp', 'partage.png', 'licences/carte.txt', 'icones/iphone.png', 'sw.js', '.nojekyll', 'pays-d-asie/index.html', 'pages/style.css', 'cartes/asie.svg', 'silhouettes/fr.svg', '404.html', 'sitemap.xml', 'robots.txt'], lire)
  expect(Object.keys(essentiels)).toEqual(['assets/index.js', './', 'mascotte/fete.png'])
  expect(Object.keys(images)).toEqual(['badges/xp.webp', 'drapeaux/fr.webp'])
})

it('l’empreinte change avec le contenu', () => {
  expect(empreinteDe(lire('a'))).toMatch(/^[0-9a-f]{16}$/)
  expect(empreinteDe(lire('a'))).not.toBe(empreinteDe(lire('b')))
})

it('le service attend bien ses deux listes', () => {
  const service = readFileSync('src/hors-ligne/service.js', 'utf8')
  for (const liste of ['__ESSENTIELS__', '__IMAGES__']) expect(service.split(liste)).toHaveLength(2)
})
