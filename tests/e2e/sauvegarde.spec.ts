import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { versFichier } from '../../src/stockage/fichier.ts'
import { commencer, continuer, lireQuestion, lireSauvegarde, repondre } from './joueur.ts'

const ouvrir = (page: Page, contenu: string) =>
  page.getByLabel('Fichier de sauvegarde').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer: Buffer.from(contenu) })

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
  const jour = 86_400_000
  const debut = Date.now() - 21 * jour
  const parties = [0, 1, 2].map((n) => ({
    id: `p${n}`,
    joueur: 'zoe',
    type: 'normale' as const,
    jeu: 'drapeau',
    filtre: 'monde',
    debut: debut + n * jour,
    close: true,
    reponses: ['FR', 'JP'].map((code) => ({ cle: `drapeau:${code}`, forme: n ? ('ecrit' as const) : ('qcm' as const), resultat: 'juste' as const, heure: debut + n * jour })),
    v: 1 as const,
  }))
  await page.goto('./#/joueurs')
  await ouvrir(page, versFichier({ profils: [{ id: 'zoe', pseudo: 'Zoé', cree: debut, v: 1 }], parties }))
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await page.goto('./#/progres')
  await expect(page.locator('.etats li', { hasText: 'Connu' }).locator('strong')).toHaveText('2')
  await expect(page.getByText('2 révisions à faire')).toBeVisible()
  await page.getByRole('button', { name: 'Réviser' }).click()
  const question = await lireQuestion(page)
  expect(['FR', 'JP']).toContain(question.pays.code)
  expect(question.forme).toBe('ecrit')
})
