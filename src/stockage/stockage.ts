/**
 * Sauvegarde sur l'appareil.
 *
 * Tout est lu une fois à l'ouverture, puis gardé en mémoire ; chaque changement est
 * enregistré aussitôt. L'interface ne connaît que ce fichier : la synchronisation de la
 * phase 2 s'ajoutera derrière, sans la toucher.
 */
import type { Question } from '../moteur/composer.ts'
import { type Forme, type Partie, type Resultat, reunir } from '../moteur/journal.ts'
import { jourDe } from '../moteur/jours.ts'
import { questionCourante, repondre, type Seance } from '../moteur/seance.ts'
import { depuisFichier, nettoyerPseudo, versFichier } from './fichier.ts'
import { type Contenu, contenuVide, type Operation, type Profil, type Support, supportIndexedDB } from './support.ts'

export type { Profil }

export interface Etat {
  profils: readonly Profil[]
  joueur: Profil | undefined
  /** Parties du joueur, de la plus ancienne à la plus récente. */
  parties: readonly Partie[]
  /** Partie commencée aujourd'hui et pas terminée. */
  seance: Seance | undefined
  /** Faux si l'appareil refuse d'enregistrer. */
  enregistre: boolean
}

export interface Import {
  /** Joueurs du fichier, avec le nombre de parties nouvelles ou plus complètes que sur l'appareil. */
  joueurs: { pseudo: string; parties: number; nouveau: boolean }[]
  /** Parties illisibles, laissées de côté. */
  ignorees: number
}

/** Identifiant de 24 caractères. `crypto.randomUUID` n'existe pas sur une adresse locale sans https. */
const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(16).padStart(2, '0')).join('')

/** « Léo » et « leo » désignent la même personne. */
const memePseudo = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0

export type Stockage = Awaited<ReturnType<typeof ouvrirStockage>>

