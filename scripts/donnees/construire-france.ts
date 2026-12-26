/**
 * Construit le jeu France : `donnees/carte-france.json` (les contours) et `donnees/france.json` (les lieux à placer).
 *
 *   node scripts/donnees/construire-france.ts
 *
 * Contours : ADMIN EXPRESS COG CARTO PE 2026, de l'IGN. Une région est la réunion de ses départements : ses limites
 * tombent donc pile sur les leurs. Noms, régions et populations : Insee, 2026.
 * Fleuves : BD Topage 2026 pour la métropole, BD Carthage 2015 pour la Guyane, du Sandre.
 * Massifs et pays voisins : Natural Earth. Les villes, massifs et fleuves retenus sont dans `donnees/lieux-choisis.ts`.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Feature, FeatureCollection, LineString, MultiLineString, Point, Position } from 'geojson'
import { geoContains, geoDistance, geoLength } from 'd3-geo'
import { deserialize } from 'flatgeobuf/geojson'
import polygonClipping, { type MultiPolygon as Surfaces } from 'polygon-clipping'
import { topology } from 'topojson-server'
import type { Topology } from 'topojson-specification'
import { FLEUVES, MASSIFS, VILLES } from '../../donnees/lieux-choisis.ts'
import type { LieuAPlacer } from '../../donnees/lieux.ts'
import { formesDeFrance } from '../../src/carte/formes-de-france.ts'
import { tracerFleuve } from './fleuve.ts'
import { alleger, arrondi, mesurer, multiple, RACINE, source, type Surface, surfaces } from './topologie.ts'

const IGN = 'https://data.geopf.fr/chunk/telechargement/download/ADMIN-EXPRESS-COG-CARTO-PE-PARTIEL/ADMIN-EXPRESS-COG-CARTO-PE_4-0__FLATGEOBUF_WGS84G_FRA_2026-01-01'
const INSEE = 'https://www.insee.fr/fr/statistiques/fichier/8740222'
const NATURAL_EARTH = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson'

const ecrire = (nom: string, texte: string) => writeFileSync(resolve(RACINE, 'donnees', nom), `${texte}\n`)

/* ----- 1. Les contours ----- */

/** Où l'on dessine des voisins : autour de la métropole, de la Guyane, et entre la Guadeloupe et la Martinique. */
const VOISINAGES: [ouest: number, sud: number, est: number, nord: number][] = [
  [-24, 34, 30, 60],
  [-56.5, 0.5, -50, 7],
  [-62.3, 13.6, -60.5, 17.3],
]

type Entite = Feature<Surface, Record<string, string>>
const departements: Entite[] = []
const octets = await source('ign-departement-2026.fgb', `${IGN}/departement.fgb`)
for await (const d of deserialize(new Uint8Array(octets))) departements.push(d as Entite)
departements.sort((a, b) => (a.properties.code_insee! < b.properties.code_insee! ? -1 : 1))

const pays = JSON.parse((await source('ne-10m-pays.geojson', `${NATURAL_EARTH}/ne_10m_admin_0_countries.geojson`)).toString()) as FeatureCollection<Surface, Record<string, string>>
const cadres = VOISINAGES.map(([o, s, e, n]) => [[[o, s], [e, s], [e, n], [o, n], [o, s]]]) as unknown as Surfaces
const voisins = pays.features
  .filter((p) => p.properties.ADM0_A3 !== 'FRA')
  .map((p) => ({ type: 'Feature' as const, properties: {}, geometry: multiple(polygonClipping.intersection(surfaces(p.geometry), cadres)) }))
  .filter((p) => p.geometry.coordinates.length > 0)

/** Un massif tracé à la main s'arrête à la côte. */
const terres = departements.filter((d) => d.properties.code_insee!.length === 2)
const reliefs = (JSON.parse((await source('ne-10m-reliefs.geojson', `${NATURAL_EARTH}/ne_10m_geography_regions_polys.geojson`)).toString()) as FeatureCollection<Surface, Record<string, string>>).features
const massifs = MASSIFS.map(({ code, source: s }) => {
  if (typeof s === 'string') {
    const relief = reliefs.find((f) => f.properties.NAME === s)
    if (!relief) throw new Error(`${s} n'est pas dans Natural Earth`)
    return { type: 'Feature' as const, properties: { code }, geometry: multiple(surfaces(relief.geometry)) }
  }
  const morceaux = terres.map((d) => polygonClipping.intersection([[[...s, s[0]!] as [number, number][]]], surfaces(d.geometry))).filter((m) => m.length > 0)
  return { type: 'Feature' as const, properties: { code }, geometry: multiple(polygonClipping.union(morceaux[0]!, ...morceaux.slice(1))) }
})

