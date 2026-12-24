import { expect, test } from '@playwright/test'
import { SITE } from '../../src/config/site.ts'

test('le site s’ouvre avec son nom et reste hors des moteurs de recherche', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()))

  await page.goto('./')

  await expect(page).toHaveTitle(SITE.nom)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SITE.nom)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  expect(erreurs).toEqual([])
})
