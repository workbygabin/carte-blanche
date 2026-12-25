import 'fake-indexeddb/auto'
import { forceCloseDatabase } from 'fake-indexeddb'
import { openDB } from 'idb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Question } from '../moteur/composer.ts'
import { type Partie, reponsesQuiComptent } from '../moteur/journal.ts'
import { hasard } from '../moteur/hasard.ts'
import { midi } from '../moteur/outils-de-test.ts'
import { questionCourante } from '../moteur/seance.ts'
import { rejouer } from '../moteur/suivi.ts'
import { ouvrirStockage, type Stockage } from './stockage.ts'
import { type Support, supportIndexedDB } from './support.ts'

let numero = 0
let appareil: string
let instant: number
beforeEach(() => {
  appareil = `appareil-${numero++}`
  instant = midi(0)
})

const ouvrir = (nom = appareil, support: Support = supportIndexedDB(nom)) => ouvrirStockage({ support, maintenant: () => instant })
/** Comme si la page était fermée puis rouverte. */
const rouvrir = async (s: Stockage, nom = appareil) => {
  await s.enregistrement()
  return ouvrir(nom)
}
const questions = (...codes: string[]): Question[] => codes.map((c) => ({ cle: `drapeau:${c}`, guidee: false, role: 'encours' }))
const TROIS = questions('FR', 'KE', 'BR')
const DRAPEAUX = { type: 'normale', jeu: 'drapeaux', filtre: 'monde' } as const
const cle = (s: Stockage) => s.etat().seance && questionCourante(s.etat().seance!)?.cle
/** Répond à la question en cours, une seconde plus tard. */
const repondre = (s: Stockage, resultat: 'juste' | 'faux' = 'juste') => {
  instant += 1000
  s.repondre('ecrit', resultat)
}

async function avecJoueur(pseudo = 'Léa', nom = appareil) {
  const s = await ouvrir(nom)
  expect(s.creerJoueur(pseudo)).toBeUndefined()
  return s
}

describe('joueurs', () => {
  it('commence sans joueur, puis garde celui qu’on crée', async () => {
    const s = await ouvrir()
    expect(s.etat()).toEqual({ profils: [], joueur: undefined, parties: [], seance: undefined, enregistre: true })
    s.creerJoueur('  Léa ')
    expect((await rouvrir(s)).etat().joueur).toMatchObject({ pseudo: 'Léa', cree: midi(0) })
  })

  it('refuse un pseudo vide ou déjà pris', async () => {
    const s = await avecJoueur('Léa')
    expect(s.creerJoueur('  ')).toBe('Écris un pseudo.')
    expect(s.creerJoueur('LEA')).toBe('Ce pseudo existe déjà sur cet appareil.')
    expect(s.creerJoueur('Boss')).toBeUndefined()
    expect(s.creerJoueur('Le Boss')).toBeUndefined()
    expect(s.etat().profils.map((p) => p.pseudo)).toEqual(['Léa', 'Boss', 'Le Boss'])
  })

  it('sépare les joueurs d’un même appareil', async () => {
    const s = await avecJoueur('Léa')
    const lea = s.etat().joueur!.id
    s.commencer(TROIS, DRAPEAUX)
    repondre(s)
    s.creerJoueur('Tom')
    expect(s.etat()).toMatchObject({ joueur: { pseudo: 'Tom' }, parties: [], seance: undefined })
    s.commencer(questions('JP'), DRAPEAUX)
    repondre(s)
    s.choisirJoueur(lea)
    expect(s.etat().parties).toHaveLength(1)
    expect(cle(s)).toBe('drapeau:KE')
    expect((await rouvrir(s)).etat().joueur?.pseudo).toBe('Léa')
  })
})

