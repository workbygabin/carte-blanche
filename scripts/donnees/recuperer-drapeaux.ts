/**
 * Récupère les 195 drapeaux dans `public/drapeaux/`.
 *
 *   node scripts/donnees/recuperer-drapeaux.ts
 *
 * Source : country-flags, figé à un commit précis, pour ses vraies proportions.
 * Douze fichiers y sont périmés ou inexacts : ils viennent de Wikimedia Commons.
 *
 * Le site montre des images, pas les dessins d'origine : sur iPhone, Safari laisse voir de fins traits
 * là où deux formes d'un dessin se touchent (la croix de la Norvège, par exemple).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const CACHE = resolve(RACINE, '.cache/sources/drapeaux')
const SORTIE = resolve(RACINE, 'public/drapeaux')
const AGENT = 'geo-quiz-data-check/0.1'

const COMMIT = 'c09927e63705529bbf59ca6684cd9b23225dddad'
const BASE = `https://raw.githubusercontent.com/hampusborgos/country-flags/${COMMIT}/svg/`
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/'

/** Fichiers remplacés, et pourquoi. */
export const REMPLACEMENTS: Record<string, { chemin: string; raison: string }> = {
  KG: { chemin: 'c/c7/Flag_of_Kyrgyzstan.svg', raison: 'rayons droits depuis décembre 2023' },
  SS: { chemin: '7/7a/Flag_of_South_Sudan.svg', raison: 'triangle bleu ciel et étoile droite, version normalisée en 2023' },
  KP: { chemin: '4/4d/Flag_of_North_Korea_%282026%E2%80%93present%29.svg', raison: 'nouvelles proportions rendues publiques en novembre 2026' },
  VA: { chemin: 'b/b3/Flag_of_Vatican_City_%282023%E2%80%93present%29.svg', raison: 'emblème redessiné en 2023' },
  PE: { chemin: 'c/cf/Flag_of_Peru.svg', raison: 'drapeau national, sans les armoiries réservées à l’État' },
  CR: { chemin: 'f/f2/Flag_of_Costa_Rica.svg', raison: 'drapeau national, sans les armoiries réservées à l’État' },
  CV: { chemin: '7/7a/Flag_of_Cape_Verde_%283-2%29.svg', raison: 'proportions 2:3 du guide graphique du gouvernement' },
  OM: { chemin: 'd/dd/Flag_of_Oman.svg', raison: 'proportions 4:7 fixées par décret en 2004' },
  AT: { chemin: '4/41/Flag_of_Austria.svg', raison: 'nuance de rouge officielle' },
  KM: { chemin: '9/94/Flag_of_the_Comoros.svg', raison: 'nuances actuelles' },
  FR: { chemin: 'c/c3/Flag_of_France.svg', raison: 'nuances actuelles' },
  PA: { chemin: 'a/ab/Flag_of_Panama.svg', raison: 'nuances officielles' },
}

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

async function original(code: string): Promise<string> {
  const remplacement = REMPLACEMENTS[code]
  const fichier = resolve(CACHE, `${code.toLowerCase()}${remplacement ? '-commons' : ''}.svg`)
  if (existsSync(fichier)) return readFileSync(fichier, 'utf8')
  const url = remplacement ? COMMONS + remplacement.chemin : `${BASE}${code.toLowerCase()}.svg`
  for (let essai = 1; ; essai++) {
    await pause(remplacement ? 1500 : 60)
    const r = await fetch(url, { headers: { 'User-Agent': AGENT } })
    if (r.ok) {
      const svg = await r.text()
      mkdirSync(CACHE, { recursive: true })
      writeFileSync(fichier, svg)
      return svg
    }
    if (essai >= 5) throw new Error(`${r.status} pour ${url}`)
    await pause(5000 * essai)
  }
}

/** Le plus grand drapeau affiché fait 361 × 230 points, sur des écrans qui en montrent trois fois plus. */
const LARGEUR_MAX = 1080
const HAUTEUR_MAX = 690

const navigateur = await chromium.launch(process.env.CI ? {} : { channel: 'chrome-canary' })
const page = await navigateur.newPage()

/** Dessine le drapeau trois fois trop grand, puis le réduit : les bords sont lisses et sans trait. */
const enImage = (svg: string) =>
  page.evaluate(
    async ({ svg, largeurMax, hauteurMax }) => {
      const racine = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement as unknown as SVGSVGElement
      if (!racine.hasAttribute('viewBox')) racine.setAttribute('viewBox', `0 0 ${racine.width.baseVal.value} ${racine.height.baseVal.value}`)
      const { width, height } = racine.viewBox.baseVal
      const echelle = Math.min(largeurMax / width, hauteurMax / height)
      const [l, h] = [Math.round(width * echelle), Math.round(height * echelle)]
      racine.setAttribute('width', `${l * 3}`)
      racine.setAttribute('height', `${h * 3}`)
      racine.setAttribute('preserveAspectRatio', 'none')
      const image = new Image()
      image.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(racine)], { type: 'image/svg+xml' }))
      await image.decode()
      const toile = (largeur: number, hauteur: number, source: CanvasImageSource) => {
        const canvas = Object.assign(document.createElement('canvas'), { width: largeur, height: hauteur })
        const crayon = canvas.getContext('2d')!
        crayon.imageSmoothingQuality = 'high'
        crayon.drawImage(source, 0, 0, largeur, hauteur)
        return canvas
      }
      const drapeau = toile(l, h, toile(l * 3, h * 3, image))
      // Qualité 1 : sans perte. Les armoiries détaillées y pèsent trop lourd pour un téléphone.
      const fidele = drapeau.toDataURL('image/webp', 1)
      return fidele.length < 60_000 ? fidele : drapeau.toDataURL('image/webp', 0.92)
    },
    { svg, largeurMax: LARGEUR_MAX, hauteurMax: HAUTEUR_MAX },
  )

rmSync(SORTIE, { recursive: true, force: true })
mkdirSync(SORTIE, { recursive: true })
let poids = 0
for (const code of TOUS_LES_PAYS) {
  const image = Buffer.from((await enImage(await original(code))).split(',')[1]!, 'base64')
  poids += image.length
  writeFileSync(resolve(SORTIE, `${code.toLowerCase()}.webp`), image)
}
await navigateur.close()
console.log(`${readdirSync(SORTIE).length} drapeaux, ${(poids / 1024).toFixed(0)} Ko`)
