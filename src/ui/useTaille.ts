import { type RefObject, useLayoutEffect, useState } from 'react'

/** Taille d'un élément, en pixels entiers. Vaut zéro avant la première mesure. */
export function useTaille(element: RefObject<HTMLElement | null>): [number, number] {
  const [taille, setTaille] = useState<[number, number]>([0, 0])
  useLayoutEffect(() => {
    const cible = element.current
    if (!cible) return
    const mesurer = () =>
      setTaille((t) => (t[0] === cible.clientWidth && t[1] === cible.clientHeight ? t : [cible.clientWidth, cible.clientHeight]))
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(cible)
    return () => observateur.disconnect()
  }, [element])
  return taille
}