describe('partie', () => {
  it('garde chaque réponse aussitôt : fermer la page ne fait rien perdre', async () => {
    let s = await avecJoueur()
    s.commencer(TROIS, DRAPEAUX)
    for (const attendue of ['drapeau:FR', 'drapeau:KE', 'drapeau:BR']) {
      s = await rouvrir(s)
      expect(cle(s)).toBe(attendue)
      repondre(s)
    }
    s = await rouvrir(s)
    expect(s.etat().seance).toBeUndefined()
    expect(s.etat().parties).toMatchObject([{ ...DRAPEAUX, close: true, reponses: [{ cle: 'drapeau:FR' }, { cle: 'drapeau:KE' }, { cle: 'drapeau:BR' }] }])
    expect((await supportIndexedDB(appareil).lire()).seances.size).toBe(0)
  })

  it('retrouve une erreur à reposer après une interruption', async () => {
    let s = await avecJoueur()
    s.commencer(TROIS, DRAPEAUX)
    repondre(s, 'faux')
    s = await rouvrir(s)
    const vues: (string | undefined)[] = []
    while (s.etat().seance) {
      vues.push(cle(s))
      repondre(s)
    }
    expect(vues).toEqual(['drapeau:KE', 'drapeau:FR'])
  })

  it('ferme telle quelle une partie de la veille, en gardant ses réponses', async () => {
    let s = await avecJoueur()
    s.commencer(TROIS, DRAPEAUX)
    repondre(s)
    instant = midi(1)
    s = await rouvrir(s)
    expect(s.etat().seance).toBeUndefined()
    expect(s.etat().parties).toMatchObject([{ close: true, reponses: [{ cle: 'drapeau:FR' }] }])
  })

  it('ne garde rien d’une partie sans réponse', async () => {
    let s = await avecJoueur()
    s.commencer(TROIS, DRAPEAUX)
    instant = midi(1)
    s = await rouvrir(s)
    expect(s.etat()).toMatchObject({ parties: [], seance: undefined })
  })

  it('laisse finir une partie qui passe minuit', async () => {
    const s = await avecJoueur()
    instant = midi(0, 11.9)
    s.commencer(TROIS, DRAPEAUX)
    repondre(s)
    instant = midi(0, 12.1)
    repondre(s)
    repondre(s)
    expect(s.etat().parties).toMatchObject([{ close: true, reponses: { length: 3 } }])
  })

  it('ferme la partie en cours quand on en commence une autre, ou quand on l’arrête', async () => {
    const s = await avecJoueur()
    s.commencer(TROIS, DRAPEAUX)
    repondre(s)
    s.commencer(questions('JP', 'IT'), DRAPEAUX)
    expect(s.etat().parties).toMatchObject([{ close: true }])
    expect(cle(s)).toBe('drapeau:JP')
    repondre(s)
    s.abandonner()
    expect(s.etat().seance).toBeUndefined()
    expect(s.etat().parties.map((p) => [p.close, p.reponses.length])).toEqual([[true, 1], [true, 1]])
    // Plus de partie : une réponse de trop est ignorée.
    repondre(s)
    expect(s.etat().parties).toHaveLength(2)
  })

  it('refuse une partie sans joueur ou sans question', async () => {
    const s = await ouvrir()
    expect(() => s.commencer(TROIS, DRAPEAUX)).toThrow()
    s.creerJoueur('Léa')
    expect(() => s.commencer([], DRAPEAUX)).toThrow()
  })

  it('demande au navigateur de garder la sauvegarde, en fin de partie', async () => {
    let demandes = 0
    const s = await ouvrir(appareil, { ...supportIndexedDB(appareil), proteger: async () => demandes++ })
    s.creerJoueur('Léa')
    s.commencer(questions('FR', 'KE'), DRAPEAUX)
    repondre(s)
    expect(demandes).toBe(0)
    repondre(s)
    expect(demandes).toBe(1)
  })

  it('prévient l’interface à chaque changement, jusqu’à ce qu’elle se désabonne', async () => {
    const s = await avecJoueur()
    let appels = 0
    const arreter = s.abonner(() => appels++)
    const avant = s.etat()
    expect(s.etat()).toBe(avant)
    s.commencer(TROIS, DRAPEAUX)
    expect(appels).toBe(1)
    expect(s.etat()).not.toBe(avant)
    arreter()
    repondre(s)
    expect(appels).toBe(1)
  })
})

