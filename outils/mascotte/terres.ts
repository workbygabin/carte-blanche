/**
 * Écrit `terres.json` : une grille de 2° qui dit où se trouvent les terres.
 * Le script Blender s'en sert pour peindre les continents sur la carapace.
 *
 *   node outils/mascotte/terres.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { geoContains } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'

const lire = (chemin: string) => JSON.parse(readFileSync(new URL(chemin, import.meta.url), 'utf8'))
const topo = lire('../../donnees/carte-monde.json') as Topology
const monde = feature(topo, topo.objects.pays as GeometryCollection)
const PAS = 2
const lignes: string[] = []
for (let lat = 89; lat >= -89; lat -= PAS) {
  let ligne = ''
  for (let lon = -179; lon <= 179; lon += PAS) ligne += geoContains(monde, [lon, lat]) ? '#' : '.'
  lignes.push(ligne)
}
writeFileSync(new URL('terres.json', import.meta.url), `${JSON.stringify({ pas: PAS, lignes }, null, 0)}\n`)
console.log(lignes.filter((_, i) => i % 3 === 0).map((l) => [...l].filter((_, i) => i % 2 === 0).join('')).join('\n'))
