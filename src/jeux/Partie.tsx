import { type MouseEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { aller } from '../adresse.ts'
import { lieuDe, typeDeLieu } from '../../donnees/lieux.ts'
import { continentDe } from '../../donnees/perimetre.ts'
import { chargerFond } from '../carte/fond.ts'
import { estZone, type Terrain } from '../carte/zones.ts'
import { useSite } from '../etat.tsx'
import { questionCourante, type Seance } from '../moteur/seance.ts'
import { cransDe } from '../moteur/suivi.ts'
import type { Verdict } from '../reponses/corriger.ts'
import { preparerDrapeaux } from '../ui/Drapeau.tsx'
import { preparerMascotte } from '../ui/Mascotte.tsx'
import { jouer, sonDeReponse } from '../ui/sons.ts'
import { surOrdinateur } from '../ui/surOrdinateur.ts'
import { usePret } from '../ui/usePret.ts'
import { useTouches } from '../ui/useTouches.ts'
import { Barre } from './Barre.tsx'
import { Correction } from './Correction.tsx'
import { graineDe } from './defi.ts'
import { enonceDe } from './enonces.ts'
import { aSavoir, direAussi } from './explications.ts'
import type { PropsQuestion } from './Intitule.tsx'
import { lireCle, notionDeCle } from './jeux.ts'
import { QuestionCarte } from './QuestionCarte.tsx'
import { QuestionChoix } from './QuestionChoix.tsx'
import { QuestionEcrite } from './QuestionEcrite.tsx'

/** Le temps de voir qu'une réponse est juste, sans casser le rythme. */
const DUREE_BRAVO = 1000
/** Le temps de lire « On dit aussi : Pékin. » Entrée ou un toucher passe tout de suite à la suite. */
const DUREE_AUTRE_NOM = 2000

/** La question où en est la partie est-elle à écrire ? */
const estAEcrire = (seance: Seance) => {
  const question = questionCourante(seance)
  return !!question && enonceDe(question, graineDe(seance.partie)).forme === 'ecrit'
}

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
    if (seance.questions.some((q) => lireCle(q.cle).jeu === 'france')) chargerFond('france').catch(() => {})
    if (seance.questions.some((q) => lireCle(q.cle).jeu === 'mers')) chargerFond('mers').catch(() => {})
    preparerMascotte()
    preparerDrapeaux(
      seance.questions.slice(rang).flatMap((q) => {
        const { jeu, code } = lireCle(q.cle)
        if (lieuDe(code)) return []
        // Après une erreur, le drapeau choisi s'affiche à côté du bon.
        const choix = q.guidee && (jeu === 'drapeau' || jeu === 'capitale') ? enonceDe(q, graineDe(seance.partie)).choix : []
        return [code, ...choix.map((c) => c.code)]
      }),
    )
  }, [id, rang])

  const etape = `${id} ${rang} ${retour ? 'retour' : 'question'}`
  const pret = usePret(etape)

  const enonce = seance && question && enonceDe(question, graineDe(seance.partie))
  const verdict = retour?.verdict
  const aCorriger = !!verdict && verdict.type !== 'juste'
  // Chaque question et chaque correction s'ouvrent en haut de la page. Entre deux réponses écrites, le clavier reste
  // ouvert et Safari a déjà placé le champ : on n'y touche pas.
  const ecran = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    ecran.current?.style.removeProperty('--hauteur')
    if (!document.activeElement?.matches('.champ')) scrollTo(0, 0)
  }, [rang, aCorriger])

  const note = enonce && aSavoir(enonce)
  /** Rien à lire : la question suivante arrive toute seule. */
  const sansPause = (v: Verdict | undefined) => v?.type === 'juste' && !v.faute && !note
  const enchainer = sansPause(verdict)
  const aussi = direAussi(verdict, note)

  const continuer = () => {
    if (!retour) return
    if (questionCourante(retour.seance)) setRetour(undefined)
    else aller(`fin/${id}`, { remplacer: true })
  }
  useEffect(() => {
    if (!enchainer) return
    const minuteur = setTimeout(continuer, aussi ? DUREE_AUTRE_NOM : DUREE_BRAVO)
    return () => clearTimeout(minuteur)
  }, [enchainer, etape])
  useTouches(retour ? { Enter: () => pret && continuer() } : {})

  /**
   * Un champ invisible. L'iPhone n'ouvre le clavier que pendant un toucher : quand la question suivante est à écrire,
   * ce champ l'ouvre dès la bonne réponse, puis le passe à la question, qui arrive toute seule une seconde après.
   * Entre deux réponses écrites, c'est le champ de la question qui le garde, ou le rouvre si le joueur l'avait fermé.
   */
  const relais = useRef<HTMLInputElement>(null)
  const ouvrirClavier = () => {
    const champ = ecran.current?.querySelector<HTMLInputElement>('.champ') ?? relais.current
    champ?.focus({ preventScroll: true })
  }

  if (!seance || !enonce) return null

  const repondre = (v: Verdict) => {
    if (retour) return
    const resultat = v.type === 'juste' || v.type === 'neutre' ? v.type : 'faux'
    const apres = stockage.repondre(enonce.forme, resultat)
    if (!apres) return
    jouer(sonDeReponse(apres.partie.reponses.map((r) => r.resultat)))
    setRetour({ seance: apres, verdict: v })
    if (estAEcrire(apres) && sansPause(v) && !surOrdinateur()) {
      // Le clavier réduit la page : sans cela, la carte rétrécirait sous les yeux du joueur.
      if (enonce.forme !== 'ecrit') ecran.current?.style.setProperty('--hauteur', `${ecran.current.clientHeight}px`)
      ouvrirClavier()
    }
  }

  /** Si le clavier s'est fermé, ou n'a pas pu s'ouvrir, un toucher sur la question suffit : pas besoin de viser le champ. */
  const surToucher = (e: MouseEvent) => {
    const attendu = retour ? enchainer && estAEcrire(retour.seance) : enonce.forme === 'ecrit'
    if (!attendu || surOrdinateur()) return
    if ((e.target as Element).closest(retour ? 'a, input, .barre' : 'a, input, label, button')) return
    // Un champ peut être sélectionné sans clavier : l'iPhone ne l'ouvre que si la sélection change.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    ouvrirClavier()
  }

  // Un entraînement mélange les zones : la carte se cadre alors sur le continent du pays, ou sur les lieux du même type.
  const { filtre } = seance.partie
  const { code } = enonce.cible
  const surLaCarte = enonce.jeu === 'localisation' || !!lieuDe(code)
  const terrain: Terrain = lieuDe(code) ? typeDeLieu(code) : estZone(filtre) ? filtre : (continentDe(code) ?? 'monde')
  const notion = notionDeCle(enonce.question.cle)
  const props: PropsQuestion & { surReponse: typeof repondre } = {
    enonce,
    rang,
    // Les crans du pays, comme partout ailleurs : une capitale sue dans un seul sens n'est pas encore « Révisée ».
    crans: cransDe(notion, suivis.get(notion.id)),
    pret,
    surReponse: repondre,
    surPasser: () => repondre({ type: 'faux' }),
    ...(verdict?.type === 'juste'
      ? {
          reussite: {
            nom: verdict.nom,
            ...(aussi ? { aussi } : {}),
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
    <div className="ecran" ref={ecran} onClick={surToucher}>
      <main className="jeu">
        <Barre seance={seance} surQuitter={() => aller('')} />
        <input ref={relais} className="relais" tabIndex={-1} aria-hidden="true" autoComplete="off" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="done" />
        {aCorriger ? (
          <Correction enonce={enonce} verdict={verdict} seance={seance} pret={pret} surContinuer={continuer} />
        ) : surLaCarte ? (
          <QuestionCarte terrain={terrain} {...props} />
        ) : enonce.forme === 'ecrit' ? (
          <QuestionEcrite {...props} />
        ) : (
          <QuestionChoix {...props} />
        )}
      </main>
    </div>
  )
}
