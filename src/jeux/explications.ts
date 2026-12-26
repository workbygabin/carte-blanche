/** Ce qu'on dit après une réponse : jamais plus d'une phrase ou deux, et seulement si c'est sûr. */
import { differenceEntre } from '../../donnees/drapeaux-proches.ts'
import { lieuDe, typeDeLieu } from '../../donnees/lieux.ts'
import { regionDOutreMer } from '../../donnees/outre-mer.ts'
import { avecArticle, majuscule, nomsDesCapitales, paysDeCode } from '../../donnees/pays.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { ecart, ecrire } from '../reponses/ecriture.ts'
import type { Enonce } from './enonces.ts'
import { elementDe } from './jeux.ts'

/** Un pays montré après une erreur : son drapeau, et ce qu'il faut en retenir. */
export interface Fiche {
  code: string
  titre: string
  detail: string
}

/** À savoir sur ce pays, que la réponse soit bonne ou non. */
export const aSavoir = ({ jeu, cible }: Enonce): string | undefined =>
  jeu === 'capitale' ? cible.noteCapitale : jeu === 'drapeau' ? cible.note : undefined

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
  if (lieuDe(enonce.cible.code)) return [confusion && montre(confusion), situer(enonce.cible.code)].filter(Boolean).join(' ') || undefined
  if (confusion && enonce.jeu === 'localisation') return montre(confusion)
  return (confusion && enonce.jeu === 'drapeau' ? differenceEntre(enonce.cible.code, confusion) : undefined) ?? aSavoir(enonce)
}

/** « Gard : numéro 30, région Occitanie. », « Lyon : région Auvergne-Rhône-Alpes. » Rien pour une région. Outre-mer, le département et sa région ont le même nom. */
function situer(code: string): string | undefined {
  const { nom, region, note } = lieuDe(code)!
  if (note) return `${majuscule(nom)} : ${note}`
  const sienne = region && lieuDe(region)!.nom
  if (sienne && typeDeLieu(code) === 'villes') return `${nom} : région ${sienne}.`
  return sienne && `${nom} : numéro ${code.slice(1)}${sienne === nom ? '' : `, région ${sienne}`}.`
}

/** « Tu as montré le Brésil. » `position` : longitude et latitude du toucher. */
export function montre(code: string, position?: readonly [number, number]): string {
  const region = code === 'FR' && position ? regionDOutreMer(position) : undefined
  return region ? `Tu as montré ${region}, qui fait partie de la France.` : `Tu as montré ${avecArticle(elementDe(code))}.`
}

/** La bonne réponse, puis celle du joueur s'il a donné un autre pays du jeu. */
export function fiches({ cherche, cible }: Enonce, verdict: Verdict): Fiche[] {
  const fiche = (code: string, role: string): Fiche => {
    const p = elementDe(code)
    return cherche === 'capitale' && p.capitales?.length
      ? { code, titre: nomsDesCapitales(paysDeCode(code)), detail: role ? `${p.nom}, ${role}` : p.nom }
      : { code, titre: majuscule(p.nom), detail: majuscule(role) || 'Bonne réponse' }
  }
  const confusion = 'confusion' in verdict ? verdict.confusion : undefined
  return [fiche(cible.code, ''), ...(confusion ? [fiche(confusion, 'ta réponse')] : [])]
}
