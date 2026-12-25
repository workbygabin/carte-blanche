/** Le défi du jour : dix questions tirées de la date, donc les mêmes pour tout le monde. */
import type { Question } from '../moteur/composer.ts'
import { hasard, melanger } from '../moteur/hasard.ts'
import type { Partie } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { type Jeu, notionsDe } from './jeux.ts'

export const QUESTIONS_DU_DEFI = 10

/** Un jeu par question. Le dixième change avec les jours. */
const JEUX: readonly Jeu[] = ['drapeau', 'capitale', 'localisation', 'drapeau', 'capitale', 'localisation', 'drapeau', 'capitale', 'localisation']

/** Des pays les plus connus aux plus rares : tout le monde en trouve, et personne n'est sûr de tout trouver. */
export function questionsDuDefi(jour: number): Question[] {
  const tirer = hasard(`defi:${jour}`)
  const jeux = [...JEUX, JEUX[jour % 3]!]
  const vus = new Set<string>()
  return jeux.map((jeu, i) => {
    const notions = notionsDe(jeu)
    const tranche = notions.slice(Math.floor((notions.length * i) / jeux.length), Math.floor((notions.length * (i + 1)) / jeux.length))
    // Un pays ne sert qu'une fois : sinon, une question donnerait la réponse d'une autre.
    const notion = melanger(tranche, tirer).find((n) => !vus.has(n.id.split(':')[1]!))!
    vus.add(notion.id.split(':')[1]!)
    return { cle: melanger(notion.cles, tirer)[0]!, guidee: true, role: 'defi' }
  })
}

/** Ce qui décide des choix proposés. Ceux du défi doivent être les mêmes pour tous. */
export const graineDe = (partie: Pick<Partie, 'id' | 'type' | 'debut'>): string => (partie.type === 'defi' ? `defi:${jourDe(partie.debut)}` : partie.id)

/** Le défi de ce jour, s'il est commencé. Deux appareils sans Internet peuvent en avoir fait deux : seul le premier compte. */
export const defiDuJour = (parties: Iterable<Partie>, jour: number): Partie | undefined =>
  [...parties].filter((p) => p.type === 'defi' && jourDe(p.debut) === jour).sort((a, b) => a.debut - b.debut || (a.id < b.id ? -1 : 1))[0]

export const scoreDe = (partie: Partie): number => partie.reponses.filter((r) => r.resultat === 'juste').length
export const defiFini = (partie: Partie): boolean => partie.reponses.length >= QUESTIONS_DU_DEFI
