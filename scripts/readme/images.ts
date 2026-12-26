/**
 * Les images du README (la bannière, les étapes, de vraies captures du jeu) et celle d'un lien partagé.
 *
 * À relancer quand un écran change : `npm run build`, `npm run preview`, puis `npm run images` dans un autre terminal.
 */
import { readFileSync } from 'node:fs'
import { type Browser, chromium, type Page } from '@playwright/test'
import { geoPath } from 'd3-geo'
import { lireFond } from '../../src/carte/lire.ts'
import { projectionDeZone } from '../../src/carte/projections.ts'
import { SITE } from '../../src/config/site.ts'
import { PAYS } from '../../donnees/pays.ts'
import { commencer, continuer, finir, lancer, poser, repondre, reprendre } from '../../tests/e2e/joueur.ts'

const lire = (chemin: string) => readFileSync(new URL(`../../${chemin}`, import.meta.url))
const image = (chemin: string, type: string) => `data:${type};base64,${lire(chemin).toString('base64')}`
const police = image('node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2', 'font/woff2')
const tortue = (humeur: string) => image(`public/mascotte/${humeur}.png`, 'image/png')

/** Les couleurs du site, lues là où elles sont définies. */
const couleurs = String(lire('src/styles/base.css')).match(/:root \{[^}]*\}/)![0]

const fond = lireFond(JSON.parse(String(lire('donnees/carte-legere.json'))))
const chemin = geoPath(projectionDeZone('monde', 1000, 472)).digits(1)
const monde = fond.pays.filter((p) => p.properties.a3 !== 'ATA').map((p) => chemin(p) ?? '').join('')

const page = (contenu: string, style: string) => `<!doctype html><meta charset="utf-8"><style>
  @font-face { font-family: Gabarito; src: url(${police}); font-weight: 400 900 }
  ${couleurs}
  * { box-sizing: border-box; margin: 0 }
  body { font-family: Gabarito; color: var(--encre) }
  ${style}
</style>${contenu}`

/** L'affiche du jeu : bannière du README, ou image d'un lien partagé. */
const affiche = (hauteur: number, arrondi: number) => page(
  `<div class="image">
    <svg class="monde" viewBox="0 0 1000 472"><path d="${monde}"/></svg>
    <img src="${tortue('contente')}">
    <div class="texte">
      <svg class="logo" viewBox="0 0 39 24"><g fill="#fff" stroke="#fff" stroke-width="2.4" stroke-linejoin="round">
        <path d="M9.4 14.6L15.2 3.8L21 14.6zM17.4 2.4L29 2.4L23.2 13.2z"/><path d="M25.4 14.6L31.2 3.8L37 14.6z" opacity=".5"/>
        <path d="M1.6 8.8L6.1 8.2L6.8 13.8L2.3 13.9zM12.5 17.5L16.9 17.5L16.2 21.9L13.1 21.9zM29.5 17.5L33.9 17.5L33.2 21.9L30.1 21.9z"/>
      </g></svg>
      <h1>${SITE.nom.replace(' ', '<br>')}</h1>
      <p>${SITE.accroche.replace(', ', ',<br>')}</p>
      <span class="bouton">Jouer</span>
    </div>
  </div>`,
  `.image { position: relative; width: 880px; height: ${hauteur}px; overflow: hidden; border-radius: ${arrondi}px; background: var(--principal) }
   .monde { position: absolute; top: ${hauteur * 0.17 - 26}px; right: 26px; width: 560px; fill: #fff; stroke: var(--principal); stroke-width: 1 }
   img { position: absolute; right: 22px; bottom: -2px; width: 262px }
   .texte { position: absolute; inset: 0 auto 0 0; display: grid; align-content: center; justify-items: start; padding-left: 48px; color: #fff }
   .logo { width: 78px }
   h1 { margin-top: 10px; font-size: 76px; line-height: .92; font-weight: 800; letter-spacing: -.02em }
   p { margin-top: 14px; font-size: 24px; line-height: 1.2; font-weight: 600 }
   .bouton { margin-top: 22px; padding: 11px 54px 13px; border-radius: 20px; background: #fff; box-shadow: 0 6px 0 #bbb3f4; color: var(--principal-fonce); font-size: 27px; font-weight: 800 }`,
)

/** Trois facettes, comme dans le jeu. */
const crans = (n: number, couleur: string) =>
  `<svg viewBox="-1.5 -1.5 53 22">${[0, 1, 2]
    .map((i) => {
      const x = i * 12.5
      const points = i % 2 ? `${x + 2.6},0 ${x + 22.4},0 ${x + 12.5},17` : `${x + 2.6},19 ${x + 22.4},19 ${x + 12.5},2`
      return `<polygon points="${points}" style="fill:${i < n ? couleur : '#dcd6fa'};stroke:${i < n ? couleur : '#dcd6fa'}"/>`
    })
    .join('')}</svg>`
