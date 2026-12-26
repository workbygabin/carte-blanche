import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { horsLigne } from './scripts/hors-ligne.ts'
import { IDENTITE, pagesALire, SANS_JAVASCRIPT } from './scripts/pages/index.ts'
import { SITE } from './src/config/site.ts'
import { ponctuer } from './src/ui/francais/ponctuer.ts'

/** N'autorise que les fichiers du site, et Firebase pour les comptes. */
const POLITIQUE_DE_CONTENU = [
  "default-src 'self'",
  // Les comptes. Sans compte, le jeu n'appelle aucune de ces adresses.
  "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Les essais des comptes passent par un faux Firebase, sur la machine. */
const EMULATEUR = ' http://127.0.0.1:9099 http://127.0.0.1:8080'

/** Ce que le téléphone lit quand on ajoute le site à l'écran d'accueil : il s'ouvre alors comme une application. */
const MANIFESTE = JSON.stringify({
  name: SITE.nom,
  short_name: SITE.nom,
  description: SITE.presentation,
  lang: 'fr',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#f7f6ff',
  theme_color: '#5546e0',
  icons: [
    { src: 'icones/petite.png', sizes: '192x192', type: 'image/png' },
    { src: 'icones/grande.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icones/grande.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
})

/** Écrit l'identité du site dans index.html et dans le manifeste, pour qu'elle ne soit définie qu'une fois. */
function identiteDuSite(): Plugin {
  let construction = false
  let emulateur = false
  return {
    name: 'identite-du-site',
    configResolved(config) {
      construction = config.command === 'build'
      emulateur = config.mode === 'emulateur'
    },
    configureServer(serveur) {
      serveur.middlewares.use('/site.webmanifest', (_, reponse) => {
        reponse.setHeader('Content-Type', 'application/manifest+json')
        reponse.end(MANIFESTE)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'site.webmanifest', source: MANIFESTE })
    },
    transformIndexHtml(html) {
      const politique = construction
        ? `<meta http-equiv="Content-Security-Policy" content="${emulateur ? POLITIQUE_DE_CONTENU.replace(' https://identity', `${EMULATEUR} https://identity`) : POLITIQUE_DE_CONTENU}" />`
        : ''
      return html
        .replaceAll('%NOM_DU_SITE%', SITE.nom)
        .replaceAll('%TITRE%', SITE.titre)
        .replaceAll('%PRESENTATION%', SITE.presentation)
        .replaceAll('%ADRESSE%', SITE.adresse)
        .replace('<!-- identite -->', IDENTITE)
        .replace('%SANS_JAVASCRIPT%', ponctuer(SANS_JAVASCRIPT))
        .replace('<!-- politique-de-contenu -->', politique)
        .replace('<!-- manifeste -->', '<link rel="manifest" href="./site.webmanifest" />')
    },
  }
}

export default defineConfig({
  // Chemins relatifs : renommer le repo ne demande aucun changement ici.
  base: './',
  // Le JSX passe par src/ui/francais, qui rend insécables les espaces de la ponctuation française.
  plugins: [react({ jsxImportSource: '#francais' }), identiteDuSite(), pagesALire(POLITIQUE_DE_CONTENU), horsLigne()],
  // La liste des licences des logiciels embarqués est citée dans la page Crédits.
  build: {
    target: 'es2022',
    license: { fileName: 'licences/logiciels.md' },
    // Un son reste un fichier : la politique de contenu refuse de lire une adresse « data: ».
    assetsInlineLimit: (fichier) => (fichier.endsWith('.mp3') ? false : undefined),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', 'donnees/**/*.test.ts'],
    // Certains tests essaient des milliers de cas : sur une machine occupée, ils sont lents mais justes.
    testTimeout: 180_000,
  },
})
