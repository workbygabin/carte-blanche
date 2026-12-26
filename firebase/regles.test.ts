/** Les règles de Firestore, essayées sur l'émulateur : `npm run test:comptes`. */
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, where } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'carte-blanche-workbygabin', firestore: { rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8') } })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())

const de = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Parameters<typeof doc>[0]
const personne = () => env.unauthenticatedContext().firestore() as unknown as Parameters<typeof doc>[0]
const RESUME = {
  pseudo: 'Zoé', connus: 3, jour: 20_812, parties: 2,
  continents: { afrique: 1, 'amerique-nord': 0, 'amerique-sud': 0, asie: 0, europe: 12, oceanie: 0 },
}
/** Celui de la V2.1. Le précédent, sans ces champs, reste accepté. */
const V21 = { ...RESUME, presque: 4, decouverts: 30, continentsPresque: RESUME.continents, continentsDecouverts: RESUME.continents }
const COMPLET = { ...V21, semaine: 2974, xp: 100_000, xpAvant: 0, serie: 12, serieJusqua: 20_814, badges: 'serie:1 drapeau-amerique-nord:5 compte:1', defiJour: 20_812, defi: 10 }
const CODE = 'a'.repeat(24)
const dans = (jours: number) => Timestamp.fromMillis(Date.now() + jours * 86_400_000)
const inviter = (uid: string, code = CODE) => setDoc(doc(de(uid), 'invitations', code), { de: uid, pseudo: uid, expire: dans(7) })
const accepter = (uid: string, ami: string, code = CODE) =>
  setDoc(doc(de(uid), 'amities', [uid, ami].sort().join('_')), { membres: [uid, ami], invitation: code })

describe('le compte', () => {
  it('n’est lisible et modifiable que par son propriétaire', async () => {
    const compte = { pseudo: 'Zoé', accordParent: true }
    await assertSucceeds(setDoc(doc(de('zoe'), 'joueurs/zoe'), compte))
    await assertSucceeds(getDoc(doc(de('zoe'), 'joueurs/zoe')))
    for (const base of [de('max'), personne()]) {
      await assertFails(getDoc(doc(base, 'joueurs/zoe')))
      await assertFails(setDoc(doc(base, 'joueurs/zoe'), compte))
      await assertFails(getDocs(collection(base, 'joueurs')))
    }
  })
  it('refuse toute donnée en plus', async () => {
    await assertFails(setDoc(doc(de('zoe'), 'joueurs/zoe'), { pseudo: 'Zoé', accordParent: true, nom: 'Dupont' }))
  })
})

describe('les parties', () => {
  it('ne se lisent pas entre amis', async () => {
    const partie = { partie: '{}', recu: serverTimestamp() }
    await assertSucceeds(setDoc(doc(de('zoe'), 'joueurs/zoe/parties/p1'), partie))
    await inviter('zoe')
    await accepter('max', 'zoe')
    await assertFails(getDoc(doc(de('max'), 'joueurs/zoe/parties/p1')))
    await assertFails(setDoc(doc(de('max'), 'joueurs/zoe/parties/p2'), partie))
  })
  it('refuse une partie énorme ou une fausse date', async () => {
    await assertFails(setDoc(doc(de('zoe'), 'joueurs/zoe/parties/p1'), { partie: 'x'.repeat(20_001), recu: serverTimestamp() }))
    await assertFails(setDoc(doc(de('zoe'), 'joueurs/zoe/parties/p1'), { partie: '{}', recu: dans(1) }))
  })
})

describe('les amis', () => {
  it('voient le résumé dès l’invitation acceptée, et plus après avoir été retirés', async () => {
    await assertSucceeds(setDoc(doc(de('zoe'), 'resumes/zoe'), RESUME))
    await assertFails(getDoc(doc(de('max'), 'resumes/zoe')))
    await assertSucceeds(inviter('zoe'))
    await assertSucceeds(accepter('max', 'zoe'))
    await assertSucceeds(getDoc(doc(de('max'), 'resumes/zoe')))
    await assertFails(getDoc(doc(de('lea'), 'resumes/zoe')))
    await assertFails(getDocs(collection(de('max'), 'resumes')))
    await assertSucceeds(getDocs(query(collection(de('zoe'), 'amities'), where('membres', 'array-contains', 'zoe'))))
    await assertFails(getDocs(query(collection(de('lea'), 'amities'), where('membres', 'array-contains', 'zoe'))))
    await assertFails(deleteDoc(doc(de('lea'), 'amities/max_zoe')))
    await assertSucceeds(deleteDoc(doc(de('zoe'), 'amities/max_zoe')))
    await assertFails(getDoc(doc(de('max'), 'resumes/zoe')))
  })
  it('ne s’ajoutent pas sans invitation, ni avec celle d’un autre, ni avec une vieille', async () => {
    await assertFails(accepter('max', 'zoe'))
    await inviter('lea')
    await assertFails(accepter('max', 'zoe'))
    // Son propre lien ne donne pas accès aux autres.
    await inviter('max', 'b'.repeat(24))
    await assertFails(accepter('max', 'zoe', 'b'.repeat(24)))
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore() as never, 'invitations', 'c'.repeat(24)), { de: 'zoe', pseudo: 'zoe', expire: dans(-1) }))
    await assertFails(accepter('max', 'zoe', 'c'.repeat(24)))
  })
  it('un résumé truqué est refusé', async () => {
    await assertSucceeds(setDoc(doc(de('zoe'), 'resumes/zoe'), V21))
    await assertSucceeds(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...COMPLET, badges: '' }))
    await assertSucceeds(setDoc(doc(de('zoe'), 'resumes/zoe'), COMPLET))
    for (const faux of [{ xp: 100_001 }, { xpAvant: 100_001 }, { xpAvant: -1 }, { serie: -1 }, { defi: 11 }, { defiJour: 'hier' }, { badges: 'Appelle-moi au 06' }, { badges: 'serie:1 '.repeat(120) }])
      await assertFails(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...COMPLET, ...faux }))
    await assertFails(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...COMPLET, decouverts: 999 }))
    await assertFails(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...COMPLET, presque: 'beaucoup' }))
    await assertFails(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...COMPLET, continentsDecouverts: { ...RESUME.continents, asie: 101 } }))
    await assertFails(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...RESUME, connus: 999 }))
    await assertFails(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...RESUME, email: 'zoe@example.com' }))
    await assertFails(setDoc(doc(de('zoe'), 'resumes/zoe'), { ...RESUME, continents: { ...RESUME.continents, europe: 101 } }))
    await assertFails(setDoc(doc(de('max'), 'resumes/zoe'), RESUME))
  })
})

describe('les invitations', () => {
  it('ne se listent que par leur auteur, et ne durent pas plus d’une semaine', async () => {
    await inviter('zoe')
    await assertSucceeds(getDoc(doc(de('max'), 'invitations', CODE)))
    await assertFails(getDoc(doc(personne(), 'invitations', CODE)))
    await assertFails(getDocs(collection(de('max'), 'invitations')))
    await assertSucceeds(getDocs(query(collection(de('zoe'), 'invitations'), where('de', '==', 'zoe'))))
    await assertFails(setDoc(doc(de('max'), 'invitations', 'd'.repeat(24)), { de: 'zoe', pseudo: 'Zoé', expire: dans(7) }))
    await assertFails(setDoc(doc(de('max'), 'invitations', 'd'.repeat(24)), { de: 'max', pseudo: 'Max', expire: dans(30) }))
    await assertFails(deleteDoc(doc(de('max'), 'invitations', CODE)))
  })
})
