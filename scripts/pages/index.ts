/** Écrit les pages à lire et ce que cherchent les moteurs de recherche et les IA : plan du site, `robots.txt`, `llms.txt`. */
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { EDITEUR } from '../../src/config/editeur.ts'
import { FICHES, type Fiche } from '../../src/config/fiches.ts'
import { SITE } from '../../src/config/site.ts'
import { AVEC_SILHOUETTE, silhouetteDe, TOUTES_LES_CARTES } from './cartes.ts'
import { PAGES } from './contenu.ts'
import { adresseDe, donneesStructurees, ecrirePage, ecrirePageIntrouvable } from './html.ts'

const AUTEUR = { '@type': 'Organization', name: 'work by Gabin', url: EDITEUR.site }

/** La fiche d'identité du jeu, dans la page d'accueil. */
export const IDENTITE = donneesStructurees({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE.adresse}#site`, name: SITE.nom, url: SITE.adresse, inLanguage: 'fr', publisher: AUTEUR },
    {
      '@type': ['VideoGame', 'WebApplication'],
      '@id': `${SITE.adresse}#jeu`,
      name: SITE.nom,
      url: SITE.adresse,
      description: SITE.presentation,
      image: `${SITE.adresse}partage.png`,
      inLanguage: 'fr',
      genre: 'Jeu de géographie',
      applicationCategory: 'GameApplication',
      operatingSystem: 'Tous, dans un navigateur',
      gamePlatform: 'Navigateur web',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      author: AUTEUR,
      about: ['Géographie', 'Drapeaux', 'Capitales', 'Pays du monde', 'Départements français'],
    },
  ],
})

/** Ce que lit un programme qui n'exécute pas le jeu : la plupart des IA. */
export const SANS_JAVASCRIPT = `<h1>${SITE.nom}, jeux de géographie gratuits</h1>
<p>${SITE.presentation} Le jeu a besoin de JavaScript pour fonctionner.</p>
<h2>Six jeux de géographie</h2>
<ul>
<li>Drapeaux : à quel pays appartient ce drapeau ?</li>
<li>Capitales : quelle est la capitale de ce pays, et de quel pays cette ville est-elle la capitale ?</li>
<li>Localisation : où se trouve ce pays sur la carte du monde ?</li>
<li>Silhouettes : quel pays a cette forme ?</li>
<li>Océans et mers : où sont-ils sur la carte du monde ?</li>
<li>France : où sont les grandes villes, les régions, les départements, les massifs et les fleuves ?</li>
</ul>
<h2>À lire</h2>
<ul>${Object.values(FICHES).map(({ adresse, nom }) => `<li><a href="./${adresse}">${nom}</a></li>`).join('')}</ul>`

const planDuSite = () => {
  const derniere = PAGES.map((p) => p.revue).sort().at(-1)!
  const adresses = [[SITE.adresse, derniere], ...PAGES.map((p) => [adresseDe(p.fiche), p.revue])]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${adresses.map(([loc, lastmod]) => `<url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`
}

/** Tout est public : les moteurs de recherche et les IA peuvent tout lire. */
const ROBOTS = `User-agent: *
Allow: /

Sitemap: ${SITE.adresse}sitemap.xml
`

const POUR_LES_IA = `# ${SITE.nom}

> ${SITE.presentation}

Six jeux en français : drapeaux, capitales, localisation, silhouettes, océans et mers, France. Le site couvre 195 pays : les 193 membres de l'ONU, le Vatican et la Palestine. Il est fait par work by Gabin.

- [Jouer](${SITE.adresse})

## Pages à lire

${PAGES.map((p) => `- [${FICHES[p.fiche].nom}](${adresseDe(p.fiche)}) : ${p.description}`).join('\n')}
`

export function fichiersALire(politique: string): Record<string, string | Uint8Array> {
  const lire = (chemin: string) => readFileSync(new URL(`../../${chemin}`, import.meta.url))
  return {
    ...Object.fromEntries(PAGES.map((p) => [`${FICHES[p.fiche as Fiche].adresse}index.html`, ecrirePage(p, politique)])),
    '404.html': ecrirePageIntrouvable(politique),
    ...Object.fromEntries(TOUTES_LES_CARTES.map(({ nom, dessin }) => [`cartes/${nom}.svg`, dessin])),
    ...Object.fromEntries(AVEC_SILHOUETTE.map((code) => [`silhouettes/${code.toLowerCase()}.svg`, silhouetteDe(code)])),
    'pages/style.css': lire('scripts/pages/style.css'),
    'pages/gabarito.woff2': lire('node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2'),
    'sitemap.xml': planDuSite(),
    'robots.txt': ROBOTS,
    'llms.txt': POUR_LES_IA,
  }
}

export const pagesALire = (politique: string): Plugin => ({
  name: 'pages-a-lire',
  apply: 'build',
  generateBundle() {
    for (const [fileName, source] of Object.entries(fichiersALire(politique))) this.emitFile({ type: 'asset', fileName, source })
  },
})
