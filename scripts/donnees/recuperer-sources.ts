/**
 * Récupère les sources qui servent à contrôler `donnees/pays.json`, et n'en garde
 * que l'utile dans `donnees/sources/`. À relancer une fois par an environ : le
 * diff Git montre alors ce qui a changé dans le monde.
 *
 *   node scripts/donnees/recuperer-sources.ts [ministere] [wikidata] [insee] [cldr] [consultations]
 *
 * Les pages complètes restent dans `.cache/`, hors du repo. Les requêtes sont
 * lentes et espacées, pour ne gêner aucun site.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const CACHE = resolve(RACINE, '.cache/sources')
const SORTIE = resolve(RACINE, 'donnees/sources')
const AGENT = 'geo-quiz-data-check/0.1'

export const VERSIONS = {
  cldr: '49.1.0',
  insee: 'https://www.insee.fr/fr/statistiques/fichier/8740222/v_pays_territoire_2026.csv',
  ministere: 'https://www.diplomatie.gouv.fr/sitemap.xml',
} as const

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

async function telecharger(url: string, essais = 5): Promise<string> {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(30_000) })
      if (r.ok) return await r.text()
      if (r.status === 404 || i >= essais) throw new Error(`${r.status} pour ${url}`)
      const attente = Number(r.headers.get('retry-after')) || 4 * 2 ** i
      await pause(attente * 1000)
    } catch (e) {
      if (i >= essais || String(e).includes('404')) throw e
      await pause(3000 * i)
    }
  }
}

/** Lit la page dans le cache, ou la télécharge après une pause. */
async function page(nom: string, url: string, delai = 900): Promise<string> {
  const fichier = resolve(CACHE, nom)
  if (existsSync(fichier)) return readFileSync(fichier, 'utf8')
  await pause(delai)
  const texte = await telecharger(url)
  mkdirSync(dirname(fichier), { recursive: true })
  writeFileSync(fichier, texte)
  return texte
}

function ecrire(nom: string, contenu: unknown) {
  mkdirSync(SORTIE, { recursive: true })
  writeFileSync(resolve(SORTIE, nom), `${JSON.stringify(contenu, null, 1)}\n`)
  console.log(`→ donnees/sources/${nom}`)
}

const texteDe = (html: string) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d|tr)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&#039;|&rsquo;|&#8217;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/&eacute;/g, 'é')
    .replace(/[ \t]+/g, ' ')

/** Fiches « Information par pays » du ministère : nom, article et capitale. */
async function ministere() {
  const plan = await page('ministere/plan.xml', VERSIONS.ministere)
  const adresses: string[] = []
  for (const [, sous] of plan.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const numero = sous!.split('page=')[1] ?? '1'
    const xml = await page(`ministere/plan-${numero}.xml`, sous!.replace(/&amp;/g, '&'))
    for (const [, u] of xml.matchAll(/<loc>([^<]+)<\/loc>/g))
      if (/\/fr\/information-par-pays\/[^/]+(?:\/[^/]+)*\/presentation-[^/]+$/.test(u!)) adresses.push(u!)
  }
  console.log(`${adresses.length} fiches de présentation trouvées`)
  const fiches = []
  for (const url of adresses.sort()) {
    const cle = url.split('/information-par-pays/')[1]!.replaceAll('/', '__')
    try {
      const html = await page(`ministere/fiches/${cle}.html`, url)
      const titre = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? ''
      const texte = texteDe(html)
      // « Capitales : » au pluriel est suivi d'une ligne par ville.
      const capitales = [
        ...texte.matchAll(/^\s*(Capitales?[^:\n]{0,60})\s*:\s*([^\n]+(?:\n\s*(?!Villes?|Langues?|Superficie)[^\n:]+ : capitale[^\n]*)*)/gim),
      ].map((m) => `${m[1]!.trim()} : ${m[2]!.replace(/\s*\n\s*/g, ' ; ').trim()}`)
      const maj = texte.match(/mise à jour(?: le)?\s*:?\s*(\d{1,2}(?:er)? \p{L}+ \d{4})/u)?.[1] ?? null
      fiches.push({ url, titre: texteDe(titre).trim(), capitales, maj })
    } catch (e) {
      fiches.push({ url, erreur: String(e) })
    }
    if (fiches.length % 25 === 0) console.log(`  ${fiches.length} / ${adresses.length}`)
  }
  ecrire('ministere-capitales.json', fiches)
}

