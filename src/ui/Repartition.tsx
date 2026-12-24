import type { Bilan } from '../moteur/bilan.ts'
import { NOMS_DES_ETATS } from './Crans.tsx'

/** Une barre partagée entre « Connu », « Presque » et « En cours ». Le reste est encore nouveau. */
export function Repartition({ bilan: { parCrans, total } }: { bilan: Bilan }) {
  const etats = [3, 2, 1, 0] as const
  return (
    <span className="repartition" role="img" aria-label={etats.map((n) => `${NOMS_DES_ETATS[n]} : ${parCrans[n]}`).join(', ')}>
      {etats.map((n) => parCrans[n] > 0 && <span key={n} className={`etat-${n}`} style={{ flexGrow: parCrans[n] / total }} />)}
    </span>
  )
}
