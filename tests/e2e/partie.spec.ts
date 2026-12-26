import { expect, type Page, test } from '@playwright/test'
import { versFichier } from '../../src/stockage/fichier.ts'
import { continentDe } from '../../donnees/perimetre.ts'
import { commencer, continuer, finir, lancer, lireQuestion, lireSauvegarde, ouvrirCopie, poser, repondre, reprendre } from './joueur.ts'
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
  const { jeu, cible } = await lireQuestion(page)
  expect([jeu, continentDe(cible.code)]).toEqual(['capitale', 'afrique'])
})

test('une partie entière : une erreur revient plus loin, puis vient le bilan', async ({ page }) => {
  test.slow()
  const erreurs = surveillerErreurs(page)
  await commencer(page)
  await jouer(page)

  const ratee = await repondre(page, false)
  await expect(page.getByText('Pas tout à fait')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(ratee.cible.nom)
  await expect(page.getByText('Cette question revient un peu plus loin.')).toBeVisible()
  await continuer(page)

  const posees = await finir(page)
  expect(posees).toHaveLength(9)
  expect(posees.map((q) => q.cible.code)).toContain(ratee.cible.code)
  expect(new Set(posees.map((q) => q.forme))).toEqual(new Set(['qcm', 'ecrit']))

  await expect(page.getByText('9 bonnes réponses sur 10')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'À revoir', exact: true })).toBeVisible()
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

test('valider deux fois de suite une réponse presque juste n’est pas une erreur', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Drapeaux', 'Asie')
  await poser(page, ['drapeau:VN'])
  const champ = page.getByRole('textbox')
  await champ.fill('Vietman')
  await page.getByRole('button', { name: 'Valider' }).dblclick()
  await expect(page.locator('.aide--alerte')).toContainText('presque')
  expect((await lireSauvegarde(page)).parties).toEqual([])
  await champ.fill('Vietnam')
  await champ.press('Enter')
  await expect.poll(async () => (await lireSauvegarde(page)).parties[0]?.reponses[0]?.resultat).toBe('juste')
})

test('un autre nom juste reste tel que le joueur l’a écrit, un accent oublié se corrige', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Capitales', 'Asie')
  await poser(page, ['capitale:CN:aller', 'capitale:BR:retour', 'capitale:JP:aller'])
  const champ = page.getByRole('textbox')
  const ecrire = async (texte: string) => {
    await champ.fill(texte)
    await page.waitForTimeout(350)
    await champ.press('Enter')
  }
  await ecrire('beijing')
  await expect(page.getByText('On dit aussi : Pékin.')).toBeVisible()
  await expect(champ).toHaveValue('Beijing')
  // La suite arrive toute seule.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Brasilia')
  await ecrire('bresil')
  await expect(champ).toHaveValue('Brésil')
  await expect(page.getByText(/On (dit|écrit)/)).toHaveCount(0)
})

test('au doigt, le clavier s’ouvre seul pour une réponse à écrire', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Un ordinateur a déjà son clavier')
  await commencer(page)
  await lancer(page, 'Drapeaux', 'Monde')
  await poser(page, ['drapeau:FR', 'drapeau:IT', 'drapeau:JP'], [true, true, false])
  await repondre(page)
  // Encore quatre choix : pas de clavier.
  await expect(page.locator('.bravo')).toBeVisible()
  await expect(page.locator('.relais')).not.toBeFocused()
  await continuer(page)
  // L'iPhone n'ouvre le clavier que pendant un toucher : un champ invisible prend le focus, puis le passe.
  await repondre(page)
  await expect(page.locator('.relais')).toBeFocused()
  await expect(page.locator('.champ')).toBeFocused()
})

