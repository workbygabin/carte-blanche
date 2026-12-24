import { describe, expect, it } from 'vitest'
import { verifier } from '../scripts/donnees/verifier.ts'
import { differenceEntre, drapeauxProches, FAMILLES, jumeauDe, JUMEAUX } from './drapeaux-proches.ts'
import { avecArticle, deArticle, nomsDesCapitales, PAYS, paysDeCode } from './pays.ts'

describe('données des pays', () => {
  it('sont complètes, sans doublon, et conformes aux sources', () => {
    expect(verifier().erreurs).toEqual([])
  })

  it('compte 195 pays', () => {
    expect(PAYS).toHaveLength(195)
  })

  it('respecte les décisions sur les capitales sensibles', () => {
    const noms = (code: string) => paysDeCode(code).capitales.map((c) => c.nom)
    expect(noms('ZA')).toEqual(['Pretoria', 'Le Cap', 'Bloemfontein'])
    expect(noms('BO')).toEqual(['Sucre', 'La Paz'])
    expect(noms('GQ')).toEqual(['Ciudad de la Paz'])
    expect(noms('IL')).toEqual([])
    expect(noms('PS')).toEqual([])
    // Jérusalem et Ramallah n'apparaissent nulle part dans le jeu.
    expect(JSON.stringify(PAYS)).not.toMatch(/J[ée]rusalem|Ramallah|Tel[ -]Aviv/i)
  })

  it('utilise partout la même apostrophe', () => {
    expect(JSON.stringify(PAYS)).not.toContain("'")
  })

  it('termine chaque explication par un point', () => {
    for (const p of PAYS)
      for (const t of [p.noteCapitale, p.note, ...Object.values(p.refus ?? {}), ...Object.values(p.neutres ?? {})])
        if (t) expect(t, p.nom).toMatch(/\.$/)
  })
})

describe('articles', () => {
  it.each([
    ['CI', 'la Côte d’Ivoire', 'de la Côte d’Ivoire'],
    ['JP', 'le Japon', 'du Japon'],
    ['IN', 'l’Inde', 'de l’Inde'],
    ['US', 'les États-Unis', 'des États-Unis'],
    ['CU', 'Cuba', 'de Cuba'],
    ['HT', 'Haïti', 'd’Haïti'],
    ['OM', 'Oman', 'd’Oman'],
    ['MH', 'les îles Marshall', 'des îles Marshall'],
  ])('%s', (code, avec, de) => {
    expect(avecArticle(paysDeCode(code))).toBe(avec)
    expect(deArticle(paysDeCode(code))).toBe(de)
  })

  it('énumère les capitales', () => {
    expect(nomsDesCapitales(paysDeCode('ZA'))).toBe('Pretoria, Le Cap et Bloemfontein')
    expect(nomsDesCapitales(paysDeCode('FR'))).toBe('Paris')
  })
})

describe('drapeaux proches', () => {
  it('ne propose jamais un jumeau comme mauvaise réponse', () => {
    for (const { codes } of JUMEAUX) {
      const [a, b] = codes
      expect(jumeauDe(a)).toBe(b)
      expect(jumeauDe(b)).toBe(a)
      expect(drapeauxProches(a)).not.toContain(b)
      expect(drapeauxProches(b)).not.toContain(a)
    }
  })

  it('donne un indice pour chaque jumeau, sans dire la réponse', () => {
    for (const { codes, indices } of JUMEAUX)
      for (const c of codes) {
        expect(indices[c], c).toBeTruthy()
        expect(indices[c]).not.toContain(paysDeCode(c).nom)
      }
  })

  it('nomme tous les pays du groupe dans la phrase qui les départage', () => {
    for (const { codes, difference } of [...JUMEAUX, ...FAMILLES])
      for (const c of codes) expect(difference, `${codes.join('/')} : ${c}`).toContain(paysDeCode(c).nom)
  })

  it('retrouve la phrase la plus précise', () => {
    expect(differenceEntre('IE', 'CI')).toMatch(/inversé/)
    expect(differenceEntre('TD', 'RO')).toMatch(/presque/)
    expect(differenceEntre('FR', 'JP')).toBeUndefined()
  })
})
