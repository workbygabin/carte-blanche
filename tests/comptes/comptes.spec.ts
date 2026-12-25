/** Les comptes de bout en bout, sur le faux Firebase : `npm run test:comptes`. */
import AxeBuilder from '@axe-core/playwright'
import { type Browser, expect, type Page, test } from '@playwright/test'
import { SITE } from '../../src/config/site.ts'
import { commencer, finir } from '../e2e/joueur.ts'
import { surveillerErreurs } from '../e2e/outils.ts'

const MOT_DE_PASSE = 'tortue-verte-12'
const adresseDe = (nom: string) => `${nom}-${crypto.randomUUID()}@example.com`

async function controler(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect.soft(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`), page.url()).toEqual([])
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), page.url()).toBe(0)
}

async function inscrire(page: Page, pseudo: string, email: string) {
  await page.getByLabel('Pseudo').fill(pseudo)
  await page.getByLabel('Adresse e-mail').fill(email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE)
  await page.getByLabel('J’ai 15 ans ou plus').check()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
}
async function seConnecter(page: Page, email: string, motDePasse = MOT_DE_PASSE) {
  await page.goto('./#/compte/connexion')
  await page.getByLabel('Adresse e-mail').fill(email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(motDePasse)
  await page.locator('form').getByRole('button', { name: 'Me connecter' }).click()
}
const autreAppareil = async (browser: Browser, options: object) => (await browser.newContext(options)).newPage()
const aJour = (page: Page) => expect(page.getByText('Ta progression est à jour en ligne.')).toBeVisible()

test('un compte suit le joueur, deux amis se voient, puis tout s’efface', async ({ page, browser, contextOptions }) => {
  test.slow()
  const erreurs = surveillerErreurs(page)
  const zoe = adresseDe('zoe')
  await commencer(page, 'Zoé')
  await page.getByRole('button', { name: /^Jouer/ }).click()
  await finir(page)

  await page.goto('./#/compte')
  await controler(page)
  await inscrire(page, 'Zoé', zoe)
  await aJour(page)
  await controler(page)

  // Sa partie l'attend sur un autre appareil.
  const tablette = await autreAppareil(browser, contextOptions)
  await seConnecter(tablette, zoe)
  await aJour(tablette)
  await tablette.goto('./#/progres')
  await expect(tablette.locator('.etats')).toContainText('En cours')
  await expect(tablette.locator('.etats li').nth(2).locator('strong')).not.toHaveText('0')

  await page.goto('./#/amis')
  await expect(page.getByText('Tu n’as pas encore d’amis ici.')).toBeVisible()
  await page.getByRole('button', { name: 'Préparer un lien' }).click()
  const lien = await page.getByLabel('Lien d’invitation').inputValue()
  expect(lien.startsWith(`${SITE.adresse}#/ami/`)).toBe(true)
  await controler(page)

  // Max n'a jamais joué : il crée son compte depuis le lien.
  const max = await autreAppareil(browser, contextOptions)
  await max.goto(lien.replace(SITE.adresse, './'))
  await inscrire(max, 'Max', adresseDe('max'))
  await expect(max.getByText('veut t’ajouter')).toContainText('Zoé')
  await controler(max)
  await max.getByRole('button', { name: 'Accepter' }).click()
  await expect(max.locator('.classement li')).toHaveCount(2)
  await expect(max.locator('.classement li').first()).toContainText(/Zoé.*1 partie aujourd’hui.*[1-9]\d*\skm/)
  await controler(max)
  await max.getByRole('link', { name: /Zoé/ }).click()
  await expect(max.getByRole('heading', { name: 'Zoé' })).toBeVisible()
  await expect(max.locator('.vitrine li').first()).toBeVisible()
  await expect(max.locator('.chiffres')).toContainText(/1\s*partie aujourd’hui/)
  await expect(max.locator('.chiffres')).toContainText(/\d+ sur 195\s*pays découverts/)
  await controler(max)
  // La fiche s'ouvre aussi directement, sans passer par la liste.
  await max.reload()
  await expect(max.getByRole('heading', { name: 'Zoé' })).toBeVisible()

  await page.reload()
  await page.getByRole('link', { name: /Max/ }).click()
  await page.getByRole('button', { name: 'Retirer Max de mes amis' }).click()
  await page.getByRole('button', { name: 'Oui, retirer Max' }).click()
  await expect(page.getByText('Tu n’as pas encore d’amis ici.')).toBeVisible()
  // L'ancien lien ne marche plus.
  await max.goto(lien.replace(SITE.adresse, './'))
  await expect(max.getByText('Ce lien ne marche plus.')).toBeVisible()

  await page.goto('./#/compte')
  await page.getByRole('button', { name: 'Supprimer mon compte' }).click()
  await page.getByLabel('Ton mot de passe').fill(MOT_DE_PASSE)
  await page.getByRole('button', { name: 'Supprimer pour toujours' }).click()
  await expect(page.getByRole('button', { name: 'Créer mon compte' })).toBeVisible()
  expect(erreurs).toEqual([])
  await seConnecter(page, zoe)
  await expect(page.getByText('L’adresse ou le mot de passe ne va pas.')).toBeVisible()
})

test('avant 15 ans, il faut l’accord d’un parent', async ({ page }) => {
  await commencer(page, 'Léo')
  await page.goto('./#/compte')
  await page.getByLabel('Adresse e-mail').fill(adresseDe('leo'))
  await page.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE)
  await page.getByLabel('J’ai moins de 15 ans').check()
  await controler(page)
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByText('Avant 15 ans, il faut l’accord d’un parent.')).toBeVisible()
  await page.getByLabel(/Mon parent est avec moi/).check()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await aJour(page)
})

test('mot de passe oublié, et mauvais mot de passe', async ({ page }) => {
  await seConnecter(page, adresseDe('inconnu'))
  await expect(page.getByText('L’adresse ou le mot de passe ne va pas.')).toBeVisible()
  await page.getByRole('button', { name: 'Mot de passe oublié' }).click()
  await expect(page.locator('.formulaire .aide')).toContainText(/Si un compte existe|ne va pas/)
})
