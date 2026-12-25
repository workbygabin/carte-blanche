import { useMemo } from 'react'
import { lieuDeFrance, typeDeLieu } from '../../donnees/france.ts'
import a3 from './codes.ts'
import { COTE, tracer } from './contour.ts'
import { useFond } from './fond.ts'

type Props = { code: string; texte?: string }

/** La forme d'un pays, d'une région ou d'un département, seule. `texte` : lu à la place de l'image, vide si le nom est déjà écrit à côté. */
export const Contour = (props: Props) => (lieuDeFrance(props.code) ? <ContourDeFrance {...props} /> : <ContourDePays {...props} />)

function ContourDePays(props: Props) {
  return <Trace {...props} forme={useFond('detaillee')?.parCode.get(a3[props.code]!)} />
}

function ContourDeFrance(props: Props) {
  return <Trace {...props} forme={useFond('france')?.[typeDeLieu(props.code)].get(props.code)} />
}

function Trace({ code, texte = '', forme }: Props & { forme: Parameters<typeof tracer>[1] | undefined }) {
  const trace = useMemo(() => forme && tracer(code, forme), [forme, code])
  return (
    // Même place qu'un drapeau dans chaque écran.
    <div className="drapeau contour">
      <svg viewBox={`0 0 ${COTE} ${COTE}`} {...(texte ? { role: 'img', 'aria-label': texte } : { 'aria-hidden': true })}>
        {trace && <path d={trace} />}
      </svg>
    </div>
  )
}
