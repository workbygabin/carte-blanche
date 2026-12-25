import { useMemo } from 'react'
import a3 from './codes.ts'
import { COTE, tracer } from './contour.ts'
import { useFond } from './fond.ts'

/** La forme d'un pays, seule. `texte` : lu à la place de l'image, vide si le nom est déjà écrit à côté. */
export function Contour({ code, texte = '' }: { code: string; texte?: string }) {
  const fond = useFond('detaillee')
  const trace = useMemo(() => fond && tracer(code, fond.parCode.get(a3[code]!)!), [fond, code])
  return (
    // Même place qu'un drapeau dans chaque écran.
    <div className="drapeau contour">
      <svg viewBox={`0 0 ${COTE} ${COTE}`} {...(texte ? { role: 'img', 'aria-label': texte } : { 'aria-hidden': true })}>
        {trace && <path d={trace} />}
      </svg>
    </div>
  )
}
