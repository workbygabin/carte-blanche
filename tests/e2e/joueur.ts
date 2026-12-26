/** Un joueur automatique : il lit la question que le site a enregistrée, et y répond comme un doigt ou une souris. */
import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { continentDe } from '../../donnees/perimetre.ts'
import { lieuDe, LIEUX, typeDeLieu } from '../../donnees/lieux.ts'
import { formesDeFrance } from '../../src/carte/formes-de-france.ts'
import { sceneDeFrance } from '../../src/carte/france.ts'
import { formesDesMers } from '../../src/carte/formes-des-mers.ts'
import { sceneDesMers } from '../../src/carte/mers.ts'
import { lireFond } from '../../src/carte/lire.ts'
import { sceneDeZone } from '../../src/carte/scene.ts'
import { enFrance, estTypeDeLieu, type Terrain, type Zone, ZONES } from '../../src/carte/zones.ts'
import { SITE } from '../../src/config/site.ts'
import { graineDe } from '../../src/jeux/defi.ts'
import { type Enonce, enonceDe } from '../../src/jeux/enonces.ts'
import type { Question } from '../../src/moteur/composer.ts'
import type { Partie } from '../../src/moteur/journal.ts'
import type { Seance } from '../../src/moteur/seance.ts'
import { versFichier } from '../../src/stockage/fichier.ts'

const lireCarte = (nom: string) => JSON.parse(readFileSync(new URL(`../../donnees/${nom}.json`, import.meta.url), 'utf8'))
const fond = lireFond(lireCarte('carte-monde'))
const france = formesDeFrance(lireCarte('carte-france'))
const mers = formesDesMers(lireCarte('carte-mers'))
const sceneDe = (terrain: Terrain, largeur: number, hauteur: number) =>
  enFrance(terrain) ? sceneDeFrance(france, terrain, largeur, hauteur) : terrain === 'mers' ? sceneDesMers(fond, mers, largeur, hauteur) : sceneDeZone(fond, terrain, largeur, hauteur)

/** Tout ce que le site a enregistré sur l'appareil. Les parties vont de la plus ancienne à la plus récente. */
export const lireSauvegarde = (page: Page): Promise<{ seances: Seance[]; parties: Partie[] }> =>
  page.evaluate(async (nom) => {
    const base = await new Promise<IDBDatabase>((resoudre, rejeter) => {
      const demande = indexedDB.open(nom)
      demande.onsuccess = () => resoudre(demande.result)
      demande.onerror = () => rejeter(demande.error)
    })
    const lire = (table: string) =>
      new Promise<unknown[]>((resoudre) => {
        const demande = base.transaction(table).objectStore(table).getAll()
        demande.onsuccess = () => resoudre(demande.result)
      })
    const [seances, parties] = await Promise.all([lire('seances'), lire('parties')])
    base.close()
    return { seances, parties: (parties as Partie[]).sort((a, b) => a.debut - b.debut) } as { seances: Seance[]; parties: Partie[] }
  }, SITE.cleDeStockage)

/** Remplace les questions de la partie en cours, pour arriver tout de suite à celles qu'on veut essayer. */
export async function poser(page: Page, cles: readonly string[], guidee: boolean | readonly boolean[] = false, role?: Question['role']): Promise<void> {
  const questions = cles.map((cle, i): Question => {
    const choix = typeof guidee === 'boolean' ? guidee : guidee[i]!
    return { cle, guidee: choix, role: role ?? (choix ? 'nouveau' : 'encours') }
  })
  await page.evaluate(
    async ([nom, questions]) => {
      const base = await new Promise<IDBDatabase>((resoudre) => {
        const demande = indexedDB.open(nom)
        demande.onsuccess = () => resoudre(demande.result)
      })
      const table = base.transaction('seances', 'readwrite').objectStore('seances')
      const faire = <T,>(demande: IDBRequest<T>) => new Promise<T>((resoudre) => (demande.onsuccess = () => resoudre(demande.result)))
      const [cle] = await faire(table.getAllKeys())
      const seance = (await faire(table.get(cle!))) as Seance
      await faire(table.put({ ...seance, questions }, cle))
      base.close()
    },
    [SITE.cleDeStockage, questions] as const,
  )
  await page.reload()
}

