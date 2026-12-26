import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FICHES } from '../../src/config/fiches.ts'
import { SITE } from '../../src/config/site.ts'
import { fichiersALire, IDENTITE } from './index.ts'
import { PAGES } from './contenu.ts'

const fichiers = fichiersALire("default-src 'self'")
const existe = (chemin: string) => chemin === '' || chemin in fichiers || `${chemin}index.html` in fichiers || existsSync(`public/${chemin}`)

it('chaque page a son titre et sa description, assez courts pour être montrés en entier', () => {
  for (const champ of ['titre', 'description', 'h1'] as const) expect(new Set(PAGES.map((p) => p[champ])).size).toBe(PAGES.length)
  for (const { titre, description } of [...PAGES, { titre: SITE.titre, description: SITE.presentation }]) {
    expect(titre.length, titre).toBeLessThanOrEqual(62)
    expect(description.length, description).toBeLessThanOrEqual(165)
    expect(description.length, description).toBeGreaterThan(90)
  }
})

describe.each(PAGES.map((p) => FICHES[p.fiche].adresse))('%s', (adresse) => {
  const html = String(fichiers[`${adresse}index.html`])

  it('ne mène à aucune adresse morte', () => {
    const adresses = [...html.matchAll(/(?:href|src)="\.\.\/([^"#]*)/g)].map((m) => m[1]!)
    expect(adresses.length).toBeGreaterThan(15)
    expect(adresses.filter((a) => !existe(a))).toEqual([])
    const ancres = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!)
    expect(ancres.filter((a) => !html.includes(`id="${a}"`))).toEqual([])
  })

  it('n’a ni trou ni style refusé par la politique de contenu', () => {
    expect(html).not.toMatch(/undefined|NaN|\[object| style=/)
    expect(html.match(/<h1>/g)).toHaveLength(1)
  })
})

it('le plan du site cite toutes les pages, et rien d’autre', () => {
  const adresses = [...String(fichiers['sitemap.xml']).matchAll(/<loc>([^<]+)/g)].map((m) => m[1])
  expect(adresses).toEqual([SITE.adresse, ...Object.values(FICHES).map((f) => SITE.adresse + f.adresse)])
})

it('les données pour les moteurs de recherche se lisent', () => {
  for (const html of [IDENTITE, ...PAGES.map((p) => String(fichiers[`${FICHES[p.fiche].adresse}index.html`]))])
    for (const [, json] of html.matchAll(/ld\+json">(.*?)<\/script>/gs)) expect(JSON.parse(json!)['@context']).toBe('https://schema.org')
})
