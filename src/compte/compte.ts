/**
 * Le compte du joueur, et le va-et-vient entre l'appareil et le serveur.
 *
 * L'appareil reste la référence pendant le jeu : une partie s'enregistre toujours ici d'abord, et part ensuite.
 * Sans Internet ou sans compte, le jeu ne change pas.
 */
import { faitsProuves, lireNiveaux } from '../jeux/badges.ts'
import { palmaresDe, xpDeLaSemaine } from '../jeux/palmares.ts'
import { jourDe } from '../moteur/jours.ts'
import { semaineDe } from '../moteur/serie.ts'
import { lireFaits, noterFaits } from '../stockage/faits.ts'
import { versFichier } from '../stockage/fichier.ts'
import type { Stockage } from '../stockage/stockage.ts'
import { finiPremier, xpDUnAmi } from './classement.ts'
import type { Invitation, Nuage } from './nuage.ts'
import { type Resume, resumer } from './resume.ts'

/** Ce que l'appareil retient de sa connexion. */
interface Lien {
  uid: string
  /** Le joueur de l'appareil rattaché au compte. */
  joueur: string
  /** Faux après une déconnexion : on reconnaît alors le même compte à son retour. */
  actif: boolean
  /** Dernière réception, selon l'horloge du serveur. */
  depuis: number
  /** Parties que le serveur a déjà. */
  connues: string[]
  /** Dernier résumé envoyé, pour ne pas le renvoyer à l'identique. */
  resume?: string
  /** Dernière semaine où l'on a regardé qui avait fini premier. */
  semaine?: number
}

export interface Ami {
  uid: string
  resume: Resume | undefined
}

export interface EtatDuCompte {
  /** `perdu` : l'appareil était connecté, mais il faut redonner son mot de passe. */
  statut: 'sans' | 'ouverture' | 'connecte' | 'perdu'
  email?: string
  synchro?: 'encours' | 'faite' | 'ratee'
  amis?: Ami[]
}

interface Module {
  ouvrirNuage(): Promise<Nuage>
  enClair(e: unknown): string
}

/** Relire le serveur à chaque retour sur la page coûterait trop de lectures. */
const PAUSE_ENTRE_RECEPTIONS = 5 * 60_000
const REGLAGE = 'compte'

export type Compte = ReturnType<typeof creerCompte>

