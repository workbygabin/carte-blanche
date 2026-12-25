/**
 * Tout ce qui parle à Firebase. Ce fichier n'est chargé que si le joueur ouvre la page Compte
 * ou s'est déjà connecté : sans compte, rien n'est envoyé.
 */
import { FirebaseError, initializeApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, indexedDBLocalPersistence, initializeAuth,
  reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, type DocumentReference, getDoc, getDocs, getFirestore, orderBy, query,
  serverTimestamp, setDoc, Timestamp, where, writeBatch,
} from 'firebase/firestore/lite'
import type { Partie } from '../moteur/journal.ts'
import type { Resume } from './resume.ts'

/** Ces valeurs désignent le projet, sans donner aucun droit : ce sont les règles de Firestore qui protègent les données. */
const CONFIG = {
  apiKey: 'AIzaSyDCxS22wwFD6-U09Bi5ShSISph2NwpfL0Q',
  authDomain: 'carte-blanche-workbygabin.firebaseapp.com',
  projectId: 'carte-blanche-workbygabin',
  appId: '1:836061305044:web:632b94a311d9f078b94341',
}

const JOUR = 86_400_000
/** Firestore accepte 500 écritures d'un coup. */
const LOT = 400
/** Deux envois peuvent arriver dans le désordre : on relit un peu avant la dernière réception. */
const RECOUVREMENT = 60_000

const MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse. Connecte-toi.',
  'auth/invalid-email': 'Cette adresse e-mail n’est pas valable.',
  'auth/invalid-credential': 'L’adresse ou le mot de passe ne va pas.',
  'auth/wrong-password': 'L’adresse ou le mot de passe ne va pas.',
  'auth/user-not-found': 'L’adresse ou le mot de passe ne va pas.',
  'auth/user-disabled': 'Ce compte a été désactivé.',
  'auth/weak-password': 'Choisis un mot de passe plus long.',
  'auth/password-does-not-meet-requirements': 'Choisis un mot de passe plus long.',
  'auth/too-many-requests': 'Trop d’essais. Attends quelques minutes, puis réessaie.',
  'auth/network-request-failed': 'Pas de connexion à Internet. Réessaie plus tard.',
  unavailable: 'Pas de connexion à Internet. Réessaie plus tard.',
  'resource-exhausted': 'Trop de monde aujourd’hui : les comptes reviennent bientôt. Tu peux continuer à jouer.',
  'permission-denied': 'Le serveur a refusé. Reconnecte-toi, puis réessaie.',
}

/** Un message lisible pour le joueur, quelle que soit l'erreur. */
export const enClair = (e: unknown): string =>
  (e instanceof FirebaseError && MESSAGES[e.code.replace('firestore/', '')]) || 'Ça n’a pas marché. Réessaie dans un moment.'

export interface Invitation {
  de: string
  pseudo: string
}

export type Nuage = Awaited<ReturnType<typeof ouvrirNuage>>

