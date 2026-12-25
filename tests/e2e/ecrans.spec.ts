import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { commencer, continuer, finir, lancer, montrerPays, poser, repondre } from './joueur.ts'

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

  const petits = await page.locator('main button:visible, main a.pastille:visible, main a.bouton-rond:visible').evaluateAll((boutons) =>
    boutons.filter((b) => b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 40).map((b) => b.getAttribute('aria-label') ?? b.textContent),
  )
  expect.soft(petits, `${ecran} : trop petit pour le pouce`).toEqual([])
}

async function visiter(page: Page) {
  test.slow()
  // Comme Safari sur iPhone, où s'affiche le conseil d'installation.
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: false }))
  await page.goto('./')
  await page.locator('.conseil').waitFor()
  await page.locator('.bienvenue').waitFor()
  await controler(page, 'bienvenue')
  await commencer(page, 'Pseudo-de-20-lettres')
  await page.locator('.accueil').waitFor()
  await controler(page, 'accueil')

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

  for (const [adresse, attendu] of [['progres', '.rates li'], ['joueurs', '.liste li'], ['credits', 'h1']] as const) {
    await page.goto(`./#/${adresse}`)
    await page.locator(attendu).first().waitFor()
    await controler(page, adresse)
  }
}

test('chaque écran est lisible, accessible et tient dans la largeur', async ({ page }) => visiter(page))

test.describe('très petit téléphone', () => {
  test.use({ viewport: { width: 320, height: 568 } })
  test('chaque écran tient en 320 pixels de large', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'Un téléphone')
    await visiter(page)
  })
})

test.describe('téléphone couché', () => {
  test.use({ viewport: { width: 740, height: 360 } })
  test('la question et la réponse se voient ensemble, sans défiler', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'Un téléphone')
    const enEntier = async (selecteur: string, hauteur = 360) => {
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

    await page.goto('./#/')
    await lancer(page, 'Localisation', 'Monde')
    await poser(page, ['localisation:VC'], true)
    await enEntier('.lettre')
    await poser(page, ['localisation:VC'])
    await enEntier('.carte--jouable, .commandes .bouton')
  })
})
