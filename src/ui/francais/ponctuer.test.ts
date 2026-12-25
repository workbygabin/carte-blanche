import { describe, expect, it } from 'vitest'
import { ponctuer, ponctuerBalise } from './ponctuer.ts'

const I = '\u00a0'

describe('la ponctuation française ne se détache jamais de son mot', () => {
  it('avant ? ! : ; et dans les guillemets', () => {
    expect(ponctuer('Prêt ? Oui ! Voici : un ; deux')).toBe(`Prêt${I}? Oui${I}! Voici${I}: un${I}; deux`)
    expect(ponctuer('Touche « Partager », puis valide.')).toBe(`Touche «${I}Partager${I}», puis valide.`)
  })

  it('le signe seul à côté d’une balise suit le mot qui précède', () => {
    expect(ponctuerBalise({ children: ['Où est ', { nom: 'Monaco' }, ' ?'] })).toEqual({ children: ['Où est ', { nom: 'Monaco' }, `${I}?`] })
  })

  it('ne change rien d’autre', () => {
    expect(ponctuer('Pays-Bas, 3 pays sur 27 (11 %)')).toBe('Pays-Bas, 3 pays sur 27 (11 %)')
    const props = { className: 'a : b', children: 12 }
    expect(ponctuerBalise(props)).toBe(props)
    expect(ponctuerBalise({ className: 'a : b', children: 'c : d' })).toEqual({ className: 'a : b', children: `c${I}: d` })
  })
})
