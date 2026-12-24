import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { SITE } from './src/config/site.ts'

/** N'autorise que les fichiers du site : aucun appel extérieur pendant le jeu. */
const POLITIQUE_DE_CONTENU = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Écrit le nom du site dans index.html, pour qu'il ne soit défini qu'une fois. */
function identiteDuSite(): Plugin {
  let construction = false
  return {
    name: 'identite-du-site',
    configResolved(config) {
      construction = config.command === 'build'
    },
    transformIndexHtml(html) {
      const politique = construction
        ? `<meta http-equiv="Content-Security-Policy" content="${POLITIQUE_DE_CONTENU}" />`
        : ''
      return html
        .replaceAll('%NOM_DU_SITE%', SITE.nom)
        .replaceAll('%ACCROCHE%', SITE.accroche)
        .replace('<!-- politique-de-contenu -->', politique)
    },
  }
}

export default defineConfig({
  // Chemins relatifs : renommer le repo ne demande aucun changement ici.
  base: './',
  plugins: [react(), identiteDuSite()],
  // La liste des licences des logiciels embarqués est citée dans la page Crédits.
  build: { target: 'es2022', license: { fileName: 'licences/logiciels.md' } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', 'donnees/**/*.test.ts'],
  },
})
