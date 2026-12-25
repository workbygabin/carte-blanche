import { createContext, type ReactNode, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { aller } from './adresse.ts'
import { type Selection } from './jeux/avancee.ts'
import { defiDuJour, questionsDuDefi } from './jeux/defi.ts'
import { notionsDe, toutesLesNotions } from './jeux/jeux.ts'
import { type Palmares, palmaresDe } from './jeux/palmares.ts'
import { composer, type Mode } from './moteur/composer.ts'
import type { Partie } from './moteur/journal.ts'
import { jourDe } from './moteur/jours.ts'
import { tailleDePartie } from './moteur/rythme.ts'
import { type Notion, rejouer, type Suivis } from './moteur/suivi.ts'
import type { Etat, Stockage } from './stockage/stockage.ts'

interface Site {
  stockage: Stockage
  etat: Etat
  /** Ce que sait le joueur, recalculé après chaque réponse. */
  suivis: Suivis
  /** Aujourd'hui, à Paris. */
  jour: number
  /** Découvrir, ou consolider ce qu'on a déjà vu : l'interrupteur de l'accueil. Chaque joueur garde le sien. */
  mode: Mode
}

const cleDuMode = (joueur: string) => `mode:${joueur}`

const Contexte = createContext<Site | undefined>(undefined)

export function FournirEtat({ stockage, children }: { stockage: Stockage; children: ReactNode }) {
  const etat = useSyncExternalStore(stockage.abonner, stockage.etat)
  const [jour, setJour] = useState(() => jourDe(Date.now()))

  useEffect(() => {
    const verifier = () => setJour(jourDe(Date.now()))
    // Un autre onglet a pu jouer, et la page a pu rester en arrière-plan toute la nuit.
    const revenir = () => {
      if (document.visibilityState !== 'visible') return
      verifier()
      void stockage.actualiser()
    }
    const horloge = setInterval(verifier, 30_000)
    document.addEventListener('visibilitychange', revenir)
    return () => {
      clearInterval(horloge)
      document.removeEventListener('visibilitychange', revenir)
    }
  }, [stockage])

  // Le jour compte aussi : une réponse datée du futur attend son heure.
  const suivis = useMemo(() => rejouer(etat.parties, Date.now()), [etat.parties, jour])
  const mode: Mode = etat.joueur && stockage.lireReglage(cleDuMode(etat.joueur.id)) === 'consolidation' ? 'consolidation' : 'decouverte'
  const site = useMemo(() => ({ stockage, etat, suivis, jour, mode }), [stockage, etat, suivis, jour, mode])
  return <Contexte value={site}>{children}</Contexte>
}

export function useSite(): Site {
  const site = useContext(Contexte)
  if (!site) throw new Error('useSite doit être appelé dans FournirEtat')
  return site
}

/** Kilomètres, série et de quoi donner les badges : seules quelques pages en ont besoin. */
export function usePalmares(): Palmares {
  const { etat, jour } = useSite()
  return useMemo(() => palmaresDe(etat.parties, Date.now()), [etat.parties, jour])
}

/** Compose une partie, la commence et ouvre l'écran de jeu. */
export function useLancer() {
  const { stockage, etat, suivis, mode } = useSite()
  const commencer = (notions: readonly Notion[], infos: Pick<Partie, 'type' | 'jeu' | 'filtre' | 'choisie'>, avec = mode) => {
    const questions = composer(notions, suivis, jourDe(Date.now()), Math.random, tailleDePartie(etat.parties, infos.jeu), avec)
    if (!questions.length) return
    stockage.commencer(questions, infos)
    aller('partie')
  }
  const changerDeMode = (nouveau: Mode) => {
    if (etat.joueur && nouveau !== mode) stockage.ecrireReglage(cleDuMode(etat.joueur.id), nouveau === 'consolidation' ? nouveau : undefined)
  }
  return {
    changerDeMode,
    /** Une partie proposée par le site, avec des nouveautés. */
    decouvrir: ({ jeu, zone }: Selection) => {
      changerDeMode('decouverte')
      commencer(notionsDe(jeu, zone), { type: 'normale', jeu, filtre: zone }, 'decouverte')
    },
    /** Une partie choisie par le joueur. */
    choisir: ({ jeu, zone }: Selection, avec = mode) => {
      changerDeMode(avec)
      commencer(notionsDe(jeu, zone), { type: 'normale', jeu, filtre: zone, choisie: true }, avec)
    },
    /** Une partie sur quelques notions choisies, tous jeux mélangés. */
    entrainer: (notions: readonly Notion[]) => commencer(notions, { type: 'entrainement' }, 'consolidation'),
    /** Tout ce qui attend, tous jeux et tous continents mélangés. */
    consolider: () => {
      changerDeMode('consolidation')
      commencer(toutesLesNotions(), { type: 'entrainement' }, 'consolidation')
    },
    /** Le défi du jour : un seul essai, à finir quand on veut dans la journée. */
    defier: () => {
      const jour = jourDe(Date.now())
      const commence = defiDuJour(etat.parties, jour)
      if (commence?.close) return aller(`fin/${commence.id}`)
      if (commence) stockage.reprendre(commence, questionsDuDefi(jour))
      else if (etat.seance?.partie.type !== 'defi') stockage.commencer(questionsDuDefi(jour), { type: 'defi' })
      aller('partie')
    },
  }
}
