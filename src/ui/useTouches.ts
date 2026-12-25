import { useEffect, useRef } from 'react'

/** « 1 » se tape avec Maj sur un clavier français : on lit alors la touche, pas le caractère. */
const nomDeTouche = ({ code, key }: KeyboardEvent) =>
  /^(Digit|Numpad)\d$/.test(code) ? code.slice(-1) : key.length === 1 ? key.toUpperCase() : key

/** Raccourcis du clavier : associe une touche à une action, partout sur la page. */
export function useTouches(touches: Record<string, () => void>) {
  const actuelles = useRef(touches)
  useEffect(() => {
    actuelles.current = touches
  })
  useEffect(() => {
    const ecouter = (e: KeyboardEvent) => {
      // Entrée gardée enfoncée : sans ça, elle toucherait « Continuer » avant que la correction soit lue.
      if (e.repeat && e.key === 'Enter') e.preventDefault()
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const touche = nomDeTouche(e)
      const action = actuelles.current[touche]
      // Entrée sur un bouton ou un lien l'active déjà.
      if (!action || (touche === 'Enter' && (e.target as Element).closest('button, a'))) return
      e.preventDefault()
      action()
    }
    addEventListener('keydown', ecouter)
    return () => removeEventListener('keydown', ecouter)
  }, [])
}