test('au doigt, le clavier reste ouvert entre deux réponses écrites, et un toucher à côté le rouvre', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Un ordinateur a déjà son clavier')
  await commencer(page)
  await lancer(page, 'Capitales', 'Monde')
  await poser(page, ['capitale:BE:retour', 'capitale:ES:retour', 'capitale:IT:retour'])
  const champ = page.locator('.champ')
  const titre = page.getByRole('heading', { level: 1 })
  await champ.fill('belgique')
  // Toucher « Valider » enlève le clavier au champ : il doit le reprendre aussitôt, sans attendre la question suivante.
  await page.getByRole('button', { name: 'Valider' }).tap()
  await expect(page.locator('.saisie--juste')).toBeVisible()
  await expect(champ).toBeFocused({ timeout: 500 })
  await expect(titre).toContainText('Bruxelles')
  await expect(titre).toContainText('Madrid')
  await expect(champ).toBeFocused()
  await champ.blur()
  await titre.tap()
  await expect(champ).toBeFocused()
})

test('une précision à lire amène « Continuer » à l’écran, et la question suivante s’ouvre en haut', async ({ page, hasTouch }) => {
  if (hasTouch) await page.setViewportSize({ width: 360, height: 560 })
  await commencer(page)
  await lancer(page, 'Capitales', 'Monde')
  await poser(page, ['capitale:LK:aller', 'capitale:ZA:aller', 'capitale:FR:aller'], true)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  for (let i = 0; i < 2; i++) {
    await repondre(page)
    const suite = page.getByRole('button', { name: 'Continuer' })
    await expect(suite).toBeInViewport({ ratio: 1 })
    await expect(suite).toBeFocused()
    await continuer(page)
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    expect(await page.evaluate(() => scrollY)).toBe(0)
  }
  // La correction aussi s'ouvre en haut.
  await page.evaluate(() => scrollTo(0, 1000))
  await repondre(page, false)
  await expect(page.locator('.correction')).toBeVisible()
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('la question annonce le même stade que Stats, et dit si le pays revient dans la partie', async ({ page }) => {
  // Le drapeau de la France est connu depuis deux jours. La capitale du Kenya ne l'est que dans un sens.
  await reprendre(page, { 4: ['drapeau:FR', 'capitale:KE:aller'], 3: ['drapeau:FR', 'capitale:KE:aller'], 2: ['drapeau:FR', 'capitale:KE:aller'] })
  const raterDeuxFois = async () => {
    await repondre(page, false)
    await expect(page.getByText('Cette question revient un peu plus loin.')).toBeVisible()
    await continuer(page)
    await expect(page.locator('.enjeu')).toHaveText('Deuxième chance')
    await repondre(page, false)
  }
  await lancer(page, 'Capitales', 'Afrique')
  await poser(page, ['capitale:KE:aller'])
  await expect(page.locator('.enjeu')).toHaveText('Découvert')
  await raterDeuxFois()
  await expect(page.getByText('Ce pays reviendra bientôt.')).toBeVisible()

  await page.goto('./#/')
  await lancer(page, 'Drapeaux', 'Europe')
  await poser(page, ['drapeau:FR'], false, 'rappel')
  await expect(page.locator('.enjeu')).toHaveText('Pour t’entraîner')
  await raterDeuxFois()
  await expect(page.getByText('Ce pays reviendra bientôt.')).toBeVisible()
})

/** Deux touchers de suite : le second tombe sur ce qui vient d'apparaître. */
const toucherDeuxFois = (page: Page, premier: string, second: string) =>
  page.evaluate(
    async ([premier, second]) => {
      document.querySelector<HTMLButtonElement>(premier!)!.click()
      while (!document.querySelector(second!)) await new Promise(requestAnimationFrame)
      document.querySelector<HTMLButtonElement>(second!)!.click()
    },
    [premier, second],
  )

test('un double toucher sur le dernier « Continuer » laisse voir le bilan', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Drapeaux', 'Monde')
  await poser(page, ['drapeau:FR'], true)
  await repondre(page, false)
  await continuer(page)
  await repondre(page, false)
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeEnabled()
  await toucherDeuxFois(page, '.correction .bouton', '.fin .actions .bouton:last-child')
  await expect(page.getByRole('button', { name: /^Encore une partie/ })).toBeEnabled()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  expect((await lireSauvegarde(page)).seances).toEqual([])
})

test('un double toucher sur un joueur ne lance pas de partie', async ({ page }) => {
  await commencer(page)
  await page.goto('./#/parametres')
  await ouvrirCopie(page, versFichier({ profils: [{ id: 'max', pseudo: 'Max', cree: 1, v: 1 }], parties: [] }))
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Qui joue ?' })).toBeVisible()
  await toucherDeuxFois(page, '.liste button', '.accueil .appel .bouton')
  await expect(page.getByRole('button', { name: /^Jouer/ })).toBeEnabled()
  expect((await lireSauvegarde(page)).seances).toEqual([])
})

test('un double toucher sur « Accueil », en fin de partie, ne lance pas une autre partie', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Drapeaux', 'Monde')
  await poser(page, ['drapeau:FR'], true)
  await finir(page)
  await expect(page.getByRole('button', { name: 'Accueil' })).toBeEnabled()
  await toucherDeuxFois(page, '.fin .actions .bouton', '.zone')
  await expect(page.locator('.zone').first()).toBeEnabled()
  await expect(page.locator('.accueil')).toBeVisible()
  expect((await lireSauvegarde(page)).seances).toEqual([])
})

