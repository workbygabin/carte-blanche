import { describe, expect, it } from 'vitest'
import { paysDeCode } from '../../donnees/pays.ts'
import { type Cible, corriger } from '../reponses/corriger.ts'
import { enonceDe } from './enonces.ts'
import { direAussi, expliquer } from './explications.ts'

const dire = (saisie: string, nature: Cible['nature'], code: string, precision?: string) => direAussi(corriger(saisie, { nature, code }), precision)

describe('un autre nom, juste lui aussi', () => {
  it('donne celui du jeu', () => {
    expect(dire('Beijing', 'capitale', 'CN')).toBe('On dit aussi : Pékin.')
    expect(dire('usa', 'pays', 'US')).toBe('On dit aussi : États-Unis.')
    expect(dire('Iraq', 'pays', 'IQ')).toBe('On écrit aussi : Irak.')
    expect(dire('Kabul', 'capitale', 'AF')).toBe('On écrit aussi : Kaboul.')
  })

  it('ne dit rien pour un accent, une majuscule, un espace ou une faute', () => {
    for (const [saisie, nature, code] of [
      ['pekin', 'capitale', 'CN'], ['pequin', 'capitale', 'CN'], ['le bresil', 'pays', 'BR'], ['lapaz', 'capitale', 'BO'], ['viet nam', 'pays', 'VN'], ['nigeria', 'pays', 'NE'],
    ] as const)
      expect(dire(saisie, nature, code), saisie).toBeUndefined()
  })

  it('ne répète pas une précision qui donne déjà les deux noms', () => {
    expect(dire('Kiev', 'capitale', 'UA', paysDeCode('UA').noteCapitale)).toBeUndefined()
    expect(dire('Swaziland', 'pays', 'SZ', paysDeCode('SZ').noteCapitale)).toBe('On dit aussi : Eswatini.')
  })
})

describe('en France', () => {
  const expliquerFrance = (code: string, confusion?: string) =>
    expliquer(enonceDe({ cle: `france:${code}`, guidee: false, role: 'encours' }, 'g'), { type: 'faux', ...(confusion ? { confusion } : {}) })

  it('dit ce qui a été montré, puis le numéro et la région du bon département', () => {
    expect(expliquerFrance('D30', 'D34')).toBe('Tu as montré l’Hérault (34). Gard : numéro 30, région Occitanie.')
    expect(expliquerFrance('D2A')).toBe('Corse-du-Sud : numéro 2A, région Corse.')
  })
  it('situe une ville, un massif et un fleuve', () => {
    expect(expliquerFrance('V69123', 'V13055')).toBe('Tu as montré Marseille. Lyon : région Auvergne-Rhône-Alpes.')
    expect(expliquerFrance('Mjura')).toMatch(/^Massif du Jura : entre la France et la Suisse/)
    expect(expliquerFrance('Fseine', 'Floire')).toMatch(/^Tu as montré la Loire. Seine : du plateau de Langres/)
  })
  it('ne répète pas le nom d’une région d’outre-mer', () => {
    expect(expliquerFrance('D974')).toBe('La Réunion : numéro 974.')
    expect(expliquerFrance('R53', 'R28')).toBe('Tu as montré la Normandie.')
    expect(expliquerFrance('R53')).toBeUndefined()
  })
})
