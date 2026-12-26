/** Jouer sans Internet. Le travail se fait dans `service.js` ; ici, la page le lance et suit l'avancée. */
import { useSyncExternalStore } from 'react'

export type HorsLigne =
  /** Le navigateur ne sait pas faire, ou l'a refusé. */
  | { etat: 'impossible' }
  | { etat: 'encours'; part: number }
  /** Le téléchargement s'est arrêté. Il reprend au retour du réseau, ou à la prochaine visite. */
  | { etat: 'coupe' }
  /** Le joueur économise ses données mobiles : on ne télécharge pas tout sans lui demander. */
  | { etat: 'attente' }
  | { etat: 'pret' }

let etat: HorsLigne = 'serviceWorker' in navigator ? { etat: 'encours', part: 0 } : { etat: 'impossible' }
let demarre = false
const abonnes = new Set<() => void>()

function changer(suivant: HorsLigne) {
  etat = suivant
  for (const rappel of abonnes) rappel()
}

const economise = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** Télécharge les images qui manquent. Sans rien à télécharger, dit seulement que tout est prêt. */
export async function toutTelecharger() {
  const { active } = await navigator.serviceWorker.ready
  if (!active) return
  changer({ etat: 'encours', part: 0 })
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = ({ data }: MessageEvent<{ reste: number; total: number; echec?: boolean }>) => {
    if (data.echec) changer({ etat: 'coupe' })
    else changer(data.reste ? { etat: 'encours', part: 1 - data.reste / data.total } : { etat: 'pret' })
    if (data.echec || !data.reste) port1.close()
  }
  active.postMessage('images', [port2])
}

/** Dès qu'il y a un joueur : un simple visiteur ne télécharge rien de plus. */
export async function preparerHorsLigne() {
  if (demarre || !import.meta.env.PROD || etat.etat === 'impossible') return
  demarre = true
  addEventListener('online', () => etat.etat === 'coupe' && void toutTelecharger())
  try {
    await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    if (economise()) changer({ etat: 'attente' })
    else await toutTelecharger()
  } catch {
    changer(navigator.onLine ? { etat: 'impossible' } : { etat: 'coupe' })
  }
}

export const useHorsLigne = () =>
  useSyncExternalStore(
    (rappel) => {
      abonnes.add(rappel)
      return () => void abonnes.delete(rappel)
    },
    () => etat,
  )
