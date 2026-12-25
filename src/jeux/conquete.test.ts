import { describe, expect, it } from 'vitest'
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { midi, partie, rep } from '../moteur/outils-de-test.ts'
import { rejouer } from '../moteur/suivi.ts'
import { compterEtapes, conquetes, paysDe, presqueConquis } from './conquete.ts'

/** Une bonne réponse par jour, à partir du jour `debut`. */
const reussir = (cle: string, fois: number, debut = 0) => Array.from({ length: fois }, (_, i) => rep(cle, debut + i))
const carteDe = (...reponses: ReturnType<typeof reussir>[]) =>
  conquetes(rejouer([partie(reponses.flat().sort((a, b) => a.heure - b.heure))], midi(100)))

describe('carte à conquérir', () => {
  it('part du blanc, avec les 195 pays', () => {
    const carte = conquetes(new Map())
    expect(carte.size).toBe(195)
    expect(compterEtapes(TOUS_LES_PAYS, carte)).toEqual([195, 0, 0, 0])
  })

  it('découvre un pays dès la première bonne réponse', () => {
    const carte = carteDe(reussir('drapeau:KE', 1))
    expect(carte.get('KE')).toEqual({ etape: 1, jeux: { drapeau: 1, capitale: 0, localisation: 0 }, dore: false })
    expect(compterEtapes(paysDe('afrique'), carte)).toEqual([53, 1, 0, 0])
  })

  it('demande tous les jeux, et les deux sens de la capitale, pour conquérir', () => {
    const sansRetour = [reussir('drapeau:KE', 3), reussir('localisation:KE', 3), reussir('capitale:KE:aller', 3)]
    expect(carteDe(...sansRetour).get('KE')!.etape).toBe(1)
    expect(carteDe(...sansRetour, reussir('capitale:KE:retour', 2, 10)).get('KE')!.etape).toBe(2)
    expect(carteDe(...sansRetour, reussir('capitale:KE:retour', 3, 10)).get('KE')!.etape).toBe(3)
  })

  it('une silhouette n’enlève ni n’ajoute de couleur : elle dore un pays déjà conquis', () => {
    const conquis = [reussir('drapeau:KE', 3), reussir('localisation:KE', 3), reussir('capitale:KE:aller', 3), reussir('capitale:KE:retour', 3, 10)]
    expect(carteDe(...conquis).get('KE')).toMatchObject({ etape: 3, dore: false })
    expect(carteDe(...conquis, reussir('silhouette:KE', 2)).get('KE')).toMatchObject({ etape: 3, dore: false })
    expect(carteDe(...conquis, reussir('silhouette:KE', 3)).get('KE')).toMatchObject({ etape: 3, dore: true })
    expect(carteDe(reussir('silhouette:KE', 3)).get('KE')).toMatchObject({ etape: 0, dore: false })
  })

  it('n’attend pas une capitale disputée, jamais demandée', () => {
    expect(carteDe(reussir('drapeau:PS', 3), reussir('localisation:PS', 3)).get('PS')!.etape).toBe(3)
  })

  it('montre d’abord les pays les plus avancés, sans ceux déjà conquis', () => {
    const carte = carteDe(reussir('drapeau:FR', 1), reussir('drapeau:IT', 2), reussir('drapeau:IL', 3), reussir('localisation:IL', 3))
    expect(presqueConquis(TOUS_LES_PAYS, carte, 5)).toEqual(['IT', 'FR'])
  })
})
