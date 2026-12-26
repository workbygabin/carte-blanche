import { useState } from 'react'
import { jouer } from './sons.ts'

/** Une demande au serveur : un seul envoi à la fois, et son erreur à montrer. */
export function useDemande() {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string>()
  const refuser = (message: string) => {
    jouer('refus')
    setErreur(message)
  }
  /** `seule` : la page demande d'elle-même, sans toucher du joueur. Un échec ne fait alors aucun bruit. */
  const lancer = async (action: () => Promise<unknown>, { seule = false } = {}) => {
    if (occupe) return
    setOccupe(true)
    setErreur(undefined)
    try {
      await action()
    } catch (e) {
      if (seule) setErreur((e as Error).message)
      else refuser((e as Error).message)
    } finally {
      setOccupe(false)
    }
  }
  return { occupe, erreur, refuser, lancer }
}
