import { useState } from 'react'

/** Une demande au serveur : un seul envoi à la fois, et son erreur à montrer. */
export function useDemande() {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string>()
  const lancer = async (action: () => Promise<unknown>) => {
    if (occupe) return
    setOccupe(true)
    setErreur(undefined)
    try {
      await action()
    } catch (e) {
      setErreur((e as Error).message)
    } finally {
      setOccupe(false)
    }
  }
  return { occupe, erreur, setErreur, lancer }
}
