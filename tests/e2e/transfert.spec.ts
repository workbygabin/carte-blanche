import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { SITE } from '../../src/config/site.ts'
import { commencer, continuer, jusquAuPseudo, lireSauvegarde, repondre } from './joueur.ts'

const lire = (nom: string) => readFileSync(new URL(`../../transfert/${nom}`, import.meta.url), 'utf8')

/** Joue les deux vraies adresses sans Internet : le jeu à la nouvelle et à l'ancienne, et la page de transfert à l'ancienne. */
async function simuler(page: Page, baseURL: string) {
  const servir = (prefixe: string) =>
    page.route(`${prefixe}**`, async (route) => {
      const reponse = await page.request.get(new URL(route.request().url().slice(prefixe.length).split('#')[0]!, baseURL).href)
      await route.fulfill({ response: reponse })
    })
  await servir(SITE.adresse)
  await servir('https://workbygabin.github.io/carte-blanche/')
  await page.route(`${SITE.transfert}**`, (route) =>
    route.request().url().endsWith('.js')
      ? route.fulfill({ contentType: 'text/javascript', body: lire('transfert.js') })
      : route.fulfill({ contentType: 'text/html', body: lire('index.html') }),
  )
}

test('la progression suit le joueur à la nouvelle adresse', async ({ page, baseURL }) => {
  await simuler(page, baseURL!)
  await page.goto('https://workbygabin.github.io/carte-blanche/')
  await jusquAuPseudo(page)
  await page.getByLabel('Choisis un pseudo').fill('Zoé')
  await page.getByRole('button', { name: 'C’est parti' }).click()
  await page.getByRole('button', { name: /^Jouer/ }).click()
  await repondre(page)
  await continuer(page)
  const avant = await lireSauvegarde(page)

  await page.goto(SITE.adresse)
  await page.getByRole('link', { name: 'J’ai joué à l’ancienne adresse' }).click()
  await expect(page.locator('.copie li')).toHaveText(['Zoé 1 partie à ajouter'])
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByText('C’est fait : 1 partie en plus.')).toBeVisible()
  // La sauvegarde ne traîne pas dans l'adresse.
  await expect(page).toHaveURL(`${SITE.adresse}#/joueurs`)
  expect((await lireSauvegarde(page)).parties[0]!.reponses).toEqual(avant.parties[0]!.reponses)
})

test('sans ancienne progression, le jeu le dit', async ({ page, baseURL }) => {
  await simuler(page, baseURL!)
  await page.goto(SITE.transfert)
  await expect(page.locator('.aide--alerte')).toContainText('Aucune progression trouvée')
  await expect(page.locator('.copie')).toHaveCount(0)
})

test('un transfert abîmé n’ajoute rien', async ({ page }) => {
  await commencer(page)
  await page.goto('./#/transfert/abc')
  await expect(page.locator('.aide--alerte')).toBeVisible()
  await expect(page.locator('.copie')).toHaveCount(0)
})
