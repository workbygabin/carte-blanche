import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { versFichier } from '../../src/stockage/fichier.ts'
import { commencer, continuer, lireQuestion, lireSauvegarde, ouvrirCopie as ouvrir, repondre, reprendre } from './joueur.ts'

test('une copie se garde, puis se retrouve sur un autre appareil sans rien compter deux fois', async ({ page, browser, contextOptions }) => {
  // Le menu de partage du téléphone ne s'ouvre pas dans un test : on passe par le téléchargement.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }))
  await commencer(page, 'Zoé')
  await page.getByRole('button', { name: /^Jouer/ }).click()
  for (const juste of [true, false]) {
    await repondre(page, juste)
    await continuer(page)
  }
  await page.goto('./#/joueurs')
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Garder une copie' }).click()])
  const copie = readFileSync(await telechargement.path(), 'utf8')
  const avant = await lireSauvegarde(page)

  const autreAppareil = await browser.newContext(contextOptions)
  const autre = await autreAppareil.newPage()
  await autre.goto('./')
  await autre.getByRole('link', { name: 'J’ai déjà une sauvegarde' }).click()
  await ouvrir(autre, copie)
  await expect(autre.locator('.copie li')).toHaveText(['Zoé 1 partie à ajouter'])
  await autre.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(autre.getByText('C’est fait : 1 partie en plus.')).toBeVisible()
  expect((await lireSauvegarde(autre)).parties[0]!.reponses).toEqual(avant.parties[0]!.reponses)

  await ouvrir(autre, copie)
  await expect(autre.locator('.copie li')).toHaveText(['Zoé rien de nouveau'])
  await expect(autre.locator('.copie .bouton')).toBeInViewport({ ratio: 1 })
  await autre.goto('./#/progres')
  await expect(autre.locator('.rates li')).toHaveCount(1)
  await autreAppareil.close()
})

test('une copie avec plusieurs joueurs demande qui joue, au lieu de créer un joueur de plus', async ({ page }) => {
  const profils = ['Zoé', 'Max'].map((pseudo, i) => ({ id: `j${i}`, pseudo, cree: Date.now() + i, v: 1 as const }))
  await page.goto('./#/joueurs')
  await ouvrir(page, versFichier({ profils, parties: [] }))
  await expect(page.locator('.copie li')).toHaveText(['Zoé à ajouter', 'Max à ajouter'])
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Qui joue ?' })).toBeInViewport()
  await expect(page.getByRole('link', { name: 'Accueil' })).toHaveCount(0)
  // En rouvrant le site aussi.
  await page.goto('./#/')
  await page.reload()
  await page.getByRole('button', { name: 'Max' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('195 pays à découvrir')
})

test('un fichier qui n’est pas une sauvegarde est refusé avec un message clair', async ({ page }) => {
  await commencer(page)
  await page.goto('./#/joueurs')
  await ouvrir(page, 'bonjour')
  await expect(page.locator('.aide--alerte')).toBeVisible()
  await expect(page.locator('.copie')).toHaveCount(0)
})

test('chaque joueur d’un appareil garde sa propre progression', async ({ page }) => {
  await commencer(page, 'Zoé')
  await page.getByRole('button', { name: /^Jouer/ }).click()
  await repondre(page)
  const { pays } = await lireQuestion(page)
  await page.goto('./#/joueurs')
  await page.getByLabel('Ajouter un joueur').fill('zoe')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByText('Ce pseudo existe déjà sur cet appareil.')).toBeVisible()
  await page.getByLabel('Ajouter un joueur').fill('Max')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('195 pays à découvrir')

  await page.goto('./#/joueurs')
  await page.getByRole('button', { name: 'Zoé' }).click()
  await page.getByRole('button', { name: /^Reprendre/ }).click()
  await page.locator('.question').waitFor()
  expect((await lireQuestion(page)).pays.code).toBe(pays.code)
})

test('les révisions du jour s’ouvrent depuis Progrès', async ({ page }) => {
  // Trois jours de bonnes réponses, il y a trois semaines : la révision des 7 jours est due.
  const deux = ['drapeau:FR', 'drapeau:JP']
  await reprendre(page, { 21: deux, 20: deux, 19: deux })
  await page.goto('./#/progres')
  await expect(page.locator('.etats li', { hasText: 'Connu' }).locator('strong')).toHaveText('2')
  await expect(page.getByText('2 révisions à faire')).toBeVisible()
  await page.getByRole('button', { name: 'Réviser' }).click()
  const question = await lireQuestion(page)
  expect(['FR', 'JP']).toContain(question.pays.code)
  expect(question.forme).toBe('ecrit')
})