describe('deux onglets', () => {
  it('voit ce qu’un autre onglet a joué, en revenant dessus', async () => {
    const a = await avecJoueur()
    a.commencer(TROIS, DRAPEAUX)
    const b = await rouvrir(a)
    repondre(b)
    repondre(b)
    await b.enregistrement()
    expect(cle(a)).toBe('drapeau:FR')
    await a.actualiser()
    expect(cle(a)).toBe('drapeau:BR')
  })

  it('garde son joueur, même si un autre onglet en a choisi un autre', async () => {
    const lea = await avecJoueur('Léa')
    lea.commencer(TROIS, DRAPEAUX)
    repondre(lea)
    await lea.enregistrement()
    const max = await ouvrir()
    max.creerJoueur('Max')
    max.commencer(TROIS, DRAPEAUX)
    repondre(max)
    await max.enregistrement()

    await lea.actualiser()
    expect(lea.etat().joueur?.pseudo).toBe('Léa')
    expect(cle(lea)).toBe('drapeau:KE')
    repondre(lea)
    await lea.enregistrement()
    // Un nouvel onglet s'ouvre sur le dernier joueur choisi, et chacun garde ses réponses.
    const ensuite = await ouvrir()
    expect(ensuite.etat().joueur?.pseudo).toBe('Max')
    expect(ensuite.etat().seance?.partie.reponses).toHaveLength(1)
    ensuite.choisirJoueur(lea.etat().joueur!.id)
    expect(ensuite.etat().seance?.partie.reponses).toHaveLength(2)
  })

  it('un onglet en retard ne raccourcit jamais une partie', async () => {
    const a = await avecJoueur()
    a.commencer(TROIS, DRAPEAUX)
    const b = await rouvrir(a)
    for (let i = 0; i < 3; i++) repondre(b)
    await b.enregistrement()
    repondre(a)
    await a.actualiser()
    // La partie est finie : il n'y a plus rien à reprendre, ni ici, ni en rouvrant la page.
    const finie = { seance: undefined, parties: [{ close: true, reponses: { length: 3 } }] }
    expect(a.etat()).toMatchObject(finie)
    expect((await rouvrir(a)).etat()).toMatchObject(finie)
    instant = midi(1)
    await a.actualiser()
    expect(a.etat()).toMatchObject(finie)
  })

  it('ne perd pas une réponse donnée pendant la relecture', async () => {
    const vrai = supportIndexedDB(appareil)
    let pendant = () => {}
    const s = await ouvrir(appareil, {
      ...vrai,
      lire: async () => {
        const contenu = await vrai.lire()
        pendant()
        return contenu
      },
    })
    s.creerJoueur('Léa')
    s.commencer(TROIS, DRAPEAUX)
    await s.enregistrement()
    pendant = () => repondre(s)
    await s.actualiser()
    expect(cle(s)).toBe('drapeau:KE')
    pendant = () => {}
    await s.actualiser()
    expect(cle(s)).toBe('drapeau:KE')
  })

  it('ferme la partie d’hier en revenant sur la page', async () => {
    const s = await avecJoueur()
    s.commencer(TROIS, DRAPEAUX)
    repondre(s)
    instant = midi(1)
    await s.actualiser()
    expect(s.etat()).toMatchObject({ seance: undefined, parties: [{ close: true }] })
    expect((await rouvrir(s)).etat().parties).toMatchObject([{ close: true }])
  })
})

