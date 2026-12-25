import { describe, expect, it } from 'vitest'
import { PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import { jour, midi, partie, rep } from '../moteur/outils-de-test.ts'
import { semaineDe } from '../moteur/serie.ts'
import { AUCUN_FAIT, BADGES, ecrireNiveaux, faitsProuves, lireNiveaux, niveauxDe, nouveauxBadges, reunirFaits } from './badges.ts'
import { questionsDuDefi } from './defi.ts'
import { notionsDe, ORDRE_DES_JEUX, toutesLesNotions } from './jeux.ts'
import { palmaresDe, xpDeLaSemaine } from './palmares.ts'

const CINQ = ['FR', 'ES', 'IT', 'DE', 'PT'].map((c) => `drapeau:${c}`)
const jouer = (n: number, cles: readonly string[], heures = 0) => partie(cles.map((c) => rep(c, n, 'juste', 'ecrit', heures)))
const defi = (n: number, reponses = 10) =>
  partie(questionsDuDefi(jour(n)).slice(0, reponses).map((q) => rep(q.cle, n, 'faux', 'qcm')), { type: 'defi', debut: midi(n) })

describe('l’XP', () => {
  it('10 par étape gagnée, rien pour ce qu’on rejoue le même jour', () => {
    const parties = [jouer(0, CINQ), jouer(0, CINQ, 1)]
    expect(palmaresDe(parties, midi(0, 2)).xp).toBe(50)
    expect(palmaresDe([...parties, jouer(1, CINQ)], midi(1)).xp).toBe(100)
  })
  it('10 pour une révision faite à temps, rien si elle est en avance', () => {
    const parties = [0, 1, 2].map((n) => jouer(n, ['drapeau:FR']))
    expect(palmaresDe([...parties, jouer(4, ['drapeau:FR'])], midi(4)).xp).toBe(30)
    expect(palmaresDe([...parties, jouer(9, ['drapeau:FR'])], midi(9)).xp).toBe(40)
  })
  it('20 pour un défi fini, même raté, une fois par jour', () => {
    expect(palmaresDe([defi(0), defi(0)], midi(0)).xp).toBe(20)
    expect(palmaresDe([defi(0, 6)], midi(0)).xp).toBe(0)
  })
  it('le classement compte au plus 150 par jour, et repart le lundi', () => {
    const vingt = notionsDe('drapeau').slice(0, 20).map((n) => n.id)
    const p = palmaresDe([jouer(5, vingt), jouer(6, CINQ), jouer(7, CINQ)], midi(7))
    expect(p.xp).toBe(300)
    expect(xpDeLaSemaine(p, semaineDe(jour(0)))).toBe(200)
    expect(xpDeLaSemaine(p, semaineDe(jour(7)))).toBe(50)
  })
})

describe('les badges', () => {
  const niveaux = (parties: Parameters<typeof palmaresDe>[0], n: number, faits = AUCUN_FAIT) => niveauxDe(palmaresDe(parties, midi(n)), faits)

  it('ont chacun leur nom et leur identifiant, et des paliers qui montent', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
    expect(new Set(BADGES.map((b) => b.nom)).size).toBe(BADGES.length)
    for (const { paliers, nom } of BADGES) expect(paliers.every((p, i) => p > (paliers[i - 1] ?? 0)), nom).toBe(true)
  })
  it('un nouveau joueur n’en a aucun, une première partie en donne deux', () => {
    expect(niveaux([], 0).size).toBe(0)
    expect([...niveaux([jouer(0, CINQ)], 0)]).toEqual([['journee', 1], ['lecons', 1]])
  })
  it('un continent se gagne par paliers, et un oubli ne retire rien', () => {
    const codes = PAYS_INTERROGES['amerique-sud'].map((c) => `drapeau:${c}`)
    const appris = [0, 1, 2].map((n) => jouer(n, codes.slice(0, 6)))
    expect(niveaux(appris, 2).get('drapeau-amerique-sud')).toBe(3)
    const oublis = partie(codes.slice(0, 6).map((c) => rep(c, 20, 'faux')))
    expect(niveaux([...appris, oublis], 20).get('drapeau-amerique-sud')).toBe(3)
    expect(niveaux([0, 1, 2].map((n) => jouer(n, codes)), 2).get('drapeau-amerique-sud')).toBe(5)
  })
  it('tout connaître donne tous ceux des pays, y compris là où la capitale n’est pas demandée', () => {
    const cles = toutesLesNotions().map((n) => n.cles)
    const obtenus = niveaux([0, 1, 2, 3, 4, 5].map((n) => jouer(n, cles.map((c) => c[n % c.length]!))), 5)
    for (const jeu of ORDRE_DES_JEUX) expect(obtenus.get(`${jeu}-monde`)).toBe(1)
    expect([obtenus.get('tout'), obtenus.get('pays'), obtenus.get('continents')]).toEqual([1, 1, 1])
  })
  it('passent par le serveur sans rien perdre, et un texte truqué est ignoré', () => {
    const gagnes = niveaux([jouer(0, CINQ)], 0, { compte: true, amis: 6, premier: true })
    expect(lireNiveaux(ecrireNiveaux(gagnes))).toEqual(gagnes)
    expect(faitsProuves(gagnes)).toEqual({ compte: true, amis: 5, premier: true })
    expect([...lireNiveaux('serie:99 inconnu:1 compte:x amis:-2')]).toEqual([['serie', 10]])
    expect(lireNiveaux(undefined).size).toBe(0)
    expect(reunirFaits({ compte: true, amis: 2, premier: false }, { amis: 1, premier: true })).toEqual({ compte: true, amis: 2, premier: true })
    expect(nouveauxBadges(new Map([['amis', 1]]), new Map([['amis', 2], ['compte', 1]])).map((b) => b.badge.id)).toEqual(['compte', 'amis'])
  })
  it('tiennent dans ce que le serveur accepte', () => {
    const tous = new Map(BADGES.map((b) => [b.id, b.paliers.length]))
    expect(ecrireNiveaux(tous).length).toBeLessThan(800)
  })
})
