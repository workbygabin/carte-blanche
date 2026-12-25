import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import type { Partie } from '../moteur/journal.ts'
import { ouvrirStockage, type Stockage } from '../stockage/stockage.ts'
import { supportIndexedDB } from '../stockage/support.ts'
import { creerCompte } from './compte.ts'
import type { Nuage } from './nuage.ts'

type Recue = { partie: Omit<Partie, 'joueur'>; recu: number }

/** Un faux serveur, partagé par plusieurs appareils. `coupe` : plus d'Internet. */
const serveur = { heure: 0, parties: new Map<string, Recue>(), pseudos: new Map<string, string>(), resumes: [] as unknown[], amis: [] as unknown[], envois: 0, coupe: false }

const fauxNuage = (connecte?: string) => {
  let uid = connecte
  const reseau = () => {
    if (serveur.coupe) throw new Error('coupé')
  }
  return {
    utilisateur: () => (uid ? { uid, email: `${uid}@example.com` } : undefined),
    inscrire: async (email: string, _: string, pseudo: string) => {
      reseau()
      uid = email.split('@')[0]!
      serveur.pseudos.set(uid, pseudo)
    },
    connecter: async (email: string) => {
      reseau()
      uid = email.split('@')[0]!
    },
    deconnecter: async () => void (uid = undefined),
    lirePseudo: async (u: string) => serveur.pseudos.get(u),
    envoyerParties: async (u: string, liste: readonly Partie[]) => {
      reseau()
      serveur.envois += liste.length
      for (const { joueur: _, ...partie } of liste) serveur.parties.set(`${u}/${partie.id}`, { partie, recu: ++serveur.heure })
    },
    recevoirParties: async (u: string, depuis: number) => {
      reseau()
      const lues = [...serveur.parties].filter(([cle, p]) => cle.startsWith(`${u}/`) && p.recu > depuis).map(([, p]) => p)
      return { parties: lues.map((p) => p.partie), depuis: Math.max(depuis, ...lues.map((p) => p.recu)) }
    },
    lireResume: async () => serveur.resumes.at(-1),
    lireAmis: async () => serveur.amis,
    envoyerResume: async (_: string, resume: unknown) => {
      reseau()
      serveur.resumes.push(resume)
    },
  } as unknown as Nuage
}

let numero = 0
async function appareil(nom = `appareil-${++numero}`, connecte?: string) {
  const stockage = await ouvrirStockage({ support: supportIndexedDB(nom) })
  const compte = creerCompte(stockage, async () => ({ ouvrirNuage: async () => fauxNuage(connecte), enClair: (e) => (e as Error).message }))
  await compte.demarrer()
  return { nom, stockage, compte }
}
const jouer = (s: Stockage) => {
  s.commencer([{ cle: 'drapeau:FR', guidee: false, role: 'nouveau' }], { type: 'normale', jeu: 'drapeau', filtre: 'monde' })
  s.repondre('ecrit', 'juste')
}
const nombre = (s: Stockage) => s.etat().parties.length

beforeEach(() => {
  Object.assign(serveur, { heure: 0, parties: new Map(), pseudos: new Map(), resumes: [], amis: [], envois: 0, coupe: false })
})

it('sans compte, Firebase n’est jamais chargé', async () => {
  const stockage = await ouvrirStockage({ support: supportIndexedDB(`appareil-${++numero}`) })
  const compte = creerCompte(stockage, () => Promise.reject(new Error('chargé pour rien')))
  await compte.demarrer()
  stockage.creerJoueur('Zoé')
  jouer(stockage)
  await compte.reprendre()
  await compte.synchroniser()
  expect(compte.etat()).toEqual({ statut: 'sans' })
})