const ETAPES = [
  ['Nouveau', '', 'var(--nouveau)'],
  ['En cours', '1<sup>er</sup> jour', 'var(--encours)'],
  ['Presque', '2<sup>e</sup> jour', 'var(--presque)'],
  ['Connu', '3<sup>e</sup> jour', 'var(--connu)'],
] as const
const etapes = page(
  `<div class="image">${ETAPES.map(([nom, jour, couleur], n) => `<div>${crans(n, couleur)}<strong>${nom}</strong><span>${jour || 'Pas encore vu'}</span></div>`).join('')}</div>`,
  `.image { display: grid; grid-template-columns: repeat(4, 1fr); width: 880px; padding: 34px 20px 30px; border-radius: 32px; background: var(--fond) }
   .image > div { display: grid; justify-items: center; gap: 4px; position: relative }
   .image > div + div::before { content: ''; position: absolute; top: 26px; left: -11px; width: 18px; height: 22px; background: var(--trait); clip-path: polygon(0 0, 100% 50%, 0 100%) }
   svg { width: 128px; stroke-width: 3; stroke-linejoin: round }
   strong { margin-top: 10px; font-size: 32px; font-weight: 800; line-height: 1.1 }
   span { color: var(--encre-douce); font-size: 22px; font-weight: 600 }
   sup { font-size: .6em }`,
)

/** La barre d'une partie, un peu plus avancée à chaque partie du README. */
const FACETTES = 30
const barre = (faites: number) => {
  const facette = (i: number) => {
    const x = i * 12.5
    const couleur = i > faites ? 'var(--nouveau)' : i === faites ? 'var(--principal)' : i === 5 || i === 16 ? 'var(--revoir)' : 'var(--juste)'
    const points = i % 2 ? `${x + 2.6},0 ${x + 22.4},0 ${x + 12.5},17` : `${x + 2.6},19 ${x + 22.4},19 ${x + 12.5},2`
    return `<polygon points="${points}" style="fill:${couleur};stroke:${couleur}"/>`
  }
  return page(
    `<div class="image"><svg viewBox="-1.5 -1.5 ${FACETTES * 12.5 + 15.5} 22">${Array.from({ length: FACETTES }, (_, i) => facette(i)).join('')}</svg></div>`,
    `.image { width: 440px } svg { display: block; width: 440px; stroke-width: 3; stroke-linejoin: round }`,
  )
}

/** Des écrans du jeu, trois par rangée, dans des téléphones, chacun avec sa légende. */
const trio = (ecrans: Record<string, Buffer>) =>
  page(
    `<div class="image">${Object.entries(ecrans)
      .map(([nom, ecran]) => `<figure><div><img src="data:image/png;base64,${ecran.toString('base64')}"></div><figcaption>${nom}</figcaption></figure>`)
      .join('')}</div>`,
    `.image { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; width: 880px; padding: 32px 32px 24px; border-radius: 32px; background: var(--fond) }
     figure { display: grid; gap: 14px; justify-items: center }
     figure div { padding: 8px; border-radius: 36px; background: var(--encre) }
     img { display: block; width: 100%; border-radius: 28px }
     figcaption { font-size: 30px; font-weight: 800; letter-spacing: -.01em }`,
  )

const navigateur: Browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome-canary' })

async function dessiner(html: string, nom: string, { dossier = 'docs/images', echelle = 2 } = {}) {
  const feuille = await navigateur.newPage({ deviceScaleFactor: echelle, viewport: { width: 900, height: 900 } })
  await feuille.setContent(html)
  await feuille.evaluate(() => document.fonts.ready)
  await feuille.locator('.image').screenshot({ path: `${dossier}/${nom}.png`, omitBackground: true })
  await feuille.close()
}

