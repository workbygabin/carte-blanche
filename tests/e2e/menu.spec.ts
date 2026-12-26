import { expect, test } from '@playwright/test'
import { commencer, lancer } from './joueur.ts'

test('le menu mène aux quatre parties, s’ouvre en haut de page, et disparaît pendant une partie', async ({ page }) => {
  await commencer(page)
  const menu = page.getByRole('navigation', { name: 'Menu' })
  for (const nom of ['Stats', 'Amis', 'Paramètres']) {
    await page.evaluate(() => scrollTo(0, 400))
    await menu.getByRole('link', { name: nom }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(nom)
    await expect(menu.locator('[aria-current]')).toHaveText(nom)
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await expect(menu).toBeInViewport({ ratio: 1 })
  }
  // Ce qui est tout en bas d'une page reste visible au-dessus du menu.
  const credits = page.getByRole('link', { name: 'Crédits et mentions légales' })
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  const [lien, barre] = await Promise.all([credits.boundingBox(), menu.boundingBox()])
  expect(lien!.y + lien!.height).toBeLessThanOrEqual(barre!.y)
  await credits.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crédits')
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.getByRole('main').getByRole('link', { name: 'Paramètres', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paramètres')

  await menu.getByRole('link', { name: 'Jeu' }).click()
  await lancer(page, 'Drapeaux', 'Monde')
  await expect(menu).toHaveCount(0)
})