describe('pannes', () => {
  /** Un appareil qui refuse d'écrire, ou de lire, quand on le lui demande. */
  const capricieux = (nom: string) => {
    const vrai = supportIndexedDB(nom)
    const panne = { ecrire: false, lire: false }
    const support: Support = {
      lire: async () => (panne.lire ? Promise.reject(new Error('lecture')) : vrai.lire()),
      ecrire: async (ops) => (panne.ecrire ? Promise.reject(new Error('écriture')) : vrai.ecrire(ops)),
    }
    return { panne, support }
  }

  it('le signale, puis rattrape tout dès que l’écriture remarche', async () => {
    const { panne, support } = capricieux(appareil)
    const s = await ouvrir(appareil, support)
    s.creerJoueur('Léa')
    s.commencer(TROIS, DRAPEAUX)
    await s.enregistrement()
    panne.ecrire = true
    repondre(s)
    repondre(s)
    await s.enregistrement()
    expect(s.etat().enregistre).toBe(false)
    expect((await ouvrir()).etat().parties).toEqual([])
    // Revenir sur la page pendant la panne ne fait pas oublier ce qui n'est qu'en mémoire.
    await s.actualiser()
    expect(cle(s)).toBe('drapeau:BR')
    panne.ecrire = false
    await s.actualiser()
    expect(s.etat().enregistre).toBe(true)
    expect(cle(await ouvrir())).toBe('drapeau:BR')
  })

  it('permet de jouer sans rien garder si l’appareil refuse tout', async () => {
    const { panne, support } = capricieux(appareil)
    panne.lire = panne.ecrire = true
    const s = await ouvrir(appareil, support)
    expect(s.etat().enregistre).toBe(false)
    s.creerJoueur('Léa')
    s.commencer(TROIS, DRAPEAUX)
    repondre(s)
    await s.actualiser()
    expect(s.etat().enregistre).toBe(false)
    expect(cle(s)).toBe('drapeau:KE')
  })

  it('garde la copie en mémoire si la relecture échoue', async () => {
    const { panne, support } = capricieux(appareil)
    const s = await ouvrir(appareil, support)
    s.creerJoueur('Léa')
    panne.lire = true
    await s.actualiser()
    expect(s.etat()).toMatchObject({ joueur: { pseudo: 'Léa' }, enregistre: true })
  })

  it.each<[string, (db: IDBDatabase) => void]>([
    ['en prévenant', (db) => forceCloseDatabase(db as never)],
    ['sans prévenir', (db) => db.close()],
  ])('rouvre la connexion si le téléphone l’a coupée %s', async (_nom, couper) => {
    const open = vi.spyOn(indexedDB, 'open')
    const s = await avecJoueur()
    await s.enregistrement()
    couper(open.mock.results.at(-1)!.value.result)
    s.commencer(TROIS, DRAPEAUX)
    await s.enregistrement()
    expect(open).toHaveBeenCalledTimes(2)
    open.mockRestore()
    expect(s.etat().enregistre).toBe(true)
    expect(cle(await ouvrir())).toBe('drapeau:FR')
  })

  it('prévient au lieu de planter si une version plus récente du site a pris la place', async () => {
    const s = await avecJoueur()
    await s.enregistrement()
    const recente = await openDB(appareil, 2)
    s.commencer(TROIS, DRAPEAUX)
    await s.enregistrement()
    expect(s.etat().enregistre).toBe(false)
    recente.close()
  })
})

