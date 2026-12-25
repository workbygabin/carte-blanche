import { expect, test } from '@playwright/test'
import { commencer, reprendre } from './joueur.ts'

/** Tout ce qui se demande sur ces pays, une fois par jour pendant `jours` jours, puis la capitale dans l'autre sens. */
function apprendre(codes: readonly string[], jours: number): Record<number, string[]> {
  const passe: Record<number, string[]> = {}
  for (let n = 0; n < jours; n++) {
    passe[6 - n] = codes.flatMap((c) => [`drapeau:${c}`, `localisation:${c}`, `capitale:${c}:aller`])
    passe[3 - n] = codes.map((c) => `capitale:${c}:retour`)
  }
  return passe
}

test('la carte part du blanc', async ({ page }) => {
  await commencer(page)
  await expect(page.getByRole('img', { name: 'Ta carte : 0 pays découverts, dont 0 conquis' })).toBeVisible()
})

test('les pays connus colorent la carte, sur l’accueil et par continent', async ({ page }) => {
  const passe = apprendre(['FR', 'MC', 'BR'], 3)
  passe[1] = [...passe[1]!, 'drapeau:JP', 'drapeau:CA']
  await reprendre(page, passe)
  await page.getByRole('link', { name: 'Ta carte : 5 pays découverts, dont 3 conquis' }).click()

  await expect(page.getByRole('img', { name: 'Monde : conquis 3, presque 0, découverts 2, à découvrir 190' })).toBeVisible()
  await expect(page.locator('.prochains > li > strong')).toHaveText(['Canada', 'Japon'])

  await page.getByRole('button', { name: 'Europe' }).click()
  await expect(page.getByRole('img', { name: 'Europe : conquis 2, presque 0, découverts 0, à découvrir 42' })).toBeVisible()
  // Monaco ne se verrait pas sans son point.
  await expect(page.locator('.conquise circle.pays-3')).toHaveCount(1)
  await expect(page.locator('.groupe .pays li')).toHaveText(['France', 'Monaco'])

  await page.getByRole('button', { name: /^Jouer/ }).click()
  await expect(page.locator('.question')).toBeVisible()
})
