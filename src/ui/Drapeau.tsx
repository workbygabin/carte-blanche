import { useEffect, useState } from 'react'
import { preparer } from './preparer.ts'

interface Props {
  /** Code ISO à deux lettres, en majuscules. */
  code: string
  /** Texte lu à la place de l'image. Vide si le nom est déjà écrit à côté. */
  texte?: string
}

const adresse = (code: string) => `drapeaux/${code.toLowerCase()}.webp`

export function Drapeau({ code, texte = '' }: Props) {
  const [essai, setEssai] = useState(0)
  const [manque, setManque] = useState(false)
  // Le réseau a coupé : on redemande l'image toutes les deux secondes.
  useEffect(() => {
    if (!manque) return
    const minuteur = setTimeout(() => {
      setManque(false)
      setEssai((n) => n + 1)
    }, 2000)
    return () => clearTimeout(minuteur)
  }, [manque])
  return (
    <div className={code === 'NP' ? 'drapeau drapeau--libre' : 'drapeau'}>
      {/* La clé crée une nouvelle image : sinon le drapeau précédent reste visible pendant le chargement. */}
      <img key={`${code} ${essai}`} src={adresse(code)} alt={texte} draggable={false} onError={() => setManque(true)} />
    </div>
  )
}

export const preparerDrapeaux = (codes: readonly string[]) => preparer(codes.map(adresse))
