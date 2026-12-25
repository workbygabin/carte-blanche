import type { Avancement as Parts } from '../jeux/avancee.ts'

type Suite = Pick<Parts, 'presque' | 'connu'>
const dont = (parties: (string | false)[]) => {
  const vraies = parties.filter(Boolean)
  return vraies.length ? `dont ${vraies.join(' et ')}` : ''
}

/** « dont 8 % presque connu et 3 % connu ». Rien tant qu'il n'y a que des débuts. */
export const detail = ({ presque, connu }: Suite) =>
  dont([presque > 0 && `${presque}\u00a0% presque connu`, connu > 0 && `${connu}\u00a0% connu`])

/** La même chose en nombre de pays : « dont 8 presque connus et 1 connu ». */
export const detailEnPays = ({ presque, connu }: Suite) =>
  dont([presque > 0 && `${presque} presque connu${presque > 1 ? 's' : ''}`, connu > 0 && `${connu} connu${connu > 1 ? 's' : ''}`])

/** Une ligne de progression : ce qui est découvert, puis le détail sous la barre. */
export function Avancement({ parts }: { parts: Parts }) {
  const suite = detail(parts)
  return (
    <>
      <strong>
        {parts.decouvert}&nbsp;% <small>découvert</small>
      </strong>
      {suite && <small className="detail">{suite}</small>}
    </>
  )
}