export async function ouvrirNuage() {
  const app = initializeApp(CONFIG)
  const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence })
  auth.languageCode = 'fr'
  const base = getFirestore(app)
  if (import.meta.env.MODE === 'emulateur') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(base, '127.0.0.1', 8080)
  }
  await auth.authStateReady()

  const parties = (uid: string) => collection(base, 'joueurs', uid, 'parties')
  const amitiesDe = async (uid: string) => (await getDocs(query(collection(base, 'amities'), where('membres', 'array-contains', uid)))).docs
  const invitationsDe = async (uid: string) => (await getDocs(query(collection(base, 'invitations'), where('de', '==', uid)))).docs

  async function effacer(refs: DocumentReference[]) {
    for (let i = 0; i < refs.length; i += LOT) {
      const lot = writeBatch(base)
      for (const ref of refs.slice(i, i + LOT)) lot.delete(ref)
      await lot.commit()
    }
  }

  return {
    utilisateur: () => (auth.currentUser ? { uid: auth.currentUser.uid, email: auth.currentUser.email ?? '' } : undefined),

    async inscrire(email: string, motDePasse: string, pseudo: string, accordParent: boolean) {
      const { user } = await createUserWithEmailAndPassword(auth, email, motDePasse)
      try {
        await setDoc(doc(base, 'joueurs', user.uid), { pseudo, accordParent })
      } catch (e) {
        // Pas de compte à moitié créé : l'adresse resterait prise.
        await deleteUser(user).catch(() => {})
        throw e
      }
    },
    connecter: async (email: string, motDePasse: string) => void (await signInWithEmailAndPassword(auth, email, motDePasse)),
    oublier: (email: string) => sendPasswordResetEmail(auth, email),
    deconnecter: () => signOut(auth),

    async lirePseudo(uid: string): Promise<string | undefined> {
      return (await getDoc(doc(base, 'joueurs', uid))).data()?.pseudo
    },

    async envoyerParties(uid: string, liste: readonly Partie[]) {
      for (let i = 0; i < liste.length; i += LOT) {
        const lot = writeBatch(base)
        // Le nom du joueur ne vaut que sur l'appareil : il ne part pas.
        for (const { joueur: _, ...partie } of liste.slice(i, i + LOT))
          lot.set(doc(parties(uid), partie.id), { partie: JSON.stringify(partie), recu: serverTimestamp() })
        await lot.commit()
      }
    },
    /** Les parties reçues par le serveur depuis cette date, et la date de la dernière. */
    async recevoirParties(uid: string, depuis: number): Promise<{ parties: Omit<Partie, 'joueur'>[]; depuis: number }> {
      const { docs } = await getDocs(query(parties(uid), where('recu', '>', Timestamp.fromMillis(Math.max(0, depuis - RECOUVREMENT))), orderBy('recu')))
      const lues = docs.flatMap((d) => {
        try {
          return [JSON.parse(d.data().partie)]
        } catch {
          return []
        }
      })
      return { parties: lues, depuis: Math.max(depuis, (docs.at(-1)?.data().recu as Timestamp | undefined)?.toMillis() ?? 0) }
    },

    /** Le résumé en ligne du joueur : un autre de ses appareils a pu y mettre des badges. */
    async lireResume(uid: string): Promise<Resume | undefined> {
      return (await getDoc(doc(base, 'resumes', uid))).data() as Resume | undefined
    },
    envoyerResume: (uid: string, resume: Resume) => setDoc(doc(base, 'resumes', uid), { ...resume }),
    async lireAmis(uid: string): Promise<{ uid: string; resume: Resume | undefined }[]> {
      const uids = (await amitiesDe(uid)).map((d) => (d.data().membres as string[]).find((m) => m !== uid)!)
      return Promise.all(uids.map(async (ami) => ({ uid: ami, resume: (await getDoc(doc(base, 'resumes', ami))).data() as Resume | undefined })))
    },

    /** Le code d'invitation encore valable deux jours, ou un nouveau, valable une semaine. */
    async inviter(uid: string, pseudo: string): Promise<string> {
      const existantes = await invitationsDe(uid)
      const bonne = existantes.find((d) => (d.data().expire as Timestamp).toMillis() > Date.now() + 2 * JOUR && d.data().pseudo === pseudo)
      if (bonne) return bonne.id
      await effacer(existantes.map((d) => d.ref))
      const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(16).padStart(2, '0')).join('')
      await setDoc(doc(base, 'invitations', code), { de: uid, pseudo, expire: Timestamp.fromMillis(Date.now() + 7 * JOUR) })
      return code
    },
    async lireInvitation(code: string): Promise<Invitation | undefined> {
      if (!/^[0-9a-f]{24}$/.test(code)) return
      const lue = (await getDoc(doc(base, 'invitations', code))).data()
      return lue && (lue.expire as Timestamp).toMillis() > Date.now() ? { de: lue.de, pseudo: lue.pseudo } : undefined
    },
    async accepter(uid: string, code: string, de: string) {
      if ((await amitiesDe(uid)).some((d) => d.data().membres.includes(de))) return
      await setDoc(doc(base, 'amities', uid < de ? `${uid}_${de}` : `${de}_${uid}`), { membres: [uid, de], invitation: code })
    },
    /** Son ancien lien ne doit pas lui permettre de revenir. */
    async retirer(uid: string, ami: string) {
      await effacer((await invitationsDe(uid)).map((d) => d.ref))
      await deleteDoc(doc(base, 'amities', uid < ami ? `${uid}_${ami}` : `${ami}_${uid}`))
    },

    /** Efface tout ce qui est en ligne, puis le compte lui-même. */
    async supprimer(motDePasse: string) {
      const utilisateur = auth.currentUser
      if (!utilisateur?.email) throw new Error('Aucun compte connecté')
      await reauthenticateWithCredential(utilisateur, EmailAuthProvider.credential(utilisateur.email, motDePasse))
      const { uid } = utilisateur
      const [siennes, amities, invitations] = await Promise.all([getDocs(parties(uid)), amitiesDe(uid), invitationsDe(uid)])
      await effacer([...siennes.docs, ...amities, ...invitations].map((d) => d.ref))
      await effacer([doc(base, 'resumes', uid), doc(base, 'joueurs', uid)])
      await deleteUser(utilisateur)
    },
  }
}
