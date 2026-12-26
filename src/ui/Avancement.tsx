import type { Avancement as Parts } from '../jeux/avancee.ts'

type Suite = Pick<Parts, 'presque' | 'connu'>
const dont = (parties: (string | false)[]) => {
  const vraies = parties.filter(Boolean)
  return vraies.length ? `dont ${vraies.join(' et ')}` : ''
}

/** « dont 8 % appris et 3 % révisé ». Rien tant qu'il n'y a que des débuts. */
const detail = ({ presque, connu }: Suite) =>
  dont([presque > 0 && `${presque}\u00a0% appris`, connu > 0 && `${connu}\u00a0% révisé`])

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
