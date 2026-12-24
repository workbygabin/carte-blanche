import { expect, test } from '@playwright/test'
import { surveillerErreurs } from './outils.ts'

test('la page Crédits cite ses sources et fournit les textes de licence', async ({ page, request, baseURL }) => {
  const erreurs = surveillerErreurs(page)
  await page.goto('./#/credits')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crédits')
  await expect(page.getByRole('link', { name: 'Natural Earth' })).toBeVisible()

  const textes = await page.locator('a[href^="licences/"]').evaluateAll((liens) => liens.map((a) => a.getAttribute('href')!))
  expect(textes.length).toBeGreaterThan(2)
  for (const texte of textes) {
    const reponse = await request.get(new URL(texte, baseURL).href)
    expect(reponse.status(), texte).toBe(200)
    // Une page d'accueil renvoyée à la place d'un fichier absent serait du HTML.
    expect(await reponse.text(), texte).not.toContain('<!doctype html>')
  }

  await page.getByRole('link', { name: 'Accueil' }).click()
  await expect(page).toHaveURL(/#\/$/)
  expect(erreurs).toEqual([])
})
