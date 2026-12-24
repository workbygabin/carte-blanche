import { useEffect, useState } from 'react'

interface Props {
  /** Code ISO à deux lettres, en majuscules. */
  code: string
  /** Texte lu à la place de l'image. Vide si le nom est déjà écrit à côté. */
  texte?: string
}

const adresse = (code: string) => `drapeaux/${code.toLowerCase()}.svg`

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

/** Garde les images en mémoire : une coupure de réseau n'arrête pas la partie. */
const prets = new Map<string, HTMLImageElement>()

/** Charge des drapeaux d'avance, pour qu'ils s'affichent sans attendre. */
export function preparerDrapeaux(codes: readonly string[]) {
  for (const code of codes) {
    if (prets.has(code)) continue
    const image = new Image()
    image.onerror = () => prets.delete(code)
    image.src = adresse(code)
    prets.set(code, image)
  }
}