test('« Jouer » relance le même jeu et la même zone que la dernière partie', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Afrique')
  await poser(page, ['localisation:KE'], true)
  await finir(page)
  await expect(page.getByRole('button', { name: /^Encore une partie/ })).toContainText('Localisation, Afrique')
  await page.getByRole('button', { name: 'Accueil' }).click()
  await page.getByRole('button', { name: /^Jouer/ }).click()
  expect((await lireQuestion(page)).jeu).toBe('localisation')
})

test('une partie interrompue reprend à la même question', async ({ page }) => {
  await commencer(page)
  await jouer(page)
  for (let i = 0; i < 2; i++) {
    await repondre(page)
    await continuer(page)
  }
  const { cible } = await lireQuestion(page)
  await page.reload()
  await page.locator('.question').waitFor()
  expect((await lireQuestion(page)).cible.code).toBe(cible.code)

  await page.getByRole('button', { name: 'Quitter la partie' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ta partie t’attend')
  await page.getByRole('button', { name: /^Reprendre.*question 3 sur 10/ }).click()
  await page.locator('.question').waitFor()
  expect((await lireQuestion(page)).cible.code).toBe(cible.code)
})

test('« Révisé » demande trois jours et des réponses écrites', async ({ page }) => {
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
    expect([question.cible.code, question.forme]).toEqual(['FR', forme])
    await expect.poll(async () => (await lireSauvegarde(page)).parties.at(-1)?.reponses.length).toBe(1)
    await page.goto('./#/stats')
    await expect(page.locator('.etats li', { hasText: 'Révisé' }).locator('strong')).toHaveText(connus)
  }
  const { parties } = await lireSauvegarde(page)
  expect(parties.filter((p) => p.close)).toHaveLength(2)
})

test('en Consolidation, le gros bouton reprend les plus ratés, ou la partie commencée', async ({ page }) => {
  await commencer(page)
  await jouer(page)
  const { cible } = await repondre(page, false)
  await continuer(page)
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Consolidation' }).click()
  await expect(page.getByRole('button', { name: /^Reprendre/ })).toBeVisible()
  await page.getByRole('button', { name: /^Reprendre/ }).click()
  await finir(page)
  await page.getByRole('button', { name: /^Réviser.*Ce que tu as raté/ }).click()
  await page.locator('.question').waitFor()
  expect((await lireQuestion(page)).cible.code).toBe(cible.code)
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
  await expect(page.getByText('9 bonnes réponses sur 10')).toBeVisible()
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
