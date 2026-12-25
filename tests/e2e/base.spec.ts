import { expect, test } from '@playwright/test'
import { SITE } from '../../src/config/site.ts'
import { surveillerErreurs } from './outils.ts'

test('le site s’ouvre avec son nom et reste hors des moteurs de recherche', async ({ page }) => {
  const erreurs = surveillerErreurs(page)

  await page.goto('./')

  await expect(page).toHaveTitle(SITE.nom)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SITE.accroche)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  expect(erreurs).toEqual([])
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
