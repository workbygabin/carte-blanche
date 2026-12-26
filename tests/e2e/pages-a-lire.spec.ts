import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { FICHES } from '../../src/config/fiches.ts'
import { surveillerErreurs } from './outils.ts'

for (const { adresse, nom } of Object.values(FICHES)) {
  test(`${nom} : la page se lit, sans erreur ni débordement`, async ({ page }) => {
    const erreurs = surveillerErreurs(page)
    await page.goto(`./${adresse}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id} : ${v.nodes[0]?.html}`)).toEqual([])
    expect(erreurs).toEqual([])
  })
}

test('on passe de l’accueil à une page à lire, puis au jeu', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Cartes vierges à imprimer' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Cartes vierges/)
  await page.getByRole('link', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Continuer' })).toBeVisible()
})

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('la page d’accueil présente quand même les jeux et mène aux pages à lire', async ({ request }) => {
    const html = await (await request.get('./')).text()
    expect(html).toContain('jeux de géographie gratuits</h1>')
    for (const { adresse } of Object.values(FICHES)) expect(html).toContain(`href="./${adresse}"`)
    expect(html).not.toMatch(/%[A-Z_]+%|<!-- identite -->/)
  })
})
