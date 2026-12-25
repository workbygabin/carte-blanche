import { useEffect, useState } from 'react'

/** Un second toucher involontaire, juste après un changement d'écran, est ignoré. */
const DOUBLE_TOUCHER = 300

/** Faux juste après l'affichage de `ecran`. */
export function usePret(ecran: string): boolean {
  const [pret, setPret] = useState<string>()
  useEffect(() => {
    const minuteur = setTimeout(() => setPret(ecran), DOUBLE_TOUCHER)
    return () => clearTimeout(minuteur)
  }, [ecran])
  return pret === ecran
}
