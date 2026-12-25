import { expect, test } from '@playwright/test'
import { lieuDeFrance } from '../../donnees/france.ts'
import { commencer, continuer, finir, lancer, lireSauvegarde, montrerPays, poser, repondre } from './joueur.ts'
import { surveillerErreurs } from './outils.ts'

test('les plus petits départements et l’outre-mer se choisissent en quatre touchers au plus', async ({ page, hasTouch }) => {
  test.slow()
  const erreurs = surveillerErreurs(page)
  const codes = ['D75', 'D92', 'D93', 'D94', 'D90', 'D971', 'D972', 'D973', 'D974', 'D976', 'D2B']
  await commencer(page)
  await lancer(page, 'France', 'Départements')
  await poser(page, codes.map((code) => `france:${code}`))
  for (const code of codes) {
    await page.locator('.question').waitFor()
    expect(await montrerPays(page, code, 'departements', hasTouch ? [3, -3] : [1, 1]), code).toBeLessThanOrEqual(4)
    await page.getByRole('button', { name: 'Valider' }).click()
    await expect(page.locator('.etiquette--juste')).toHaveText(lieuDeFrance(code)!.nom)
    await continuer(page)
  }
  expect((await lireSauvegarde(page)).parties[0]!.reponses.map((r) => r.resultat)).toEqual(codes.map(() => 'juste'))
  expect(erreurs).toEqual([])
})

test('une partie de régions se joue jusqu’au bout, et se retrouve dans Progrès', async ({ page }) => {
  test.slow()
  const erreurs = surveillerErreurs(page)
  await commencer(page)
  await lancer(page, 'France', 'Régions')
  await finir(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5 lieux ont avancé')
  await expect(page.locator('.groupe .contour path')).toHaveCount(5)
  await page.goto('./#/progres')
  await expect(page.locator('.lignes li', { hasText: 'France' }).first()).toContainText('4 %')
  // Le monde, lui, n'a pas bougé.
  await expect(page.locator('.chiffre')).toContainText('0 %')
  expect(erreurs).toEqual([])
})

test('après une erreur, la carte montre les deux départements, le numéro et la région', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'France', 'Départements')
  await poser(page, ['france:D30', 'france:D31'])
  await repondre(page, false)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Le Gard est ici')
  await expect(page.getByText('Tu as montré la Gironde. Gard : numéro 30, région Occitanie.')).toBeVisible()
  await expect(page.locator('.correction .etiquette')).toHaveText(['Gironde', 'Gard'])
})
