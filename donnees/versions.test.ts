import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import paquet from '../package.json' with { type: 'json' }
import { dateDe, VERSIONS } from './versions.ts'

const rang = (numero: string) => {
  const [etape = 0, miseAJour = 0] = numero.split('.').map(Number)
  return etape * 1000 + miseAJour
}

it('les versions vont de la plus récente à la plus ancienne', () => {
  for (const { numero } of VERSIONS) expect(numero).toMatch(/^[1-9]\d*(\.[1-9]\d*)?$/)
  for (const [i, v] of VERSIONS.entries()) {
    const avant = VERSIONS[i + 1]
    if (!avant) continue
    expect(rang(v.numero), `${v.numero} après ${avant.numero}`).toBeGreaterThan(rang(avant.numero))
    expect(v.date >= avant.date, `${v.numero} est datée d'avant ${avant.numero}`).toBe(true)
  }
  expect(VERSIONS.at(-1)!.numero).toBe('1')
  expect(dateDe(VERSIONS.at(-1)!)).toBe('25 décembre 2026')
})

it('la dernière version est la même partout', () => {
  const { numero } = VERSIONS[0]
  expect(paquet.version).toBe(numero.includes('.') ? `${numero}.0` : `${numero}.0.0`)
  // Un lien vers la fiche publique de cette version-là, et pas seulement d'une « V1.10 ».
  expect(readFileSync(new URL('../README.md', import.meta.url), 'utf8')).toMatch(new RegExp(`\\[V${numero}\\]\\(\\S+/v${numero}\\)`))
})
