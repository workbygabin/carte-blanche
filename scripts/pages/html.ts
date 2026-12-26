/** Le modèle des pages à lire. Elles n'ont besoin d'aucun programme : une IA ou un vieux navigateur les lit telles quelles. */
import { FICHES, type Fiche } from '../../src/config/fiches.ts'
import { SITE } from '../../src/config/site.ts'
import { ponctuer } from '../../src/ui/francais/ponctuer.ts'

export interface PageALire {
  fiche: Fiche
  /** Le titre dans un moteur de recherche. Au-delà de 60 signes environ, la fin est coupée. */
  titre: string
  description: string
  h1: string
  /** Le premier paragraphe : la réponse, tout de suite. */
  intro: string
  /** Sur le bouton qui mène au jeu. */
  bouton: string
  /** Jour de la dernière vraie modification du texte, pour le plan du site. */
  revue: string
  corps: string
}

export const proteger = (texte: string) => texte.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export const lien = (fiche: Fiche, texte: string = FICHES[fiche].nom) => `<a href="../${FICHES[fiche].adresse}">${texte}</a>`
export const adresseDe = (fiche: Fiche) => SITE.adresse + FICHES[fiche].adresse

/** Des informations rangées pour les moteurs de recherche. « < » est échappé : le texte ne peut pas fermer la balise. */
export const donneesStructurees = (donnees: unknown) => `<script type="application/ld+json">${JSON.stringify(donnees).replaceAll('<', '\\u003c')}</script>`

const LOGO = `<svg viewBox="0 0 39 24" aria-hidden="true"><g fill="currentcolor" stroke="currentcolor" stroke-width="2.4" stroke-linejoin="round"><path d="M9.4 14.6L15.2 3.8L21 14.6zM17.4 2.4L29 2.4L23.2 13.2z"/><path d="M25.4 14.6L31.2 3.8L37 14.6z" opacity=".5"/><path d="M1.6 8.8L6.1 8.2L6.8 13.8L2.3 13.9zM12.5 17.5L16.9 17.5L16.2 21.9L13.1 21.9zM29.5 17.5L33.9 17.5L33.2 21.9L30.1 21.9z"/></g></svg>`

interface Enveloppe {
  politique: string
  titre: string
  tete: string
  /** D'où partent les liens : « ../ », ou « / » pour la page d'erreur, qui s'affiche à n'importe quelle adresse. */
  racine: string
  contenu: string
}

const enveloppe = ({ politique, titre, tete, racine, contenu }: Enveloppe) =>
  ponctuer(`<!doctype html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${politique}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${proteger(titre)}</title>
${tete}
<link rel="icon" href="${racine}icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="${racine}pages/style.css">
</head>
<body>
<header><a class="logo" href="${racine}">${LOGO}${SITE.nom}</a><a class="jouer" href="${racine}">Jouer</a></header>
<main>
${contenu}
</main>
<footer><p><a href="${racine}">${SITE.nom}</a>, jeu de géographie gratuit et sans publicité. <a href="${racine}#/credits">Crédits et mentions légales</a></p></footer>
</body>
</html>
`)

export function ecrirePage(page: PageALire, politique: string): string {
  const adresse = adresseDe(page.fiche)
  const [titre, description] = [proteger(page.titre), proteger(page.description)]
  const autres = (Object.keys(FICHES) as Fiche[]).filter((f) => f !== page.fiche)
  const tete = `<meta name="description" content="${description}">
<link rel="canonical" href="${adresse}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${SITE.nom}">
<meta property="og:title" content="${titre}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${adresse}">
<meta property="og:locale" content="fr_FR">
<meta property="og:image" content="${SITE.adresse}partage.png">
<meta name="twitter:card" content="summary_large_image">
${donneesStructurees({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: SITE.nom, item: SITE.adresse },
    { '@type': 'ListItem', position: 2, name: FICHES[page.fiche].nom, item: adresse },
  ],
})}`
  const contenu = `<nav class="fil" aria-label="Fil d’Ariane"><a href="../">${SITE.nom}</a> › ${FICHES[page.fiche].nom}</nav>
<h1>${page.h1}</h1>
<p class="intro">${page.intro}</p>
<p><a class="bouton" href="../">${page.bouton}</a></p>
${page.corps}
<nav class="autres" aria-labelledby="autres"><h2 id="autres">À lire aussi</h2>
<ul>${autres.map((f) => `<li>${lien(f)}</li>`).join('')}</ul></nav>`
  return enveloppe({ politique, titre: page.titre, tete, racine: '../', contenu })
}

export const ecrirePageIntrouvable = (politique: string) =>
  enveloppe({
    politique,
    titre: `Page introuvable · ${SITE.nom}`,
    tete: '<meta name="robots" content="noindex">',
    racine: '/',
    contenu: `<h1>Cette page n’existe pas</h1>
<p class="intro">L’adresse a peut-être une faute, ou la page a changé de place.</p>
<p><a class="bouton" href="/">Ouvrir le jeu</a></p>
<ul>${Object.values(FICHES).map(({ adresse, nom }) => `<li><a href="/${adresse}">${nom}</a></li>`).join('')}</ul>`,
  })
