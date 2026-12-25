import { expect, it } from 'vitest'

const SOURCES = import.meta.glob<string>(['./**/*.{ts,tsx}', '../donnees/*.ts', '!./**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true })

/** Un vieil iPad reste souvent bloqué en iOS 15 : une seule de ces nouveautés, et le jeu ne démarre pas. */
const TROP_RECENT = /\(\?<[=!]\w|\.to(?:Sorted|Reversed|Spliced)\(|\b(?:Object|Map)\.groupBy\(|\.withResolvers\(|\bstatic \{/

it('le jeu n’utilise rien que Safari 15 ne connaisse pas', () => {
  expect(Object.keys(SOURCES).length).toBeGreaterThan(50)
  for (const [fichier, texte] of Object.entries(SOURCES)) expect(TROP_RECENT.exec(texte)?.[0], fichier).toBeUndefined()
})
