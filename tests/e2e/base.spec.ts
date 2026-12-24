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
