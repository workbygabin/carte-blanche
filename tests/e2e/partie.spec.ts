import { expect, type Page, test } from '@playwright/test'
import { continentDe } from '../../donnees/perimetre.ts'
import { commencer, continuer, finir, lancer, lireQuestion, lireSauvegarde, poser, repondre } from './joueur.ts'
import { surveillerErreurs } from './outils.ts'

const jouer = (page: Page) => page.getByRole('button', { name: /^Jouer/ }).click()

test('première visite : un pseudo, un clic, et la première question est là', async ({ page }) => {
  const erreurs = surveillerErreurs(page)
  await commencer(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('195 pays à découvrir')
  await jouer(page)
  await expect(page.locator('.reponse')).toHaveCount(4)
  await expect(page.getByRole('img', { name: 'Drapeau à trouver' })).toBeVisible()
  expect(erreurs).toEqual([])
})

test('un jeu puis une zone : la partie commence en deux clics', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Capitales', 'Afrique')
  const { jeu, pays } = await lireQuestion(page)
  expect([jeu, continentDe(pays.code)]).toEqual(['capitale', 'afrique'])
})

test('une partie entière : une erreur revient plus loin, puis vient le bilan', async ({ page }) => {
  test.slow()
  const erreurs = surveillerErreurs(page)
  await commencer(page)
  await jouer(page)

  const ratee = await repondre(page, false)
  await expect(page.getByText('Pas tout à fait')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(ratee.pays.nom)
  await expect(page.getByText('Cette question revient un peu plus loin.')).toBeVisible()
  await continuer(page)

  const posees = await finir(page)
  expect(posees).toHaveLength(14)
  expect(posees.map((q) => q.pays.code)).toContain(ratee.pays.code)
  expect(new Set(posees.map((q) => q.forme))).toEqual(new Set(['qcm', 'ecrit']))

  await expect(page.getByText('14 bonnes réponses sur 15')).toBeVisible()
  await expect(page.getByRole('heading', { name: /^À revoir demain/ })).toBeVisible()
  await page.getByRole('button', { name: /^Encore une partie/ }).click()
  await expect(page.locator('.question')).toBeVisible()
  expect(erreurs).toEqual([])
})

test('Capitales et Localisation se jouent aussi jusqu’au bout', async ({ page }) => {
  test.slow()
  const erreurs = surveillerErreurs(page)
  await commencer(page)
  for (const [jeu, zone, formes] of [
    ['Capitales', 'Europe', ['qcm', 'ecrit']],
    ['Localisation', 'Amérique du Sud', ['carte4', 'carteMuette']],
  ] as const) {
    await lancer(page, jeu, zone)
    const posees = await finir(page)
    expect(new Set(posees.map((q) => q.forme))).toEqual(new Set(formes))
    await expect(page.getByText(`${posees.length} bonnes réponses sur ${posees.length}`)).toBeVisible()
    await page.getByRole('button', { name: 'Accueil' }).click()
  }
  expect(erreurs).toEqual([])
})

test('une partie interrompue reprend à la même question', async ({ page }) => {
  await commencer(page)
  await jouer(page)
  for (let i = 0; i < 2; i++) {
    await repondre(page)
    await continuer(page)
  }
  const { pays } = await lireQuestion(page)
  await page.reload()
  await page.locator('.question').waitFor()
  expect((await lireQuestion(page)).pays.code).toBe(pays.code)

  await page.getByRole('button', { name: 'Quitter la partie' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ta partie t’attend')
  await page.getByRole('button', { name: /^Reprendre.*question 3 sur 15/ }).click()
  await page.locator('.question').waitFor()
  expect((await lireQuestion(page)).pays.code).toBe(pays.code)
})

test('« Connu » demande trois jours et des réponses écrites', async ({ page }) => {
  test.slow()
  for (const [jour, forme, connus] of [['04', 'qcm', '0'], ['05', 'ecrit', '0'], ['06', 'ecrit', '1']] as const) {
    await page.clock.setSystemTime(new Date(`2027-01-${jour}T18:00:00+01:00`))
    if (jour === '04') await commencer(page)
    else {
      await page.goto('./#/')
      await page.reload()
    }
    // La partie laissée en plan la veille est close : on en commence une nouvelle.
    await jouer(page)
    if (jour === '04') await poser(page, ['drapeau:FR'], true)

    const question = await repondre(page)
    expect([question.pays.code, question.forme]).toEqual(['FR', forme])
    await expect.poll(async () => (await lireSauvegarde(page)).parties.at(-1)?.reponses.length).toBe(1)
    await page.goto('./#/progres')
    await expect(page.locator('.etats li', { hasText: 'Connu' }).locator('strong')).toHaveText(connus)
  }
  const { parties } = await lireSauvegarde(page)
  expect(parties.filter((p) => p.close)).toHaveLength(2)
})

test('ce qui a été raté se retrouve dans Progrès, avec une partie pour s’y entraîner', async ({ page }) => {
  await commencer(page)
  await jouer(page)
  const { pays } = await repondre(page, false)
  await page.goto('./#/progres')
  await expect(page.locator('.rates li')).toHaveText([`${pays.nom}Drapeau, 1 erreur`])
  await page.getByRole('button', { name: 'M’entraîner dessus' }).click()
  expect((await lireQuestion(page)).pays.code).toBe(pays.code)
})

test('une coupure de réseau n’arrête pas la partie', async ({ page, context }) => {
  test.slow()
  const plantages: string[] = []
  page.on('pageerror', (e) => plantages.push(e.message))
  const visible = (selecteur: string) =>
    expect.poll(() => page.locator(selecteur).first().evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await commencer(page)
  await jouer(page)
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)

  await repondre(page, false)
  // Le bon drapeau, celui qui a été choisi, la mascotte et la carte.
  await visible('.correction figure:nth-child(1) img')
  await visible('.correction figure:nth-child(2) img')
  await visible('.correction .mascotte')
  await expect(page.locator('.correction .carte path').first()).toBeAttached()
  await continuer(page)
  while (!page.url().includes('#/fin/')) {
    await visible('.question .drapeau img')
    await repondre(page)
    await continuer(page)
  }
  await expect(page.getByText('14 bonnes réponses sur 15')).toBeVisible()
  await visible('.fin .drapeau img')
  expect(plantages).toEqual([])
})

test('un écran qui plante ramène à l’accueil sans perdre les réponses', async ({ page }) => {
  await commencer(page)
  await jouer(page)
  await repondre(page)
  await continuer(page)
  // Une question sur un pays qui n'existe pas : l'écran ne peut pas s'afficher.
  await poser(page, ['drapeau:FR', 'drapeau:XX'])
  await expect(page.getByRole('heading', { name: 'Oups, le jeu a trébuché' })).toBeVisible()
  await page.getByRole('button', { name: 'Revenir à l’accueil' }).click()
  await expect(page.getByRole('button', { name: /^Jouer/ })).toBeVisible()
  const { parties } = await lireSauvegarde(page)
  expect(parties.map((p) => p.reponses.length)).toEqual([1])
})
