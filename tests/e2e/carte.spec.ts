import { expect, test } from '@playwright/test'
import { paysDeCode } from '../../donnees/pays.ts'
import { type Zone, ZONES } from '../../src/carte/zones.ts'
import { commencer, continuer, lancer, lireSauvegarde, montrerPays, poser, repondre, situerALEcran, toucher } from './joueur.ts'
import { surveillerErreurs } from './outils.ts'

/** Les plus petits pays, et des voisins qu'ils ne doivent pas empêcher de choisir. */
const A_TROUVER: [Zone, string[]][] = [
  ['monde', ['MC', 'MT', 'SG', 'VA', 'NR', 'IT', 'MY', 'FR']],
  ['europe', ['MC', 'MT', 'VA', 'SM', 'LI', 'IT']],
  ['asie', ['SG', 'MV', 'BH', 'MY']],
  ['oceanie', ['NR', 'TV', 'AU']],
]

for (const [zone, codes] of A_TROUVER) {
  test(`${ZONES[zone].nom} : les petits pays se choisissent en trois touchers au plus`, async ({ page, hasTouch }) => {
    test.slow()
    const erreurs = surveillerErreurs(page)
    await commencer(page)
    await lancer(page, 'Localisation', ZONES[zone].nom)
    await poser(page, codes.map((code) => `localisation:${code}`))
    for (const code of codes) {
      await page.locator('.question').waitFor()
      // Le doigt ou la souris tombe un peu à côté.
      const touchers = await montrerPays(page, code, zone, hasTouch ? [6, -5] : [2, 2])
      expect(touchers, code).toBeLessThanOrEqual(3)
      await page.getByRole('button', { name: 'Valider' }).click()
      await expect(page.locator('.etiquette--juste')).toHaveText(paysDeCode(code).nom)
      await continuer(page)
    }
    const { parties } = await lireSauvegarde(page)
    expect(parties[0]!.reponses.map((r) => r.resultat)).toEqual(codes.map(() => 'juste'))
    expect(erreurs).toEqual([])
  })
}

test('un territoire qui n’est pas interrogé donne son nom, sans rien compter', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Monde')
  await poser(page, ['localisation:FR'])
  await montrerPays(page, 'GRL', 'monde')
  await expect(page.locator('.consigne--refus')).toContainText('Groenland')
  await expect(page.getByRole('button', { name: 'Valider' })).toBeDisabled()
  expect((await lireSauvegarde(page)).parties).toEqual([])
})

test('après une erreur, la carte montre le bon pays et celui qui a été choisi', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Afrique')
  await poser(page, ['localisation:TN', 'localisation:KE'])
  await repondre(page, false)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('La Tunisie est ici')
  await expect(page.getByText('Tu as montré l’Algérie.')).toBeVisible()
  await expect(page.locator('.correction .carte')).toBeInViewport()
})

test('au doigt, le jeu ne parle pas du clavier', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Monde')
  await poser(page, ['localisation:FR'])
  await page.locator('.carte--jouable svg').waitFor()
  const auDoigt = await page.evaluate(() => !matchMedia('(hover: hover) and (pointer: fine)').matches)
  await expect(page.locator(auDoigt ? '.au-doigt' : '.au-clavier')).toBeVisible()
  await expect(page.locator(auDoigt ? '.au-clavier' : '.au-doigt')).toBeHidden()

  await page.goto('./#/')
  await lancer(page, 'Drapeaux', 'Monde')
  await poser(page, ['drapeau:FR'])
  await page.locator('.champ').waitFor()
  await expect(page.locator('.astuce')).toBeVisible({ visible: !auDoigt })
})

test('un double toucher zoome une fois, sans choisir de pays par accident', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Monde')
  await poser(page, ['localisation:MC'])
  const [x, y] = await situerALEcran(page, 'MC', 'monde')
  await page.waitForTimeout(350)
  await toucher(page, x, y)
  await toucher(page, x, y)
  await page.waitForTimeout(700)
  await expect(page.locator('.plan .choisi')).toHaveCount(0)
  expect(await montrerPays(page, 'MC', 'monde')).toBeLessThanOrEqual(2)
  await expect(page.locator('.plan .choisi').first()).toBeAttached()
})

test('la carte garde son zoom quand l’écran change de taille', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Europe')
  await poser(page, ['localisation:LU'])
  await page.locator('.plan path').first().waitFor()
  const zoom = () => page.locator('.plan').evaluate((plan: SVGGElement) => plan.transform.baseVal.consolidate()?.matrix.a ?? 1)
  await page.getByRole('button', { name: 'Zoomer', exact: true }).click()
  await expect.poll(zoom).toBeGreaterThan(2.4)
  const { width, height } = page.viewportSize()!
  await page.setViewportSize({ width, height: height - 80 })
  await page.waitForTimeout(400)
  expect(await zoom()).toBeGreaterThan(2)
})

test('choisir un lieu fait redessiner toute la carte', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Océans et mers', 'Monde')
  await poser(page, ['mers:Opacifique'])
  await page.locator('.plan path').first().waitFor()
  const opacite = () => page.locator('.redessin').getAttribute('fill-opacity')
  const avant = await opacite()
  await montrerPays(page, 'Opacifique', 'mers')
  // Safari, sur iPhone, ne colore sinon qu'un morceau d'une grande forme.
  expect(await opacite()).not.toBe(avant)
  await expect(page.locator('.choisi path').first()).toBeVisible()
})