const SANDRE = 'https://services.sandre.eaufrance.fr/geo/sandre'
const COUCHES = { metropole: ['CoursEau_FXX_Topage2026', 'CdOH'], guyane: ['CoursEau_GUF_Carthage2015', 'CdEntiteHydrographique'] } as const
const fleuves = []
for (const { code, source: s, id, de, a, suite = [] } of FLEUVES) {
  const [couche, champ] = COUCHES[s]
  const filtre = `<Filter xmlns="http://www.opengis.net/fes/2.0"><PropertyIsEqualTo><ValueReference>${champ}</ValueReference><Literal>${id}</Literal></PropertyIsEqualTo></Filter>`
  const demande = new URLSearchParams({ SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: `sa:${couche}`, OUTPUTFORMAT: 'application/json; subtype=geojson', FILTER: filtre })
  const { features } = JSON.parse((await source(`sandre-${code}.geojson`, `${SANDRE}?${demande}`)).toString()) as FeatureCollection<LineString | MultiLineString>
  const lignes = features.flatMap(({ geometry: g }) => (g.type === 'LineString' ? [g.coordinates] : g.coordinates)) as [number, number][][]
  fleuves.push({ type: 'Feature' as const, properties: { code }, geometry: { type: 'LineString' as const, coordinates: [...tracerFleuve(lignes, de, a), ...suite] } })
}

/** L'IGN ferme parfois un contour dans l'autre sens que celui de d3-geo. */
const sens = (g: Surface) => multiple(surfaces(g).map((polygone) => polygone.map((anneau) => anneau.map(([x, y]) => [x, y]))) as unknown as Surfaces)
const topo = topology(
  {
    departements: {
      type: 'FeatureCollection',
      features: departements.map((d) => ({ type: 'Feature', properties: { code: d.properties.code_insee, region: d.properties.code_insee_de_la_region }, geometry: sens(d.geometry) })),
    } as FeatureCollection,
    voisins: { type: 'FeatureCollection', features: voisins } as FeatureCollection,
    massifs: { type: 'FeatureCollection', features: massifs } as FeatureCollection,
    fleuves: { type: 'FeatureCollection', features: fleuves } as FeatureCollection,
  },
  5e5,
) as unknown as Topology
const [avant, apres] = alleger(topo, { seuil: 0.00004, pointsMinimum: 8, decor: { objet: 'voisins', seuil: 0.0015 } })
ecrire('carte-france.json', JSON.stringify(topo))
console.log(`carte-france : ${departements.length} départements, ${voisins.length} voisins, ${avant} → ${apres} points, ${(JSON.stringify(topo).length / 1024).toFixed(0)} Ko`)

/* ----- 2. Les lieux ----- */

/** L'Insee range chaque nom selon son article : voir la variable TNCC. */
const ARTICLES: Record<string, LieuAPlacer['article']> = { 0: '', 1: '', 2: 'le', 3: 'la', 4: 'les', 5: 'l’', 6: '', 7: '', 8: '' }
/** L'Insee écrit ces noms sans article. À l'oral, on en met un. */
const ARTICLES_COURANTS: Record<string, LieuAPlacer['article']> = {
  'Bourgogne-Franche-Comté': 'la',
  Bretagne: 'la',
  Corse: 'la',
  Normandie: 'la',
  Occitanie: 'l’',
  'Auvergne-Rhône-Alpes': 'l’',
  'Provence-Alpes-Côte d’Azur': 'la',
  'Hauts-de-France': 'les',
  'Île-de-France': 'l’',
  'Eure-et-Loir': 'l’',
  'Ille-et-Vilaine': 'l’',
  'Indre-et-Loire': 'l’',
  'Maine-et-Loire': 'le',
  'Meurthe-et-Moselle': 'la',
  'Saône-et-Loire': 'la',
  'Seine-et-Marne': 'la',
}

const lireCsv = (texte: string, separateur = ',') => {
  const [entete, ...lignes] = texte.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => l.split(separateur).map((v) => v.replace(/^"|"$/g, '')))
  return lignes.map((l) => Object.fromEntries(l.map((v, i) => [entete![i]!, v])))
}
/** Populations officielles, en vigueur en 2026. */
await source('insee-populations.zip', 'https://www.insee.fr/fr/statistiques/fichier/9178186/ensemble.zip')
// Absente de ce fichier, Mayotte a son propre recensement en 2026 : https://www.insee.fr/fr/statistiques/fichier/9188616/my_ina_44.xlsx
const MAYOTTE = 323_153
const habitants = new Map([['R06', MAYOTTE], ['D976', MAYOTTE]])
for (const [fichier, lettre, colonne] of [['regions', 'R', 'REG'], ['departements', 'D', 'DEP']] as const) {
  const csv = execFileSync('unzip', ['-p', resolve(RACINE, '.cache/sources/insee-populations.zip'), `donnees_${fichier}.csv`]).toString()
  for (const l of lireCsv(csv, ';')) habitants.set(`${lettre}${l[colonne]}`, Number(l.PMUN))
}

