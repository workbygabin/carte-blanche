/** Fichier de sauvegarde : pour changer d'appareil, ou garder une copie. */
import { SITE } from '../config/site.ts'
import type { Partie, Reponse } from '../moteur/journal.ts'
import type { Profil } from './support.ts'

export interface Sauvegarde {
  profils: Profil[]
  parties: Partie[]
}

export const versFichier = ({ profils, parties }: Sauvegarde): string =>
  JSON.stringify({ format: SITE.cleDeStockage, v: 1, profils, parties })

type Objet = Record<string, unknown>
const estObjet = (x: unknown): x is Objet => typeof x === 'object' && x !== null && !Array.isArray(x)
const estId = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)
const parmi = <T extends string>(x: unknown, liste: readonly T[]): x is T => liste.includes(x as T)
/** Une date impossible empêcherait le site de s'ouvrir : le calcul du jour échouerait à chaque fois. */
const estDate = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 8.64e15

const PSEUDO_MAX = 20

/** Un pseudo propre, ou rien s'il ne contient aucun caractère visible. */
export function nettoyerPseudo(x: unknown): string | undefined {
  if (typeof x !== 'string') return
  const pseudo = [...x.replace(/\s+/g, ' ').trim()].slice(0, PSEUDO_MAX).join('').trim()
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(pseudo) ? pseudo : undefined
}

function lireReponse(x: unknown): Reponse | undefined {
  if (!estObjet(x)) return
  const { cle, forme, resultat, heure, rappel } = x
  if (typeof cle !== 'string' || !/^[\w-]{1,40}(:[\w-]{1,40}){1,2}$/.test(cle)) return
  if (!parmi(forme, ['qcm', 'ecrit', 'carte4', 'carteMuette']) || !parmi(resultat, ['juste', 'faux', 'neutre']) || !estDate(heure)) return
  return { cle, forme, resultat, heure, ...(rappel === true ? { rappel } : {}) }
}

function lirePartie(x: unknown): Partie | undefined {
  if (!estObjet(x) || x.v !== 1 || !Array.isArray(x.reponses)) return
  const { id, joueur, type, jeu, filtre, choisie, debut, close } = x
  const reponses = x.reponses.map(lireReponse).filter((r) => r !== undefined)
  if (!estId(id) || !estId(joueur) || !parmi(type, ['normale', 'entrainement', 'defi']) || !estDate(debut)) return
  // Une seule réponse illisible fausserait la suite de la partie : on l'écarte en entier.
  if (!reponses.length || reponses.length < x.reponses.length) return
  return {
    id,
    joueur,
    type,
    ...(estId(jeu) ? { jeu } : {}),
    ...(estId(filtre) ? { filtre } : {}),
    ...(choisie === true ? { choisie } : {}),
    debut,
    close: close === true,
    reponses,
    v: 1,
  }
}

function lireProfil(x: unknown): Profil | undefined {
  if (!estObjet(x) || !estId(x.id) || !estDate(x.cree)) return
  const pseudo = nettoyerPseudo(x.pseudo)
  return pseudo ? { id: x.id, pseudo, cree: x.cree, v: 1 } : undefined
}

/** Lit un fichier de sauvegarde sans jamais lui faire confiance. `ignorees` : parties illisibles ou sans joueur. */
export function depuisFichier(texte: string): Sauvegarde & { ignorees: number } {
  let contenu: unknown
  try {
    contenu = JSON.parse(texte)
  } catch {
    contenu = undefined
  }
  if (!estObjet(contenu) || contenu.format !== SITE.cleDeStockage) throw new Error('Ce fichier n’est pas une sauvegarde du jeu.')
  if (contenu.v !== 1) throw new Error('Cette sauvegarde vient d’une version plus récente du jeu. Recharge la page, puis réessaie.')
  if (!Array.isArray(contenu.profils) || !Array.isArray(contenu.parties)) throw new Error('Cette sauvegarde est abîmée.')

  const profils = contenu.profils.map(lireProfil).filter((p) => p !== undefined)
  const connus = new Set(profils.map((p) => p.id))
  const parties = contenu.parties.map(lirePartie).filter((p) => p !== undefined && connus.has(p.joueur)) as Partie[]
  return { profils, parties, ignorees: contenu.parties.length - parties.length }
}
