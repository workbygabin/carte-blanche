import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { commencer, continuer, finir, jusquAuPseudo, lancer, montrerPays, poser, repondre, reprendre } from './joueur.ts'

/** Contrastes, noms des boutons, titres… et rien qui dépasse de l'écran. */
async function controler(page: Page, ecran: string) {
  // Les animations d'entrée faussent les contrastes tant qu'elles durent.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity))
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect.soft(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`), ecran).toEqual([])

  const deborde = await page.evaluate(() => {
    const largeur = document.documentElement.clientWidth
    const cache = (e: Element): boolean => !!e.closest('svg, .discret') || getComputedStyle(e).visibility === 'hidden'
    return [...document.querySelectorAll('main *')].filter((e) => {
      const { left, right, width } = e.getBoundingClientRect()
      return width > 0 && !cache(e) && (left < -1 || right > largeur + 1)
    }).map((e) => `${e.tagName.toLowerCase()}.${e.className} « ${e.textContent?.slice(0, 30)} »`)
  })
  expect.soft(deborde, `${ecran} : dépasse de l'écran`).toEqual([])
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${ecran} : défilement horizontal`).toBe(0)

  // Un « ? » ou un guillemet ne doit jamais se retrouver seul au début d'une ligne.
  const seuls = await page.locator('main').evaluate((main) => {
    const textes = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    const trouves: string[] = []
    while (textes.nextNode()) if (/ [?!:;»]|« /.test(textes.currentNode.nodeValue ?? '')) trouves.push(textes.currentNode.nodeValue!)
    return trouves
  })
  expect.soft(seuls, `${ecran} : ponctuation qui peut se détacher`).toEqual([])

  const petits = await page.locator('main button:visible, main a.bouton-rond:visible, .menu a:visible').evaluateAll((boutons) =>
    boutons.filter((b) => b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 40).map((b) => b.getAttribute('aria-label') ?? b.textContent),
  )
  expect.soft(petits, `${ecran} : trop petit pour le pouce`).toEqual([])
}

/** Déplie toutes les familles de badges, pour contrôler aussi ce qu'elles cachent. */
const toutOuvrir = (page: Page) => page.locator('details').evaluateAll((familles) => familles.forEach((f) => f.setAttribute('open', '')))

async function visiter(page: Page) {
  test.slow()
  // Comme Safari : le conseil d'installation s'affiche sur iPhone, pas sur Mac.
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: false }))
  await page.goto('./')
  await page.locator('.bienvenue').waitFor()
  const auDoigt = await page.evaluate(() => !matchMedia('(hover: hover) and (pointer: fine)').matches)
  let conseils = 0
  await jusquAuPseudo(page, async () => {
    conseils += await page.locator('.conseil').count()
    await controler(page, `bienvenue, ${new URL(page.url()).hash}`)
  })
  expect(conseils).toBe(auDoigt ? 1 : 0)
  await page.getByLabel('Choisis un pseudo').fill('Pseudo-de-20-lettres')
  await page.getByRole('button', { name: 'C’est parti' }).click()
  await page.locator('.accueil').waitFor()
  await controler(page, 'accueil')
  await page.getByRole('button', { name: 'Consolidation' }).click()
  await controler(page, 'accueil, rien à réviser')
  await page.getByRole('button', { name: 'Découverte', exact: true }).click()

  // Les noms les plus longs du jeu, et un drapeau hors format.
  await lancer(page, 'Drapeaux', 'Monde')
  await poser(page, ['drapeau:VC', 'drapeau:NP', 'drapeau:CF'], true)
  await page.locator('.question').waitFor()
  await controler(page, 'quatre choix')
  await repondre(page, false)
  await page.getByRole('button', { name: 'Continuer' }).waitFor()
  await controler(page, 'correction')
  await continuer(page)
  await repondre(page)
  await continuer(page)
  await finir(page)
  await controler(page, 'fin de partie')

  await page.goto('./#/')
  await lancer(page, 'Silhouettes', 'Monde')
  await poser(page, ['silhouette:CF', 'silhouette:CL'], true)
  await page.locator('.question .contour path').waitFor()
  await controler(page, 'quatre choix, silhouette')
  await repondre(page, false)
  await page.getByRole('button', { name: 'Continuer' }).waitFor()
  await controler(page, 'correction, silhouette')
  await poser(page, ['silhouette:CF', 'silhouette:CL'])
  await page.locator('.question .contour path').waitFor()
  await controler(page, 'réponse écrite, silhouette')

  await page.goto('./#/')
  await lancer(page, 'Capitales', 'Monde')
  await poser(page, ['capitale:LK:aller', 'capitale:ZA:retour'])
  await page.locator('.question').waitFor()
  await controler(page, 'réponse écrite')
  await page.getByRole('textbox').fill('Colombo')
  await page.waitForTimeout(350)
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Continuer' }).waitFor()
  await controler(page, 'correction écrite')

  await page.goto('./#/')
  await lancer(page, 'Localisation', 'Afrique')
  await poser(page, ['localisation:CF'], true)
  await page.locator('.lettre').first().waitFor()
  await controler(page, 'quatre repères')
  await poser(page, ['localisation:CF', 'localisation:ST'])
  await montrerPays(page, 'CD', 'afrique')
  await controler(page, 'carte muette')
  await page.getByRole('button', { name: 'Valider' }).click()
  await page.getByRole('button', { name: 'Continuer' }).waitFor()
  await controler(page, 'correction sur la carte')

  await page.goto('./#/')
  await page.getByRole('button', { name: 'France', exact: true }).click()
  await controler(page, 'accueil, France')
  await lancer(page, 'France', 'Départements')
  await poser(page, ['france:D04', 'france:D971', 'france:D54'], true)
  await page.locator('.lettre').first().waitFor()
  await controler(page, 'quatre repères, France')
  await poser(page, ['france:D04', 'france:D971', 'france:D54'])
  await montrerPays(page, 'D93', 'departements')
  await controler(page, 'carte muette, France')
  await page.getByRole('button', { name: 'Valider' }).click()
  await page.getByRole('button', { name: 'Continuer' }).waitFor()
  await controler(page, 'correction, France')
  await continuer(page)
  await repondre(page)
  await continuer(page)
  await repondre(page)
  await continuer(page)
  await page.locator('.fin').waitFor()
  await controler(page, 'fin de partie, France')

  for (const [jeu, partie, cle] of [['Océans et mers', 'Monde', 'mers:Omanche'], ['France', 'Grandes villes', 'france:V97209'], ['France', 'Massifs', 'france:Mjura'], ['France', 'Fleuves', 'france:Frhone']] as const) {
    await page.goto('./#/')
    await lancer(page, jeu, partie)
    await poser(page, [cle], true)
    await page.locator('.lettre').first().waitFor()
    await controler(page, `quatre repères, ${partie}`)
    await poser(page, [cle])
    await page.locator('.plan path').first().waitFor()
    await controler(page, `carte muette, ${partie}`)
    await repondre(page, false)
    await page.getByRole('button', { name: 'Continuer' }).waitFor()
    await controler(page, `correction, ${partie}`)
  }

  for (const [adresse, attendu] of [['stats', '.etats'], ['carte', '.conquise path'], ['stats/badges', '.famille'], ['parametres', '.renvois'], ['compte', '.formulaire'], ['compte/connexion', '.formulaire'], ['amis', '.formulaire'], ['nouveautes', '.nouveautes li'], ['credits', 'h1']] as const) {
    await page.goto(`./#/${adresse}`)
    await page.locator(attendu).first().waitFor()
    if (adresse === 'stats/badges') await toutOuvrir(page)
    await controler(page, adresse)
  }
}