/** Capitales selon Wikidata (CC0) : une alerte, jamais une vérité. */
async function wikidata() {
  const requete = `SELECT ?code ?pays ?capitale ?rang WHERE {
    ?p wdt:P297 ?code . ?p p:P36 ?d . ?d ps:P36 ?c ; wikibase:rank ?rang .
    FILTER(?rang != wikibase:DeprecatedRank) FILTER NOT EXISTS { ?d pq:P582 ?fin }
    ?p rdfs:label ?pays . FILTER(LANG(?pays) = "fr") ?c rdfs:label ?capitale . FILTER(LANG(?capitale) = "fr") }`
  const brut = await page(
    'wikidata-capitales.json',
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(requete)}`,
  )
  const lignes = JSON.parse(brut).results.bindings as Record<string, { value: string }>[]
  const parCode: Record<string, { pays: string; capitales: string[] }> = {}
  for (const l of lignes) {
    const e = (parCode[l.code!.value] ??= { pays: l.pays!.value, capitales: [] })
    const nom = l.capitale!.value + (l.rang!.value.endsWith('PreferredRank') ? ' *' : '')
    if (!e.capitales.includes(nom)) e.capitales.push(nom)
  }
  ecrire('wikidata-capitales.json', Object.fromEntries(Object.entries(parCode).sort()))
}

/** Liste des pays de l'INSEE : noms courts, noms longs et codes. */
async function insee() {
  const csv = await page('insee-pays-2026.csv', VERSIONS.insee)
  const [entete, ...lignes] = csv
    .trim()
    .split('\n')
    // Le code de la Namibie (NA) est écrit sans guillemets dans ce fichier.
    .map((l) => [...l.trim().matchAll(/"([^"]*)"|([^",]+)/g)].map((m) => m[1] ?? m[2] ?? ''))
  const pays = lignes
    .map((l) => Object.fromEntries(entete!.map((c, i) => [c, l[i] ?? ''])))
    // ACTUAL vaut 1 pour un pays actuel ; les autres lignes sont des territoires rattachés.
    .filter((l) => l.CODEISO2 && l.ACTUAL === '1')
    .map((l) => ({ code: l.CODEISO2, a3: l.CODEISO3, cog: l.COG, actuel: l.ACTUAL, nom: l.LIBCOG, long: l.LIBENR }))
    .sort((a, b) => a.code!.localeCompare(b.code!))
  ecrire('insee-pays-2026.json', pays)
}

/** Noms français et régions du monde selon Unicode CLDR. */
async function cldr() {
  const base = 'https://cdn.jsdelivr.net/npm'
  const v = VERSIONS.cldr
  const noms = JSON.parse(await page('cldr-fr-territoires.json', `${base}/cldr-localenames-full@${v}/main/fr/territories.json`))
  const regions = JSON.parse(await page('cldr-regions.json', `${base}/cldr-core@${v}/supplemental/territoryContainment.json`))
  const contenu = regions.supplemental.territoryContainment as Record<string, { _contains: string[] }>
  const territoires = noms.main.fr.localeDisplayNames.territories as Record<string, string>
  const pays: Record<string, { nom: string; court?: string; region: string }> = {}
  for (const [region, { _contains }] of Object.entries(contenu)) {
    if (!/^\d{3}$/.test(region) || ['001', '002', '009', '019', '142', '150', '003', '419', '202'].includes(region)) continue
    for (const code of _contains)
      if (/^[A-Z]{2}$/.test(code)) {
        const court = territoires[`${code}-alt-short`]
        pays[code] = { nom: territoires[code]!, ...(court ? { court } : {}), region }
      }
  }
  ecrire('cldr-fr.json', { version: v, pays: Object.fromEntries(Object.entries(pays).sort()) })
}

/**
 * Consultations quotidiennes (médiane sur 60 jours) des articles de Wikipédia en
 * français : un indice de notoriété, qui sert à présenter les pays du plus connu au moins connu.
 */
async function consultations() {
  const requete = `SELECT ?code ?titre WHERE { ?p wdt:P297 ?code . ?a schema:about ?p ;
    schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?titre }`
  const brut = await page(
    'wikidata-titres.json',
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(requete)}`,
  )
  const titres = new Map<string, string>()
  for (const l of JSON.parse(brut).results.bindings as Record<string, { value: string }>[])
    if (TOUS_LES_PAYS.includes(l.code!.value) && !titres.has(l.code!.value)) titres.set(l.code!.value, l.titre!.value)
  // Wikidata renvoie vers le Danemark sans le Groenland ni les Féroé, un article peu lu.
  titres.set('DK', 'Danemark')

  const total = new Map<string, number>()
  const codes = TOUS_LES_PAYS.filter((c) => titres.has(c))
  for (let i = 0; i < codes.length; i += 20) {
    const lot = codes.slice(i, i + 20)
    let suite = ''
    for (let tour = 0; tour < 20; tour++) {
      const adresse =
        'https://fr.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=pageviews&pvipdays=60&titles=' +
        encodeURIComponent(lot.map((c) => titres.get(c)).join('|')) +
        suite
      const r = JSON.parse(await page(`consultations/lot-${i}-${tour}.json`, adresse, 1500))
      for (const p of r.query?.pages ?? []) {
        const code = lot.find((c) => titres.get(c) === p.title)
        const vues = Object.values((p.pageviews ?? {}) as Record<string, number | null>)
        // La médiane efface les pics d'un ou deux jours, dus à l'actualité ou à des robots.
        const triees = vues.map((v) => v ?? 0).sort((a, b) => a - b)
        if (code && vues.length) total.set(code, triees[Math.floor(triees.length / 2)]!)
      }
      if (!r.continue?.pvipcontinue) break
      suite = `&pvipcontinue=${encodeURIComponent(r.continue.pvipcontinue)}&continue=${encodeURIComponent(r.continue.continue)}`
    }
  }
  ecrire(
    'consultations.json',
    Object.fromEntries([...total].sort((a, b) => b[1] - a[1]).map(([c, v]) => [c, { titre: titres.get(c), vues: v }])),
  )
  console.log(`${total.size} pays ; sans donnée : ${TOUS_LES_PAYS.filter((c) => !total.has(c)).join(' ') || 'aucun'}`)
}

const etapes = { insee, cldr, wikidata, ministere, consultations } as const
const voulues = process.argv.slice(2)
for (const [nom, etape] of Object.entries(etapes)) if (voulues.length === 0 || voulues.includes(nom)) await etape()
