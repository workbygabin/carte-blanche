/**
 * Construit le jeu Océans et mers : `donnees/carte-mers.json` (les contours) et `donnees/mers.json` (les lieux à placer).
 *
 *   node scripts/donnees/construire-mers.ts
 *
 * Contours : Natural Earth, à la même échelle que la carte du monde. Les mers choisies sont dans `donnees/lieux-choisis.ts`.
 * Les autres gardent leur nom : on dit au joueur ce qu'il a touché, sans compter de faute.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { geoContains, geoDistance } from 'd3-geo'
import type { FeatureCollection, Position } from 'geojson'
import polygonClipping, { type MultiPolygon as Surfaces } from 'polygon-clipping'
import { topology } from 'topojson-server'
import type { Topology } from 'topojson-specification'
import { MERS } from '../../donnees/lieux-choisis.ts'
import type { LieuAPlacer } from '../../donnees/lieux.ts'
import { formesDesMers } from '../../src/carte/formes-des-mers.ts'
import { lireFond } from '../../src/carte/lire.ts'
import { degradesDesMers } from './degrades-des-mers.ts'
import { alleger, arrondi, multiple, RACINE, source, type Surface, surfaces } from './topologie.ts'

const NATURAL_EARTH = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson'
const brut = JSON.parse((await source('ne-50m-mers.geojson', `${NATURAL_EARTH}/ne_50m_geography_marine_polys.geojson`)).toString()) as FeatureCollection<Surface, Record<string, string>>

/** La carte est coupée dans le Pacifique, à 169° ouest, et non à 180° : sans cela, une ligne traverserait l'océan. */
const COUPURE = -169
const recoller = (morceaux: Surfaces): Surfaces => {
  const bande = (x0: number, x1: number): Surfaces => [[[[x0, -90], [x1, -90], [x1, 90], [x0, 90], [x0, -90]]]]
  // La source s'arrête un cheveu avant 180° : on l'y ramène, pour que les deux moitiés se touchent.
  const nets = morceaux.map((p) => p.map((a) => a.map(([x, y]) => [Math.abs(x) > 179.99 ? 180 * Math.sign(x) : x, y] as [number, number])))
  const ouest = polygonClipping.intersection(nets, bande(-180, COUPURE - 0.01))
  const decale = ouest.map((p) => p.map((anneau) => anneau.map(([x, y]) => [x + 360, y] as [number, number])))
  return polygonClipping.union(polygonClipping.intersection(nets, bande(COUPURE + 0.01, 180)), decale)
}

const prises = new Map(MERS.flatMap((m) => m.sources.map((s) => [s, m.code])))
const groupes = new Map<string, { nom: string; morceaux: Surfaces[] }>()
for (const { properties: p, geometry } of brut.features) {
  const code = prises.get(p.name!)
  const nom = (p.name_fr ?? p.name)!.replaceAll("'", '’')
  const groupe = groupes.get(code ?? nom) ?? { nom, morceaux: [] }
  groupe.morceaux.push(surfaces(geometry))
  groupes.set(code ?? nom, groupe)
}
for (const s of prises.keys()) if (!brut.features.some((f) => f.properties.name === s)) throw new Error(`${s} n'est pas dans Natural Earth`)

const features = [...groupes].map(([id, { nom, morceaux }]) => ({
  type: 'Feature' as const,
  properties: id === nom ? { nom } : { code: id },
  geometry: multiple(recoller(polygonClipping.union(morceaux[0]!, ...morceaux.slice(1)))),
}))
const topo = topology({ mers: { type: 'FeatureCollection', features } as FeatureCollection }, 1e5) as unknown as Topology
const [avant, apres] = alleger(topo, { seuil: 0.01, pointsMinimum: 4, pasMaximal: 2 })
const { pays } = lireFond(JSON.parse(readFileSync(resolve(RACINE, 'donnees/carte-monde.json'), 'utf8')) as Topology)
const texte = JSON.stringify({ ...topo, degrades: degradesDesMers(formesDesMers(topo), pays) })
writeFileSync(resolve(RACINE, 'donnees/carte-mers.json'), `${texte}\n`)
console.log(`carte-mers : ${features.length} mers dont ${MERS.length} à placer, ${avant} → ${apres} points, ${(texte.length / 1024).toFixed(0)} Ko`)

const lieux = MERS.map(({ code, nom, article, note, reperes: [repere, aussi], ovales }): LieuAPlacer => {
  const forme = features.find((f) => f.properties.code === code)!.geometry
  for (const r of [repere, aussi]) if (r && !geoContains(forme, r)) throw new Error(`Le repère ${r} n'est pas dans : ${nom}`)
  const rive = Math.min(...(forme.coordinates.flat(2) as Position[]).map((p) => geoDistance(p as [number, number], repere!)))
  return { code, nom, article, note, lieu: repere!, ...(aussi ? { aussi } : {}), ovales: [...ovales], epaisseur: arrondi(2 * 6371 * rive, 0) }
})
writeFileSync(resolve(RACINE, 'donnees/mers.json'), `[\n${lieux.map((l) => `  ${JSON.stringify(l)}`).join(',\n')}\n]\n`)
console.log(lieux.map((l) => `${l.nom} ${l.epaisseur}`).join(', '))
