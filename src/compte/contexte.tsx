import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from 'react'
import type { Compte, EtatDuCompte } from './compte.ts'

const Contexte = createContext<Compte | undefined>(undefined)

export function FournirCompte({ compte, children }: { compte: Compte; children: ReactNode }) {
  useEffect(() => {
    const reprendre = () => {
      if (document.visibilityState === 'visible') void compte.reprendre()
    }
    document.addEventListener('visibilitychange', reprendre)
    addEventListener('online', reprendre)
    return () => {
      document.removeEventListener('visibilitychange', reprendre)
      removeEventListener('online', reprendre)
    }
  }, [compte])
  return <Contexte value={compte}>{children}</Contexte>
}

export function useCompte(): { compte: Compte; etat: EtatDuCompte } {
  const compte = useContext(Contexte)
  if (!compte) throw new Error('useCompte doit être appelé dans FournirCompte')
  return { compte, etat: useSyncExternalStore(compte.abonner, compte.etat) }
}
