import { useEffect, useState } from 'react'

/** La carte arrive en général avant d'être demandée : le message n'apparaît que si elle tarde. */
export function Chargement() {
  const [lent, setLent] = useState(false)
  useEffect(() => {
    const minuteur = setTimeout(() => setLent(true), 1200)
    return () => clearTimeout(minuteur)
  }, [])
  return (
    <p className="chargement" role="status">
      {lent && 'La carte arrive… Vérifie ta connexion si ça dure.'}
    </p>
  )
}
