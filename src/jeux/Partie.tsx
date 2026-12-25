import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { aller } from '../adresse.ts'
import { continentDe } from '../../donnees/perimetre.ts'
import { chargerFond } from '../carte/fond.ts'
import { estZone } from '../carte/zones.ts'
import { useSite } from '../etat.tsx'
import { questionCourante, type Seance } from '../moteur/seance.ts'
import { cransDe } from '../moteur/suivi.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { preparerDrapeaux } from '../ui/Drapeau.tsx'
import { preparerMascotte } from '../ui/Mascotte.tsx'
import { usePret } from '../ui/usePret.ts'
import { useTouches } from '../ui/useTouches.ts'
import { Barre } from './Barre.tsx'
import { Correction } from './Correction.tsx'
import { enonceDe } from './enonces.ts'
import { aSavoir } from './explications.ts'
import type { PropsQuestion } from './Intitule.tsx'
import { lireCle, notionDeCle } from './jeux.ts'
import { QuestionCarte } from './QuestionCarte.tsx'
import { QuestionChoix } from './QuestionChoix.tsx'
import { QuestionEcrite } from './QuestionEcrite.tsx'

/** Le temps de voir qu'une réponse est juste, sans casser le rythme. */
const DUREE_BRAVO = 1000

/** Ce qui s'affiche après une réponse. La réponse, elle, est déjà enregistrée. */
interface Retour {
  seance: Seance
  verdict: Verdict
}

export function Partie() {
  const { stockage, etat, suivis } = useSite()
  const [retour, setRetour] = useState<Retour>()
  const seance = retour?.seance ?? etat.seance
  const id = seance?.partie.id
  const rang = seance ? seance.partie.reponses.length - (retour ? 1 : 0) : 0
  const question = seance?.questions[rang]

  // La partie a pu se fermer ailleurs, ou à minuit.
  const derniere = useRef(id)
  useEffect(() => {
    if (id) derniere.current = id
    else {
      const jouee = etat.parties.some((p) => p.id === derniere.current)
      aller(jouee ? `fin/${derniere.current}` : '', { remplacer: true })
    }
  }, [id, etat.parties])

  // Toutes les images de la partie arrivent dès le début : une coupure de réseau ne l'arrête pas.
  useEffect(() => {
    if (!seance) return
    chargerFond('detaillee').catch(() => {})
    preparerMascotte()
    preparerDrapeaux(
      seance.questions.slice(rang).flatMap((q) => {
        const { jeu, code } = lireCle(q.cle)
        // Après une erreur, le drapeau choisi s'affiche à côté du bon.
        const choix = q.guidee && jeu !== 'localisation' ? enonceDe(q, seance.partie.id).choix : []
        return [code, ...choix.map((c) => c.code)]
      }),
    )
  }, [id, rang])

  const etape = `${id} ${rang} ${retour ? 'retour' : 'question'}`
  const pret = usePret(etape)

  const enonce = seance && question && enonceDe(question, seance.partie.id)
  const verdict = retour?.verdict
  const aCorriger = !!verdict && verdict.type !== 'juste'
  // Chaque question et chaque correction s'ouvrent en haut de la page. Entre deux réponses écrites, le clavier reste
  // ouvert et Safari a déjà placé le champ : on n'y touche pas.
  useLayoutEffect(() => {
    if (document.activeElement?.tagName !== 'INPUT') scrollTo(0, 0)
  }, [rang, aCorriger])

  const note = enonce && aSavoir(enonce)
  const enchainer = verdict?.type === 'juste' && !verdict.faute && !note

  const continuer = () => {
    if (!retour) return
    if (questionCourante(retour.seance)) setRetour(undefined)
    else aller(`fin/${id}`, { remplacer: true })
  }
  useEffect(() => {
    if (!enchainer) return
    const minuteur = setTimeout(continuer, DUREE_BRAVO)
    return () => clearTimeout(minuteur)
  }, [enchainer, etape])
  useTouches(retour ? { Enter: () => pret && continuer() } : {})

  if (!seance || !enonce) return null

  const repondre = (v: Verdict) => {
    if (retour) return
    const resultat = v.type === 'juste' || v.type === 'neutre' ? v.type : 'faux'
    const apres = stockage.repondre(enonce.forme, resultat)
    if (apres) setRetour({ seance: apres, verdict: v })
  }

  // Un entraînement mélange les zones : la carte se cadre alors sur le continent du pays.
  const { filtre } = seance.partie
  const zone = estZone(filtre) ? filtre : (continentDe(enonce.pays.code) ?? 'monde')
  const notion = notionDeCle(enonce.question.cle)
  const props: PropsQuestion & { surReponse: typeof repondre } = {
    enonce,
    rang,
    // Les crans du pays, comme partout ailleurs : une capitale sue dans un seul sens n'est pas encore « Connue ».
    crans: cransDe(notion, suivis.get(notion.id)),
    pret,
    surReponse: repondre,
    surPasser: () => repondre({ type: 'faux' }),
    ...(verdict?.type === 'juste'
      ? {
          reussite: {
            nom: verdict.nom,
            continuer,
            aLire: (verdict.faute || note) && (
              <>
                {verdict.faute && <strong>On écrit : {verdict.nom}. </strong>}
                {note}
              </>
            ),
          },
        }
      : {}),
  }

  return (
    <div className="ecran">
      <main className="jeu">
        <Barre seance={seance} surQuitter={() => aller('')} />
        {aCorriger ? (
          <Correction enonce={enonce} verdict={verdict} seance={seance} pret={pret} surContinuer={continuer} />
        ) : enonce.jeu === 'localisation' ? (
          <QuestionCarte zone={zone} {...props} />
        ) : enonce.forme === 'ecrit' ? (
          <QuestionEcrite {...props} />
        ) : (
          <QuestionChoix {...props} />
        )}
      </main>
    </div>
  )
}
