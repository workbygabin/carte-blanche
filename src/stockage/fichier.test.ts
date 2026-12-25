import { describe, expect, it } from 'vitest'
import { hasard } from '../moteur/hasard.ts'
import { midi, partie, rep } from '../moteur/outils-de-test.ts'
import { rejouer } from '../moteur/suivi.ts'
import { depuisFichier, nettoyerPseudo, versFichier } from './fichier.ts'
import type { Profil } from './support.ts'

const lea: Profil = { id: 'j1', pseudo: 'Léa', cree: midi(0), v: 1 }
const parties = [
  partie([rep('drapeau:FR', 0), rep('capitale:KE:aller', 0, 'faux', 'qcm')], { joueur: 'j1', jeu: 'drapeaux', filtre: 'europe', choisie: true }),
  partie([rep('localisation:MC', 1, 'neutre', 'carteMuette'), { ...rep('drapeau:FR', 1), rappel: true }], { joueur: 'j1', type: 'entrainement', close: false }),
]
const texte = versFichier({ profils: [lea], parties })
const avec = (change: (f: Record<string, any>) => void) => {
  const f = JSON.parse(texte)
  change(f)
  return JSON.stringify(f)
}

describe('fichier de sauvegarde', () => {
  it('se relit à l’identique', () => {
    expect(depuisFichier(texte)).toEqual({ profils: [lea], parties, ignorees: 0 })
  })

  it.each(['', 'bonjour', 'null', '[]', '{}', '{"format":"autre","v":1}'])('refuse un autre fichier : %s', (t) => {
    expect(() => depuisFichier(t)).toThrow('Ce fichier n’est pas une sauvegarde du jeu.')
  })

  it('refuse une sauvegarde plus récente ou abîmée, avec un message clair', () => {
    expect(() => depuisFichier(avec((f) => (f.v = 2)))).toThrow('version plus récente')
    expect(() => depuisFichier(avec((f) => delete f.parties))).toThrow('abîmée')
  })

  it.each<[string, (f: Record<string, any>) => void]>([
    ['une réponse illisible', (f) => (f.parties[0].reponses[1].resultat = 'bravo')],
    ['une clé inconnue', (f) => (f.parties[0].reponses[0].cle = '<b>')],
    ['une forme inconnue', (f) => (f.parties[0].reponses[0].forme = 'oral')],
    ['une date impossible', (f) => (f.parties[0].reponses[0].heure = -1e300)],
    ['un début impossible', (f) => (f.parties[0].debut = 1e300)],
    ['une partie sans réponse', (f) => (f.parties[0].reponses = [])],
    ['un type inconnu', (f) => (f.parties[0].type = 'triche')],
    ['une autre version', (f) => (f.parties[0].v = 2)],
    ['un joueur absent du fichier', (f) => (f.parties[0].joueur = 'j9')],
  ])('laisse de côté la partie, et seulement elle : %s', (_nom, change) => {
    expect(depuisFichier(avec(change))).toEqual({ profils: [lea], parties: [parties[1]], ignorees: 1 })
  })

  it('ne garde que les champs connus', () => {
    const lu = depuisFichier(avec((f) => {
      f.parties[0].triche = true
      f.parties[0].reponses[0].triche = true
      f.profils[0].email = 'x'
    }))
    expect(lu).toEqual({ profils: [lea], parties, ignorees: 0 })
  })

  it('résiste à 20 000 fichiers abîmés au hasard', () => {
    const h = hasard(7)
    const valeurs = [null, -1, 1e300, 0.5, '', 'x', [], {}, true, '__proto__']
    /** Remplace ou supprime une valeur, n'importe où dans le fichier. */
    const abimer = (objet: any) => {
      const cles = Object.keys(objet)
      const cle = cles[Math.floor(h() * cles.length)]
      if (cle === undefined) return
      if (typeof objet[cle] === 'object' && objet[cle] !== null && h() < 0.8) abimer(objet[cle])
      else if (h() < 0.3) delete objet[cle]
      else objet[cle] = valeurs[Math.floor(h() * valeurs.length)]
    }
    const messages = new Set<string>()
    for (let i = 0; i < 20_000; i++) {
      const f = JSON.parse(texte)
      for (let n = 0; n < 1 + (i % 4); n++) abimer(f)
      try {
        const lu = depuisFichier(JSON.stringify(f))
        rejouer(lu.parties, midi(5))
        // Ce qui a été accepté se réenregistre et se relit tel quel.
        expect(depuisFichier(versFichier(lu))).toEqual({ ...lu, ignorees: 0 })
      } catch (e) {
        messages.add((e as Error).message)
      }
    }
    expect([...messages].sort()).toEqual([
      'Ce fichier n’est pas une sauvegarde du jeu.',
      'Cette sauvegarde est abîmée.',
      'Cette sauvegarde vient d’une version plus récente du jeu. Recharge la page, puis réessaie.',
    ])
  })
})

describe('pseudo', () => {
  it.each([
    ['  Léa  ', 'Léa'],
    ['Le   Boss', 'Le Boss'],
    ['🎸', '🎸'],
    ['a'.repeat(30), 'a'.repeat(20)],
    ['🎸'.repeat(30), '🎸'.repeat(20)],
  ])('« %s » devient « %s »', (saisie, attendu) => expect(nettoyerPseudo(saisie)).toBe(attendu))

  it.each(['', '   ', '\u200b', '\n', 12, null, undefined])('refuse ce qui ne se voit pas : %j', (x) => expect(nettoyerPseudo(x)).toBeUndefined())
})
