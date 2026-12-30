import { expect, test } from '@playwright/test'
import { lieuDe, LIEUX, nomAvecNumero } from '../../donnees/lieux.ts'
import { majuscule } from '../../donnees/pays.ts'
import { commencer, continuer, finir, lancer, lireSauvegarde, montrerPays, poser } from './joueur.ts'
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
    await expect(page.locator('.etiquette--juste')).toHaveText(nomAvecNumero(lieuDe(code)!))
    await continuer(page)
  }
  expect((await lireSauvegarde(page)).parties[0]!.reponses.map((r) => r.resultat)).toEqual(codes.map(() => 'juste'))
  expect(erreurs).toEqual([])
})

test('une partie de régions se joue jusqu’au bout, et se retrouve dans Stats', async ({ page }) => {
  test.slow()
  const erreurs = surveillerErreurs(page)
  await commencer(page)
  await lancer(page, 'France', 'Régions')
  await finir(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5 lieux ont avancé')
  await expect(page.locator('.groupe .contour path')).toHaveCount(5)
  await page.goto('./#/stats')
  await expect(page.locator('.lignes li', { hasText: 'France' }).first()).toContainText('3 %')
  // Le monde, lui, n'a pas bougé.
  await expect(page.locator('.chiffre')).toContainText('0 %')
  expect(erreurs).toEqual([])
})

for (const { jeu, partie, type } of [
  { jeu: 'France', partie: 'Grandes villes', type: 'villes' },
  { jeu: 'France', partie: 'Massifs', type: 'massifs' },
  { jeu: 'France', partie: 'Fleuves', type: 'fleuves' },
  { jeu: 'Océans et mers', partie: 'Monde', type: 'mers' },
] as const)
  test(`chaque lieu se choisit au doigt ou à la souris : ${type}`, async ({ page, hasTouch }) => {
    test.setTimeout(240_000)
    const erreurs = surveillerErreurs(page)
    const codes = LIEUX[type].map((l) => l.code)
    await commencer(page)
    await lancer(page, jeu, partie)
    await poser(page, codes.map((code) => `${type === 'mers' ? 'mers' : 'france'}:${code}`))
    for (const code of codes) {
      await page.locator('.question').waitFor()
      expect(await montrerPays(page, code, type, hasTouch ? [3, -3] : [1, 1]), code).toBeLessThanOrEqual(4)
      await page.getByRole('button', { name: 'Valider' }).click()
      await expect(page.locator('.etiquette--juste')).toHaveText(majuscule(nomAvecNumero(lieuDe(code)!)))
      await continuer(page)
    }
    expect((await lireSauvegarde(page)).parties[0]!.reponses.map((r) => r.resultat)).toEqual(codes.map(() => 'juste'))
    expect(erreurs).toEqual([])
  })

test('une partie d’océans et de mers se joue jusqu’au bout, sans rien conquérir', async ({ page }) => {
  test.slow()
  await commencer(page)
  await lancer(page, 'Océans et mers', 'Monde')
  await finir(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5 lieux ont avancé')
  await page.goto('./#/stats')
  await expect(page.locator('.lignes li', { hasText: 'Océans et mers' }).first()).toContainText('25 %')
  await expect(page.locator('.chiffre')).toContainText('0 %')
})

test('après une erreur, la carte montre les deux départements, le numéro et la région', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'France', 'Départements')
  await poser(page, ['france:D30', 'france:D31'])
  await montrerPays(page, 'D33', 'departements')
  await page.getByRole('button', { name: 'Valider' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Le Gard (30) est ici')
  await expect(page.getByText('Tu as montré la Gironde (33). Gard : numéro 30, région Occitanie.')).toBeVisible()
  await expect(page.locator('.correction .etiquette')).toHaveText(['Gironde (33)', 'Gard (30)'])
})