it('la progression passe d’un appareil à l’autre, dans les deux sens, une seule fois', async () => {
  const a = await appareil()
  a.stockage.creerJoueur('Zoé')
  jouer(a.stockage)
  await a.compte.inscrire('zoe@example.com', 'secret-secret', 'Zoé', false)
  await a.compte.synchroniser(true)

  const b = await appareil()
  await b.compte.connecter('zoe@example.com', 'secret-secret', true)
  await b.compte.synchroniser(true)
  expect(b.stockage.etat().joueur?.pseudo).toBe('Zoé')
  expect(nombre(b.stockage)).toBe(1)

  jouer(b.stockage)
  await b.compte.synchroniser()
  await a.compte.synchroniser(true)
  expect(nombre(a.stockage)).toBe(2)
  expect(serveur.envois).toBe(2)
  const resumes = serveur.resumes.length
  await a.compte.synchroniser(true)
  expect(serveur.resumes.length).toBe(resumes)
})

it('une coupure ne perd rien : la partie part au prochain échange', async () => {
  const a = await appareil()
  a.stockage.creerJoueur('Zoé')
  await a.compte.inscrire('zoe@example.com', 'secret-secret', 'Zoé', false)
  await a.compte.synchroniser()
  serveur.coupe = true
  jouer(a.stockage)
  await a.compte.synchroniser()
  expect(a.compte.etat().synchro).toBe('ratee')
  serveur.coupe = false
  await a.compte.reprendre()
  expect(serveur.parties.size).toBe(1)
  expect(a.compte.etat().synchro).toBe('faite')
})

it('se connecter sur l’appareil d’un autre ne mélange pas les parties, si on le demande', async () => {
  serveur.pseudos.set('max', 'Max')
  const a = await appareil()
  a.stockage.creerJoueur('Zoé')
  jouer(a.stockage)
  await a.compte.connecter('max@example.com', 'secret-secret', false)
  await a.compte.synchroniser(true)
  expect(a.stockage.etat().joueur?.pseudo).toBe('Max')
  expect(nombre(a.stockage)).toBe(0)
  expect(serveur.parties.size).toBe(0)
})

it('après une déconnexion, plus rien ne part, et le même compte retrouve son joueur', async () => {
  const a = await appareil()
  a.stockage.creerJoueur('Zoé')
  await a.compte.inscrire('zoe@example.com', 'secret-secret', 'Zoé', false)
  await a.compte.deconnecter()
  jouer(a.stockage)
  await a.compte.synchroniser()
  expect(serveur.parties.size).toBe(0)
  await a.compte.connecter('zoe@example.com', 'secret-secret', false)
  await a.compte.synchroniser(true)
  expect(a.stockage.etat().profils).toHaveLength(1)
  expect(serveur.parties.size).toBe(1)
})

it('en rouvrant le site, l’appareil reste connecté, ou demande le mot de passe', async () => {
  const a = await appareil()
  a.stockage.creerJoueur('Zoé')
  await a.compte.inscrire('zoe@example.com', 'secret-secret', 'Zoé', false)
  await a.compte.synchroniser()
  await a.stockage.enregistrement()
  expect((await appareil(a.nom, 'zoe')).compte.etat().statut).toBe('connecte')
  expect((await appareil(a.nom)).compte.etat().statut).toBe('perdu')
})

it('les badges du compte et des amis passent d’un appareil à l’autre', async () => {
  serveur.amis = [{ uid: 'max', resume: undefined }]
  const a = await appareil()
  a.stockage.creerJoueur('Zoé')
  await a.compte.inscrire('zoe@example.com', 'secret-secret', 'Zoé', false)
  await a.compte.synchroniser(true)
  expect(serveur.resumes.at(-1)).toMatchObject({ badges: 'compte:1 amis:1' })

  // L'ami est parti : le badge reste, même sur un appareil qui ne l'a jamais vu.
  serveur.amis = []
  const b = await appareil()
  await b.compte.connecter('zoe@example.com', 'secret-secret', true)
  jouer(b.stockage)
  await b.compte.synchroniser(true)
  expect(serveur.resumes.at(-1)).toMatchObject({ badges: 'xp:1 compte:1 amis:1', xp: 10 })
})