test('chaque écran est lisible, accessible et tient dans la largeur', async ({ page }) => visiter(page))

test.describe('mode sombre', () => {
  test.use({ colorScheme: 'dark' })
  test('chaque écran reste lisible', async ({ page }) => {
    await visiter(page)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre')
  })
})

test('clair ou sombre : le choix du joueur passe avant celui du téléphone, et reste', async ({ page }) => {
  await commencer(page)
  await page.goto('./#/parametres')
  await page.getByRole('button', { name: 'Sombre' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre')
  await expect(page.getByRole('button', { name: 'Sombre' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Automatique' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'clair')
})

test.describe('très petit téléphone', () => {
  test.use({ viewport: { width: 320, height: 568 } })
  test('chaque écran tient en 320 pixels de large', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'Un téléphone')
    await visiter(page)
  })
})

for (const viewport of [{ width: 740, height: 360 }, { width: 667, height: 375 }])
  test.describe(`téléphone couché de ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })
    test('la question et la réponse se voient ensemble, sans défiler', async ({ page, hasTouch }) => {
      test.skip(!hasTouch, 'Un téléphone')
      const enEntier = async (selecteur: string, hauteur = viewport.height) => {
        await page.locator(selecteur).first().waitFor()
        const bas = await page.locator(selecteur).evaluateAll((elements) => Math.max(...elements.map((e) => e.getBoundingClientRect().bottom)))
        expect.soft(bas, selecteur).toBeLessThanOrEqual(hauteur)
      }
      await commencer(page)
      await lancer(page, 'Drapeaux', 'Monde')
      await poser(page, ['drapeau:VC'], true)
      await enEntier('.question .drapeau')
      await enEntier('.reponse')
      await poser(page, ['drapeau:VC'])
      // Le clavier d'un téléphone couché ne laisse voir que le haut de l'écran.
      await enEntier('.question .drapeau, .champ, .question .bouton', 160)
      await controler(page, 'réponse écrite')

      await page.goto('./#/')
      await lancer(page, 'Silhouettes', 'Monde')
      await poser(page, ['silhouette:CL'], true)
      await enEntier('.question .contour')
      await enEntier('.reponse')
      await poser(page, ['silhouette:CF', 'silhouette:CL'])
      await enEntier('.question .contour, .champ, .question .bouton', 160)

      for (const [jeu, partie, cle] of [['France', 'Départements', 'france:D59'], ['France', 'Fleuves', 'france:Fsomme'], ['Océans et mers', 'Monde', 'mers:Oarctique']] as const) {
        await page.goto('./#/')
        await lancer(page, jeu, partie)
        await poser(page, [cle], true)
        await enEntier('.lettre')
        await poser(page, [cle])
        await enEntier('.carte--jouable, .commandes .bouton')
        await repondre(page, false)
        await enEntier('.correction .carte, .correction .bouton')
      }

      await page.goto('./#/')
      await lancer(page, 'Localisation', 'Monde')
      await poser(page, ['localisation:VC'], true)
      await enEntier('.lettre')
      await poser(page, ['localisation:VC'])
      await enEntier('.carte--jouable, .commandes .bouton')
      await repondre(page, false)
      await enEntier('.correction .carte, .correction .bouton')
    })
  })

test('téléphone couché, rien ne passe sous l’encoche', async ({ page, context, hasTouch, browserName }) => {
  test.skip(!hasTouch || browserName !== 'chromium', 'Seul Chrome sait simuler une encoche')
  test.slow()
  const encoche = 62
  await page.setViewportSize({ width: 874, height: 402 })
  const chrome = await context.newCDPSession(page)
  await chrome.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: encoche, right: encoche } })
  const verifier = async (selecteur: string) => {
    await page.locator(selecteur).first().waitFor()
    const caches = await page.locator('main').evaluate((main, encoche) => {
      const utile = (e: Element) => e.matches('button, a, input, img') || [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue!.trim())
      return [...main.querySelectorAll('*')].filter((e) => {
        const { left, right, width } = e.getBoundingClientRect()
        return utile(e) && width > 1 && !e.closest('svg, .discret') && (left < encoche - 1 || right > innerWidth - encoche + 1)
      }).map((e) => `${e.tagName} « ${e.textContent} »`)
    }, encoche)
    expect.soft(caches, selecteur).toEqual([])
  }
  await page.goto('./')
  await verifier('.bienvenue')
  await commencer(page)
  await verifier('.accueil')
  await lancer(page, 'Capitales', 'Monde')
  await poser(page, ['capitale:ZA:aller', 'capitale:FR:aller'], true)
  await verifier('.reponse')
  await repondre(page, false)
  await verifier('.correction')
  await continuer(page)
  await finir(page)
  await verifier('.fin')
  await page.goto('./#/')
  await lancer(page, 'Drapeaux', 'Monde')
  await poser(page, ['drapeau:VC'])
  await verifier('.champ')
  await page.goto('./#/')
  await lancer(page, 'Localisation', 'Monde')
  await poser(page, ['localisation:VC'])
  await verifier('.commandes')
  for (const [adresse, attendu] of [['stats', '.etats'], ['stats/badges', '.famille'], ['parametres', '.boutons'], ['compte', '.formulaire'], ['nouveautes', '.nouveautes li'], ['credits', 'h1']] as const) {
    await page.goto(`./#/${adresse}`)
    await page.locator(attendu).first().waitFor()
    if (adresse === 'stats/badges') await toutOuvrir(page)
    await verifier(attendu)
  }
})

test('avec un texte deux fois plus grand, rien ne se recouvre ni ne dépasse', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Un téléphone')
  await reprendre(page, { 2: ['drapeau:FR', 'capitale:KE:aller'], 1: ['drapeau:FR'] })
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  /** Deux textes voisins ne se touchent jamais. */
  const melanges = (selecteur: string) =>
    page.locator(selecteur).evaluateAll((elements) => {
      const cadres = elements.map((e) => ({ nom: e.textContent, ...e.getBoundingClientRect().toJSON() }) as DOMRect & { nom: string })
      return cadres.flatMap((a, i) => cadres.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map((b) => `${a.nom} et ${b.nom}`))
    })
  await controler(page, 'accueil')
  expect.soft(await melanges('.menu a')).toEqual([])
  expect.soft(await melanges('.jeux button')).toEqual([])
  await page.getByRole('link', { name: 'Stats', exact: true }).click()
  await page.locator('.etats').waitFor()
  await controler(page, 'stats')
  expect.soft(await melanges('.etats li > *')).toEqual([])
})
