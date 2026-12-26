import { type ReactNode, useState } from 'react'
import { lieuDe } from '../../donnees/lieux.ts'
import { CarteChoix } from '../carte/CarteChoix.tsx'
import { CarteJouable } from '../carte/CarteJouable.tsx'
import { horsJeu, type Lieu, type Point } from '../carte/scene.ts'
import { estTypeDeLieu, type Terrain } from '../carte/zones.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { jouer } from '../ui/sons.ts'
import { useTouches } from '../ui/useTouches.ts'
import { montre } from './explications.ts'
import { Intitule, type PropsQuestion, Suite } from './Intitule.tsx'

type Props = PropsQuestion & { terrain: Terrain; surReponse: (verdict: Verdict) => void }

/** Montrer un pays, une mer ou un lieu de France : parmi quatre repères la première fois, sur la carte muette ensuite. */
export function QuestionCarte(props: Props) {
  return (
    <div className="question question--carte">
      <Intitule {...props} />
      {props.enonce.forme === 'carte4' ? <QuatreReperes {...props} /> : <Muette {...props} />}
      <Suite {...props} />
    </div>
  )
}

function QuatreReperes({ terrain, enonce: { choix, cible }, pret, reussite, surReponse }: Props) {
  const actif = pret && !reussite
  const choisir = (rang: number) => {
    const { code } = choix[rang]!
    if (actif) surReponse(code === cible.code ? { type: 'juste', nom: cible.nom, faute: false } : { type: 'faux', confusion: code })
  }
  useTouches(Object.fromEntries([0, 1, 2, 3].flatMap((i) => [[String(i + 1), () => choisir(i)], ['ABCD'[i]!, () => choisir(i)]])))
  return <CarteChoix terrain={terrain} quoi={motsDe(terrain).nom} choix={choix} {...(reussite ? { trouve: cible.code } : {})} actif={actif} surChoix={choisir} />
}

const MOTS = {
  pays: { nom: 'Pays', un: 'le pays', autre: 'un autre pays' },
  mers: { nom: 'Mer', un: 'la mer ou l’océan', autre: 'une autre mer' },
  villes: { nom: 'Ville', un: 'la ville', autre: 'une autre ville' },
  regions: { nom: 'Région', un: 'la région', autre: 'une autre région' },
  departements: { nom: 'Département', un: 'le département', autre: 'un autre département' },
  massifs: { nom: 'Massif', un: 'le massif', autre: 'un autre massif' },
  fleuves: { nom: 'Fleuve', un: 'le fleuve', autre: 'un autre fleuve' },
}
const motsDe = (terrain: Terrain) => (estTypeDeLieu(terrain) ? MOTS[terrain] : MOTS.pays)

const consigne = (terrain: Terrain) => (
  <>
    <span className="au-doigt">Choisis {motsDe(terrain).un} sur la carte, puis valide.</span>
    <span className="au-clavier">Flèches pour viser, + et − pour zoomer, Entrée pour choisir.</span>
  </>
)

function Muette({ enonce: { cible }, terrain, rang, pret, reussite, surReponse }: Props) {
  const [choisi, setChoisi] = useState<{ lieu: Lieu; position: Point | undefined }>()
  const [message, setMessage] = useState<ReactNode>(() => consigne(terrain))
  const [rangAffiche, setRangAffiche] = useState(rang)
  if (rang !== rangAffiche) {
    setRangAffiche(rang)
    setChoisi(undefined)
    setMessage(consigne(terrain))
  }

  // Un pays d'un autre continent, un territoire, une mer qu'on ne demande pas : on le dit, sans compter de faute.
  const refus = choisi && horsJeu(choisi.lieu, choisi.position)
  const valider = () => {
    if (!pret) return
    if (reussite) return reussite.continuer()
    const code = choisi?.lieu.code
    if (!choisi || !code || refus) return
    if (code === cible.code) surReponse({ type: 'juste', nom: cible.nom, faute: false })
    else surReponse({ type: 'faux', confusion: code, ...(lieuDe(code) ? {} : { message: montre(code, choisi.position) }) })
  }

  return (
    <>
      <CarteJouable
        terrain={terrain}
        rang={rang}
        choisi={choisi?.lieu}
        trouve={!!reussite}
        actif={pret && !reussite}
        surChoix={(lieu, position) => {
          const refuse = horsJeu(lieu, position)
          jouer(refuse ? 'refus' : 'choisir')
          setChoisi({ lieu, position })
          setMessage(refuse ?? `Valide, ou choisis ${motsDe(terrain).autre}.`)
        }}
        surZoom={() => {
          setChoisi(undefined)
          setMessage(`On se rapproche : choisis ${motsDe(terrain).un}.`)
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
