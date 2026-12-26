import { expect, type Page, test } from '@playwright/test'
import { commencer, lancer, lireQuestion, lireSauvegarde, montrerPays, poser, situerALEcran } from './joueur.ts'

test.skip(({ hasTouch }) => hasTouch, 'Un clavier d’ordinateur')

/** Avance avec Tab jusqu'à l'élément voulu, comme un joueur sans souris. */
async function tabuler(page: Page, nom: string) {
  for (let i = 0; i < 25; i++) {
    const texte = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '')
    if (texte.startsWith(nom)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`« ${nom} » ne s'atteint pas au clavier`)
}

/** Amène le viseur sur un pays, puis le choisit. */
async function viserAuClavier(page: Page, code: string, zone: Parameters<typeof situerALEcran>[2]) {
  for (let tour = 0; tour < 4; tour++) {
    for (let pas = 0; pas < 150; pas++) {
      const [x, y] = await situerALEcran(page, code, zone)
      const viseur = await page.locator('.carte--jouable').evaluate((carte) => {
        const cadre = carte.getBoundingClientRect()
        const [dx, dy] = carte.querySelector('.viseur')?.getAttribute('transform')?.match(/-?[\d.]+/g)?.map(Number) ?? [cadre.width / 2, cadre.height / 2]
        return { x: cadre.x + dx!, y: cadre.y + dy! }
      })
      const [ecartX, ecartY] = [x - viseur.x, y - viseur.y]
      if (Math.max(Math.abs(ecartX), Math.abs(ecartY)) < 4) break
      const touche = Math.abs(ecartX) >= Math.abs(ecartY) ? (ecartX > 0 ? 'ArrowRight' : 'ArrowLeft') : ecartY > 0 ? 'ArrowDown' : 'ArrowUp'
      await page.keyboard.press(Math.max(Math.abs(ecartX), Math.abs(ecartY)) < 14 ? `Shift+${touche}` : touche)
    }
    await page.keyboard.press('Enter')
    await page.waitForTimeout(500)
    if (await page.locator('.plan .choisi').count()) return
  }
  throw new Error(`${code} ne se choisit pas au clavier`)
}

test('une partie entière de drapeaux se joue sans souris, dès la première visite', async ({ page }) => {
  test.slow()
  await page.goto('./')
  for (const [bouton, suite] of [['Continuer', 'Avec ou sans compte ?'], ['Jouer sans compte', '']] as const) {
    await tabuler(page, bouton)
    await page.keyboard.press('Enter')
    // Sans attendre l'écran suivant, les Tab partent encore dans l'ancien quand l'ordinateur est chargé.
    if (suite) await page.getByRole('heading', { name: suite }).waitFor()
  }
  await tabuler(page, '')
  await page.getByLabel('Choisis un pseudo').press('Enter')
  await expect(page.getByText('Écris un pseudo.')).toBeVisible()
  await page.keyboard.type('Zoé')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /^Jouer/ })).toBeEnabled()
  await tabuler(page, 'Jouer')
  await page.keyboard.press('Enter')

  for (let rang = 0; rang < 10; rang++) {
    await page.locator('.question').waitFor()
    const { forme, choix, cible } = await lireQuestion(page)
    await page.waitForTimeout(350)
    if (rang === 0) {
      // Une erreur, puis Entrée pour continuer.
      await page.keyboard.press(String(choix.findIndex((c) => c.code !== cible.code) + 1))
      await expect(page.getByRole('button', { name: 'Continuer' })).toBeFocused()
      await page.keyboard.press('Enter')
    } else if (forme === 'qcm') await page.keyboard.press(String(choix.findIndex((c) => c.code === cible.code) + 1))
    else {
      await page.keyboard.type(cible.nom)
      await page.keyboard.press('Enter')
    }
    await expect.poll(async () => (await lireSauvegarde(page)).parties[0]?.reponses.length).toBe(rang + 1)
    const suite = page.getByRole('button', { name: 'Continuer' })
    if (rang && (await suite.isVisible())) {
      await page.waitForTimeout(350)
      await page.keyboard.press('Enter')
    }
    if (rang < 9) await expect.poll(() => page.locator('.bravo, .correction').count()).toBe(0)
  }
  await expect(page.getByText('9 bonnes réponses sur 10')).toBeVisible()
})

test('la carte se joue avec les flèches, le zoom et Entrée', async ({ page }) => {
  test.slow()
  await commencer(page)
  await lancer(page, 'Localisation', 'Europe')
  await poser(page, ['localisation:FR', 'localisation:MT', 'localisation:NO'])
  for (const code of ['FR', 'MT', 'NO']) {
    await page.locator('.question').waitFor()
    await page.waitForTimeout(350)
    await expect(page.locator('.carte--jouable svg')).toBeFocused()
    await viserAuClavier(page, code, 'europe')
    // Entrée une seconde fois au même endroit : la réponse est validée.
    await page.keyboard.press('Enter')
    await expect.poll(async () => (await lireSauvegarde(page)).parties[0]?.reponses.at(-1)).toMatchObject({ cle: `localisation:${code}`, resultat: 'juste' })
    await expect.poll(() => page.locator('.bravo').count()).toBe(0)
  }
})

test('un pays choisi à la souris se valide avec Entrée', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Monde')
  await poser(page, ['localisation:BR'])
  await montrerPays(page, 'BR', 'monde')
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await lireSauvegarde(page)).parties[0]?.reponses[0]).toMatchObject({ cle: 'localisation:BR', resultat: 'juste' })
})

test('Entrée gardée enfoncée ne fait pas passer la correction', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Drapeaux', 'Monde')
  await poser(page, ['drapeau:FR', 'drapeau:KE'])
  await page.getByRole('textbox').fill('zzzzzzzzzz')
  await page.waitForTimeout(350)
  // La touche se répète tant qu'elle n'est pas relâchée.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.down('Enter')
    await page.waitForTimeout(60)
  }
  await page.keyboard.up('Enter')
  await expect(page.locator('.correction')).toBeVisible()
})
