/**
 * Corrige une réponse écrite.
 *
 * Une faute est tolérée seulement si la saisie est plus proche de la bonne réponse
 * que de tout autre pays, capitale, ville connue ou faux ami.
 */
import { differenceEntre, jumeauDe } from '../../donnees/drapeaux-proches.ts'
import { A_PRECISER, FAUX_AMIS } from '../../donnees/faux-amis.ts'
import { enumerer, PAYS, paysDeCode } from '../../donnees/pays.ts'
import { DE, ecart, ecartMinimal, type Ecriture, ecrire, motsDe, tolerance } from './ecriture.ts'

/** Ce qu'il faut écrire : le nom d'un pays, ou sa capitale. */
export interface Cible {
  nature: 'pays' | 'capitale'
  code: string
}

export type Verdict =
  /**
   * `nom` : la réponse du joueur, bien écrite. `faute` : il fallait l'écrire autrement.
   * `nomDuJeu` : « Pékin » pour « Beijing ». Absent si le joueur a donné ce nom-là.
   */
  | { type: 'juste'; nom: string; faute: boolean; nomDuJeu?: string }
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
    ...p.capitales.flatMap((c) => [
      ...[c.nom, ...(c.variantes ?? [])].map((nom) => forme('capitale', nom, p.code, c.nom)),
      ...(c.fautes ?? []).map((faute) => ({ ...forme('capitale', c.nom, p.code), ...ecrire(faute) })),
    ]),
    ...[...(p.villes ?? []), ...Object.keys(p.refus ?? {}), ...Object.keys(p.neutres ?? {})].map((nom) => forme('ville', nom, p.code)),
  ]),
  ...FAUX_AMIS.map(({ nom }) => forme('fauxami', nom)),
  ...A_PRECISER.map(({ nom }) => forme('fauxami', nom)),
]

const PRECISIONS = A_PRECISER.map((p) => ({ ...p, ...ecrire(p.nom) }))

/** « République du Congo », « Fédération de Russie »… */
const TITREES = FORMES.filter((f) => f.fin)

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

function nomDuJeuPour({ nom, usuel }: Forme): string | undefined {
  const principal = usuel.replace(/ \(.*/, '') // « Kyiv (Kiev) »
  return nom === usuel || nom === principal ? undefined : principal
}

/** « Royaume de Belgique » → « Belgique », mais « République du Congo » est déjà un nom complet. */
function sansTitre(saisie: Ecriture): Ecriture {
  if (!saisie.fin) return saisie
  const complet = laPlusProche(saisie, TITREES)
  return complet.ecart <= tolerance(complet.forme) ? saisie : sansTitre(saisie.fin)
}

/** « Ville de Panama », « Mexico City » → « Panama », « Mexico ». */
function sansVille(texte: string): Ecriture {
  const mots = motsDe(texte)
  const debut = mots[0] === 'ville' && DE.has(mots[1] ?? '') ? 2 : 0
  const fin = ['ville', 'city'].includes(mots.at(-1) ?? '') ? -1 : mots.length
  return ecrire(mots.slice(debut, fin).join(' '))
}

/** « Au Japon », « De l'Italie », « C'est Tokyo » → « Japon », « l'Italie », « Tokyo » : la question invite à répondre ainsi. */
const sansDebut = (reponse: string) =>
  reponse.replace(/^\s*(?:c\s?['’]?\s?est|ce\s+sont)(?:\s+|$)/i, '').replace(/^\s*(?:(?:aux?|[àa]|en|du|des|de)(?:\s+|$)|d\s?['’]\s?)/i, '')

export function corriger(reponse: string, cible: Cible): Verdict {
  const texte = sansDebut(reponse)
  const saisie = ecrire(texte)
  const verdict = corrigerNom(sansTitre(saisie), cible)
  if (verdict.type === 'juste') return verdict

  // La réponse peut se lire autrement : ce qui a été retiré faisait partie du nom (« République de dominicaine », « Au Dhabi »), ou « Ville de Panama ».
  for (const lecture of [saisie, ecrire(reponse), ...(cible.nature === 'capitale' ? [sansVille(texte)] : [])]) {
    const v = corrigerNom(lecture, cible)
    if (v.type === 'juste') return v
  }
  // « Sucre et La Paz », « Pays-Bas (Hollande) » : une bonne réponse, et rien qui désigne autre chose.
  const noms = texte.split(/\s(?:et|ou|-)\s|[,;/&+()]/i).map(ecrire).filter((nom) => nom.texte)
  const lus = noms.length > 1 ? noms.map((nom) => corrigerNom(nom, cible)) : []
  const justes = lus.filter((v) => v.type === 'juste')
  if (justes.length > 0 && lus.every((v) => v.type === 'juste' || v.type === 'preciser'))
    return { type: 'juste', nom: enumerer([...new Set(justes.map((v) => v.nom))]), faute: justes.some((v) => v.faute) }
  return verdict
}

function corrigerNom(saisie: Ecriture, { nature, code }: Cible): Verdict {
  if (!saisie.texte) return { type: 'vide' }

  const attendues = FORMES.filter((f) => f.nature === nature && f.code === code)
  const attendue = laPlusProche(saisie, attendues)
  const nomDuJeu = nomDuJeuPour(attendue.forme)
  const juste = (faute: boolean): Verdict => ({ type: 'juste', nom: attendue.forme.nom, faute, ...(nomDuJeu ? { nomDuJeu } : {}) })
  if (attendue.ecart === 0) return juste(false)

  if (nature === 'pays') {
    // Une faute au plus : à deux, « Mexique » passerait pour « Amérique ».
    const precision = PRECISIONS.find((p) => p.pour.includes(code) && ecart(saisie, p) <= Math.min(1, tolerance(p)))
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
  // « Hollande » désigne aussi les Pays-Bas, même s'il faudrait préciser devant leur propre drapeau.
  if (verdict.type === 'juste' || !jumeau || !['juste', 'preciser'].includes(corriger(texte, { nature: 'pays', code: jumeau }).type)) return verdict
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
  const { capitales, neutres, refus } = paysDeCode(cible.code)
  if (cible.nature === 'pays') {
    const quoi = f.nature !== 'capitale' ? 'dans ce pays' : capitales.length > 1 ? 'une de ses capitales' : 'sa capitale'
    return { type: 'preciser', message: `C’est ${quoi}. On cherche le nom du pays.` }
  }
  if (f.nature === 'pays') return { type: 'preciser', message: 'C’est le nom du pays. On cherche sa capitale.' }
  const neutre = neutres?.[f.nom]
  if (neutre) return { type: 'neutre', message: neutre }
  return { type: 'faux', message: refus?.[f.nom] ?? `${f.nom} se trouve bien dans ce pays, mais ce n’est pas la capitale.` }
}