export async function ouvrirStockage({ support = supportIndexedDB(), maintenant = Date.now }: { support?: Support; maintenant?: () => number } = {}) {
  let contenu: Contenu
  let ephemere = false
  try {
    contenu = await support.lire()
  } catch {
    // L'appareil refuse d'enregistrer : on joue quand même, sans rien garder.
    contenu = contenuVide()
    ephemere = true
  }

  const abonnes = new Set<() => void>()
  let enAttente: Operation[] = []
  let ecriture: Promise<void> = Promise.resolve()
  let changements = 0
  let enregistre = !ephemere
  let etat = lireEtat()

  function lireEtat(): Etat {
    const profils = [...contenu.profils.values()].sort((a, b) => a.cree - b.cree)
    const joueur = profils.find((p) => p.id === contenu.reglages.get('joueur'))
    const parties = [...contenu.parties.values()].filter((p) => p.joueur === joueur?.id).sort((a, b) => a.debut - b.debut)
    const seance = joueur && contenu.seances.get(joueur.id)
    // Un autre onglet a pu finir la partie entre-temps.
    const finie = seance && contenu.parties.get(seance.partie.id)?.close
    return { profils, joueur, parties, seance: finie ? undefined : seance, enregistre }
  }

  function prevenir() {
    etat = lireEtat()
    for (const rappel of abonnes) rappel()
  }

  /** Change la mémoire tout de suite, puis enregistre. */
  function modifier(operations: Operation[]) {
    if (!operations.length) return
    for (const op of operations) {
      if (op.valeur === undefined) contenu[op.table].delete(op.cle)
      else if (op.table === 'parties') contenu.parties.set(op.cle, reunir(contenu.parties.get(op.cle), op.valeur))
      else (contenu[op.table] as Map<string, unknown>).set(op.cle, op.valeur)
    }
    changements++
    enAttente.push(...operations)
    ecriture = ecriture.then(enregistrer)
    prevenir()
  }

  /** En cas d'échec, tout ce qui attend repart avec l'écriture suivante. */
  async function enregistrer() {
    if (!enAttente.length || ephemere) return
    const lot = [...enAttente]
    const reussi = await support.ecrire(lot).then(
      () => true,
      () => false,
    )
    if (reussi) enAttente = enAttente.slice(lot.length)
    if (reussi === enregistre) return
    enregistre = reussi
    prevenir()
  }

  /** Ferme une partie telle quelle : ses réponses comptent. Sans réponse, il n'en reste rien. */
  const clore = ({ partie }: Seance): Operation[] => [
    ...(partie.reponses.length ? [{ table: 'parties', cle: partie.id, valeur: { ...partie, close: true } } as const] : []),
    { table: 'seances', cle: partie.joueur },
  ]

  /** Une partie ne se reprend que le jour même. */
  function cloreLesAnciennes() {
    const aujourdhui = jourDe(maintenant())
    const ancienne = (p: Partie) => jourDe(p.debut) !== aujourdhui
    modifier([
      ...[...contenu.parties.values()]
        .filter((p) => !p.close && ancienne(p))
        .map((p) => ({ table: 'parties', cle: p.id, valeur: { ...p, close: true } }) as const),
      ...[...contenu.seances.values()].filter((s) => ancienne(s.partie)).flatMap(clore),
    ])
  }
  cloreLesAnciennes()

  /** Ce qu'un fichier apporterait, sans rien écraser ni compter deux fois. */
  function comparer(texte: string): Import & { operations: Operation[] } {
    const fichier = depuisFichier(texte)
    const operations: Operation[] = []
    const joueurs = fichier.profils.map((profil) => {
      // Le même joueur a un identifiant différent sur chaque appareil : on le reconnaît aussi à son pseudo.
      const local = etat.profils.find((p) => p.id === profil.id) ?? etat.profils.find((p) => memePseudo(p.pseudo, profil.pseudo))
      if (!local) operations.push({ table: 'profils', cle: profil.id, valeur: profil })
      const joueur = local ?? profil
      const nouvelles = fichier.parties.filter(
        (p) => p.joueur === profil.id && p.reponses.length > (contenu.parties.get(p.id)?.reponses.length ?? 0),
      )
      for (const p of nouvelles) operations.push({ table: 'parties', cle: p.id, valeur: { ...p, joueur: joueur.id } })
      return { id: joueur.id, pseudo: joueur.pseudo, parties: nouvelles.length, nouveau: !local }
    })
    // Sur un appareil neuf, on entre directement dans le profil importé.
    if (!etat.joueur && joueurs.length === 1) operations.push({ table: 'reglages', cle: 'joueur', valeur: joueurs[0]!.id })
    return { joueurs: joueurs.map(({ id: _, ...joueur }) => joueur), ignorees: fichier.ignorees, operations }
  }

  return {
    etat: () => etat,
    abonner(rappel: () => void) {
      abonnes.add(rappel)
      return () => void abonnes.delete(rappel)
    },
    /** Attend que tout ce qui précède soit enregistré. */
    enregistrement: () => ecriture,

    /** À appeler quand la page redevient visible : un autre onglet a pu jouer, ou le jour a pu changer. */
    async actualiser() {
      ecriture = ecriture.then(enregistrer)
      await ecriture
      const avant = changements
      if (!ephemere && !enAttente.length) {
        const lu = await support.lire().catch(() => contenu)
        // Une réponse donnée pendant la lecture n'y figure pas : on garde alors la copie en mémoire.
        if (changements === avant) {
          // Un onglet garde son joueur : sinon ses réponses partiraient chez celui choisi dans un autre onglet.
          const joueur = contenu.reglages.get('joueur')
          if (joueur && lu.profils.has(joueur)) lu.reglages.set('joueur', joueur)
          contenu = lu
        }
      }
      prevenir()
      cloreLesAnciennes()
    },

    /** Crée un joueur et le choisit. Renvoie un message si le pseudo ne convient pas. */
    creerJoueur(saisie: string): string | undefined {
      const pseudo = nettoyerPseudo(saisie)
      if (!pseudo) return 'Écris un pseudo.'
      if (etat.profils.some((p) => memePseudo(p.pseudo, pseudo))) return 'Ce pseudo existe déjà sur cet appareil.'
      const profil: Profil = { id: nouvelId(), pseudo, cree: maintenant(), v: 1 }
      modifier([
        { table: 'profils', cle: profil.id, valeur: profil },
        { table: 'reglages', cle: 'joueur', valeur: profil.id },
      ])
    },

    /** Un joueur de plus, pour un compte ouvert sur un appareil déjà utilisé. Le pseudo peut exister déjà. */
    ajouterJoueur(saisie: string): string {
      const profil: Profil = { id: nouvelId(), pseudo: nettoyerPseudo(saisie) ?? 'Joueur', cree: maintenant(), v: 1 }
      modifier([
        { table: 'profils', cle: profil.id, valeur: profil },
        { table: 'reglages', cle: 'joueur', valeur: profil.id },
      ])
      return profil.id
    },

    renommerJoueur(id: string, saisie: string) {
      const profil = contenu.profils.get(id)
      const pseudo = nettoyerPseudo(saisie)
      if (profil && pseudo && pseudo !== profil.pseudo) modifier([{ table: 'profils', cle: id, valeur: { ...profil, pseudo } }])
    },

    partiesDe: (joueur: string): Partie[] => [...contenu.parties.values()].filter((p) => p.joueur === joueur),

    lireReglage: (cle: string): string | undefined => contenu.reglages.get(cle),
    /** Sans valeur, le réglage est supprimé. */
    ecrireReglage(cle: string, valeur: string | undefined) {
      modifier([valeur === undefined ? { table: 'reglages', cle } : { table: 'reglages', cle, valeur }])
    },

    choisirJoueur(id: string) {
      modifier([{ table: 'reglages', cle: 'joueur', valeur: id }])
    },

    /** Commence une partie. Celle qui était en cours est close telle quelle. */
    commencer(questions: Question[], infos: Pick<Partie, 'type' | 'jeu' | 'filtre' | 'choisie'>) {
      const { joueur, seance } = etat
      if (!joueur || !questions.length) throw new Error('Il faut un joueur et au moins une question')
      const partie: Partie = { id: nouvelId(), joueur: joueur.id, ...infos, debut: maintenant(), close: false, reponses: [], v: 1 }
      // Le défi du jour n'a qu'un essai : on le laisse ouvert, pour le finir plus tard.
      const avant = seance && seance.partie.type !== 'defi' ? clore(seance) : []
      modifier([...avant, { table: 'seances', cle: joueur.id, valeur: { partie, questions } }])
    },

    /** Reprend une partie laissée ouverte. Celle qui était en cours est close telle quelle. */
    reprendre(partie: Partie, questions: Question[]) {
      const { seance } = etat
      if (seance?.partie.id === partie.id) return
      modifier([...(seance ? clore(seance) : []), { table: 'seances', cle: partie.joueur, valeur: { partie, questions } }])
    },

    /** Enregistre la réponse à la question en cours, et rend la partie à jour. Après la dernière, elle est close. */
    repondre(forme: Forme, resultat: Resultat): Seance | undefined {
      if (!etat.seance) return
      const seance = repondre(etat.seance, forme, resultat, maintenant())
      const { partie } = seance
      if (questionCourante(seance)) {
        modifier([
          { table: 'parties', cle: partie.id, valeur: partie },
          { table: 'seances', cle: partie.joueur, valeur: seance },
        ])
      } else {
        modifier(clore(seance))
        support.proteger?.().catch(() => {})
      }
      return seance
    },

    /** Ferme la partie en cours sans la finir. */
    abandonner() {
      if (etat.seance) modifier(clore(etat.seance))
    },

    /** Le contenu d'un fichier de sauvegarde : tous les joueurs de l'appareil. */
    exporter: () => versFichier({ profils: [...contenu.profils.values()], parties: [...contenu.parties.values()] }),

    /** Ce que contient un fichier, avant de l'ajouter. Lance une erreur lisible s'il ne convient pas. */
    apercu(texte: string): Import {
      const { joueurs, ignorees } = comparer(texte)
      return { joueurs, ignorees }
    },

    /** Ajoute une sauvegarde à ce qui existe déjà. */
    importer(texte: string): Import {
      const { operations, joueurs, ignorees } = comparer(texte)
      modifier(operations)
      cloreLesAnciennes()
      return { joueurs, ignorees }
    },
  }
}