/** La question affichée, sa bonne réponse, et la zone de la carte. */
export async function lireQuestion(page: Page): Promise<Enonce & { zone: Terrain }> {
  // L'écran change tout de suite, l'enregistrement suit : on attend qu'ils soient au même point.
  let seance: Seance | undefined
  await expect
    .poll(async () => {
      seance = (await lireSauvegarde(page)).seances[0]
      const affichee = await page.locator('.barre [aria-label*=" sur "]').getAttribute('aria-label')
      return seance && affichee === `${seance.partie.reponses.length} sur ${seance.questions.length}`
    })
    .toBe(true)
  const { reponses, filtre } = seance!.partie
  const enonce = enonceDe(seance!.questions[reponses.length]!, graineDe(seance!.partie))
  if (lieuDe(enonce.cible.code)) return { ...enonce, zone: typeDeLieu(enonce.cible.code) }
  return { ...enonce, zone: filtre && filtre in ZONES ? (filtre as Zone) : (continentDe(enonce.cible.code) ?? 'monde') }
}

export const toucher = async (page: Page, x: number, y: number) =>
  // Le Safari de test ne remplit pas `maxTouchPoints`.
  (await page.evaluate(() => 'ontouchstart' in window)) ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)

/** Attend la fin du zoom : d3 range l'animation en cours dans `__transition`. */
const attendreLaCarte = (page: Page) => page.waitForFunction(() => !('__transition' in document.querySelector('.carte--jouable svg')!))

/** Où se trouve un lieu à l'écran, avec le zoom du moment. `code` : à deux lettres pour un pays, à trois pour un territoire. */
export async function situerALEcran(page: Page, code: string, zone: Terrain): Promise<[number, number]> {
  await page.locator('.plan path').first().waitFor()
  await attendreLaCarte(page)
  const { x, y, largeur, hauteur, vue } = await page.locator('.carte--jouable').evaluate((carte) => {
    const { x, y } = carte.getBoundingClientRect()
    const matrice = carte.querySelector<SVGGElement>('.plan')!.transform.baseVal.consolidate()?.matrix
    return { x, y, largeur: carte.clientWidth, hauteur: carte.clientHeight, vue: { k: matrice?.a ?? 1, x: matrice?.e ?? 0, y: matrice?.f ?? 0 } }
  })
  const lieu = sceneDe(zone, largeur, hauteur).lieux.find((l) => l.code === code || l.a3 === code)
  if (!lieu) throw new Error(`${code} n'est pas sur la carte`)
  // Un territoire n'a pas de repère : on vise le milieu de son tracé.
  const milieu = () => page.locator(`.plan path[d="${lieu.trace}"]`).evaluate((trace: SVGPathElement) => {
    const { x, y, width, height } = trace.getBBox()
    return [x + width / 2, y + height / 2] as const
  })
  const [px, py] = lieu.points[0] ?? (await milieu())
  return [x + px * vue.k + vue.x, y + py * vue.k + vue.y]
}

/**
 * Touche un lieu sur la carte muette, autant de fois qu'il faut pour le choisir.
 * `ecart` : de combien de pixels le doigt tombe à côté. Renvoie le nombre de touchers.
 */
export async function montrerPays(page: Page, code: string, zone: Terrain, ecart: [number, number] = [0, 0]): Promise<number> {
  await page.locator('.plan path').first().waitFor()
  // Le site ignore les touchers trop rapprochés.
  await page.waitForTimeout(350)
  const plan = page.locator('.plan')
  for (let touchers = 1; touchers <= 6; touchers++) {
    const [x, y] = await situerALEcran(page, code, zone)
    const avant = await plan.getAttribute('transform')
    await toucher(page, x + ecart[0], y + ecart[1])
    // Soit le lieu est choisi, soit la carte zoome.
    await page.waitForFunction((avant) => {
      const plan = document.querySelector('.plan')!
      return plan.querySelector('.choisi') || plan.getAttribute('transform') !== avant
    }, avant)
    await attendreLaCarte(page)
    if (await plan.locator('.choisi').count()) return touchers
  }
  throw new Error(`${code} reste impossible à toucher`)
}

