/**
 * Construit le fond de carte du jeu : `donnees/carte-monde.json` (TopoJSON).
 *
 *   node scripts/donnees/construire-carte.ts
 *
 * Point de départ : visionscarto-world-atlas 1.0.1, dérivé de Natural Earth et déjà
 * proche des cartes de l'ONU. Quatre écarts sont corrigés ici :
 *   - le Golan est rattaché à la Syrie ;
 *   - le Somaliland à la Somalie ;
 *   - le nord de Chypre à Chypre ;
 *   - le glacier du Siachen à l'Inde (la zone reste signalée par des pointillés).
 * `donnees/carte.test.ts` vérifie ensuite chaque point sensible.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Feature, FeatureCollection, LineString, MultiLineString } from 'geojson'
import polygonClipping from 'polygon-clipping'
import { feature, mergeArcs } from 'topojson-client'
import { topology } from 'topojson-server'
import type { GeometryCollection, MultiPolygon as TopoMulti, Polygon as TopoPoly, Topology } from 'topojson-specification'
import { alleger, multiple, RACINE, type Reglages, source, type Surface, surfaces } from './topologie.ts'

const NATURAL_EARTH = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson'

const SOURCES = {
  'monde-50m.json': 'https://cdn.jsdelivr.net/npm/visionscarto-world-atlas@1.0.1/world/50m.json',
  'ne-50m-zones-disputees.geojson': `${NATURAL_EARTH}/ne_50m_admin_0_breakaway_disputed_areas.geojson`,
  'ne-50m-lignes-disputees.geojson': `${NATURAL_EARTH}/ne_50m_admin_0_boundary_lines_disputed_areas.geojson`,
}

/** Lignes montrées en pointillé : Cachemire, Aksaï Chin et Abyei. */
const POINTILLES = [
  '(Admin. by India, Claimed by Pakistan)',
  '(Admin. by Pakistan, Claimed by India)',
  '(Admin. by China, Claimed by India)',
  '(Admin. by China, Ceded to China by Pakistan, Claimed by India)',
  '(Admin. by Sudan, Claimed by South Sudan)',
]

type Pays = { a3: string }

const lire = async <T>(nom: keyof typeof SOURCES) => JSON.parse((await source(nom, SOURCES[nom])).toString()) as T

/** Surface plane d'un anneau en degrés carrés : suffisante pour comparer deux tracés. */
function aire(g: Surface): number {
  const anneau = (r: number[][]) =>
    r.reduce((s, [x, y], i) => {
      const [x2, y2] = r[(i + 1) % r.length]!
      return s + (x! * y2! - x2! * y!)
    }, 0) / 2
  return surfaces(g).reduce(
    (s, p) => s + Math.abs(anneau(p[0] as number[][])) - p.slice(1).reduce((t, r) => t + Math.abs(anneau(r as number[][])), 0),
    0,
  )
}

const monde = await lire<Topology<{ countries: GeometryCollection<{ a3: string; name: string }> }>>('monde-50m.json')
const zones = await lire<FeatureCollection<Surface, Record<string, string>>>('ne-50m-zones-disputees.geojson')
const lignes = await lire<FeatureCollection<LineString | MultiLineString, Record<string, string>>>('ne-50m-lignes-disputees.geojson')

// 1. Fusions simples : les deux morceaux partagent déjà leur frontière.
const geometries = monde.objects.countries.geometries as ((TopoPoly | TopoMulti) & { properties: Pays })[]
const parCode = new Map(geometries.map((g) => [g.properties.a3, g]))
for (const [morceau, pays] of [
  ['SOL', 'SOM'],
  ['CYN', 'CYP'],
  ['KAS', 'IND'],
] as const) {
  const fusion = mergeArcs(monde, [parCode.get(pays)!, parCode.get(morceau)!])
  parCode.set(pays, { ...fusion, properties: { a3: pays } } as (typeof geometries)[number])
  parCode.delete(morceau)
}

const pays: Feature<Surface, Pays>[] = [...parCode.values()].map((g) => ({
  type: 'Feature',
  properties: { a3: g.properties.a3 },
  geometry: (feature(monde, g) as Feature<Surface>).geometry,
}))
const trouver = (a3: string) => pays.find((p) => p.properties.a3 === a3)!

// 2. Golan : la partie dessinée en Israël passe à la Syrie, sans créer de recouvrement. Le polygone de
// Natural Earth s'arrête avant la zone tampon de l'ONU : la bande qui reste à l'est est syrienne aussi.
const golan = zones.features.find((z) => (z.properties.NAME ?? z.properties.BRK_NAME)?.includes('Golan'))
if (!golan) throw new Error('Polygone du Golan introuvable')
const israel = trouver('ISR')
const syrie = trouver('SYR')
const [principal] = polygonClipping
  .difference(surfaces(israel.geometry), surfaces(golan.geometry))
  .sort((a, b) => aire(multiple([b])) - aire(multiple([a])))
if (!principal) throw new Error('Israël introuvable')
const partie = polygonClipping.difference(surfaces(israel.geometry), [principal])
israel.geometry = multiple([principal])
syrie.geometry = multiple(polygonClipping.union(surfaces(syrie.geometry), partie))

const pointilles = lignes.features
  .filter((l) => POINTILLES.includes(l.properties.NOTE ?? l.properties.note ?? ''))
  // Les revendications en mer au large du Gujarat n'apportent rien au jeu.
  .filter((l) => (l.properties.NAME ?? l.properties.name) !== 'Pakistan claim')
  .map((l) => ({ type: 'Feature' as const, properties: {}, geometry: l.geometry }))

// 3. Deux fichiers : la carte détaillée pour jouer, la carte légère pour l'accueil.
const avant = new Map(pays.map((p) => [p.properties.a3, aire(p.geometry)]))

/** `grille` : nombre de cases. Plus il est grand, plus la position est précise. */
function ecrireCarte(nom: string, { grille, ...reglages }: Reglages & { grille: number }) {
  const objets: Record<string, FeatureCollection> = {
    pays: { type: 'FeatureCollection', features: pays } as FeatureCollection,
  }
  if (nom === 'carte-monde') objets.pointilles = { type: 'FeatureCollection', features: pointilles } as FeatureCollection
  const topo = topology(objets, grille) as unknown as Topology<{ pays: GeometryCollection<Pays> }>
  const [points, gardes] = alleger(topo, reglages)

  const sortie = resolve(RACINE, `donnees/${nom}.json`)
  writeFileSync(sortie, `${JSON.stringify(topo)}\n`)

  const apres = feature(topo, topo.objects.pays) as FeatureCollection<Surface, Pays>
  const ecarts = apres.features
    .map((p) => ({ a3: p.properties.a3, ecart: Math.abs(aire(p.geometry) / avant.get(p.properties.a3)! - 1) }))
    .sort((a, b) => b.ecart - a.ecart)
  console.log(
    `${nom} : ${apres.features.length} pays et territoires, ${points} → ${gardes} points, ` +
      `${(readFileSync(sortie).length / 1024).toFixed(0)} Ko`,
  )
  console.log(`  plus grands écarts de surface : ${ecarts.slice(0, 6).map((e) => `${e.a3} ${(e.ecart * 100).toFixed(1)} %`).join(', ')}`)
}

// Environ 80 m de précision : les micro-États gardent leur forme.
ecrireCarte('carte-monde', { grille: 5e5, seuil: 0.0006, pointsMinimum: 10 })
ecrireCarte('carte-legere', { grille: 1e4, seuil: 0.09, pointsMinimum: 3 })
