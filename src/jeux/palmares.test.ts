import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PAYS_INTERROGES } from '../../donnees/perimetre.ts'
import { jour, midi, partie, rep } from '../moteur/outils-de-test.ts'
import { semaineDe } from '../moteur/serie.ts'
import { AUCUN_FAIT, BADGES, ecrireNiveaux, faitsProuves, lireNiveaux, MATIERES, matieresDe, niveauxDe, nouveauxBadges, reunirFaits } from './badges.ts'
import { questionsDuDefi } from './defi.ts'
import { JEUX_DE_CONQUETE, notionsDe, notionsDeConquete } from './jeux.ts'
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
  it('une erreur en retire 5, sans jamais passer sous zéro pour la partie', () => {
    const [a, b, c, ...reste] = CINQ as [string, string, string, string, string]
    const melee = partie([rep(a, 0), rep(b, 0), rep(c, 0, 'faux')])
    expect(palmaresDe([melee], midi(0)).xp).toBe(15)
    const ratee = partie([a, b, c].map((cle) => rep(cle, 1, 'faux')))
    expect(palmaresDe([melee, ratee], midi(1)).xp).toBe(15)
    expect(palmaresDe([melee, ratee, jouer(1, reste)], midi(1)).xp).toBe(35)
  })
  it('répondre au hasard ne paie pas', () => {
    const cles = notionsDe('drapeau').slice(0, 100).map((n) => n.id)
    const hasard = partie(cles.map((cle, i) => rep(cle, 0, i % 4 ? 'faux' : 'juste', 'qcm')))
    expect(palmaresDe([hasard], midi(0)).xp).toBe(0)
  })
  it('20 pour un défi fini, même raté, une fois par jour', () => {
    expect(palmaresDe([defi(0), defi(0)], midi(0)).xp).toBe(20)
    expect(palmaresDe([defi(0, 6)], midi(0)).xp).toBe(0)
  })
  it('le classement compte tout ce qui est gagné, et repart le lundi', () => {
    const vingt = notionsDe('drapeau').slice(0, 20).map((n) => n.id)
    const p = palmaresDe([jouer(5, vingt), jouer(6, CINQ), jouer(7, CINQ)], midi(7))
    expect(p.xp).toBe(300)
    expect(xpDeLaSemaine(p, semaineDe(jour(0)))).toBe(250)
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
  it('ont une image, et une matière différente par niveau, jusqu’au diamant', () => {
    for (const badge of BADGES) {
      const matieres = matieresDe(badge)
      expect(existsSync(`public/badges/${badge.id}.webp`), badge.id).toBe(true)
      expect(new Set(matieres).size, badge.id).toBe(badge.paliers.length)
      if (matieres.length > 1) expect(matieres.at(-1)).toBe('diamant')
    }
    for (const matiere of Object.keys(MATIERES)) expect(existsSync(`public/badges/ecaille-${matiere}.webp`), matiere).toBe(true)
  })

  it('un nouveau joueur n’en a aucun, une première partie en donne trois', () => {
    expect(niveaux([], 0).size).toBe(0)
    expect([...niveaux([jouer(0, CINQ)], 0)]).toEqual([['journee', 1], ['lecons', 1], ['xp', 1]])
  })
  it('un continent se gagne par paliers, et un oubli ne retire rien', () => {
    const codes = PAYS_INTERROGES['amerique-sud'].map((c) => `drapeau:${c}`)
    const appris = [0, 1, 2].map((n) => jouer(n, codes.slice(0, 6)))
    expect(niveaux(appris, 2).get('drapeau-amerique-sud')).toBe(3)
    const oublis = partie(codes.slice(0, 6).map((c) => rep(c, 20, 'faux')))
    expect(niveaux([...appris, oublis], 20).get('drapeau-amerique-sud')).toBe(3)
    expect(niveaux([0, 1, 2].map((n) => jouer(n, codes)), 2).get('drapeau-amerique-sud')).toBe(5)
  })
  it('un drapeau n’est départagé que si l’on connaît aussi ceux qui lui ressemblent', () => {
    const connaitre = (...codes: string[]) => palmaresDe([0, 1, 2].map((n) => jouer(n, codes.map((c) => `drapeau:${c}`))), midi(2)).sosies
    expect(connaitre('AU')).toBe(0)
    expect(connaitre('AU', 'NZ')).toBe(2)
    // La France ne ressemble à aucun autre drapeau du jeu.
    expect(connaitre('AU', 'NZ', 'FR')).toBe(2)
    // La Belgique va avec l'Allemagne, mais aussi avec le Tchad et la Roumanie : un groupe entier suffit.
    expect(connaitre('AU', 'NZ', 'BE', 'DE')).toBe(4)
    const oubli = [0, 1, 2].map((n) => jouer(n, ['drapeau:AU', 'drapeau:NZ']))
    expect(palmaresDe([...oubli, partie([rep('drapeau:NZ', 9, 'faux')])], midi(9)).sosies).toBe(2)
  })
  it('tout connaître donne tous ceux des pays, y compris là où la capitale n’est pas demandée', () => {
    const cles = notionsDeConquete().map((n) => n.cles)
    const obtenus = niveaux([0, 1, 2, 3, 4, 5].map((n) => jouer(n, cles.map((c) => c[n % c.length]!))), 5)
    for (const jeu of JEUX_DE_CONQUETE) expect(obtenus.get(`${jeu}-monde`)).toBe(1)
    expect([obtenus.get('tout'), obtenus.get('pays'), obtenus.get('continents')]).toEqual([1, 1, 1])
  })
  it('un pays est conquis sans sa silhouette, qui fait seulement gagner des kilomètres', () => {
    const cles = ['drapeau:KE', 'localisation:KE', 'capitale:KE:aller', 'capitale:KE:retour']
    const parties = [0, 1, 2].flatMap((n) => [jouer(n, cles.slice(0, 3)), jouer(n + 3, cles.slice(3))])
    const sans = palmaresDe(parties, midi(5))
    const avec = palmaresDe([...parties, ...[0, 1, 2].map((n) => jouer(n, ['silhouette:KE'], 1))], midi(5))
    expect([sans.conquis, avec.conquis]).toEqual([1, 1])
    expect(avec.xp).toBe(sans.xp + 30)
  })
  it('les silhouettes ont les leurs, par continent et pour le monde', () => {
    const cles = notionsDe('silhouette').map((n) => n.id)
    const obtenus = niveaux([0, 1, 2].map((n) => jouer(n, cles)), 2)
    expect([obtenus.get('silhouette-afrique'), obtenus.get('silhouette-oceanie'), obtenus.get('silhouette-monde')]).toEqual([5, 5, 1])
    expect(obtenus.has('pays')).toBe(false)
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

describe('la France', () => {
  it('fait gagner des kilomètres et ses badges, sans conquérir de pays', () => {
    const cles = [...notionsDe('france'), ...notionsDe('mers')].map((n) => n.id)
    const palmares = palmaresDe([0, 1, 2].map((n) => jouer(n, cles)), midi(2))
    expect(palmares.xp).toBe(3 * 10 * cles.length)
    expect(palmares).toMatchObject({ conquis: 0, continentsConquis: 0 })
    expect(Object.values(palmares.connus).flatMap((c) => Object.values(c)).every((n) => n === 0)).toBe(true)
  })
  it('donne tous ses badges à qui place tout, et les mers aussi', () => {
    const cles = [...notionsDe('france'), ...notionsDe('mers')].map((n) => n.id)
    const niveaux = niveauxDe(palmaresDe([0, 1, 2].map((n) => jouer(n, cles)), midi(2)), AUCUN_FAIT)
    for (const id of ['oceans', 'mers', 'villes', 'regions', 'departements', 'massifs', 'fleuves']) expect(niveaux.get(id), id).toBe(5)
    expect(niveaux.get('france')).toBe(1)
    expect([...niveaux.keys()].some((id) => id === 'pays' || id.startsWith('localisation'))).toBe(false)
  })
  it('un océan ne compte pas parmi les mers, et un oubli ne retire rien', () => {
    const cles = ['mers:Opacifique', 'mers:Oatlantique', 'mers:Onoire']
    const parties = [0, 1, 2].map((n) => jouer(n, cles))
    const oubli = partie([rep('mers:Opacifique', 20, 'faux')])
    expect(palmaresDe([...parties, oubli], midi(20)).lieuxConnus).toMatchObject({ oceans: 2, mers: 1, villes: 0 })
  })
  it('un lieu qui n’existe plus ne rapporte rien', () => {
    expect(palmaresDe([jouer(0, ['france:D99', 'drapeau:XX'])], midi(0)).xp).toBe(0)
  })
})
