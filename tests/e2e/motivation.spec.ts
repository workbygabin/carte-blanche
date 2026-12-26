import { expect, test } from '@playwright/test'
import { commencer, continuer, finir, lancer, lireQuestion, reprendre, repondre } from './joueur.ts'

test('le défi du jour : dix questions, un seul essai, et on peut jouer autre chose au milieu', async ({ page }) => {
  test.slow()
  await commencer(page)
  await page.getByRole('button', { name: /^Défi du jour/ }).click()
  await expect(page.locator('.enjeu')).toHaveText('Défi du jour')
  await repondre(page, false)
  await expect(page.locator('.correction')).toContainText('chaque question ne vient qu’une fois')
  await continuer(page)
  await repondre(page)
  await continuer(page)
  const troisieme = (await lireQuestion(page)).question.cle

  await page.goto('./#/')
  await expect(page.getByRole('button', { name: /^Reprendre/ })).toContainText('Défi du jour, question 3 sur 10')
  await lancer(page, 'Drapeaux', 'Europe')
  await repondre(page)
  await continuer(page)

  await page.goto('./#/')
  await page.getByRole('button', { name: /^Défi du jour/ }).click()
  await expect(page.locator('.barre [aria-label="2 sur 10"]')).toBeVisible()
  expect((await lireQuestion(page)).question.cle).toBe(troisieme)
  expect(await finir(page)).toHaveLength(8)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('9 sur 10')
  await expect(page.locator('.gagne')).toContainText(/\+20\skm/)

  await page.getByRole('button', { name: 'Accueil' }).click()
  await expect(page.locator('.defi')).toContainText('9 sur 10')
  await page.locator('.defi').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('9 sur 10')
})

test('les kilomètres, la série et les badges se gagnent en jouant', async ({ page }) => {
  test.slow()
  await reprendre(page, { 2: ['FR', 'ES', 'IT', 'DE', 'PT'].map((c) => `drapeau:${c}`), 1: ['FR', 'ES', 'IT', 'DE', 'PT'].map((c) => `drapeau:${c}`) })
  await page.goto('./#/stats')
  await expect(page.locator('.totaux')).toContainText('2 jours')
  await expect(page.locator('.totaux')).toContainText(/100\skm/)
  await page.goto('./#/')
  await lancer(page, 'Drapeaux', 'Europe')
  await finir(page)
  await expect(page.locator('.gagne')).toContainText('3 jours d’affilée')
  await expect(page.locator('.gagne')).toContainText(/\d+\skm/)
  await expect(page.getByRole('heading', { name: 'Croix et rayures' })).toBeVisible()
  await page.goto('./#/stats')
  // Seulement les plus proches ; le reste est dans la collection.
  await expect(page.locator('.badges li')).toHaveCount(3)
  await page.getByRole('link', { name: 'Toute la collection' }).click()
  await expect(page.locator('.badges li', { hasText: 'Croix et rayures' })).toContainText('Niveau 1 sur 5')
  await expect(page.locator('.badges li')).toHaveCount(47)
  // Chaque famille est repliée, et s'ouvre au toucher.
  const badge = page.locator('.badges li', { hasText: 'Croix et rayures' })
  await expect(badge).toBeHidden()
  await page.locator('summary', { hasText: 'Drapeaux' }).click()
  await expect(badge).toBeVisible()
  await expect(page.locator('summary', { hasText: 'France' })).toContainText('0 sur 6')
})

test('les quatre repères : on dézoome un peu, on zoome, et chaque lettre reste au bon endroit', async ({ page }) => {
  await commencer(page)
  await lancer(page, 'Localisation', 'Europe')
  const lettres = page.locator('.lettre')
  await expect(lettres).toHaveCount(4)
  const echelle = () => page.locator('.carte--choix g').first().evaluate((g: SVGGElement) => g.transform.baseVal.consolidate()!.matrix.a)
  const depart = await echelle()
  await page.getByRole('button', { name: 'Zoomer', exact: true }).click()
  await expect.poll(echelle).toBeGreaterThan(depart * 1.6)
  const moins = page.getByRole('button', { name: 'Dézoomer' })
  while (await moins.isEnabled()) {
    await moins.click()
    await page.waitForTimeout(400)
  }
  // Jamais jusqu'au monde entier.
  expect(await echelle()).toBeLessThan(depart)
  expect(await echelle()).toBeGreaterThan(0.05)
  // Chaque pointe touche encore son pays.
  const loin = await page.locator('.carte--choix').evaluate((carte) => {
    const pays = [...carte.querySelectorAll('.propose')].map((p) => p.getBoundingClientRect())
    return [...carte.querySelectorAll<HTMLElement>('.lettre')].filter((l, i) => {
      const { x, y } = carte.getBoundingClientRect()
      const [px, py] = [x + parseFloat(l.style.left), y + parseFloat(l.style.top)]
      const p = pays[i]!
      return px < p.left - 3 || px > p.right + 3 || py < p.top - 3 || py > p.bottom + 3
    }).length
  })
  expect(loin).toBe(0)
  await page.keyboard.press('+')
  await page.waitForTimeout(400)
  await page.keyboard.press('+')
  await page.waitForTimeout(400)
  const { choix, cible } = await lireQuestion(page)
  await page.keyboard.press(String(choix.findIndex((c) => c.code === cible.code) + 1))
  await expect(page.locator('.bravo')).toBeVisible()
})

test('Découverte apporte du nouveau, Consolidation seulement ce qu’on a déjà vu', async ({ page }) => {
  test.slow()
  const vus = ['FR', 'ES', 'IT', 'DE', 'PT', 'BE'].map((c) => `drapeau:${c}`)
  await reprendre(page, { 1: vus })
  const consolidation = page.getByRole('button', { name: /^Consolidation/ })
  await expect(consolidation).toContainText('6')
  await consolidation.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('6 pays à réviser aujourd’hui')
  // Le défi du jour est seulement en Découverte.
  await expect(page.locator('.defi')).toHaveCount(0)
  // Rien à y revoir : la zone attend d'être découverte.
  await expect(page.locator('.zone', { hasText: 'Océanie' })).toBeDisabled()
  await page.getByRole('button', { name: /^Réviser/ }).click()
  expect(new Set((await finir(page)).map((q) => q.question.cle))).toEqual(new Set(vus))

  // Tout est à jour : plus rien à lancer en Consolidation, on repasse en Découverte.
  await expect(page.locator('.fin .actions .bouton')).toHaveCount(1)
  await page.getByRole('button', { name: 'Accueil' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rien à réviser aujourd’hui')
  await expect(page.locator('.appel .bouton')).toBeDisabled()
  await page.getByRole('button', { name: 'Découverte', exact: true }).click()
  await page.getByRole('button', { name: /^Jouer/ }).click()
  const cles = new Set((await finir(page)).map((q) => q.question.cle))
  expect([...cles].filter((cle) => !vus.includes(cle))).toHaveLength(5)
})
