import { describe, expect, it } from 'vitest'
import { drapeauxProches, JUMEAUX } from '../../donnees/drapeaux-proches.ts'
import { paysDeCode } from '../../donnees/pays.ts'
import { continentDe, PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import { merBienEcartees } from '../carte/mers.ts'
import { bienEcartesEnFrance } from '../carte/france.ts'
import type { Question } from '../moteur/composer.ts'
import { bonneReponse, type Enonce, enonceDe } from './enonces.ts'
import { type Jeu, lireCle, notionsDe, notionsDeConquete, toutesLesNotions } from './jeux.ts'

const q = (cle: string, guidee = false): Question => ({ cle, guidee, role: 'encours' })
const phrase = (cle: string, graine = 'g') => enonceDe(q(cle), graine).phrase.join('')
/** Tous les QCM possibles d'un jeu, plusieurs fois chacun. */
const qcm = (jeu: Jeu, tirages = 8): Enonce[] =>
  notionsDe(jeu).flatMap((n) => n.cles.flatMap((cle) => Array.from({ length: tirages }, (_, i) => enonceDe(q(cle, true), `${cle}/${i}`))))

describe('catalogue', () => {
  it('propose les 195 pays, sauf ceux dont la capitale est disputée', () => {
    expect(notionsDe('drapeau')).toHaveLength(195)
    expect(notionsDe('localisation')).toHaveLength(195)
    expect(notionsDe('capitale')).toHaveLength(193)
    const capitales = notionsDe('capitale').map((n) => lireCle(n.id).code)
    expect(capitales).not.toContain('IL')
    expect(capitales).not.toContain('PS')
    expect(notionsDeConquete()).toHaveLength(583)
    // Les silhouettes, sauf 29 pays trop petits.
    expect(notionsDe('silhouette')).toHaveLength(166)
    // 33 villes, 18 régions, 101 départements, 8 massifs et 14 fleuves.
    expect(notionsDe('france')).toHaveLength(174)
    expect(notionsDe('mers')).toHaveLength(20)
    expect(toutesLesNotions()).toHaveLength(943)
    expect(notionsDe('france', 'europe')).toEqual([])
    expect(notionsDe('drapeau', 'regions')).toEqual([])
  })

  it('suit l’ordre de découverte, et range chaque pays dans son continent', () => {
    expect(notionsDe('drapeau').slice(0, 3).map((n) => n.id)).toEqual(['drapeau:FR', 'drapeau:US', 'drapeau:GB'])
    for (const zone of Object.keys(PAYS_INTERROGES) as (keyof typeof PAYS_INTERROGES)[])
      for (const n of notionsDe('drapeau', zone)) expect(continentDe(lireCle(n.id).code)).toBe(zone)
  })

  it('demande les capitales dans les deux sens', () => {
    expect(notionsDe('capitale')[0]).toEqual({ id: 'capitale:FR', cles: ['capitale:FR:aller', 'capitale:FR:retour'] })
    expect(notionsDe('drapeau')[0]).toEqual({ id: 'drapeau:FR', cles: ['drapeau:FR'] })
  })
})

describe('questions', () => {
  it.each([
    ['drapeau:KE', 'À quel pays appartient ce drapeau ?'],
    ['capitale:KE:aller', 'Quelle est la capitale du Kenya ?'],
    ['capitale:KE:retour', 'Nairobi est la capitale de quel pays ?'],
    ['capitale:US:aller', 'Quelle est la capitale des États-Unis ?'],
    ['capitale:HT:aller', 'Quelle est la capitale d’Haïti ?'],
    ['capitale:BO:aller', 'Cite une capitale de la Bolivie.'],
    ['capitale:VA:retour', 'La Cité du Vatican est la capitale de quel pays ?'],
    ['silhouette:KE', 'Quel pays a cette forme ?'],
    ['localisation:KE', 'Où est le Kenya ?'],
    ['localisation:CU', 'Où est Cuba ?'],
    ['localisation:MH', 'Où sont les îles Marshall ?'],
  ])('%s : %s', (cle, attendue) => expect(phrase(cle)).toBe(attendue))

  it('fait le tour des capitales d’un pays qui en a plusieurs, sauf celles qu’on ne demande jamais', () => {
    const questions = (code: string) => new Set(Array.from({ length: 40 }, (_, i) => phrase(`capitale:${code}:retour`, `g${i}`)))
    expect(questions('ZA')).toEqual(
      new Set(['Pretoria', 'Le Cap', 'Bloemfontein'].map((c) => `${c} est une des capitales de quel pays ?`)),
    )
    expect(questions('BI')).toEqual(new Set(['Gitega est une des capitales de quel pays ?']))
  })

  it('donne un indice pour écrire le nom d’un drapeau qui a un jumeau', () => {
    expect(enonceDe(q('drapeau:TD'), 'g').indice).toBe('Ce pays est en Afrique.')
    expect(enonceDe(q('drapeau:TD', true), 'g').indice).toBeUndefined()
    expect(enonceDe(q('drapeau:KE'), 'g').indice).toBeUndefined()
  })

  it.each([
    ['drapeau:CI', 'C’est la Côte d’Ivoire'],
    ['drapeau:US', 'Ce sont les États-Unis'],
    ['capitale:KE:aller', 'C’est Nairobi'],
    ['capitale:EG:aller', 'C’est Le Caire'],
    ['capitale:VA:aller', 'C’est la Cité du Vatican'],
    ['capitale:BO:aller', 'Ce sont Sucre et La Paz'],
    ['capitale:BO:retour', 'C’est la Bolivie'],
    ['localisation:KE', 'Le Kenya est ici'],
    ['localisation:FJ', 'Les Fidji sont ici'],
    ['localisation:CU', 'Cuba est ici'],
  ])('réponse à %s : %s', (cle, attendue) => expect(bonneReponse(enonceDe(q(cle), 'g'))).toBe(attendue))
})

describe('questions à choix', () => {
  it('propose quatre réponses différentes, dont la bonne', () => {
    for (const jeu of ['drapeau', 'capitale', 'silhouette'] as const)
      for (const { choix, cible, question } of qcm(jeu)) {
        expect(choix, question.cle).toHaveLength(4)
        expect(new Set(choix.map((c) => c.code)).size, question.cle).toBe(4)
        expect(new Set(choix.map((c) => c.texte)).size, question.cle).toBe(4)
        expect(choix.map((c) => c.code)).toContain(cible.code)
      }
  })

  it('ne met jamais ensemble deux drapeaux presque identiques', () => {
    for (const { choix, question } of qcm('drapeau', 30))
      for (const { codes } of JUMEAUX) expect(choix.filter((c) => codes.includes(c.code)).length, question.cle).toBeLessThan(2)
  })

  it('choisit des pays du même continent ou des drapeaux ressemblants', () => {
    for (const { choix, cible, jeu } of (['drapeau', 'capitale', 'silhouette'] as const).flatMap((j) => qcm(j)))
      for (const { code } of choix) {
        const credible = continentDe(code) === continentDe(cible.code) || (jeu === 'drapeau' && drapeauxProches(cible.code).includes(code))
        expect(credible, `${jeu} ${cible.nom} : ${paysDeCode(code).nom}`).toBe(true)
      }
  })

  it('ne propose jamais une capitale disputée', () => {
    for (const { choix } of qcm('capitale', 20)) for (const { code } of choix) expect(['IL', 'PS']).not.toContain(code)
  })

  it('place la bonne réponse à chaque position, et varie les autres', () => {
    const tirages = Array.from({ length: 200 }, (_, i) => enonceDe(q('drapeau:KE', true), `partie${i}`).choix)
    const positions = tirages.map((c) => c.findIndex((x) => x.code === 'KE'))
    for (const p of [0, 1, 2, 3]) expect(positions.filter((x) => x === p).length).toBeGreaterThan(30)
    expect(new Set(tirages.flat().map((c) => c.code)).size).toBeGreaterThan(8)
  })

  it('ne change pas si on recharge la page', () => {
    expect(enonceDe(q('capitale:ZA:retour', true), 'x:3')).toEqual(enonceDe(q('capitale:ZA:retour', true), 'x:3'))
  })
})

describe('la France et les mers', () => {
  it('demande où se trouve une région ou un département, avec le bon article', () => {
    expect(phrase('france:R53')).toBe('Où est la Bretagne ?')
    expect(phrase('france:R52')).toBe('Où sont les Pays de la Loire ?')
    expect(phrase('france:D30')).toBe('Où est le Gard (30) ?')
    expect(phrase('france:D974')).toBe('Où est La Réunion (974) ?')
    expect(phrase('france:D75')).toBe('Où est Paris (75) ?')
    expect(phrase('france:Floire')).toBe('Où coule la Loire ?')
    expect(phrase('france:Mjura')).toBe('Où est le massif du Jura ?')
    expect(phrase('france:V76351')).toBe('Où est Le Havre ?')
    expect(phrase('mers:Oindien')).toBe('Où est l’océan Indien ?')
    expect(bonneReponse(enonceDe(q('france:Frhin'), 'g'))).toBe('Le Rhin coule ici')
    expect(bonneReponse(enonceDe(q('france:D13'), 'g'))).toBe('Les Bouches-du-Rhône (13) sont ici')
  })

  it('propose quatre lieux du même type, dont le bon, sans que les lettres se gênent', () => {
    for (const { choix, cible, forme, jeu } of [...qcm('france', 12), ...qcm('mers', 12)]) {
      const codes = choix.map((c) => c.code)
      expect(forme).toBe('carte4')
      expect(new Set(codes).size, cible.nom).toBe(4)
      expect(codes, cible.nom).toContain(cible.code)
      expect(new Set(codes.map((c) => c[0])).size, cible.nom).toBe(1)
      expect((jeu === 'mers' ? merBienEcartees : bienEcartesEnFrance)(codes), `${cible.nom} : ${codes.join(' ')}`).toBe(true)
    }
  })
})
