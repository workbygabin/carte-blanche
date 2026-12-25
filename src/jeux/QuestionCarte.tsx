import { type ReactNode, useState } from 'react'
import { CarteChoix } from '../carte/CarteChoix.tsx'
import { CarteJouable } from '../carte/CarteJouable.tsx'
import { horsJeu, type Lieu, type Point } from '../carte/scene.ts'
import type { Zone } from '../carte/zones.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { useTouches } from '../ui/useTouches.ts'
import { montre } from './explications.ts'
import { Intitule, type PropsQuestion, Suite } from './Intitule.tsx'

type Props = PropsQuestion & { zone: Zone; surReponse: (verdict: Verdict) => void }

/** Montrer un pays : parmi quatre repères la première fois, sur la carte muette ensuite. */
export function QuestionCarte(props: Props) {
  return (
    <div className="question question--carte">
      <Intitule {...props} />
      {props.enonce.forme === 'carte4' ? <QuatreReperes {...props} /> : <Muette {...props} />}
      <Suite {...props} />
    </div>
  )
}

function QuatreReperes({ enonce: { choix, pays }, pret, reussite, surReponse }: Props) {
  const actif = pret && !reussite
  const choisir = (rang: number) => {
    const { code } = choix[rang]!
    if (actif) surReponse(code === pays.code ? { type: 'juste', nom: pays.nom, faute: false } : { type: 'faux', confusion: code })
  }
  useTouches(Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[String(i + 1), () => choisir(i)], ['ABCD'[i]!, () => choisir(i)]])))
  return <CarteChoix choix={choix} {...(reussite ? { trouve: pays.code } : {})} actif={actif} surChoix={choisir} />
}

const CONSIGNE = (
  <>
    <span className="au-doigt">Choisis le pays sur la carte, puis valide.</span>
    <span className="au-clavier">Flèches pour viser, + et − pour zoomer, Entrée pour choisir.</span>
  </>
)

function Muette({ enonce: { pays }, zone, rang, pret, reussite, surReponse }: Props) {
  const [choisi, setChoisi] = useState<{ lieu: Lieu; position: Point | undefined }>()
  const [message, setMessage] = useState<ReactNode>(CONSIGNE)
  const [rangAffiche, setRangAffiche] = useState(rang)
  if (rang !== rangAffiche) {
    setRangAffiche(rang)
    setChoisi(undefined)
    setMessage(CONSIGNE)
  }

  const refus = choisi && horsJeu(choisi.lieu, choisi.position)
  const valider = () => {
    if (!pret) return
    if (reussite) return reussite.continuer()
    const code = choisi?.lieu.code
    if (!choisi || !code || refus) return
    if (code === pays.code) surReponse({ type: 'juste', nom: pays.nom, faute: false })
    else surReponse({ type: 'faux', confusion: code, message: montre(code, choisi.position) })
  }

  return (
    <>
      <CarteJouable
        zone={zone}
        rang={rang}
        choisi={choisi?.lieu}
        trouve={!!reussite}
        actif={pret && !reussite}
        surChoix={(lieu, position) => {
          setChoisi({ lieu, position })
          setMessage(horsJeu(lieu, position) ?? 'Valide, ou choisis un autre pays.')
        }}
        surZoom={() => {
          setChoisi(undefined)
          setMessage('On se rapproche : choisis le pays.')
        }}
        surValider={valider}
      >
        <button type="button" className="bouton" disabled={!choisi || !!refus} onClick={valider}>
          Valider
        </button>
      </CarteJouable>
      <p className={refus ? 'consigne consigne--refus' : 'consigne'} role="status">
        {!reussite && <span>{message}</span>}
      </p>
    </>
  )
}