/** Répond à la question affichée. `juste` : faux pour se tromper volontairement. */
export async function repondre(page: Page, juste = true): Promise<Enonce & { zone: Terrain }> {
  await page.locator('.question').waitFor()
  const question = await lireQuestion(page)
  const { forme, choix, cible, cherche, zone } = question
  // Le site ignore les touchers trop rapprochés.
  await page.waitForTimeout(350)
  if (forme === 'ecrit') {
    const champ = page.getByRole('textbox')
    await champ.fill(!juste ? 'zzzzzzzzzz' : cherche === 'capitale' ? cible.capitales![0]!.nom : cible.nom)
    await champ.press('Enter')
  } else if (forme === 'carteMuette') {
    const [autre, encore] = estTypeDeLieu(zone) ? LIEUX[zone].slice(0, 2).map((l) => l.code) : ['DZ', 'EG']
    const code = juste ? cible.code : cible.code === autre ? encore! : autre!
    await montrerPays(page, code, zone)
    await page.getByRole('button', { name: 'Valider' }).click()
  } else {
    const rang = choix.findIndex((c) => (c.code === cible.code) === juste)
    await page.locator(forme === 'carte4' ? '.lettre' : '.reponse').nth(rang).click()
  }
  return question
}

/** Passe à la suite, que le site attende un toucher ou enchaîne tout seul. */
export async function continuer(page: Page): Promise<void> {
  const { seances } = await lireSauvegarde(page)
  const faites = seances[0]?.partie.reponses.length
  const bouton = page.getByRole('button', { name: 'Continuer' })
  if (await bouton.isVisible()) {
    await page.waitForTimeout(350)
    await bouton.click()
  }
  if (faites === undefined) await page.waitForURL(/#\/fin\//)
  else await page.waitForFunction((n) => document.querySelectorAll('.question').length === 1 && !document.querySelector('.bravo') && n >= 0, faites)
}

/** Les écrans de la première visite, un par un. Sur téléphone, il y en a un de plus : l'icône sur l'écran d'accueil. */
export async function jusquAuPseudo(page: Page, surEcran: () => Promise<void> = async () => {}): Promise<void> {
  const ecran = page.locator('.bienvenue')
  for (;;) {
    const classe = (await ecran.getAttribute('class'))!
    await surEcran()
    if (classe.includes('--pseudo')) return
    // Le premier bouton fait avancer : « Continuer », puis « Jouer sans compte ».
    await ecran.locator('.corps .bouton').first().click()
    await expect(ecran).not.toHaveClass(classe)
  }
}

/** Ouvre le site pour la première fois et crée un joueur. */
export async function commencer(page: Page, pseudo = 'Testeur'): Promise<void> {
  await page.goto('./')
  await jusquAuPseudo(page)
  await page.getByLabel('Choisis un pseudo').fill(pseudo)
  await page.getByRole('button', { name: 'C’est parti' }).click()
}

/** Ouvre une copie dans la page des joueurs. */
export const ouvrirCopie = (page: Page, contenu: string) =>
  page.getByLabel('Fichier de sauvegarde').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer: Buffer.from(contenu) })

/** Ouvre le site pour un joueur qui a déjà répondu juste, par écrit : « il y a 3 jours, à ces questions ». */
export async function reprendre(page: Page, passe: Record<number, readonly string[]>): Promise<void> {
  const parties = Object.entries(passe).map(([jours, cles]): Partie => {
    const debut = Date.now() - Number(jours) * 86_400_000
    const reponses = cles.map((cle) => ({ cle, forme: 'ecrit' as const, resultat: 'juste' as const, heure: debut }))
    return { id: `il-y-a-${jours}`, joueur: 'zoe', type: 'normale', jeu: 'drapeau', filtre: 'monde', debut, close: true, reponses, v: 1 }
  })
  await page.goto('./#/parametres')
  await ouvrirCopie(page, versFichier({ profils: [{ id: 'zoe', pseudo: 'Zoé', cree: Math.min(...parties.map((p) => p.debut)), v: 1 }], parties }))
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await page.goto('./#/')
  await page.locator('.accueil').waitFor()
}

/** Joue jusqu'à l'écran de fin, sans se tromper. Renvoie les questions posées. */
export async function finir(page: Page): Promise<Enonce[]> {
  const posees: Enonce[] = []
  while (!page.url().includes('#/fin/')) {
    posees.push(await repondre(page))
    await continuer(page)
  }
  return posees
}

/** Choisit un jeu puis une zone sur l'accueil : les deux clics qui lancent une partie. */
export async function lancer(page: Page, jeu: string, zone: string): Promise<void> {
  await page.getByRole('button', { name: jeu, exact: true }).click()
  await page.locator('.zone', { has: page.getByText(zone, { exact: true }) }).click()
  await page.locator('.question').waitFor()
}
