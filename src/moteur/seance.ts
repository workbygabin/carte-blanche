import type { Question } from './composer.ts'
import type { Forme, Partie, Reponse, Resultat } from './journal.ts'
import { notionDe } from './suivi.ts'

/** Une partie en train d'être jouée : ses réponses, et ses questions passées et prévues. */
export interface Seance {
  partie: Partie
  questions: Question[]
}

/** Nombre d'autres questions avant qu'une erreur ne revienne. */
const ECART = 3

export const questionCourante = ({ partie, questions }: Seance): Question | undefined => questions[partie.reponses.length]

/** Enregistre la réponse à la question en cours. Une erreur revient un peu plus loin, une seule fois. */
export function repondre(seance: Seance, forme: Forme, resultat: Resultat, heure: number): Seance {
  const { partie } = seance
  const rang = partie.reponses.length
  const question = seance.questions[rang]
  if (!question) throw new Error('La partie est terminée')

  const questions = [...seance.questions]
  const memeNotion = (q: Question) => notionDe(q.cle) === notionDe(question.cle)
  // Un défi a dix questions pour tout le monde : une erreur n'y revient pas.
  if (partie.type !== 'defi' && resultat === 'faux' && !questions.slice(0, rang).some(memeNotion)) {
    // Le retour prend la place du rappel déjà prévu pour cette notion, sinon de la dernière question.
    const prevues = questions.splice(rang + 1)
    const aRetirer = prevues.findIndex(memeNotion)
    const derniere = prevues.findLastIndex((q) => q.role !== 'retour')
    if (aRetirer >= 0) prevues.splice(aRetirer, 1)
    else if (derniere >= 0) prevues.splice(derniere, 1)
    prevues.splice(ECART, 0, { ...question, role: 'retour' })
    questions.push(...prevues)
  }
  const rappel = question.role === 'rappel' || question.role === 'retour'
  const reponse: Reponse = { cle: question.cle, forme, resultat, heure, ...(rappel ? { rappel } : {}) }
  return { questions, partie: { ...partie, reponses: [...partie.reponses, reponse] } }
}