describe('export et import', () => {
  const toutes = (s: Stockage) => s.etat().parties.flatMap((p) => p.reponses.map((r) => `${r.cle} ${r.heure}`)).sort()

  it('recopie tout sur un appareil neuf, et l’ouvre sur le bon joueur', async () => {
    const a = await avecJoueur('Léa')
    a.commencer(TROIS, DRAPEAUX)
    for (let i = 0; i < 3; i++) repondre(a)
    const b = await ouvrir('neuf-1')
    expect(b.apercu(a.exporter())).toEqual({ joueurs: [{ pseudo: 'Léa', parties: 1, nouveau: true }], ignorees: 0 })
    expect(b.etat().profils).toEqual([])
    b.importer(a.exporter())
    expect(b.etat()).toEqual({ ...a.etat(), seance: undefined })
    expect((await rouvrir(b, 'neuf-1')).etat().parties).toEqual(a.etat().parties)
  })

  it('n’ajoute rien la seconde fois', async () => {
    const a = await avecJoueur('Léa')
    a.commencer(TROIS, DRAPEAUX)
    repondre(a)
    const avant = a.etat()
    expect(a.importer(a.exporter()).joueurs).toEqual([{ pseudo: 'Léa', parties: 0, nouveau: false }])
    expect(a.etat().parties).toEqual(avant.parties)
    expect(cle(a)).toBe('drapeau:KE')
  })

  it('reconnaît le même joueur à son pseudo, sans confondre deux pseudos proches', async () => {
    const a = await avecJoueur('Léa')
    a.commencer(questions('FR'), DRAPEAUX)
    repondre(a)
    a.creerJoueur('Le Boss')
    a.commencer(questions('KE'), DRAPEAUX)
    repondre(a)
    const b = await avecJoueur('Boss', 'autre-1')
    b.creerJoueur('lea')
    b.commencer(questions('JP'), DRAPEAUX)
    repondre(b)
    expect(b.importer(a.exporter()).joueurs).toEqual([{ pseudo: 'lea', parties: 1, nouveau: false }, { pseudo: 'Le Boss', parties: 1, nouveau: true }])
    expect(b.etat().profils.map((p) => p.pseudo).sort()).toEqual(['Boss', 'Le Boss', 'lea'])
    expect(b.etat().parties.map((p) => p.reponses[0]!.cle)).toEqual(['drapeau:FR', 'drapeau:JP'])
  })

  it('garde le joueur en cours et son pseudo', async () => {
    const a = await avecJoueur('Léa')
    a.commencer(questions('FR'), DRAPEAUX)
    repondre(a)
    const b = await avecJoueur('Tom', 'autre-3')
    b.importer(a.exporter())
    expect(b.etat().joueur?.pseudo).toBe('Tom')
    // Le même joueur, renommé dans le fichier.
    expect(a.importer(a.exporter().replace('Léa', 'Zoé')).joueurs).toEqual([{ pseudo: 'Léa', parties: 0, nouveau: false }])
    expect(a.etat().profils.map((p) => p.pseudo)).toEqual(['Léa'])
  })

  it('complète une partie importée trop tôt', async () => {
    const a = await avecJoueur('Léa')
    a.commencer(TROIS, DRAPEAUX)
    repondre(a)
    const b = await avecJoueur('Léa', 'autre-2')
    b.importer(a.exporter())
    instant = midi(1)
    await b.actualiser()
    expect(b.etat().parties).toMatchObject([{ close: true, reponses: { length: 1 } }])
    repondre(a)
    b.importer(a.exporter())
    expect(b.etat().parties).toMatchObject([{ close: true, reponses: { length: 2 } }])
  })

  it('n’abîme rien si le fichier ne convient pas', async () => {
    const s = await avecJoueur('Léa')
    const avant = s.etat()
    expect(() => s.importer('bonjour')).toThrow('Ce fichier n’est pas une sauvegarde du jeu.')
    expect(s.etat()).toBe(avant)
  })

  it('deux appareils utilisés en parallèle finissent identiques, sans perte ni doublon', async () => {
    const codes = ['FR', 'KE', 'BR', 'JP', 'IT', 'DE', 'ES', 'PE', 'CL', 'EG']
    for (let graine = 0; graine < 40; graine++) {
      const h = hasard(graine)
      const noms = [`x-${graine}`, `y-${graine}`]
      instant = midi(0)
      const appareils = [await avecJoueur('Léa', noms[0]), await avecJoueur('Léa', noms[1])]
      let donnees = 0
      for (let etape = 0; etape < 60; etape++) {
        const n = h() < 0.5 ? 0 : 1
        const s = appareils[n]!
        const tirage = h()
        if (tirage < 0.6 && s.etat().seance) {
          repondre(s, h() < 0.7 ? 'juste' : 'faux')
          donnees++
        } else if (tirage < 0.75) {
          s.commencer(questions(...codes.filter(() => h() < 0.4), 'MC'), DRAPEAUX)
        } else if (tirage < 0.85) s.importer(appareils[1 - n]!.exporter())
        else if (tirage < 0.92) appareils[n] = await rouvrir(s, noms[n])
        else if (tirage < 0.96) instant += 86_400_000
        else await s.actualiser()
      }
      const [a, b] = appareils as [Stockage, Stockage]
      a.importer(b.exporter())
      b.importer(a.exporter())
      expect(toutes(a)).toEqual(toutes(b))
      expect(toutes(a)).toHaveLength(donnees)
      const comptees = (parties: readonly Partie[]) => reponsesQuiComptent(parties, instant)
      expect(comptees(a.etat().parties)).toEqual(comptees(b.etat().parties))
      expect(rejouer(a.etat().parties, instant)).toEqual(rejouer(b.etat().parties, instant))
    }
  })
})
