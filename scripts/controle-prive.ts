/**
 * Empêche de publier une clé, un chemin de la machine ou un mot privé.
 *
 *   node scripts/controle-prive.ts --index            fichiers prêts à être commités
 *   node scripts/controle-prive.ts --message FICHIER  message de commit
 *   node scripts/controle-prive.ts --tout             tous les fichiers suivis par Git
 *
 * La liste des mots privés vit HORS du repo (`../mots-prives.txt`, ou le chemin
 * donné par MOTS_PRIVES) : la ranger ici publierait ce qu'elle doit protéger.
 * En ligne, où cette liste n'existe pas, seuls les motifs généraux sont cherchés.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export interface Alerte {
  ou: string
  quoi: string
}

const MOTIFS: { nom: string; motif: RegExp }[] = [
  { nom: 'clé privée', motif: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { nom: 'compte de service Google', motif: /"type"\s*:\s*"service_account"/ },
  { nom: 'jeton GitHub', motif: /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/ },
  { nom: 'clé d’API Google', motif: /\bAIza[A-Za-z0-9_-]{35}\b/ },
  { nom: 'chemin de la machine', motif: /(\/Users\/|\/home\/(?!runner\b)|[A-Z]:\\Users\\)[A-Za-z0-9._-]+/ },
  { nom: 'chemin de la machine', motif: /(%2FUsers%2F|-Users-|\/Volumes\/|\/var\/folders\/)[A-Za-z0-9]/ },
  { nom: 'adresse e-mail', motif: /[A-Za-z0-9._%+-]{2,}@(?!example\.|anthropic\.com)[A-Za-z0-9-]{2,}\.(com|fr|net|org|me|io|eu)\b/ },
  { nom: 'numéro de téléphone', motif: /(?<![\d.,-])(\+33 ?|0)[67]([ .]?\d{2}){4}(?![\d.])/ },
  { nom: 'nom d’appareil', motif: /\b(MacBook|iPhone|iPad|iMac)[- ](Pro[- ]|Air[- ])?(de |de-|d’|d')[A-Z]/ },
]

/** Publics par choix, et eux seuls : la clé Web de Firebase, qui ne donne aucun droit, et les coordonnées des mentions légales. */
const PUBLICS = [
  ['AIza', 'SyDCxS22wwFD6-U09Bi5ShSISph2NwpfL0Q'],
  ['workbygabin', '@gmail.com'],
  ['+33 7', ' 87 97 04 96'],
].map((morceaux) => morceaux.join(''))

export function normaliser(texte: string): string {
  return texte
    .replace(/&(nbsp|#160|#xa0);/gi, ' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

/** Reconnaît un mot de la liste. Un nom composé se reconnaît quel que soit ce qui sépare ses morceaux : retour à la ligne, point, rien… */
const motifDe = (mot: string) => {
  const morceaux = mot.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  return new RegExp(`(?<![\\p{L}\\p{N}])${morceaux.join('[^\\p{L}\\p{N}]{0,12}')}(?![\\p{L}\\p{N}])`, 'u')
}

/** Un mot par ligne ; les lignes vides et celles qui commencent par # sont ignorées. */
export function lireMots(contenu: string): string[] {
  return contenu
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map(normaliser)
}

export function chercher(ou: string, contenu: string, mots: string[]): Alerte[] {
  const alertes: Alerte[] = []
  const reste = PUBLICS.reduce((texte, connu) => texte.replaceAll(connu, ''), contenu)
  for (const { nom, motif } of MOTIFS) if (motif.test(reste)) alertes.push({ ou, quoi: nom })
  const texte = normaliser(`${ou}\n${contenu}`)
  for (const [i, mot] of mots.entries()) {
    // On ne répète pas le mot : ce message peut finir dans un journal public.
    if (motifDe(mot).test(texte)) alertes.push({ ou, quoi: `mot privé n° ${i + 1} de la liste` })
  }
  return alertes
}

function git(...args: string[]): Buffer {
  return execFileSync('git', args, { maxBuffer: 256 * 1024 * 1024 })
}

function lister(...args: string[]): string[] {
  return git(...args)
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
}

function principal(options: string[]): number {
  const racine = git('rev-parse', '--show-toplevel').toString('utf8').trim()
  const cheminListe = process.env.MOTS_PRIVES ?? resolve(racine, '..', 'mots-prives.txt')
  const listePresente = existsSync(cheminListe)
  const mots = listePresente ? lireMots(readFileSync(cheminListe, 'utf8')) : []
  const [mode, fichier] = options

  if (!listePresente && mode !== '--tout') {
    console.error(`Contrôle impossible : la liste des mots privés est absente (${cheminListe}).`)
    return 1
  }

  // latin1 garde chaque octet : les textes cachés dans une image ou un .blend se lisent aussi.
  const lire = (octets: Buffer) => `${octets.toString('utf8')}\n${octets.toString('latin1')}`
  let alertes: Alerte[] = []
  let nombre = 1

  if (mode === '--message' && fichier) {
    alertes = chercher('message de commit', readFileSync(fichier, 'utf8'), mots)
  } else if (mode === '--index') {
    const fichiers = lister('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    nombre = fichiers.length
    alertes = fichiers.flatMap((f) => chercher(f, lire(git('show', `:${f}`)), mots))
  } else if (mode === '--tout') {
    const fichiers = lister('ls-files', '-z').filter((f) => existsSync(resolve(racine, f)))
    nombre = fichiers.length
    alertes = fichiers.flatMap((f) => chercher(f, lire(readFileSync(resolve(racine, f))), mots))
  } else {
    console.error('Usage : --index | --message FICHIER | --tout')
    return 1
  }

  if (alertes.length > 0) {
    console.error('Publication bloquée :')
    for (const a of alertes) console.error(`  - ${a.ou} : ${a.quoi}`)
    return 1
  }
  const etendue = listePresente ? `${mots.length} mots privés et motifs` : 'motifs généraux seulement'
  console.log(`Contrôle avant publication : rien à signaler (${nombre} élément(s), ${etendue}).`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(principal(process.argv.slice(2)))
}
