/** La carte à conquérir : l'étape de chaque pays, tous jeux confondus. */
import { TOUS_LES_PAYS } from '../../donnees/perimetre.ts'
import { type Crans, cransDe, type Suivis } from '../moteur/suivi.ts'
import type { Zone } from '../carte/zones.ts'
import { type Jeu, JEUX_DE_CONQUETE, lireCle, notionsDe } from './jeux.ts'

export interface Conquete {
  /** 0 : à découvrir. 1 : au moins une bonne réponse. 2 : tout est au moins « Presque ». 3 : tout est « Connu ». */
  etape: Crans
  /** L'étape de chaque jeu qui existe pour ce pays. */
  jeux: Partial<Record<Jeu, Crans>>
  /** Un pays conquis dont on connaît aussi la forme : un contour doré, en plus de sa couleur. */
  dore: boolean
}

/** Pour chaque pays, par son code. Une capitale disputée n'est jamais demandée : elle ne compte pas. */
export function conquetes(suivis: Suivis): Map<string, Conquete> {
  const jeux = new Map<string, Conquete['jeux']>(TOUS_LES_PAYS.map((code) => [code, {}]))
  for (const jeu of JEUX_DE_CONQUETE) for (const n of notionsDe(jeu)) jeux.get(lireCle(n.id).code)![jeu] = cransDe(n, suivis.get(n.id))
  const formes = new Set(notionsDe('silhouette').filter((n) => cransDe(n, suivis.get(n.id)) === 3).map((n) => lireCle(n.id).code))
  return new Map(
    [...jeux].map(([code, parJeu]) => {
      const crans = Object.values(parJeu)
      const moindre = Math.min(...crans) as Crans
      const etape = moindre >= 2 ? moindre : crans.some((n) => n > 0) ? 1 : 0
      return [code, { jeux: parJeu, etape, dore: etape === 3 && formes.has(code) }]
    }),
  )
}

/** Codes des pays d'une zone, du plus connu au moins connu. */
export const paysDe = (zone: Zone): string[] => notionsDe('drapeau', zone).map((n) => lireCle(n.id).code)

/** Nombre de pays à chaque étape. */
export function compterEtapes(codes: readonly string[], carte: ReadonlyMap<string, Conquete>): [number, number, number, number] {
  const nombres: [number, number, number, number] = [0, 0, 0, 0]
  for (const code of codes) nombres[carte.get(code)!.etape]++
  return nombres
}

/** Les pays commencés les plus près d'être conquis. */
export function presqueConquis(codes: readonly string[], carte: ReadonlyMap<string, Conquete>, nombre: number): string[] {
  const part = (code: string) => {
    const crans = Object.values(carte.get(code)!.jeux)
    return crans.reduce<number>((somme, n) => somme + n, 0) / crans.length
  }
  return codes
    .filter((code) => [1, 2].includes(carte.get(code)!.etape))
    .sort((a, b) => part(b) - part(a))
    .slice(0, nombre)
}
