/** Ce qu'on dit après une réponse : jamais plus d'une phrase ou deux, et seulement si c'est sûr. */
import { differenceEntre } from '../../donnees/drapeaux-proches.ts'
import { regionDOutreMer } from '../../donnees/outre-mer.ts'
import { avecArticle, majuscule, nomsDesCapitales, paysDeCode } from '../../donnees/pays.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { ecart, ecrire } from '../reponses/ecriture.ts'
import type { Enonce } from './enonces.ts'

/** Un pays montré après une erreur : son drapeau, et ce qu'il faut en retenir. */
export interface Fiche {
  code: string
  titre: string
  detail: string
}

/** À savoir sur ce pays, que la réponse soit bonne ou non. */
export const aSavoir = ({ jeu, pays }: Enonce): string | undefined =>
  jeu === 'capitale' ? pays.noteCapitale : jeu === 'drapeau' ? pays.note : undefined

/**
 * « On dit aussi : Pékin. » Une réponse juste n'est jamais remplacée par un autre nom : on dit que les deux existent,
 * sauf si la précision sur le pays l'explique déjà.
 */
export function direAussi(verdict: Verdict | undefined, precision: string | undefined): string | undefined {
  if (verdict?.type !== 'juste' || !verdict.nomDuJeu || precision?.includes(verdict.nomDuJeu)) return undefined
  const memeMot = ecart(ecrire(verdict.nom), ecrire(verdict.nomDuJeu)) <= 1 // « Iraq » et « Irak »
  return `On ${memeMot ? 'écrit' : 'dit'} aussi : ${verdict.nomDuJeu}.`
}

export function expliquer(enonce: Enonce, verdict: Verdict): string | undefined {
  if ('message' in verdict && verdict.message) return verdict.message
  const confusion = 'confusion' in verdict ? verdict.confusion : undefined
  if (confusion && enonce.jeu === 'localisation') return montre(confusion)
  return (confusion && enonce.jeu === 'drapeau' ? differenceEntre(enonce.pays.code, confusion) : undefined) ?? aSavoir(enonce)
}

/** « Tu as montré le Brésil. » `position` : longitude et latitude du toucher. */
export function montre(code: string, position?: readonly [number, number]): string {
  const region = code === 'FR' && position ? regionDOutreMer(position) : undefined
  return region ? `Tu as montré ${region}, qui fait partie de la France.` : `Tu as montré ${avecArticle(paysDeCode(code))}.`
}

/** La bonne réponse, puis celle du joueur s'il a donné un autre pays du jeu. */
export function fiches({ cherche, pays }: Enonce, verdict: Verdict): Fiche[] {
  const fiche = (code: string, role: string): Fiche => {
    const p = paysDeCode(code)
    return cherche === 'capitale' && p.capitales.length
      ? { code, titre: nomsDesCapitales(p), detail: role ? `${p.nom}, ${role}` : p.nom }
      : { code, titre: p.nom, detail: majuscule(role) || 'Bonne réponse' }
  }
  const confusion = 'confusion' in verdict ? verdict.confusion : undefined
  return [fiche(pays.code, ''), ...(confusion ? [fiche(confusion, 'ta réponse')] : [])]
}
