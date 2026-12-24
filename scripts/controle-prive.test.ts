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

  it('ne réagit pas à un mot qui en contient un autre', () => {
    expect(chercher('a.md', 'dupont-exemples', mots)).toEqual([])
  })

  it('bloque les clés et les chemins de la machine', () => {
    const cle = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ')
    const compte = ['{"type":', '"service_account"}'].join(' ')
    const chemin = ['', 'Users', 'quelquun', 'projet'].join('/')
    for (const contenu of [cle, compte, chemin]) expect(chercher('a', contenu, [])).toHaveLength(1)
  })

  it('laisse passer un texte ordinaire', () => {
    expect(chercher('README.md', 'Un jeu pour apprendre les capitales.', mots)).toEqual([])
  })
})
