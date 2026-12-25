/**
 * Vérifie toutes les données du jeu et affiche les écarts avec les sources.
 *
 *   npm run donnees
 *
 * S'arrête en erreur si une donnée manque, est en double, ou diffère d'une
 * source sans que la raison soit écrite dans `donnees/ecarts.ts`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { FAMILLES, JUMEAUX } from '../../donnees/drapeaux-proches.ts'
import { ECARTS, FICHES } from '../../donnees/ecarts.ts'
import { deArticle, PAYS } from '../../donnees/pays.ts'
import { continentDe, EXCLUS_PAR_JEU, TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import CODES from '../../src/carte/codes.ts'

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const lire = <T>(chemin: string) => JSON.parse(readFileSync(resolve(RACINE, 'donnees', chemin), 'utf8')) as T

const ARTICLES = ['le', 'la', 'l’', 'les', ''] as const

const norme = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')

export interface Rapport {
  erreurs: string[]
  /** Différences expliquées dans `donnees/ecarts.ts`. */
  ecarts: string[]
}

export function verifier(): Rapport {
  const erreurs: string[] = []
  const ecarts: string[] = []
  const utilises = new Set<string>()
  const ecart = (type: keyof typeof ECARTS, code: string, detail: string) => {
    const raison = ECARTS[type][code]
    if (raison) {
      utilises.add(`${type}/${code}`)
      ecarts.push(`${detail} — ${raison}`)
    } else erreurs.push(`Écart sans raison (${type}) : ${detail}`)
  }

  // 1. Le bon nombre de pays, sans doublon ni oubli.
  const codes = PAYS.map((p) => p.code)
  for (const c of codes) if (codes.indexOf(c) !== codes.lastIndexOf(c)) erreurs.push(`${c} est en double`)
  for (const c of TOUS_LES_PAYS) if (!codes.includes(c)) erreurs.push(`${c} manque dans pays.json`)
  for (const c of codes) if (!TOUS_LES_PAYS.includes(c)) erreurs.push(`${c} n'est pas dans perimetre.ts`)

  // 2. Rien ne manque à un pays.
  const carte = lire<Topology>('carte-monde.json')
  const dessines = new Set((carte.objects.pays as GeometryCollection).geometries.map((g) => (g.properties as { a3: string }).a3))
  for (const p of PAYS) {
    if (!p.nom.trim()) erreurs.push(`${p.code} n'a pas de nom`)
    if (!continentDe(p.code)) erreurs.push(`${p.nom} n'a pas de continent`)
    if (!existsSync(resolve(RACINE, 'public/drapeaux', `${p.code.toLowerCase()}.webp`))) erreurs.push(`${p.nom} n'a pas de drapeau`)
    if (!dessines.has(CODES[p.code] ?? '')) erreurs.push(`${p.nom} n'est pas sur la carte`)
    const exclu = p.code in (EXCLUS_PAR_JEU.capitale ?? {})
    if (exclu === p.capitales.length > 0) erreurs.push(`${p.nom} : ${exclu ? 'capitale à retirer (exclu du jeu)' : 'capitale manquante'}`)
  }

  // 3. Aucun nom ambigu : une écriture ne désigne qu'un pays, et qu'une capitale.
  const uniques = (nature: string, entrees: [string, string][]) => {
    const vus = new Map<string, string>()
    for (const [ecriture, proprietaire] of entrees) {
      const deja = vus.get(norme(ecriture))
      if (deja && deja !== proprietaire) erreurs.push(`${nature} « ${ecriture} » désigne à la fois ${deja} et ${proprietaire}`)
      vus.set(norme(ecriture), proprietaire)
    }
  }
  uniques('Le nom', PAYS.flatMap((p) => [p.nom, ...(p.variantes ?? [])].map((n): [string, string] => [n, p.nom])))
  uniques(
    'La ville',
    PAYS.flatMap((p) => [
      ...p.capitales.flatMap((c) => [c.nom, ...(c.variantes ?? []), ...(c.fautes ?? [])]).map((n): [string, string] => [n, p.nom]),
      ...[...(p.villes ?? []), ...Object.keys(p.refus ?? {}), ...Object.keys(p.neutres ?? {})].map((n): [string, string] => [n, `${p.nom} (pas la capitale)`]),
    ]),
  )

  // 4. Les groupes de drapeaux ne citent que des pays du jeu.
  for (const g of [...JUMEAUX, ...FAMILLES]) for (const c of g.codes) if (!codes.includes(c)) erreurs.push(`Drapeaux proches : code inconnu ${c}`)

  // 5. Noms : Insee et CLDR.
  const insee = new Map(lire<{ code: string; nom: string }[]>('sources/insee-pays-2026.json').map((p) => [p.code, p.nom]))
  const cldr = lire<{ pays: Record<string, { nom: string; court?: string; region: string }> }>('sources/cldr-fr.json').pays
  for (const p of PAYS) {
    const acceptes = [p.nom, ...(p.variantes ?? [])].map(norme)
    const autres = [
      ['Insee', insee.get(p.code)],
      ['CLDR', cldr[p.code]?.nom],
    ].filter(([, nom]) => !nom || !acceptes.includes(norme(nom)))
    if (autres.length) ecart('noms', p.code, `${p.nom} : ${autres.map(([s, n]) => `« ${n ?? 'absent'} » (${s})`).join(', ')}`)
    if (p.region !== cldr[p.code]?.region) erreurs.push(`${p.nom} : sous-région ${p.region}, CLDR dit ${cldr[p.code]?.region}`)
  }

  // 6. Capitales et articles : fiches du ministère des Affaires étrangères, puis Wikidata.
  const fiches = lire<{ url: string; capitales?: string[] }[]>('sources/ministere-capitales.json')
  const wikidata = lire<Record<string, { capitales: string[] }>>('sources/wikidata-capitales.json')
  for (const p of PAYS) {
    // L'adresse d'une fiche contient le nom et l'article : « presentation-de-la-cote-d-ivoire ».
    const page = (f: { url: string }) => f.url.split('/').at(-1)!
    const cibles = [p.nom, ...(p.variantes ?? [])].flatMap((nom) =>
      ARTICLES.map((article) => ({ article, cle: norme(`presentation ${deArticle({ nom, article })}`) })),
    )
    const imposee = FICHES[p.code]
    const fiche = fiches.find((f) => (imposee ? page(f) === imposee : cibles.some((c) => c.cle === norme(page(f)))))
    if (!fiche) ecart('fiches', p.code, `${p.nom} : aucune fiche du ministère trouvée`)
    else if (!imposee && !cibles.some((c) => c.article === p.article && c.cle === norme(page(fiche))))
      ecart('articles', p.code, `${p.nom} : article « ${p.article || 'aucun'} », le ministère écrit « ${page(fiche)} »`)
    if (!p.capitales.length) continue
    const texte = norme((fiche?.capitales ?? []).join(' '))
    const wiki = (wikidata[p.code]?.capitales ?? []).map(norme)
    for (const c of p.capitales) {
      const formes = [c.nom, ...(c.variantes ?? [])].map(norme)
      const chezMinistere = formes.some((f) => texte.includes(f))
      const chezWikidata = formes.some((f) => wiki.includes(f))
      const cite = (liste?: string[]) => (liste ?? []).join(' ; ').slice(0, 110) || 'rien'
      // La première capitale doit être dans les deux sources, les suivantes dans une au moins.
      if (c === p.capitales[0]) {
        if (fiche && !chezMinistere) ecart('capitales', p.code, `${c.nom} (${p.nom}), le ministère écrit « ${cite(fiche.capitales)} »`)
        if (!chezWikidata) ecart('wikidata', p.code, `${c.nom} (${p.nom}), Wikidata écrit « ${cite(wikidata[p.code]?.capitales)} »`)
      } else if (!chezMinistere && !chezWikidata) ecart('capitales', p.code, `${c.nom} (${p.nom}), le ministère écrit « ${cite(fiche?.capitales)} »`)
    }
  }

  // 7. Une raison devenue inutile doit être retirée.
  for (const [type, liste] of Object.entries(ECARTS)) for (const code of Object.keys(liste)) if (!utilises.has(`${type}/${code}`)) erreurs.push(`Raison devenue inutile dans ecarts.ts : ${type}/${code}`)

  return { erreurs, ecarts }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { erreurs, ecarts } = verifier()
  console.log(`${PAYS.length} pays vérifiés, ${ecarts.length} écarts expliqués avec les sources`)
  for (const e of ecarts) console.log(`  · ${e}`)
  for (const e of erreurs) console.error(`  ✗ ${e}`)
  console.log(erreurs.length ? `${erreurs.length} erreur(s)` : 'Aucune erreur')
  process.exitCode = erreurs.length ? 1 : 0
}
