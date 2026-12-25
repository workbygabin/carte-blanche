import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { chercher, lireMots } from './controle-prive.ts'

const mots = lireMots('# commentaire\n\nDupont-Exemple\nété secret\n')

describe('contrôle avant publication', () => {
  it('ignore les commentaires et les lignes vides de la liste', () => {
    expect(mots).toEqual(['dupont-exemple', 'ete secret'])
  })

  it('trouve un mot privé malgré la casse et les accents', () => {
    expect(chercher('a.md', 'signé DUPONT-EXEMPLE', mots)).toHaveLength(1)
    expect(chercher('a.md', 'un Ete Secret.', mots)).toHaveLength(1)
  })

  it('le trouve aussi dans un nom de fichier, sans répéter le mot', () => {
    const [alerte] = chercher('docs/dupont-exemple.md', 'rien', mots)
    expect(alerte?.quoi).toBe('mot privé n° 1 de la liste')
  })

  it.each([
    ['une espace', 'dupont exemple'],
    ['une espace insécable', 'dupont\u00a0exemple'],
    ['son code HTML', 'dupont&nbsp;exemple'],
    ['un point, dans une adresse', 'ete.secret@example.com'],
    ['un tiret bas', 'ete_secret.png'],
    ['un retour à la ligne', 'été\nsecret'],
    ['un retour à la ligne dans un commentaire', ' * signé Dupont\n * Exemple'],
    ['rien', 'DupontExemple'],
  ])('trouve un nom composé séparé par %s', (_nom, texte) => {
    expect(chercher('a.md', texte, mots)).toHaveLength(1)
  })

  it('ne réagit pas à un mot qui en contient un autre', () => {
    for (const texte of ['dupont-exemples', 'dupontexemples', 'un été, puis un secret']) expect(chercher('a.md', texte, mots)).toEqual([])
  })

  it('bloque les clés et les chemins de la machine', () => {
    const cle = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ')
    const compte = ['{"type":', '"service_account"}'].join(' ')
    const chemin = ['', 'Users', 'quelquun', 'projet'].join('/')
    for (const contenu of [cle, compte, chemin]) expect(chercher('a', contenu, [])).toHaveLength(1)
  })

  // Écrits en morceaux : sinon, ce fichier serait lui-même bloqué.
  it('bloque une adresse e-mail, un téléphone et un nom d’appareil', () => {
    const adresse = ['quelquun', 'courrier.fr'].join('@')
    const telephone = ['06', '12', '34', '56', '78'].join(' ')
    const appareil = ['iPhone', 'de', 'Quelquun'].join(' ')
    for (const contenu of [adresse, telephone, appareil]) expect(chercher('a', contenu, [])).toHaveLength(1)
    expect(chercher('a', 'joueur@example.com', [])).toEqual([])
  })

  it('laisse passer un texte ordinaire', () => {
    expect(chercher('README.md', 'Un jeu pour apprendre les capitales.', mots)).toEqual([])
  })
})

it('laisse passer les coordonnées des mentions légales, mais aucune autre', () => {
  expect(chercher('editeur.ts', readFileSync(new URL('../src/config/editeur.ts', import.meta.url), 'utf8'), [])).toEqual([])
  expect(chercher('a.ts', ['quelqu.un', 'gmail.com'].join('@'), [])).toHaveLength(1)
  expect(chercher('a.ts', ['+33 6', '12 34 56 78'].join(' '), [])).toHaveLength(1)
})