const formes = formesDeFrance(JSON.parse(readFileSync(resolve(RACINE, 'donnees/carte-france.json'), 'utf8')) as Topology)
const lieux: LieuAPlacer[] = []
for (const [type, fichier, lettre, colonne] of [
  ['regions', 'region', 'R', 'REG'],
  ['departements', 'departement', 'D', 'DEP'],
] as const) {
  const lignes = lireCsv((await source(`insee-${fichier}-2026.csv`, `${INSEE}/v_${fichier}_2026.csv`)).toString())
  const liste = lignes.map((l): LieuAPlacer => {
    const code = `${lettre}${l[colonne]}`
    const nom = l.LIBELLE!.replaceAll("'", '’')
    const { geometry } = formes[type].get(code)!
    const principal = (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates).map(mesurer).reduce((a, b) => (b.epaisseur > a.epaisseur ? b : a))
    return {
      code,
      nom,
      article: ARTICLES_COURANTS[nom] ?? ARTICLES[l.TNCC!]!,
      ...(type === 'departements' ? { region: `R${l.REG}` } : {}),
      lieu: principal.lieu.map((n: number) => arrondi(n, 3)) as Position as [number, number],
      epaisseur: arrondi(principal.epaisseur, 0),
    }
  })
  // Les plus peuplés d'abord : ce sont ceux dont on a le plus entendu parler.
  liste.sort((a, b) => (habitants.get(b.code) ?? 0) - (habitants.get(a.code) ?? 0))
  lieux.push(...liste)
  console.log(`${liste.length} ${type}, de ${liste[0]!.nom} à ${liste.at(-1)!.nom}`)
}
/* ----- 3. Les villes, les massifs et les fleuves ----- */

const communes = new Map<string, Feature<Point, Record<string, string>>>()
const chefsLieux = await source('ign-chef-lieu-2026.fgb', `${IGN}/chef_lieu_de_commune.fgb`)
for await (const c of deserialize(new Uint8Array(chefsLieux))) communes.set((c as Feature<Point, Record<string, string>>).properties.code_insee_de_la_commune!, c as Feature<Point, Record<string, string>>)
const csvDesCommunes = lireCsv((await source('insee-commune-2026.csv', `${INSEE}/v_commune_2026.csv`)).toString()).filter((c) => c.TYPECOM === 'COM')
for (const code of VILLES) {
  const [commune, fiche] = [communes.get(code), csvDesCommunes.find((c) => c.COM === code)]
  if (!commune || !fiche) throw new Error(`Commune ${code} introuvable`)
  const [lon, lat] = commune.geometry.coordinates
  lieux.push({ code: `V${code}`, nom: fiche.LIBELLE!.replaceAll("'", '’'), article: '', region: `R${fiche.REG}`, lieu: [arrondi(lon!, 3), arrondi(lat!, 3)], epaisseur: 0 })
}

const RAYON = 6371
for (const { code, nom, article, note, repere } of MASSIFS) {
  const { geometry } = massifs.find((m) => m.properties.code === code)!
  if (!geoContains(geometry, repere)) throw new Error(`Le repère n'est pas dans : ${nom}`)
  const bord = Math.min(...(geometry.coordinates.flat(2) as Position[]).map((p) => geoDistance(p as [number, number], repere)))
  lieux.push({ code, nom, article, note, lieu: repere, epaisseur: arrondi(2 * RAYON * bord, 0) })
}

for (const { code, nom, article, note, repere } of FLEUVES) {
  const { geometry } = fleuves.find((f) => f.properties.code === code)!
  const distance = (p: Position) => geoDistance(p as [number, number], repere as [number, number])
  const surLEau = geometry.coordinates.reduce((a, b) => (distance(b) < distance(a) ? b : a))
  if (distance(surLEau) * RAYON > 10) throw new Error(`Le repère est loin de : ${nom}`)
  lieux.push({ code, nom, article, note, lieu: [arrondi(surLEau[0]!, 3), arrondi(surLEau[1]!, 3)], epaisseur: 0 })
  console.log(`${nom} : ${(geoLength(geometry) * RAYON).toFixed(0)} km`)
}

ecrire('france.json', `[\n${lieux.map((l) => `  ${JSON.stringify(l)}`).join(',\n')}\n]`)