/** Joue sur un téléphone jusqu'à l'écran voulu, puis le photographie. */
async function capturer(jouer: (ecran: Page) => Promise<void>): Promise<Buffer> {
  const ecran = await navigateur.newPage({
    baseURL: 'http://localhost:4173/', viewport: { width: 360, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris',
  })
  await jouer(ecran)
  await ecran.waitForTimeout(800)
  const image = await ecran.screenshot()
  await ecran.close()
  return image
}

await dessiner(affiche(400, 32), 'banniere')
// 1200 × 630 : le format attendu par les messageries et les réseaux.
await dessiner(affiche(462, 0), 'partage', { dossier: 'public', echelle: 1200 / 880 })
await dessiner(etapes, 'etapes')
for (const [i, faites] of [3, 8, 13, 18, 23, 28].entries()) await dessiner(barre(faites), `barre-${i + 1}`)

/** Commence une partie, répond aux premières questions, et s'arrête sur la dernière de `cles`. */
async function arriver(ecran: Page, jeu: string, zone: string, cles: string[], { rate = -1, suite = 10 } = {}) {
  await commencer(ecran, 'Zoé')
  await lancer(ecran, jeu, zone)
  await poser(ecran, [...cles, ...Array(suite).fill(cles[0])], true)
  for (let i = 0; i < cles.length - 1; i++) {
    await repondre(ecran, i !== rate)
    await continuer(ecran)
  }
}
const drapeau = await capturer((ecran) => arriver(ecran, 'Drapeaux', 'Monde', ['FR', 'JP', 'CA', 'IT', 'BR', 'KE'].map((c) => `drapeau:${c}`), { rate: 3 }))
const capitales = await capturer((ecran) => arriver(ecran, 'Capitales', 'Monde', ['FR', 'JP', 'CA', 'KE'].map((c) => `capitale:${c}:aller`)))
const localisation = await capturer((ecran) => arriver(ecran, 'Localisation', 'Afrique', ['EG', 'MG', 'ZA', 'MA', 'DZ', 'TN', 'KE'].map((c) => `localisation:${c}`), { rate: 4 }))

const silhouette = await capturer((ecran) => arriver(ecran, 'Silhouettes', 'Afrique', ['EG', 'MG', 'ZA', 'MA', 'KE'].map((c) => `silhouette:${c}`)))
const mer = await capturer((ecran) => arriver(ecran, 'Océans et mers', 'Monde', ['Opacifique', 'Onoire', 'Oindien'].map((c) => `mers:${c}`)))
const france = await capturer((ecran) => arriver(ecran, 'France', 'Régions', ['R11', 'R53', 'R93', 'R84'].map((c) => `france:${c}`)))

// Une erreur classique.
const erreur = await capturer(async (ecran) => {
  await commencer(ecran, 'Zoé')
  await lancer(ecran, 'Capitales', 'Monde')
  await poser(ecran, ['capitale:AU:aller', ...Array(11).fill('capitale:FR:aller')])
  await ecran.getByRole('textbox').fill('Sydney')
  await ecran.waitForTimeout(350)
  await ecran.getByRole('textbox').press('Enter')
  await ecran.getByRole('button', { name: 'Continuer' }).waitFor()
})

/** Du pays le plus connu au moins connu. */
const connus = PAYS.map((p) => p.code)
const drapeaux = (de: number, a: number) => connus.slice(de, a).map((c) => `drapeau:${c}`)
const fin = await capturer(async (ecran) => {
  await reprendre(ecran, { 2: drapeaux(0, 3), 1: drapeaux(0, 5) })
  await lancer(ecran, 'Drapeaux', 'Monde')
  await poser(ecran, drapeaux(0, 9), drapeaux(0, 9).map((_, i) => i > 4))
  await finir(ecran)
})
const progres = await capturer(async (ecran) => {
  const villes = (sens: string, a: number) => connus.slice(0, a).filter((c) => !['IL', 'PS'].includes(c)).map((c) => `capitale:${c}:${sens}`)
  const lieux = (a: number) => connus.slice(0, a).map((c) => `localisation:${c}`)
  await reprendre(ecran, {
    6: [...drapeaux(0, 74), ...villes('aller', 38), ...lieux(40)],
    5: [...drapeaux(0, 74), ...villes('retour', 38), ...lieux(40)],
    4: [...drapeaux(0, 74), ...villes('aller', 38), ...lieux(40)],
    3: [...drapeaux(74, 112), ...villes('retour', 38), ...lieux(74)],
    2: [...drapeaux(74, 112), ...villes('aller', 62), ...lieux(74)],
    1: [...drapeaux(112, 146), ...villes('retour', 38), ...lieux(96)],
  })
  await ecran.goto('./#/progres')
  await ecran.locator('.etats').waitFor()
})
await dessiner(trio({ Drapeaux: drapeau, Capitales: capitales, Localisation: localisation, Silhouettes: silhouette, 'Océans et mers': mer, France: france }), 'jeux')
await dessiner(trio({ 'Se tromper': erreur, Avancer: fin, 'Faire le point': progres }), 'parcours')
await navigateur.close()
