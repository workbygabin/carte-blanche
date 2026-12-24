/**
 * Récupère les 195 drapeaux dans `public/drapeaux/`.
 *
 *   node scripts/donnees/recuperer-drapeaux.ts
 *
 * Source : country-flags, figé à un commit précis, pour ses vraies proportions.
 * Onze fichiers y sont périmés ou inexacts : ils viennent de Wikimedia Commons.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { optimize } from 'svgo'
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

rmSync(SORTIE, { recursive: true, force: true })
mkdirSync(SORTIE, { recursive: true })
let avant = 0
let apres = 0
for (const code of TOUS_LES_PAYS) {
  const source = await original(code)
  const { data } = optimize(source, {
    multipass: true,
    floatPrecision: 3,
    plugins: [
      // `viewBox` et les dimensions donnent les vraies proportions : on les garde.
      { name: 'preset-default', params: { overrides: { cleanupIds: { minify: true } } } },
      { name: 'prefixIds', params: { prefix: code.toLowerCase() } },
    ],
  })
  avant += source.length
  apres += data.length
  writeFileSync(resolve(SORTIE, `${code.toLowerCase()}.svg`), data)
}
console.log(`${readdirSync(SORTIE).length} drapeaux : ${(avant / 1024).toFixed(0)} Ko → ${(apres / 1024).toFixed(0)} Ko`)
