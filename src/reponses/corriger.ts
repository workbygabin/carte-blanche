/**
 * Corrige une réponse écrite.
 *
 * Une faute est tolérée seulement si la saisie est plus proche de la bonne réponse
 * que de tout autre pays, capitale, ville connue ou faux ami.
 */
import { differenceEntre, jumeauDe } from '../../donnees/drapeaux-proches.ts'
import { A_PRECISER, FAUX_AMIS } from '../../donnees/faux-amis.ts'
import { PAYS, paysDeCode } from '../../donnees/pays.ts'
import { ecart, ecartMinimal, type Ecriture, ecrire, tolerance } from './ecriture.ts'

/** Ce qu'il faut écrire : le nom d'un pays, ou sa capitale. */
export interface Cible {
  nature: 'pays' | 'capitale'
  code: string
}

export type Verdict =
  /** `nom` : le nom du pays ou de la capitale, bien écrit. `faute` : il fallait l'écrire autrement. */
  | { type: 'juste'; nom: string; faute: boolean }
  /** Rien à corriger, par exemple « La » seul. */
  | { type: 'vide' }
  /** Une faute de trop : second essai. */
  | { type: 'presque' }
  /** Réponse incomplète : on peut réécrire, sans pénalité. */
  | { type: 'preciser'; message: string }
  /** Ni gain ni perte. `confusion` : le pays auquel correspond la saisie. */
  | { type: 'neutre'; confusion?: string; message: string }
  | { type: 'faux'; confusion?: string; message?: string }

interface Forme extends Ecriture {
  nature: 'pays' | 'capitale' | 'ville' | 'fauxami'
  code?: string
  nom: string
  /** « États-Unis » pour « USA ». */
  usuel: string
}

const forme = (nature: Forme['nature'], nom: string, code?: string, usuel = nom): Forme => ({ ...ecrire(nom), nature, nom, code, usuel })

const FORMES: readonly Forme[] = [
  ...PAYS.flatMap((p) => [
    ...[p.nom, ...(p.variantes ?? [])].map((nom) => forme('pays', nom, p.code, p.nom)),
    ...p.capitales.flatMap((c) => [c.nom, ...(c.variantes ?? [])].map((nom) => forme('capitale', nom, p.code, c.nom))),
    ...[...(p.villes ?? []), ...Object.keys(p.refus ?? {}), ...Object.keys(p.neutres ?? {})].map((nom) => forme('ville', nom, p.code)),
  ]),
  ...FAUX_AMIS.map(({ nom }) => forme('fauxami', nom)),
  ...A_PRECISER.map(({ nom }) => forme('fauxami', nom)),
]

const PRECISIONS = A_PRECISER.map((p) => ({ ...p, ...ecrire(p.nom) }))

/** Une saisie qui se prononce comme un nom désigne bien ce nom. */
const MEME_NOM = 0.5

interface Proche {
  forme: Forme
  ecart: number
}

/** La forme la plus proche. Au-delà de `limite`, inutile de chercher. */
function laPlusProche(saisie: Ecriture, formes: readonly Forme[], limite = Infinity): Proche {
  let meilleure = { forme: formes[0]!, ecart: limite }
  for (const f of formes) {
    if (ecartMinimal(saisie, f) >= meilleure.ecart) continue
    const e = ecart(saisie, f)
    if (e < meilleure.ecart) meilleure = { forme: f, ecart: e }
  }
  return meilleure
}

export function corriger(texte: string, { nature, code }: Cible): Verdict {
  const saisie = ecrire(texte)
  if (!saisie.texte) return { type: 'vide' }

  const attendues = FORMES.filter((f) => f.nature === nature && f.code === code)
  const attendue = laPlusProche(saisie, attendues)
  const juste = (faute: boolean): Verdict => ({ type: 'juste', nom: attendue.forme.usuel, faute })
  if (attendue.ecart === 0) return juste(false)

  if (nature === 'pays') {
    const precision = PRECISIONS.find((p) => p.pour.includes(code) && ecart(saisie, p) <= MEME_NOM)
    if (precision) return { type: 'preciser', message: precision.message }
  }

  // Luxembourg est un pays et sa capitale : une même écriture ne se fait pas concurrence.
  const memes = new Set(attendues.map((f) => f.texte))
  const autres = FORMES.filter((f) => !memes.has(f.texte))
  const exacte = autres.find((f) => f.texte === saisie.texte)
  // Aucune faute n'est tolérée au-delà de 3 : plus loin, un autre nom ne compte plus.
  const autre = exacte ? { forme: exacte, ecart: 0 } : laPlusProche(saisie, autres, 4)

  const permis = tolerance(attendue.forme)
  if (attendue.ecart <= permis && attendue.ecart < autre.ecart) return juste(true)
  // Un autre nom, écrit exactement ou à l'oreille : pas de second essai, sauf si le doute est permis.
  const sureDAutre = autre.ecart === 0 || (autre.ecart <= MEME_NOM && attendue.ecart > permis)
  if (!sureDAutre && permis > 0 && attendue.ecart <= permis + 1) return { type: 'presque' }
  if (autre.ecart <= tolerance(autre.forme)) return autreNom(autre.forme, attendue, { nature, code })
  return { type: 'faux' }
}

/** Comme `corriger`, mais confondre deux drapeaux presque identiques ne coûte rien. */
export function corrigerDrapeau(texte: string, code: string): Verdict {
  const verdict = corriger(texte, { nature: 'pays', code })
  const jumeau = jumeauDe(code)
  if (verdict.type === 'juste' || !jumeau || corriger(texte, { nature: 'pays', code: jumeau }).type !== 'juste') return verdict
  return { type: 'neutre', confusion: jumeau, message: differenceEntre(code, jumeau)! }
}

/** Le joueur a écrit le nom d'autre chose : on lui dit quoi, si ça l'aide. */
function autreNom(f: Forme, attendue: Proche, cible: Cible): Verdict {
  if (f.nature === 'fauxami') {
    // L'explication n'a de sens que si les deux noms se ressemblent.
    const proche = attendue.ecart <= tolerance(attendue.forme)
    return { type: 'faux', ...(proche ? { message: FAUX_AMIS.find((a) => a.nom === f.nom)?.explication } : {}) }
  }
  if (f.code !== cible.code) return { type: 'faux', ...(f.nature === cible.nature ? { confusion: f.code } : {}) }
  if (cible.nature === 'pays')
    return { type: 'preciser', message: f.nature === 'capitale' ? 'C’est sa capitale. On cherche le nom du pays.' : 'C’est dans ce pays. On cherche le nom du pays.' }
  if (f.nature === 'pays') return { type: 'preciser', message: 'C’est le nom du pays. On cherche sa capitale.' }
  const { neutres, refus } = paysDeCode(cible.code)
  const neutre = neutres?.[f.nom]
  if (neutre) return { type: 'neutre', message: neutre }
  return { type: 'faux', message: refus?.[f.nom] ?? `${f.nom} se trouve bien dans ce pays, mais ce n’est pas la capitale.` }
}
