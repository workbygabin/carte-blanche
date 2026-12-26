import { expect, test } from '@playwright/test'
import { commencer } from './joueur.ts'

test('changer de page annonce la nouvelle, à l’onglet du navigateur et aux lecteurs d’écran', async ({ page }) => {
  await page.goto('./')
  await commencer(page)
  for (const nom of ['Stats', 'Amis', 'Paramètres']) {
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: nom }).click()
    await expect(page).toHaveTitle(`${nom} · Carte Blanche`)
    await expect(page.getByRole('heading', { level: 1, name: nom })).toBeFocused()
  }
})
