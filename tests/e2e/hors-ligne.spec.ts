import { expect, type Page, test } from '@playwright/test'
import { commencer, lancer } from './joueur.ts'

test.use({ serviceWorkers: 'allow' })

const attendreLaCopie = async (page: Page) => {
  await page.goto('./#/parametres')
  await expect(page.getByText('Le jeu est sur cet appareil')).toBeVisible({ timeout: 60_000 })
}

const imageAffichee = (page: Page, ou: string) =>
  expect.poll(() => page.locator(ou).first().evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)

test('une fois téléchargé, le jeu s’ouvre et se joue sans Internet', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Couper le réseau y bloque aussi la copie : à essayer sur un vrai iPhone')
  test.slow()
  await page.goto('./')
  await commencer(page)
  await attendreLaCopie(page)
  await page.close()

  await context.setOffline(true)
  const plusTard = await context.newPage()
  const manques: string[] = []
  context.on('requestfailed', (r) => manques.push(new URL(r.url()).pathname))
  plusTard.on('pageerror', (e) => manques.push(e.message))
  await plusTard.goto('./')
  await lancer(plusTard, 'Drapeaux', 'Monde')
  await plusTard.locator('.question').waitFor()
  await imageAffichee(plusTard, '.question .drapeau img')
  for (const [jeu, zone] of [['Localisation', 'Afrique'], ['France', 'Régions'], ['Océans et mers', 'Monde']] as const) {
    await plusTard.goto('./#/')
    await lancer(plusTard, jeu, zone)
    await expect(plusTard.locator('.question svg path').first()).toBeAttached()
  }
  await plusTard.goto('./#/stats')
  await imageAffichee(plusTard, '.medaille img')
  // Le navigateur cherche quand même une nouvelle version, et l'icône de l'onglet.
  expect(manques.filter((m) => !['/', '/sw.js', '/icone.svg', '/site.webmanifest'].includes(m))).toEqual([])
})

test('sans joueur, rien n’est téléchargé d’avance', async ({ page }) => {
  await page.goto('./')
  await page.waitForTimeout(500)
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length + (await caches.keys()).length)).toBe(0)
})
