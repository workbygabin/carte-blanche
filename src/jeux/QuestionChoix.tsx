import { useEffect, useRef } from 'react'
import { Drapeau } from '../ui/Drapeau.tsx'
import { Icone } from '../ui/Icone.tsx'
import { prendreLeFocus } from '../ui/prendreLeFocus.ts'
import { useTouches } from '../ui/useTouches.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { Intitule, type PropsQuestion, Suite } from './Intitule.tsx'

/** Quatre réponses proposées : la première rencontre avec un pays. */
export function QuestionChoix({ surReponse, ...props }: PropsQuestion & { surReponse: (verdict: Verdict) => void }) {
  const { enonce, pret, reussite } = props
  const { choix, jeu, pays } = enonce
  const actif = pret && !reussite

  // La seule bonne réponse qui attend un toucher : sur un petit téléphone, son bouton arrive sous le bas de l'écran.
  const aLire = !!reussite?.aLire
  const question = useRef<HTMLDivElement>(null)
  const suite = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (aLire) question.current?.scrollIntoView({ block: 'end' })
  }, [aLire])
  useEffect(() => {
    if (aLire && pret) prendreLeFocus(suite.current)
  }, [aLire, pret])

  const choisir = (rang: number) => {
    const { code, texte } = choix[rang]!
    if (actif) surReponse(code === pays.code ? { type: 'juste', nom: texte, faute: false } : { type: 'faux', confusion: code })
  }
  useTouches({ 1: () => choisir(0), 2: () => choisir(1), 3: () => choisir(2), 4: () => choisir(3) })

  return (
    <div className="question question--choix" ref={question}>
      <Intitule {...props} />
      {jeu === 'drapeau' && <Drapeau code={pays.code} texte="Drapeau à trouver" />}
      <ul className="reponses">
        {choix.map(({ code, texte }, i) => (
          <li key={code}>
            <button
              type="button"
              className={reussite && code === pays.code ? 'reponse reponse--juste' : 'reponse'}
              disabled={!actif}
              onClick={() => choisir(i)}
            >
              <kbd aria-hidden="true">{i + 1}</kbd>
              {texte}
              {reussite && code === pays.code && <Icone nom="valide" />}
            </button>
          </li>
        ))}
      </ul>
      <Suite {...props} />
      {reussite?.aLire && (
        <button type="button" className="bouton" ref={suite} disabled={!pret} onClick={reussite.continuer}>
          Continuer
        </button>
      )}
    </div>
  )
}