export function creerCompte(stockage: Stockage, charger: () => Promise<Module>, maintenant: () => number = Date.now) {
  const abonnes = new Set<() => void>()
  let lien = lireLien()
  let etat: EtatDuCompte = { statut: lien?.actif ? 'ouverture' : 'sans' }
  let module: Promise<{ nuage: Nuage; enClair: Module['enClair'] }> | undefined
  let file: Promise<unknown> = Promise.resolve()
  let derniereReception = 0

  function lireLien(): Lien | undefined {
    try {
      const lu = JSON.parse(stockage.lireReglage(REGLAGE) ?? 'null')
      return lu && typeof lu.uid === 'string' && Array.isArray(lu.connues) ? lu : undefined
    } catch {
      return
    }
  }
  function garderLien(suivant: Lien) {
    lien = suivant
    stockage.ecrireReglage(REGLAGE, JSON.stringify(suivant))
  }
  function changer(suite: Partial<EtatDuCompte>) {
    etat = { ...etat, ...suite }
    for (const rappel of abonnes) rappel()
  }

  const ouvrir = () =>
    (module ??= charger()
      .then(async (m) => ({ nuage: await m.ouvrirNuage(), enClair: m.enClair }))
      .catch((e) => {
        // Le fichier n'a pas pu être téléchargé : le prochain essai recommence.
        module = undefined
        throw e
      }))

  /** Fait une demande au serveur. En cas d'échec, l'erreur porte un message à montrer au joueur. */
  async function demander<T>(action: (nuage: Nuage) => Promise<T>): Promise<T> {
    const { nuage, enClair } = await ouvrir().catch(() => {
      throw new Error('Pas de connexion à Internet. Réessaie plus tard.')
    })
    try {
      return await action(nuage)
    } catch (e) {
      throw new Error(enClair(e))
    }
  }

  /** Rattache le compte ouvert à un joueur de l'appareil. */
  async function rattacher(nuage: Nuage, garder: boolean) {
    const { uid, email } = nuage.utilisateur()!
    const pseudo = (await nuage.lirePseudo(uid)) ?? stockage.etat().joueur?.pseudo ?? 'Joueur'
    if (lien?.uid === uid && stockage.etat().profils.some((p) => p.id === lien!.joueur)) {
      garderLien({ ...lien, actif: true })
      stockage.choisirJoueur(lien.joueur)
    } else {
      const actuel = stockage.etat().joueur
      const joueur = garder && actuel ? actuel.id : stockage.ajouterJoueur(pseudo)
      garderLien({ uid, joueur, actif: true, depuis: 0, connues: [] })
    }
    stockage.renommerJoueur(lien!.joueur, pseudo)
    changer({ statut: 'connecte', email })
    void synchroniser(true)
  }

  /** Lit les amis, et note au passage ce qu'ils font gagner comme badges. */
  async function lireAmis(nuage: Nuage, uid: string, joueur: string): Promise<Ami[]> {
    const amis = await nuage.lireAmis(uid)
    const semaine = semaineDe(jourDe(maintenant()))
    const moi = xpDeLaSemaine(palmaresDe(stockage.partiesDe(joueur), maintenant()), semaine - 1)
    noterFaits(stockage, joueur, { amis: amis.length, premier: finiPremier(moi, amis.map((a) => xpDUnAmi(a.resume, semaine - 1))) })
    return amis
  }

  async function echanger(recevoir: boolean) {
    await demander(async (nuage) => {
      if (!lien?.actif) return
      const { uid, joueur } = lien
      const connues = new Set(lien.connues)
      let { depuis } = lien
      if (recevoir) {
        const recu = await nuage.recevoirParties(uid, depuis)
        const profil = stockage.etat().profils.find((p) => p.id === joueur)
        // Même contrôle que pour un fichier de sauvegarde : une partie abîmée est écartée.
        if (profil && recu.parties.length) stockage.importer(versFichier({ profils: [profil], parties: recu.parties.map((p) => ({ ...p, joueur })) }))
        for (const { id } of recu.parties) connues.add(id)
        depuis = recu.depuis
        derniereReception = maintenant()
      }
      const siennes = stockage.partiesDe(joueur)
      const aEnvoyer = siennes.filter((p) => p.close && p.reponses.length && !connues.has(p.id))
      if (aEnvoyer.length) await nuage.envoyerParties(uid, aEnvoyer)
      for (const { id } of aEnvoyer) connues.add(id)
      const pseudo = stockage.etat().profils.find((p) => p.id === joueur)?.pseudo ?? 'Joueur'
      noterFaits(stockage, joueur, { compte: true })
      const semaine = semaineDe(jourDe(maintenant()))
      // Le lundi, le classement de la semaine passée est complet : c'est le moment de voir qui l'a gagné.
      if (recevoir && lien.semaine !== semaine) changer({ amis: await lireAmis(nuage, uid, joueur) })
      const ecrire = () => resumer(pseudo, siennes, maintenant(), lireFaits(stockage, joueur))
      let resume = ecrire()
      if (JSON.stringify(resume) !== lien.resume) {
        // Un autre appareil a pu gagner un badge que les parties ne disent pas : on le garde avant d'écrire par-dessus.
        noterFaits(stockage, joueur, faitsProuves(lireNiveaux((await nuage.lireResume(uid))?.badges)))
        resume = ecrire()
        await nuage.envoyerResume(uid, resume)
      }
      // La déconnexion a pu arriver pendant l'échange.
      if (lien?.uid === uid) garderLien({ ...lien, depuis, connues: [...connues], resume: JSON.stringify(resume), ...(recevoir ? { semaine } : {}) })
    })
  }

  /** `tout` : lit aussi ce qui a été joué ailleurs. Un seul échange à la fois. */
  function synchroniser(tout = false): Promise<void> {
    const suite = file.then(async () => {
      if (etat.statut !== 'connecte') return
      changer({ synchro: 'encours' })
      await echanger(tout || maintenant() - derniereReception > PAUSE_ENTRE_RECEPTIONS).then(
        () => changer({ synchro: 'faite' }),
        // Rien n'est perdu : ce qui n'est pas parti repart au prochain échange.
        () => changer({ synchro: 'ratee' }),
      )
    })
    file = suite
    return suite
  }

  const uid = (nuage: Nuage) => {
    const utilisateur = nuage.utilisateur()
    if (!utilisateur) throw new Error('Déconnecté')
    return utilisateur.uid
  }
  const pseudo = () => stockage.etat().profils.find((p) => p.id === lien?.joueur)?.pseudo ?? 'Joueur'

  function oublierLAppareil() {
    if (lien) garderLien({ ...lien, actif: false })
    etat = { statut: 'sans' }
    changer({})
  }

  return {
    etat: () => etat,
    abonner(rappel: () => void) {
      abonnes.add(rappel)
      return () => void abonnes.delete(rappel)
    },

    /** Au démarrage : ne charge Firebase que si l'appareil était connecté. */
    async demarrer() {
      let closes = 0
      const compter = () => (lien?.actif ? stockage.partiesDe(lien.joueur).filter((p) => p.close).length : 0)
      closes = compter()
      stockage.abonner(() => {
        const n = compter()
        if (n > closes) void synchroniser()
        closes = n
      })
      if (!lien?.actif) return
      try {
        const { nuage } = await ouvrir()
        const utilisateur = nuage.utilisateur()
        if (!utilisateur || utilisateur.uid !== lien.uid) return changer({ statut: 'perdu' })
        changer({ statut: 'connecte', email: utilisateur.email })
        await synchroniser(true)
      } catch {
        // Sans Internet au démarrage : on réessaie quand le réseau revient.
        changer({ synchro: 'ratee' })
      }
    },
    /** Quand la page redevient visible, ou que le réseau revient. */
    async reprendre() {
      if (etat.statut === 'ouverture' && etat.synchro === 'ratee') {
        const { nuage } = await ouvrir().catch(() => ({ nuage: undefined }))
        const utilisateur = nuage?.utilisateur()
        if (!nuage) return
        if (!utilisateur) return changer({ statut: 'perdu' })
        changer({ statut: 'connecte', email: utilisateur.email })
      }
      await synchroniser()
    },
    synchroniser,

    inscrire: (email: string, motDePasse: string, pseudo: string, accordParent: boolean) =>
      demander(async (nuage) => {
        await nuage.inscrire(email, motDePasse, pseudo, accordParent)
        await rattacher(nuage, true)
      }),
    /** `garder` : ajoute au compte les parties déjà jouées sur cet appareil. */
    connecter: (email: string, motDePasse: string, garder: boolean) =>
      demander(async (nuage) => {
        await nuage.connecter(email, motDePasse)
        await rattacher(nuage, garder)
      }),
    oublier: (email: string) => demander((nuage) => nuage.oublier(email)),
    async deconnecter() {
      await synchroniser()
      await demander((nuage) => nuage.deconnecter())
      oublierLAppareil()
    },
    supprimer: (motDePasse: string) =>
      demander(async (nuage) => {
        await file
        await nuage.supprimer(motDePasse)
        lien = undefined
        stockage.ecrireReglage(REGLAGE, undefined)
        oublierLAppareil()
      }),

    async chargerAmis() {
      const avant = lien && JSON.stringify(lireFaits(stockage, lien.joueur))
      await demander(async (nuage) => changer({ amis: lien ? await lireAmis(nuage, uid(nuage), lien.joueur) : await nuage.lireAmis(uid(nuage)) }))
      // Un badge gagné ici se montre aussi aux amis.
      if (lien && JSON.stringify(lireFaits(stockage, lien.joueur)) !== avant) void synchroniser()
    },
    inviter: () => demander((nuage) => nuage.inviter(uid(nuage), pseudo())),
    lireInvitation: (code: string): Promise<(Invitation & { soi: boolean }) | undefined> =>
      demander(async (nuage) => {
        const invitation = await nuage.lireInvitation(code)
        return invitation && { ...invitation, soi: invitation.de === uid(nuage) }
      }),
    accepter: (code: string, de: string) => demander((nuage) => nuage.accepter(uid(nuage), code, de)),
    retirer: (ami: string) =>
      demander(async (nuage) => {
        await nuage.retirer(uid(nuage), ami)
        changer({ amis: etat.amis?.filter((a) => a.uid !== ami) ?? [] })
      }),
  }
}
