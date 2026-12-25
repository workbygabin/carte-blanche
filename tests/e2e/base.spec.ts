import { expect, test } from '@playwright/test'
import { SITE } from '../../src/config/site.ts'
import { surveillerErreurs } from './outils.ts'

test('le site s’ouvre, et un moteur de recherche peut le présenter', async ({ page }) => {
  const erreurs = surveillerErreurs(page)

  await page.goto('./')

  await expect(page).toHaveTitle(SITE.titre)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SITE.accroche)
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', SITE.presentation)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE.adresse)
  expect(erreurs).toEqual([])
})

test('un lien partagé montre une image et une phrase', async ({ page, request }) => {
  await page.goto('./')
  const lire = (nom: string) => page.locator(`meta[property="og:${nom}"]`).getAttribute('content')
  expect(await lire('title')).toBe(SITE.titre)
  expect(await lire('description')).toBe(SITE.presentation)
  const adresse = await lire('image')
  expect(adresse).toBe(`${SITE.adresse}partage.png`)

  const image = await (await request.get(adresse!.replace(SITE.adresse, './'))).body()
  // La largeur et la hauteur d'un PNG sont écrites à une place fixe.
  expect([image.toString('latin1', 1, 4), image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual(['PNG', Number(await lire('image:width')), Number(await lire('image:height'))])
  // Au-delà, certaines messageries n'affichent rien.
  expect(image.length).toBeLessThan(300_000)
})

test('si le jeu ne démarre pas, un message remplace la page blanche', async ({ page }) => {
  await page.route('**/assets/*.js', (route) => route.abort())
  await page.goto('./')
  const message = page.getByText('Le jeu met du temps à s’ouvrir.')
  await expect(message).toBeHidden()
  await expect(message).toBeVisible({ timeout: 10_000 })
  // Une fois les fichiers arrivés, il laisse la place au jeu.
  await page.unroute('**/assets/*.js')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SITE.accroche)
  await expect(message).toHaveCount(0)
})
