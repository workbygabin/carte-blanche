/**
 * Les sons du jeu. Un fichier par moment, dans `src/sons/` (mode d'emploi : `src/sons/LISEZMOI.md`).
 * Un son dont le fichier manque reste muet, et le réglage n'apparaît que s'il y a au moins un son.
 */
import { SITE } from '../config/site.ts'
import type { Son } from './noms-des-sons.ts'

/** Ce qui se joue à la place d'un son en bonus, tant qu'il n'a pas son fichier. */
const A_DEFAUT: Partial<Record<Son, Son>> = { 'juste-2': 'juste', 'juste-3': 'juste-2', conquete: 'fete' }

const adresses = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../sons/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([chemin, adresse]) => [chemin.replace(/^.*\/|\.mp3$/g, ''), adresse]),
) as Partial<Record<Son, string>>
export const ilYADesSons = Object.keys(adresses).length > 0

export function trouver(son: Son, existe: (son: Son) => boolean): Son | undefined {
  for (let s: Son | undefined = son; s; s = A_DEFAUT[s]) if (existe(s)) return s
  return undefined
}

/** Le son d'une bonne réponse monte avec les bonnes réponses d'affilée. `resultats` finit par celle qu'on vient de donner. */
export function sonDeReponse(resultats: readonly ('juste' | 'faux' | 'neutre')[]): Son {
  const dernier = resultats.at(-1) ?? 'faux'
  if (dernier !== 'juste') return dernier
  const daffilee = resultats.length - 1 - resultats.findLastIndex((r) => r !== 'juste')
  return daffilee >= 3 ? 'juste-3' : daffilee === 2 ? 'juste-2' : 'juste'
}

const CLE = `${SITE.cleDeStockage}-sons`
let actifs = lire()

function lire(): boolean {
  try {
    return localStorage.getItem(CLE) !== 'non'
  } catch {
    return true
  }
}
export const sonsActifs = () => actifs

let contexte: AudioContext | undefined
const tampons = new Map<Son, AudioBuffer>()
/** Un son vient de partir pendant ce toucher : le clic du bouton se tait. */
let dejaJoue = false

/** Où commence vraiment le son : la compression ajoute un court silence au début, qui s'entendrait comme un retard. */
export function debutDe(echantillons: Float32Array, frequence: number): number {
  const premier = echantillons.findIndex((x) => Math.abs(x) > 0.001)
  return premier < 0 ? 0 : Math.max(0, premier / frequence - 0.002)
}

/** Le navigateur n'autorise le son qu'à partir d'un toucher : tout se prépare au premier. */
function preparer() {
  if (contexte || !actifs || !ilYADesSons || typeof AudioContext === 'undefined') return
  // Sur iPhone : se taire avec le bouton silencieux, et ne pas couper la musique du joueur.
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'ambient'
  const ouvert = (contexte = new AudioContext({ latencyHint: 'interactive' }))
  for (const [son, adresse] of Object.entries(adresses) as [Son, string][])
    fetch(adresse)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`Son introuvable (${r.status})`))))
      .then((octets) => ouvert.decodeAudioData(octets))
      .then((tampon) => tampons.set(son, tampon))
      // Un son qui n'arrive pas ne gêne pas le jeu.
      .catch(() => {})
}

/** `dans` : attente en secondes, pour enchaîner deux sons. */
export function jouer(son: Son, dans = 0) {
  dejaJoue = true
  if (!actifs || !contexte) return
  // Un appel ou une autre application a pu mettre le son en pause.
  if (contexte.state !== 'running') void contexte.resume().catch(() => {})
  const trouve = trouver(son, (s) => tampons.has(s))
  if (!trouve) return
  const tampon = tampons.get(trouve)!
  const source = contexte.createBufferSource()
  source.buffer = tampon
  source.connect(contexte.destination)
  source.start(contexte.currentTime + dans, debutDe(tampon.getChannelData(0), tampon.sampleRate))
}

export function choisirLesSons(oui: boolean) {
  actifs = oui
  try {
    if (oui) localStorage.removeItem(CLE)
    else localStorage.setItem(CLE, 'non')
  } catch {
    // L'appareil refuse d'enregistrer : le choix vaut jusqu'à la fermeture.
  }
  preparer()
}

/** Prépare les sons, et donne le leur aux boutons et aux liens, sauf si leur action en a déjà joué un. */
export function demarrerSons() {
  if (!ilYADesSons) return
  for (const geste of ['pointerup', 'keydown'] as const) addEventListener(geste, preparer, { capture: true })
  addEventListener('click', () => void (dejaJoue = false), { capture: true })
  document.addEventListener('click', (e) => {
    const cible = (e.target as Element).closest?.('button, a, summary')
    if (!cible) return
    const son = cible.matches('.modes button, .onglets button') ? 'bascule' : 'touche'
    // Un formulaire s'envoie, et une page s'ouvre, juste après le toucher : leur son passe avant.
    setTimeout(() => dejaJoue || jouer(son))
  })
}
